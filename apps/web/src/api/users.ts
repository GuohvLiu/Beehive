import { api } from './client'

export type ManagedRole = 'admin' | 'viewer'
export type ManagedStatus = 'active' | 'disabled'

// 与后端 PublicAccount 对应：账号簿只出这几项，哈希不出核心
export interface ManagedUser {
  id: string
  username: string
  role: ManagedRole
  status: ManagedStatus
  createdAt: number
  lastLoginAt: number | null
}

// 与后端 USER_LIMITS 一致，只用于表单即时提示
export const USER_LIMITS = {
  username: 24,
  password: 64,
  minPassword: 10,
} as const

export const USERNAME_PATTERN = /^[a-zA-Z0-9](?:[a-zA-Z0-9._-]{0,22})[a-zA-Z0-9]$/

export function listUsers() {
  return api.get<{ users: ManagedUser[] }>('/users')
}

// 界面只能建只读账号，role 由服务端固定，这里不做成可选参数
export function createUser(draft: { username: string; password: string }) {
  return api.post<{ user: ManagedUser }>('/users', draft)
}

export function setUserStatus(id: string, status: ManagedStatus) {
  return api.post<{ user: ManagedUser }>(`/users/${id}/status`, { status })
}

export function removeUser(id: string) {
  return api.delete<{ user: ManagedUser }>(`/users/${id}`)
}

export function changePassword(draft: { currentPassword: string; newPassword: string }) {
  return api.post<null>('/auth/password', draft)
}
