import { api } from './client'

export interface AuditEntry {
  id: string
  action: string
  target: string | null
  // 操作人账号名，登录失败这类事件还不知道是谁，留空
  actor: string | null
  ip: string | null
  detail: unknown
  createdAt: number
}

export interface AuditPage {
  items: AuditEntry[]
  total: number
  page: number
  pageSize: number
  // 库里真实出现过的动作，直接拿来填筛选下拉
  actions: string[]
}

export function listAuditLogs(query: { page: number; pageSize?: number; action?: string }) {
  return api.get<AuditPage>('/audit-logs', { params: query })
}
