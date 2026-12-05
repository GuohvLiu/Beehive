import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from '@/router'
import { createI18nInstance, detectLocale } from '@/config/i18n'
import { localeMeta } from '@/config/locale'
import { initTheme } from '@/composables/useAppTheme'

// Element Plus 暗色变量先于自有样式引入，否则切主题时组件不跟随
import 'element-plus/theme-chalk/dark/css-vars.css'
import '@/assets/styles/token.less'
import '@/assets/styles/global.less'
import '@/assets/styles/element.less'

const initialLocale = detectLocale()
document.documentElement.lang = localeMeta[initialLocale].htmlLang

initTheme()

createApp(App).use(createPinia()).use(router).use(createI18nInstance(initialLocale)).mount('#app')
