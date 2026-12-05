import { createI18n } from 'vue-i18n'
import { DEFAULT_LOCALE, isAppLocale, type AppLocale } from '@/config/locale'
import enUS from '@/locales/en-US'
import zhCN from '@/locales/zh-CN'
import { readStorage } from '@/utils/storage'

/** 语言取用户上次选择，没有记录时按浏览器语言兜底 */
export function detectLocale(): AppLocale {
  const stored = readStorage('locale')
  if (isAppLocale(stored)) return stored

  return navigator.language.toLowerCase().startsWith('en') ? 'en-US' : DEFAULT_LOCALE
}

export function createI18nInstance(locale: AppLocale = detectLocale()) {
  return createI18n({
    legacy: false,
    locale,
    fallbackLocale: DEFAULT_LOCALE,
    messages: {
      'zh-CN': zhCN,
      'en-US': enUS,
    },
    // 只在开发期提示缺失词条，避免线上控制台噪音
    missingWarn: import.meta.env.DEV,
    fallbackWarn: import.meta.env.DEV,
  })
}
