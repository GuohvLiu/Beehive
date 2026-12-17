/** 侧边栏底部那排站点图标，不放进导航，免得被当成功能入口；图标名对应 FriendIcon 里的画法 */
export const friendLinks = [
  { name: 'hv-blog', url: 'https://blog.guohv.com', icon: 'blog' },
  { name: 'library', url: 'https://library.guohv.com', icon: 'book' },
  { name: 'omni pdf', url: 'https://omni.guohv.com', icon: 'pdf' },
  { name: 'snap turtle', url: 'https://snap.guohv.com', icon: 'turtle' },
  { name: 'home', url: 'https://www.guohv.com', icon: 'home' },
] as const
