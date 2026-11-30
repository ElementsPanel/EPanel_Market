import { configuredNpmRegistries } from '../utils/config'
import { npmSyncInterval, syncNpmIndex, syncPluginIcons } from '../services/npm-plugins'

// 定时从每个已配置的 npm 镜像源拉取 epanel-plugin-* 包并写入独立索引。
// 市场不再托管插件包，索引只是各 registry 元数据的一份缓存。

export default defineNitroPlugin(() => {
  let stopped = false
  let timer: NodeJS.Timeout | undefined

  const schedule = (delay: number) => {
    timer = setTimeout(tick, delay)
    timer.unref?.()
  }

  async function syncAll() {
    let total = 0
    for (const registry of configuredNpmRegistries()) {
      const result = await syncNpmIndex(registry)
      total += result.total
      // 不等图标下载完：它只影响图标，不该推迟下一轮索引同步。
      syncPluginIcons(registry).catch((error: any) =>
        console.warn(`[npm-index] icon sync failed for ${registry}:`, error?.message ?? error)
      )
    }
    return { total }
  }

  async function tick() {
    if (stopped) return
    try {
      const result = await syncAll()
      console.info(`[npm-index] synced ${result.total} plugins`)
      schedule(npmSyncInterval())
    } catch (error: any) {
      // 初始化完成前数据库还不存在，稍后重试；其余失败按正常周期等待下一轮。
      if (error?.statusCode === 503 || error?.code === 'NOT_INITIALIZED') {
        schedule(60_000)
      } else {
        console.warn('[npm-index] sync failed:', error?.message ?? error)
        schedule(npmSyncInterval())
      }
    }
  }

  schedule(5_000)
})
