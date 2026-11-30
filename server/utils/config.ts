import { randomBytes } from 'node:crypto'
import { chmodSync, existsSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import type { AppConfig, SetupPayload } from '../../shared/types/setup'
import { appError } from './errors'
import { ensureDataDir, getConfigPath } from './paths'

export const DEFAULT_SQLITE_FILE = 'data/epanel.sqlite'
export const OFFICIAL_NPM_REGISTRY = 'https://registry.npmjs.org'

let cachedConfig: AppConfig | null = null
let initializedFlag: boolean | null = null

export function readConfig(): AppConfig {
  if (cachedConfig) return cachedConfig

  const file = getConfigPath()
  if (!existsSync(file)) throw appError(503, 'NOT_INITIALIZED', '应用尚未初始化')

  cachedConfig = JSON.parse(readFileSync(file, 'utf-8')) as AppConfig
  initializedFlag = true
  return cachedConfig
}

/** 只缓存 true：false 每次都查文件系统，便于用户手动放置配置后立即生效 */
export function isInitialized(): boolean {
  if (initializedFlag) return true
  return existsSync(getConfigPath())
}

export function markInitialized(): void {
  initializedFlag = true
}

export function removeConfigFile(): void {
  rmSync(getConfigPath(), { force: true })
  cachedConfig = null
  initializedFlag = null
}

export function writeConfigAtomic(config: AppConfig): void {
  ensureDataDir()

  const target = getConfigPath()
  const tmp = `${target}.tmp`
  writeFileSync(tmp, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 })
  renameSync(tmp, target)
  chmodSync(target, 0o600)

  cachedConfig = config
  initializedFlag = true
}

/** 没有任何配置时的兜底源；环境变量便于自建 npm 源部署覆盖官方地址。 */
export function fallbackNpmRegistry(): string {
  return (process.env.EPANEL_MARKET_NPM_REGISTRY || OFFICIAL_NPM_REGISTRY).replace(/\/+$/, '')
}

/** 校验并规范化插件源地址；只接受无查询、无凭据的 http(s) 根地址。 */
export function normalizeNpmRegistry(value: unknown): string {
  const raw = String(value ?? '').trim().replace(/\/+$/, '')
  const invalid = () => appError(400, 'VALIDATION_ERROR', `无效的 npm 源：${raw || '空'}`)
  if (!raw) throw invalid()
  let parsed: URL
  try {
    parsed = new URL(raw)
  } catch {
    throw invalid()
  }
  if (
    (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') ||
    parsed.search ||
    parsed.hash ||
    parsed.username ||
    parsed.password
  )
    throw invalid()
  return `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '')
}

function storedNpmRegistries(config: AppConfig): string[] {
  // 旧配置没有这一项，按最初的行为视为只配置了官方源。
  if (config.npmRegistries === undefined) return [fallbackNpmRegistry()]
  const registries: string[] = []
  for (const value of Array.isArray(config.npmRegistries) ? config.npmRegistries : []) {
    try {
      const registry = normalizeNpmRegistry(value)
      if (!registries.includes(registry)) registries.push(registry)
    } catch {
      // 忽略手工改坏的历史配置
    }
  }
  return registries
}

/** 已配置的插件源，顺序由后台维护。 */
export function configuredNpmRegistries(): string[] {
  return storedNpmRegistries(readConfig())
}

/** 默认源；指向已删除的源时回退到列表第一项，列表为空时返回空串。 */
export function defaultNpmRegistry(): string {
  const config = readConfig()
  const registries = storedNpmRegistries(config)
  const stored = config.defaultRegistry
  return typeof stored === 'string' && registries.includes(stored)
    ? stored
    : registries[0] ?? ''
}

/** 保存插件源列表与默认源，返回规范化后的结果。 */
export function saveNpmRegistries(
  values: readonly unknown[],
  preferredDefault?: unknown
): { registries: string[]; default: string } {
  const config = readConfig()
  const registries: string[] = []
  for (const value of values) {
    const registry = normalizeNpmRegistry(value)
    if (!registries.includes(registry)) registries.push(registry)
  }
  let registryDefault = ''
  if (preferredDefault !== undefined && preferredDefault !== null && preferredDefault !== '') {
    const normalized = normalizeNpmRegistry(preferredDefault)
    if (registries.includes(normalized)) registryDefault = normalized
  }
  if (!registryDefault) registryDefault = registries[0] ?? ''
  writeConfigAtomic({ ...config, npmRegistries: registries, defaultRegistry: registryDefault })
  return { registries, default: registryDefault }
}

/** 后台密码由调用方先哈希：这里只负责组装配置，不碰明文。数据库固定 SQLite。 */
export function buildConfig(payload: SetupPayload, adminPasswordHash: string): AppConfig {
  return {
    version: 1,
    initializedAt: Date.now(),
    database: {
      driver: 'sqlite',
      sqlite: {
        file: payload.sqlite?.file?.trim() || DEFAULT_SQLITE_FILE,
      },
      // 初始化不再询问 PostgreSQL；这里留一份中性默认值，只有手工改配置的旧部署才会用到
      postgres: {
        host: '127.0.0.1',
        port: 5432,
        user: '',
        password: '',
        database: '',
        ssl: false,
      },
    },
    secret: randomBytes(32).toString('base64'),
    adminPasswordHash,
    npmRegistries: [fallbackNpmRegistry()],
    defaultRegistry: fallbackNpmRegistry(),
  }
}
