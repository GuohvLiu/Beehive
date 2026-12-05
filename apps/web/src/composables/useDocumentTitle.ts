import { watchEffect } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'

/** 标签页标题跟着路由和语言走：页面名 · 站点名，站内首页只留站点名 */
export function useDocumentTitle() {
  const { t } = useI18n()
  const route = useRoute()

  watchEffect(() => {
    const appName = t('common.appName')
    const pageName = t(route.meta.titleKey ?? 'common.appName')
    document.title = pageName === appName ? appName : `${pageName} · ${appName}`
  })
}
