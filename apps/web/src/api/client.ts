import axios, { type AxiosRequestConfig } from 'axios'

export interface Envelope<T> {
  code: number
  message: string
  data: T | null
}

// 与 apps/api-worker/src/lib/envelope.ts 的码表一一对应；前端只按码取词条，不解析 message
export const CODES = {
  ok: 0,
  badRequest: 4001,
  invalidCredentials: 4010,
  unauthenticated: 4011,
  accountDisabled: 4020,
  forbidden: 4030,
  notFound: 4040,
  conflict: 4090,
  tooManyAttempts: 4290,
  internalError: 5000,
  driverMismatch: 5101,
  databaseUnavailable: 5102,
  projectNameInvalid: 4101,
  projectSlugInvalid: 4102,
  projectDescriptionInvalid: 4103,
  projectFeatureInvalid: 4104,
  projectSlugDuplicated: 4091,
  projectHasLicenses: 4092,
  projectNotFound: 4041,
  licenseProjectNotFound: 4042,
  licenseProjectArchived: 4093,
  licenseNotFound: 4043,
  licenseAlreadyRevoked: 4094,
  licenseMachineInvalid: 4111,
  licenseCustomerInvalid: 4112,
  licenseFeatureInvalid: 4113,
  licenseMaxUsersInvalid: 4114,
  licenseMaxDevicesInvalid: 4115,
  licenseExpiresAtInvalid: 4116,
  licenseRevokeReasonInvalid: 4117,
  backupInvalid: 4131,
  backupVersionUnsupported: 4132,
  backupSlugConflict: 4133,
  userUsernameInvalid: 4141,
  userPasswordInvalid: 4142,
  userUsernameDuplicated: 4095,
  userCurrentPasswordInvalid: 4143,
  userPasswordUnchanged: 4144,
  userNotFound: 4044,
  userProtected: 4096,
  userStatusUnchanged: 4097,
  backupRunFailed: 4134,
  licenseKeyUnavailable: 5201,
  licenseKeyMismatch: 5202,
} as const

// 连不上服务端时用的本地码，与后端码表不重叠
export const NETWORK_ERROR = -1

export class ApiError extends Error {
  readonly code: number
  readonly status: number
  // 后端把渲染话术要用的参数放在这里（上限、冲突的 slug 等）
  readonly detail: Record<string, unknown>

  constructor(code: number, message: string, status: number, detail: Record<string, unknown> = {}) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
    this.detail = detail
  }
}

const http = axios.create({
  // 本地由 Vite 代理转发到 3100，线上与 Worker 同源；前缀来自 env，默认 /api
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 15_000,
  // 会话是 HttpOnly Cookie，跨源请求也必须带凭证
  withCredentials: true,
})

function asDetail(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' ? (value as Record<string, unknown>) : {}
}

async function request<T>(config: AxiosRequestConfig): Promise<T> {
  let payload: Envelope<T> | null
  let status: number

  try {
    const response = await http.request<Envelope<T>>(config)
    payload = response.data
    status = response.status
  } catch (error) {
    if (!axios.isAxiosError<Envelope<T>>(error) || !error.response) {
      throw new ApiError(NETWORK_ERROR, 'network unreachable', 0)
    }
    payload = error.response.data ?? null
    status = error.response.status
  }

  if (!payload) throw new ApiError(NETWORK_ERROR, 'malformed response', status)
  if (payload.code !== CODES.ok) {
    throw new ApiError(payload.code, payload.message, status, asDetail(payload.data))
  }

  return payload.data as T
}

export const api = {
  get<T>(url: string, config?: AxiosRequestConfig) {
    return request<T>({ ...config, url, method: 'GET' })
  },
  post<T>(url: string, data?: unknown, config?: AxiosRequestConfig) {
    return request<T>({ ...config, url, method: 'POST', data })
  },
  put<T>(url: string, data?: unknown, config?: AxiosRequestConfig) {
    return request<T>({ ...config, url, method: 'PUT', data })
  },
  delete<T>(url: string, config?: AxiosRequestConfig) {
    return request<T>({ ...config, url, method: 'DELETE' })
  },
}
