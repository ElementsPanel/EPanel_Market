import { requireAdmin } from '../../utils/admin'
import { appError } from '../../utils/errors'
import {
  configuredNpmRegistries,
  defaultNpmRegistry,
  normalizeNpmRegistry,
  saveNpmRegistries,
} from '../../utils/config'
import { removeRegistryIndex } from '../../services/npm-plugins'

// 后台删除镜像源；默认源同样可以删除，删除后回退到剩余列表的第一项。

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const registry = normalizeNpmRegistry(getQuery(event).registry)
  const current = configuredNpmRegistries()
  if (!current.includes(registry)) throw appError(404, 'NOT_FOUND', '该镜像源不存在')

  const remaining = current.filter(value => value !== registry)
  const preferred = registry === defaultNpmRegistry() ? remaining[0] : defaultNpmRegistry()
  setResponseHeader(event, 'Cache-Control', 'no-store')
  const result = saveNpmRegistries(remaining, preferred)
  await removeRegistryIndex(registry)
  return result
})
