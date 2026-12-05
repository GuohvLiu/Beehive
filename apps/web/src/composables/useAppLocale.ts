import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { localeMeta, resolveLocale, type AppLocale } from '@/config/locale'
import { writeStorage } from '@/utils/storage'

/** 语言状态挂在 i18n 实例上，切换后写入本地存储并同步 html lang */
export function useAppLocale() {
  const { t, locale: i18nLocale } = useI18n()

  const locale = computed<AppLocale>(() => resolveLocale(i18nLocale.value))

  function setLocale(target: AppLocale): void {
    i18nLocale.value = target
    writeStorage('locale', target)
    document.documentElement.lang = localeMeta[target].htmlLang
  }

  return { t, locale, setLocale }
}
