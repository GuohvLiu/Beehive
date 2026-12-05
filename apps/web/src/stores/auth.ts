import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { api } from '@/api/client'
import type { PublicUser } from '@/api/types'

type AuthStatus = 'idle' | 'loading' | 'authenticated' | 'anonymous'

export const useAuthStore = defineStore('auth', () => {
  const user = ref<PublicUser | null>(null)
  const status = ref<AuthStatus>('idle')

  const isAuthenticated = computed(() => status.value === 'authenticated' && user.value !== null)

  // 失败时把 ApiError 抛给页面，文案由页面按 i18n 决定，store 不掺中文
  async function login(username: string, password: string): Promise<PublicUser> {
    status.value = 'loading'
    try {
      const data = await api.post<{ user: PublicUser }>('/auth/login', { username, password })
      user.value = data.user
      status.value = 'authenticated'
      return data.user
    } catch (error) {
      user.value = null
      status.value = 'anonymous'
      throw error
    }
  }

  // 刷新页面后确认会话；401 是常态，不当错误
  async function restore(): Promise<void> {
    if (status.value === 'loading' || status.value === 'authenticated') return

    status.value = 'loading'
    try {
      const data = await api.get<{ user: PublicUser }>('/auth/me')
      user.value = data.user
      status.value = 'authenticated'
    } catch {
      user.value = null
      status.value = 'anonymous'
    }
  }

  async function logout(): Promise<void> {
    try {
      await api.post<null>('/auth/logout')
    } finally {
      user.value = null
      status.value = 'anonymous'
    }
  }

  return { user, status, isAuthenticated, login, restore, logout }
})
