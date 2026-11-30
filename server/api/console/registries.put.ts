import { requireAdmin } from '../../utils/admin'
import { appError } from '../../utils/errors'
import {
  configuredRegistryEntries,
  defaultNpmRegistry,
  normalizeNpmRegistry,
  saveRegistryEntries,
} from '../../utils/config'
import { syncNpmIndex, syncPluginIcons, removeRegistryIndex } from '../../services/npm-plugins'

// 后台编辑插件源：可修改地址、展示名称，并可把它设为默认源。

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const body =
    (await readBody<{
      registry?: unknown
      nextRegistry?: unknown
      name?: unknown
      makeDefault?: unknown
    }>(event)) ?? {}
  const registry = normalizeNpmRegistry(body.registry)
  const nextRegistry = normalizeNpmRegistry(body.nextRegistry ?? body.registry)
  const current = configuredRegistryEntries()
  const existing = current.find(entry => entry.url === registry)
  if (!existing) throw appError(404, 'NOT_FOUND', '该插件源不存在')
  if (nextRegistry !== registry && current.some(entry => entry.url === nextRegistry))
    throw appError(409, 'CONFLICT', '该插件源已存在')

  const makeDefault = body.makeDefault === true
  const previousDefault = defaultNpmRegistry()
  let preferredDefault = previousDefault
  if (makeDefault || registry === previousDefault) preferredDefault = nextRegistry
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const result = saveRegistryEntries(
    current.map(entry =>
      entry.url === registry
        ? { url: nextRegistry, name: body.name === undefined ? entry.name : body.name }
        : entry
    ),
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
