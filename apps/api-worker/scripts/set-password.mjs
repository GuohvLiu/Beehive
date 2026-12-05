// 生成重设密码的 UPDATE 语句，交给 wrangler 执行
// 用法：node scripts/set-password.mjs <用户名> <新密码>
import { escapeSql, hashPassword } from './password-hash.mjs'

const [username, password] = process.argv.slice(2)

if (!username || !password) {
  console.error('用法: node scripts/set-password.mjs <用户名> <新密码>')
  process.exit(1)
}

// 与建号、建用户保持同一档下限，避免改密绕过长度要求
if (password.length < 10) {
  console.error('密码至少 10 位。')
  process.exit(1)
}

console.log(`UPDATE users SET password_hash = '${hashPassword(password)}' WHERE username = '${escapeSql(username)}'`)
