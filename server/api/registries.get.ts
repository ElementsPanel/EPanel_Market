import { configuredRegistryEntries, defaultNpmRegistry } from '../utils/config'

// 面板读取插件源列表、展示名称与当前默认源。

export default defineEventHandler(() => ({
  registries: configuredRegistryEntries(),
  default: defaultNpmRegistry(),
}))
