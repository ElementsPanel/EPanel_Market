import { requireAdmin } from '../../utils/admin'
import { appError } from '../../utils/errors'
import {
  configuredRegistryEntries,
  defaultNpmRegistry,
  normalizeNpmRegistry,
  saveRegistryEntries,
} from '../../utils/config'
import { removeRegistryIndex } from '../../services/npm-plugins'

// 后台删除插件源；默认源同样可以删除，删除后回退到剩余列表的第一项。

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const registry = normalizeNpmRegistry(getQuery(event).registry)
  const current = configuredRegistryEntries()
  if (!current.some(entry => entry.url === registry))
    throw appError(404, 'NOT_FOUND', '该插件源不存在')

  const remaining = current.filter(entry => entry.url !== registry)
  const preferred = registry === defaultNpmRegistry() ? remaining[0]?.url : defaultNpmRegistry()
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const result = saveRegistryEntries(remaining, preferred)
  await removeRegistryIndex(registry)
  return result
})
