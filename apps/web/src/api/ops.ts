import { api } from './client'

export type OpsIssueCode = 'backup_missing' | 'backup_failed' | 'licenses_expiring'

export interface OpsIssue {
  code: OpsIssueCode
  level: 'warning' | 'error'
  detail: Record<string, number>
}

export interface OverviewCounts {
  accounts: number
  activeAccounts: number
  projects: number
  archivedProjects: number
  licenses: number
  activeLicenses: number
  expiredLicenses: number
  revokedLicenses: number
  expiringLicenses: number
}

export interface BackupRun {
  id: string
  key: string | null
  size: number | null
  status: 'ok' | 'failed'
  message: string | null
  trigger: 'cron' | 'manual'
  createdAt: number
}

export interface OpsStatus {
  checkedAt: number
  counts: OverviewCounts
  backup: {
    configured: boolean
    lastRun: BackupRun | null
    recent: BackupRun[]
    staleHours: number
  }
  issues: OpsIssue[]
}

export interface ManualBackupResult {
  key: string
  size: number
  at: number
}

export interface HealthReport {
  service: string
  version: string
  driver: string
  db: string
  time: string
}

export function getHealth() {
  return api.get<HealthReport>('/health')
}

export function getOpsStatus() {
  return api.get<OpsStatus>('/ops/status')
}

export function runBackupNow() {
  return api.post<ManualBackupResult>('/ops/backup')
}
