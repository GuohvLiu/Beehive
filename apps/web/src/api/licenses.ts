import { api } from './client'

export type LicenseStatus = 'active' | 'revoked'

export interface LicenseCustomer {
  name?: string
  contact?: string
  note?: string
}

// 与后端 PublicLicense 一一对应
export interface License {
  id: string
  projectId: string
  projectSlug: string
  projectName: string
  machineId: string
  customer: LicenseCustomer
  features: string[]
  maxUsers: number | null
  maxDevices: number | null
  issuedAt: number
  expiresAt: number | null
  status: LicenseStatus
  revokedAt: number | null
  revokedReason: string | null
  keyId: string
  createdAt: number
}

export interface LicenseDraft {
  projectId: string
  machineId?: string
  customer?: LicenseCustomer
  features?: string[]
  maxUsers?: number | null
  maxDevices?: number | null
  expiresAt?: number | null
}

// 只用于表单即时提示，真正的判定在后端 core，两边改动要一起改
export const LICENSE_LIMITS = {
  machineId: 128,
  customerName: 60,
  customerContact: 60,
  customerNote: 200,
  revokeReason: 200,
  quantity: 100000,
} as const

export function issueLicense(draft: LicenseDraft) {
  return api.post<{ license: License; content: string }>('/licenses', draft)
}

// 下载走浏览器原生：同源会带上会话 Cookie，交给 <a download> 即可
export function licenseContentUrl(id: string) {
  const base = import.meta.env.VITE_API_BASE_URL || '/api'
  return `${base}/licenses/${id}/content`
}

export function licenseFileName(license: License) {
  return `${license.projectSlug}-${license.id.slice(0, 8)}.lic`
}

export function listLicenses() {
  return api.get<{ licenses: License[] }>('/licenses')
}

export function revokeLicense(id: string, reason?: string) {
  return api.post<{ license: License }>(`/licenses/${id}/revoke`, { reason })
}
