import { requireAdmin } from '../../../utils/admin'
import { appError } from '../../../utils/errors'
import { configuredNpmRegistries, normalizeNpmRegistry } from '../../../utils/config'
import { syncNpmIndex, syncPluginIcons } from '../../../services/npm-plugins'

// 管理员手动触发一次 npm 索引同步，不必等待定时任务。
// 可选 `registry` 只同步单个镜像源，否则同步全部已配置源。

export default defineEventHandler(async (event) => {
  requireAdmin(event)
  const query = getQuery(event)
  try {
    const registries = query.registry
      ? [normalizeNpmRegistry(query.registry)]
      : configuredNpmRegistries()
    let total = 0
    let updatedAt = Date.now()
    for (const registry of registries) {
      const result = await syncNpmIndex(registry)
      total += result.total
      updatedAt = Math.max(updatedAt, result.updatedAt)
      // 图标在后台下载，不让管理员的请求等待整批 tarball。
      syncPluginIcons(registry).catch((error: any) =>
        console.warn('[npm-sync] 图标同步失败:', error?.message ?? error)
      )
    }
    return { total, updatedAt, registries }
  } catch (error: any) {
    if (error?.statusCode) throw error
    // 同步在拉取 registry 或写库失败时抛的是裸 Error，直接透传会变成
    // 前端看不懂的 500「网络错误」。这里记下完整堆栈，并把原因带给 toast。
    console.error('[npm-sync] 手动同步失败:', error?.stack ?? error)
    throw appError(500, 'SYNC_FAILED', `同步失败：${error?.message ?? '未知错误'}`)
  }
})
