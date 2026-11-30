import { configuredNpmRegistries, defaultNpmRegistry } from '../utils/config'

// 面板读取镜像源列表与当前默认源。

export default defineEventHandler(() => ({
  registries: configuredNpmRegistries(),
  default: defaultNpmRegistry(),
}))
