import { requireAdmin } from '../../utils/admin'
import { appError } from '../../utils/errors'
import {
  configuredRegistryEntries,
  defaultNpmRegistry,
  normalizeNpmRegistry,
  saveRegistryEntries,
} from '../../utils/config'

// 后台新增插件源，可同时设置展示名称与默认源。

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const body =
    (await readBody<{ registry?: unknown; name?: unknown; makeDefault?: unknown }>(event)) ?? {}
  const registry = normalizeNpmRegistry(body.registry)
  const current = configuredRegistryEntries()
  if (current.some(entry => entry.url === registry))
    throw appError(409, 'CONFLICT', '该插件源已存在')
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return saveRegistryEntries(
    [...current, { url: registry, name: body.name }],
    body.makeDefault === true ? registry : defaultNpmRegistry()
  )
})
