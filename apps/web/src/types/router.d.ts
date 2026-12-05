declare module 'vue-router' {
  interface RouteMeta {
    /** 页面标题词条，供顶栏与浏览器标题使用 */
    titleKey?: string
    /** 不放进侧栏菜单 */
    hidden?: boolean
    /** 只有管理员能进，只读账号会被送回概览 */
    adminOnly?: boolean
  }
}

export {}
