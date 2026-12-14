// 站点信息只在需要的地方取；标题与描述交给 index.html 的 env 插值，界面文案一律走语言包
export const siteConfig = {
  version: __APP_VERSION__,
  blog: 'https://github.com/GuohvLiu/',
}

/** 侧边栏底部的友链，不放进导航，免得被当成功能入口 */
export const friendLinks = [
  { name: 'HvBlog', url: 'https://blog.guohv.com' },
  { name: 'Library', url: 'https://library.guohv.com' },
  { name: 'Home', url: 'https://www.guohv.com' },
]
