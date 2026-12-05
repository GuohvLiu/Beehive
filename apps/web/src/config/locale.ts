export const APP_LOCALES = ['zh-CN', 'en-US'] as const

export type AppLocale = (typeof APP_LOCALES)[number]

export interface LocaleMeta {
  /** 切换提示里展示的语言名，用该语言自己的写法 */
  label: string
  /** 语言按钮上的短标，指的是点击后要切到的语言 */
  mark: string
  /** 写入 html lang 的值 */
  htmlLang: string
}

export const DEFAULT_LOCALE: AppLocale = 'zh-CN'

export const localeMeta: Record<AppLocale, LocaleMeta> = {
  'zh-CN': { label: '中文', mark: '中', htmlLang: 'zh-CN' },
  'en-US': { label: 'English', mark: 'EN', htmlLang: 'en' },
}

export function isAppLocale(value: unknown): value is AppLocale {
  return typeof value === 'string' && (APP_LOCALES as readonly string[]).includes(value)
}

export function resolveLocale(value: unknown): AppLocale {
  return isAppLocale(value) ? value : DEFAULT_LOCALE
}
