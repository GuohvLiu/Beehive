import { api } from './client'

// 备份是整体下发的 JSON，前端不拆字段，原样收、原样送回去
export interface BackupFile {
  version: number
  exportedAt: number
  projects: unknown[]
  licenses: unknown[]
}

export interface ImportSummary {
  projects: number
  licenses: number
}

export function exportBackup() {
  return api.get<{ backup: BackupFile }>('/backup')
}

export function importBackup(payload: unknown) {
  return api.post<ImportSummary>('/backup', payload)
}
