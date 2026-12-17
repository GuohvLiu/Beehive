// 线上发布要用的 wrangler.jsonc 不进仓库，发布前用模板现拼一份
// 用法：BEEHIVE_D1_ID=xxx node scripts/ci-wrangler.mjs [输出路径]
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const workerDir = join(root, 'apps', 'api-worker')
const out = process.argv[2] ?? join(workerDir, 'wrangler.jsonc')

const d1Id = (process.env.BEEHIVE_D1_ID ?? '').trim()
const origin = (process.env.BEEHIVE_APP_ORIGIN ?? 'https://beehive.guohv.com').trim()

if (!d1Id) {
  console.error('缺少 BEEHIVE_D1_ID，不知道该连哪个 D1 库')
  process.exit(1)
}
if (!/^[0-9a-f-]{36}$/.test(d1Id)) {
  console.error(`BEEHIVE_D1_ID 不像库 id：${d1Id}`)
  process.exit(1)
}

const host = new URL(origin).host

const pairs = [
  [
    '"database_id": "00000000-0000-0000-0000-000000000000"',
    `"database_id": "${d1Id}"`,
  ],
  ['"APP_ORIGIN": "http://localhost:5173"', `"APP_ORIGIN": "${origin}"`],
  [
    '// "routes": [{ "pattern": "beehive.example.com", "custom_domain": true }],',
    `"routes": [{ "pattern": "${host}", "custom_domain": true }],`,
  ],
  ['// "workers_dev": false,', '"workers_dev": false,'],
  ['// "preview_urls": false', '"preview_urls": false'],
]

let text = readFileSync(join(workerDir, 'wrangler.example.jsonc'), 'utf8')
const missed = []
for (const [from, to] of pairs) {
  if (!text.includes(from)) {
    missed.push(from)
    continue
  }
  text = text.replace(from, to)
}

if (missed.length > 0) {
  console.error('模板和这份脚本对不上了，下面几处没找到：')
  for (const item of missed) {
    console.error(`  - ${item}`)
  }
  process.exit(1)
}

writeFileSync(out, text)
console.log(`已生成 ${out}`)
console.log(`  库 ${d1Id}`)
console.log(`  域名 ${host}`)
