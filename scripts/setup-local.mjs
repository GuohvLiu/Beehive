// 从零搭好本地开发环境：密钥对、.dev.vars、库结构、管理员账号
import { execFileSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createInterface } from 'node:readline/promises'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const workerDir = join(root, 'apps', 'api-worker')
const privatePath = join(workerDir, 'data', 'keys', 'private.pem')
const publicPath = join(workerDir, 'data', 'keys', 'public.pem')
const devVarsPath = join(workerDir, '.dev.vars')
const seedPath = join(workerDir, 'data', 'seed-admin.sql')

// 直接跑 wrangler 的 JS 入口：走 shell 的话 SQL 里的空格会被当成参数分隔，
// --command 只能拿到第一个词
const wranglerBin = join(root, 'node_modules', 'wrangler', 'bin', 'wrangler.js')

// 输出全部收回来自己打印，避免 wrangler 的人话与 JSON 双份糊在屏幕上
function wrangler(args) {
  try {
    return execFileSync(process.execPath, [wranglerBin, ...args], {
      cwd: workerDir,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
  } catch (error) {
    const detail = `${error.stdout ?? ''}${error.stderr ?? ''}`.trim()
    throw new Error(detail || `wrangler 执行失败：${args.join(' ')}`)
  }
}

function node(script, args = []) {
  return execFileSync(process.execPath, [script, ...args], { cwd: workerDir, encoding: 'utf8' })
}

// .dev.vars 每行一条，换行压成 \n 转义
function inline(pemPath) {
  return readFileSync(pemPath, 'utf8').trim().replaceAll('\n', '\\n')
}

if (existsSync(privatePath) && existsSync(publicPath)) {
  console.log('沿用 data/keys 下已有的密钥对。')
} else {
  console.log('生成签名密钥对...')
  const out = execFileSync(process.execPath, ['scripts/keygen.mjs'], {
    cwd: workerDir,
    encoding: 'utf8',
  })
  const keyId = out.match(/keyId：(\S+)/)?.[1]
  console.log(keyId ? `密钥对已生成，keyId ${keyId}` : '密钥对已生成。')
}

writeFileSync(
  devVarsPath,
  [
    `LICENSE_PRIVATE_KEY="${inline(privatePath)}"`,
    `LICENSE_PUBLIC_KEY="${inline(publicPath)}"`,
    '',
  ].join('\n'),
)
console.log(`已写入 ${devVarsPath.replaceAll('\\', '/')}`)

console.log('应用本地库结构...')
// 迁移按文件名顺序逐个执行，新增一个文件就多跑一条，已建的表用 IF NOT EXISTS 兜住
for (const file of readdirSync(join(workerDir, 'migrations')).filter((name) => name.endsWith('.sql')).sort()) {
  wrangler(['d1', 'execute', 'beehive', '--local', `--file=migrations/${file}`])
  console.log(`  ${file}`)
}
console.log('  结构已就绪')

const probe = JSON.parse(
  wrangler([
    'd1',
    'execute',
    'beehive',
    '--local',
    '--json',
    '--command',
    "SELECT COUNT(*) AS n FROM users WHERE username = 'admin'",
  ]),
)
const hasAdmin = (probe[0]?.results?.[0]?.n ?? 0) > 0

if (hasAdmin) {
  console.log('admin 已存在，跳过建号。改密码用 scripts/set-password.mjs。')
} else {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  const password = (await rl.question('设置 admin 密码（至少 10 位）：')).trim()
  rl.close()

  if (password.length < 10) {
    console.error('密码太短，本次不建管理员。')
    process.exit(1)
  }

  writeFileSync(seedPath, `${node('scripts/seed-admin.mjs', ['admin', password]).trim()}\n`)
  try {
    wrangler(['d1', 'execute', 'beehive', '--local', '--file=data/seed-admin.sql'])
  } finally {
    rmSync(seedPath, { force: true })
  }
  console.log(`管理员已建好：admin / ${password}`)
}

console.log('')
console.log('本地环境就绪，两个进程各开一个窗口：')
console.log('  npm run dev:api    后端 http://127.0.0.1:3100')
console.log('  npm run dev:web    前端 http://localhost:5173')
