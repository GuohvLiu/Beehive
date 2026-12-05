import { api } from './client'

export type ProjectStatus = 'active' | 'archived'

// 与后端 PublicProject 一一对应
export interface Project {
  id: string
  slug: string
  name: string
  description: string
  features: string[]
  status: ProjectStatus
  createdAt: number
  updatedAt: number
}

export interface ProjectDraft {
  name: string
  slug: string
  description?: string
  features?: string[]
}

// slug 建好就不许改，所以编辑时只送这三个
export type ProjectPatch = Partial<Omit<ProjectDraft, 'slug'>>

// 只用于表单即时提示，真正的判定在后端 core，两边改动要一起改
export const PROJECT_LIMITS = {
  name: 40,
  slug: 40,
  description: 200,
  features: 12,
  featureLength: 32,
} as const

export const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,38})[a-z0-9]$/

export function listProjects() {
  return api.get<{ projects: Project[] }>('/projects')
}

export function createProject(draft: ProjectDraft) {
  return api.post<{ project: Project }>('/projects', draft)
}

export function updateProject(id: string, patch: ProjectPatch) {
  return api.put<{ project: Project }>(`/projects/${id}`, patch)
}

export function archiveProject(id: string) {
  return api.post<{ project: Project }>(`/projects/${id}/archive`)
}

export function restoreProject(id: string) {
  return api.post<{ project: Project }>(`/projects/${id}/restore`)
}

export function deleteProject(id: string) {
  return api.delete<null>(`/projects/${id}`)
}
