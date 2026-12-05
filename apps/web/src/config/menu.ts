import type { Component } from 'vue'
import { Clock, Folder, Key, Monitor, Odometer, Tickets, Timer, User } from '@/components/icons'

export interface MenuItem {
  /** 对应路由记录的 name */
  routeName: string
  /** 侧栏、面包屑、页面标题共用的词条 key */
  labelKey: string
  icon: Component
  /** 只有管理员看得到的入口 */
  adminOnly?: boolean
}

export const menuItems: MenuItem[] = [
  { routeName: 'overview', labelKey: 'menu.overview', icon: Odometer },
  { routeName: 'projects', labelKey: 'menu.projects', icon: Folder },
  { routeName: 'license-issue', labelKey: 'menu.licenseIssue', icon: Key },
  { routeName: 'licenses', labelKey: 'menu.licenses', icon: Tickets },
  { routeName: 'time-check', labelKey: 'menu.timeCheck', icon: Timer },
  { routeName: 'accounts', labelKey: 'menu.accounts', icon: User, adminOnly: true },
  { routeName: 'audit', labelKey: 'menu.audit', icon: Clock, adminOnly: true },
  { routeName: 'ops', labelKey: 'menu.ops', icon: Monitor, adminOnly: true },
]
