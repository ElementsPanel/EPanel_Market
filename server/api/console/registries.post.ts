import { requireAdmin } from '../../utils/admin'
import { appError } from '../../utils/errors'
import {
  configuredNpmRegistries,
  defaultNpmRegistry,
  normalizeNpmRegistry,
  saveNpmRegistries,
} from '../../utils/config'

// 后台新增插件源，可在同一操作中把它设为默认源。

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const body = (await readBody<{ registry?: unknown; makeDefault?: unknown }>(event)) ?? {}
  const registry = normalizeNpmRegistry(body.registry)
  const current = configuredNpmRegistries()
  if (current.includes(registry)) throw appError(409, 'CONFLICT', '该插件源已存在')
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return saveNpmRegistries(
    [...current, registry],
    body.makeDefault === true ? registry : defaultNpmRegistry()
  )
})
