// 起后端之前先确认本地环境真的搭好了，缺东西就直接说清楚，不要等登录才 500
import { existsSync, readdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const workerDir = join(root, 'apps', 'api-worker')
const d1Dir = join(workerDir, '.wrangler', 'state', 'v3', 'd1', 'miniflare-D1DatabaseObject')

const problems = []

for (const name of ['.dev.vars', join('data', 'keys', 'private.pem'), join('data', 'keys', 'public.pem')]) {
  const full = join(workerDir, name)
  if (!existsSync(full)) {
    problems.push(`缺少 ${full.replaceAll('\\', '/')}`)
  }
}

// wrangler dev 会自己造一个空的 sqlite，看起来能连，实际上没有表，
// 所以这里必须真的翻开库看一眼 sessions 在不在
function hasSchema() {
  if (!existsSync(d1Dir)) {
    return false
  }
  const files = readdirSync(d1Dir).filter(
    (name) => name.endsWith('.sqlite') && name !== 'metadata.sqlite',
  )
  return files.some((name) => {
    const db = new DatabaseSync(join(d1Dir, name), { readOnly: true })
    try {
      const row = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'sessions'").get()
      return Boolean(row)
    } finally {
      db.close()
    }
  })
}

if (problems.length === 0 && !hasSchema()) {
  problems.push('本地库没有表结构（sessions 不存在）')
}

if (problems.length > 0) {
  console.error('本地环境不完整，后端启动已中止：')
  for (const item of problems) {
    console.error(`  - ${item}`)
  }
  console.error('')
  console.error('先执行一次 npm run setup:local，它会生成密钥、建库并创建管理员。')
  process.exit(1)
}
