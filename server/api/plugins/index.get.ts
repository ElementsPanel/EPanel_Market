import { listIndexedPlugins } from '../../services/npm-plugins'
import { defaultNpmRegistry } from '../../utils/config'

// 首页插件列表：指定插件源（默认源）索引里的全部插件。

export default defineEventHandler(async (event) => {
  const query = getQuery(event) as Record<string, string | undefined>

  return await listIndexedPlugins({
    q: query.q,
    category: query.category,
    page: Number(query.page ?? 1),
    pageSize: Number(query.pageSize ?? 0) || undefined,
    registry: query.registry?.trim() || defaultNpmRegistry() || undefined,
  })
})
