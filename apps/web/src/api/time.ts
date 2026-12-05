import { api } from './client'

export interface ServerTime {
  serverTime: number
  iso: string
  timezone: string
  version: string
}

export function getServerTime() {
  return api.get<ServerTime>('/time')
}
