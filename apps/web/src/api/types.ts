export type UserRole = 'admin' | 'viewer'

// 与后端 PublicUser 对应：只有这几项会出后端
export interface PublicUser {
  id: string
  username: string
  role: UserRole
  lastLoginAt: number | null
}
