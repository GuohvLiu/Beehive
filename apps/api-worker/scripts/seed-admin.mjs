// 生成种子管理员的 INSERT 语句，交给 wrangler 执行
// 用法：node scripts/seed-admin.mjs <用户名> <密码>
import { randomUUID } from 'node:crypto'
import { escapeSql, hashPassword } from './password-hash.mjs'

const [username, password] = process.argv.slice(2)

if (!username || !password) {
  console.error('用法: node scripts/seed-admin.mjs <用户名> <密码>')
  process.exit(1)
}

if (password.length < 10) {
  console.error('密码至少 10 位。')
  process.exit(1)
}

const columns = 'id, username, password_hash, role, status, created_at'
const values = [
  `'${randomUUID()}'`,
  `'${escapeSql(username)}'`,
  `'${hashPassword(password)}'`,
  `'admin'`,
  `'active'`,
  String(Date.now()),
].join(', ')

console.log(`INSERT INTO users (${columns}) VALUES (${values})`)
