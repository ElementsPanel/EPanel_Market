import { requireAdmin } from '../../utils/admin'
import { appError } from '../../utils/errors'
import {
  configuredNpmRegistries,
  defaultNpmRegistry,
  normalizeNpmRegistry,
  saveNpmRegistries,
} from '../../utils/config'
import { syncNpmIndex, syncPluginIcons, removeRegistryIndex } from '../../services/npm-plugins'

// 后台编辑插件源：可修改地址，并可把它设为默认源。

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const body =
    (await readBody<{ registry?: unknown; nextRegistry?: unknown; makeDefault?: unknown }>(
      event
    )) ?? {}
  const registry = normalizeNpmRegistry(body.registry)
  const nextRegistry = normalizeNpmRegistry(body.nextRegistry ?? body.registry)
  const current = configuredNpmRegistries()
  if (!current.includes(registry)) throw appError(404, 'NOT_FOUND', '该插件源不存在')
  if (nextRegistry !== registry && current.includes(nextRegistry))
    throw appError(409, 'CONFLICT', '该插件源已存在')

  const makeDefault = body.makeDefault === true
  const previousDefault = defaultNpmRegistry()
  let preferredDefault = previousDefault
  if (makeDefault || registry === previousDefault) preferredDefault = nextRegistry
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const result = saveNpmRegistries(
    current.map(value => (value === registry ? nextRegistry : value)),
    preferredDefault
  )

  // 地址变化后旧索引不再对应新源，清掉后让新源重新同步。
  if (nextRegistry !== registry) {
    await removeRegistryIndex(registry)
    syncNpmIndex(nextRegistry)
      .then(() => syncPluginIcons(nextRegistry))
      .catch((error: any) => console.warn('[npm-sync] 新插件源同步失败:', error?.message ?? error))
  }
  return result
})
