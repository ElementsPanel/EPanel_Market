import { requireAdmin } from '../../utils/admin'
import { configuredNpmRegistries, defaultNpmRegistry } from '../../utils/config'

// 后台查看插件源列表。

export default defineEventHandler((event) => {
  requireAdmin(event)
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return {
    registries: configuredNpmRegistries(),
    default: defaultNpmRegistry(),
  }
})
