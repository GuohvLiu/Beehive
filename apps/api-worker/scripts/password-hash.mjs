// 密码哈希的唯一实现，格式固定为 pbkdf2_sha256$迭代次数$盐base64$哈希base64
import { pbkdf2Sync, randomBytes } from 'node:crypto'

export const DEFAULT_ITERATIONS = Number(process.env.PBKDF2_ITERATIONS ?? 10000)

export function hashPassword(password, iterations = DEFAULT_ITERATIONS) {
  const salt = randomBytes(16)
  const derived = pbkdf2Sync(password, salt, iterations, 32, 'sha256')
  return ['pbkdf2_sha256', iterations, salt.toString('base64'), derived.toString('base64')].join('$')
}

export function escapeSql(value) {
  return String(value).replaceAll("'", "''")
}
