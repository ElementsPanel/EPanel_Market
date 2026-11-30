import { requireAdmin } from '../../utils/admin'
import { configuredRegistryEntries, defaultNpmRegistry } from '../../utils/config'

// 后台查看插件源列表与展示名称。

export default defineEventHandler((event) => {
  requireAdmin(event)
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return {
    registries: configuredRegistryEntries(),
    default: defaultNpmRegistry(),
  }
})
