import type { VuetifyOptions } from 'vuetify'

const fieldDefaults = {
  flat: true,
  rounded: 'xl',
  variant: 'solo-filled'
} as const

/**
 * 全局 Vuetify 配置（会被 vuetify-nuxt-module 自动加载）。
 * defaults 里的值为组件级默认 prop，所有页面复用同一套外观，无需逐处传参。
 * https://vuetifyjs.com/en/features/global-configuration/
 */
export default {
  defaults: {
    VAppBar: { color: 'app-header', flat: true },
    VDialog: {
      scrim: 'rgba(0, 0, 0, 0.48)',
      scrollable: true
    },
    VCard: { rounded: 'xl' },
    VAutocomplete: fieldDefaults,
    VBtn: { flat: true, rounded: 'xl' },
    VCombobox: fieldDefaults,
    VField: fieldDefaults,
    VFileInput: fieldDefaults,
    VSelect: fieldDefaults,
    VTextarea: fieldDefaults,
    VTextField: fieldDefaults
  },
  icons: {
    defaultSet: 'mdi'
  },
  theme: {
    defaultTheme: 'system',
    themes: {
      light: {
        colors: {
          'app-header': '#EEEEEE'
        }
      },
      dark: {
        colors: {
          'app-header': '#1E1E24'
        }
      }
    }
  }
} satisfies VuetifyOptions
