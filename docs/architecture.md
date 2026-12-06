# 架构与决策

这份文档说明系统怎么搭、每个关键选择为什么这么定。改动涉及架构时，先改这里，再改代码。

## 1. 定位

一套自托管的授权签发后台：登记软件项目，按机器指纹签发 RSA 签名的 `.lic`，管理有效期、授权数量、吊销与备份。

三条设计约束贯穿全部代码：

- **单机能跑。** 不依赖云服务即可完成完整流程，本地用 SQLite 落盘。
- **云端可部署。** 部署到 Cloudflare Workers 时只需要 D1 与两把密钥，静态资源与接口同源。
- **数据可迁。** SQL 收在 SQLite / D1 / MySQL 的交集内，换库只换适配器。

## 2. 运行形态

```
浏览器  →  Worker「beehive-api」
            ├─ /api/*   → Hono app → packages/core → D1
            └─ 其余路径 → ASSETS（apps/web/dist）

本地开发  wrangler dev   → 同一份 Hono app → 本地 D1（.wrangler/state 下的 SQLite 文件）
           Vite 5173 ──proxy──→ /api
```

| 场景     | 运行时            | HTTP 层 | 数据库                          |
| -------- | ----------------- | ------- | ------------------------------- |
| 本地开发 | wrangler dev      | Hono    | 本地 D1，落盘为普通 SQLite 文件 |
| 线上     | Cloudflare Worker | Hono    | D1                              |

`packages/core` 不认识运行时：领域模型、仓储、用例、签名与密码学都在这里。入口只做两件事——注入数据库驱动、挂路由。

## 3. 技术栈

- 前端：Vue 3.5 / TypeScript / Element Plus / Pinia / vue-i18n / vue-router / Vite / LESS / vite-plugin-pwa
- 后端：Hono（Workers 入口）/ wrangler
- 数据：D1（线上）、`node:sqlite`（本地）；手写 SQL + 仓储层，不用 ORM
- 加密：WebCrypto。RSA-SHA256 签名、PBKDF2 密码哈希、SHA-256 令牌摘要
- 部署：单 Worker（assets + api）、Custom Domain、wrangler
- 工程：ESLint / Stylelint / Prettier / vue-tsc

## 4. 设计决策

- **D01 后端用 Hono。** Express 依赖 Node 的 `http`/`net`，Workers 上跑不了。路由只写一遍，入口只负责注入驱动。
- **D02 本地与线上同构。** 本地也用 `wrangler dev`，与线上同一套运行时，避免「本地好使、线上报错」。本仓库只提供 Worker 入口。
- **D03 驱动由环境变量声明。** `DB_DRIVER=d1|sqlite|mysql`。驱动的 import 必须写在各自入口里：Worker 包内不能出现 `node:sqlite` 与 `mysql2`，Node 包也不该摸 D1 绑定。`DB_DRIVER` 只用于启动校验，配错直接失败并给出明确提示。
- **D04 授权文件格式。** `{ v: 2, keyId, payload, signature }`，payload 明文可读，RSA-SHA256（PKCS#1 v1.5）签名。签名前对 payload 按 key 递归排序，从库里读回重新拼装字节不变。
- **D05 全局签名密钥一把。** 只存在于 Worker Secret（线上）与 `.dev.vars`（本地），不进仓库、不进数据库；`keyId` 取自公钥，换钥即可换标识。
- **D06 会话用 HttpOnly Cookie。** `SameSite=Lax`，线上 `Secure`；令牌摘要存库，可吊销。不用 localStorage 存 token。
- **D07 授权内容入库。** `licenses.content` 存整份文本，下载走接口；状态含 `active` / `revoked`，永久授权也能撤。
- **D08 单 Worker 同源。** 静态资源与 `/api` 同一个 Worker、同一个域名，无 CORS，Cookie 会话不需要额外配置。
- **D09 前端不做 SSG。** 后台不需要预渲染，去掉 `vite-ssg` 与语言前缀路由；i18n 保留，语言存本地并同步 `html lang`。
- **D10 样式统一 LESS + token。** 见第 5 节。
- **D11 单点维护。** 一个能力只实现一处；样式值、错误码、密码哈希、请求封装都是单点，改的时候只改一个文件。
- **D12 仓库边界。** 私钥、`.env`、`.dev.vars`、`*.db`、`data/`、`.wrangler/` 一律在 `.gitignore` 里；密钥只存在于部署环境的 secret 与本地磁盘。
- **D13 数据库保持可迁移。** 主键 TEXT、时间 INTEGER 毫秒、布尔 0/1、不写 `RETURNING` 与 `ON CONFLICT`、占位符统一 `?`。仓储只有一份实现，差异收在薄适配器里——核心定义 `Db` 端口（`query` 与 `execute`），每个运行时给一个实现。
- **D14 三档响应式。** 断点 sm 640 / md 960 / lg 1280，值在 `token.less` 注释里留档。桌面固定侧栏，宽度小于 960 时侧栏收进抽屉，顶栏保留「logo + 开关」胶囊；小于 640 单列、表格横向滚动；按钮与输入保持 40px 以上触控高度。
- **D15 PWA 可安装。** `vite-plugin-pwa` 生成 manifest 与 Service Worker；`display: standalone`，图标 192/512 含 maskable。Service Worker 只预缓存静态资源，`/api` 走 NetworkOnly，离线只到壳层，不缓存业务数据。
- **D16 密码的写法只有一处。** 哈希格式 `pbkdf2_sha256$迭代次数$盐base64$哈希base64`，实现在 `packages/core/src/auth/password.ts`；`scripts/password-hash.mjs` 引用同一份实现，供 `seed-admin.mjs`、`set-password.mjs` 打印 SQL。
- **D17 主色定中性墨，琥珀只给 logo。** 界面主色 `#1f2329`（悬停 `#32373f`、加重 `#0f1115`），选中与悬停统一为浅灰底 + 深色文字；琥珀 `#e6a838` 只出现在蜂巢 logo 上，不进按钮、不进强调色。界面不抢内容，深浅两套主题共用一套语义变量。
- **D18 中英两个名字各自成立。** 仓库、域名、包名、图标文件一律用英文 `Beehive`，中文名「蜂巢平台」只出现在界面与文档里。界面上的站点名统一取 i18n 的 `common.appName`（中文「蜂巢平台」、英文 `Beehive`），面包屑、登录页标题、标签页标题都从这里取，不在模板里写死任何一种语言的名字。
- **D19 账号只有两级，管理员不可在界面生成。** 角色只有 `admin` 与 `viewer`：`viewer` 能读清单、不能签发或改数据，写接口一律叠 `requireAdmin`。新建接口 `POST /api/users` 只收账号与密码，角色在用例里写死为 `viewer`，不从请求体读取，所以界面上造不出第二个管理员；`admin` 只由 `setup:local` 的种子脚本产生，这与「一个部署一个管理员」的使用方式一致。若将来要多管理员，改的是种子脚本与角色来源，不是放开入参。

## 5. 样式体系

```
apps/web/src/assets/styles/
├─ token.less       # 只放 CSS 变量：:root 与 html[data-theme='dark']，入口引入一次
├─ global.less      # 基础重置与排版，入口引入一次
└─ element.less     # 把 --bh-* 映射到 Element Plus 变量，入口引入一次
```

三条硬规则：

1. 组件里禁止写死颜色、圆角、字号，只用 `var(--bh-*)`。
2. 组件里的样式块按 CSS 语法写：只用 CSS 变量与嵌套，不写 LESS 变量与 mixin。Stylelint 用 postcss-html 解析 `.vue`，LESS 专有语法会让检查直接失败。
3. 断点值在 `token.less` 注释里留档，组件内按需写 `@media (max-width: 960px)`，改的时候注释与样式各改一处。

不建 `variables.less`：没有需要注入的编译期常量，建了就是死文件。真出现共享常量时再加，同时配 Vite `additionalData`。

Element Plus 自带的默认样式比 `element.less` 后加载，且同样命中 `:root`，会把 `--el-color-primary` 盖回默认蓝。`element.less` 因此把选择器写成 `html:root`，用多一层元素选择器压权重；暗色块本身是 `html[data-theme='dark']`，权重相同但后加载，正常生效。

## 6. 数据模型

| 表             | 关键字段                                                                                                                                                                                  |
| -------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| users          | id, username, password_hash, role(admin/viewer), status, created_at, last_login_at                                                                                                        |
| sessions       | id, user_id, token_hash, created_at, expires_at, revoked_at, ip, user_agent                                                                                                               |
| projects       | id, slug(unique), name, description, features_json, status, created_at, updated_at                                                                                                        |
| licenses       | id(uuid), project_id, machine_id, customer_json, features_json, max_users, max_devices, issued_at, expires_at, key_id, signature, content, status, revoked_at, revoked_reason, created_at |
| login_attempts | id, username, ip, success, created_at                                                                                                                                                     |
| audit_logs     | id, user_id, action, target, detail_json, ip, created_at                                                                                                                                  |
| backup_runs    | id, storage_key, size, status, message, trigger(manual/cron), created_at                                                                                                                  |

时间统一存毫秒时间戳（INTEGER）。`password_hash` 固定为 `pbkdf2_sha256$迭代次数$盐base64$哈希base64` 四段，迭代次数随串保存，调高策略不影响老账号。建表语句以 `apps/api-worker/migrations/*.sql` 为准，本节只记字段。

三库兼容约定：

- 主键用 TEXT（uuid 或 slug），不用自增。三库自增语法不同，uuid 直接绕开。
- 时间用 INTEGER 毫秒，MySQL 对应 BIGINT；不用 `DATETIME`，避免时区与格式差异。
- 布尔用 INTEGER 0/1，不用 `BOOLEAN`。
- 不写 `INSERT ... RETURNING`：SQLite 与 D1 支持，MySQL 不支持，id 由应用生成。
- 不写 `ON CONFLICT` 或 `ON DUPLICATE KEY`，改由用例先查后写。表很小，够用。
- 参数占位符统一 `?`，三库一致。
- 建表语句按方言分份，sqlite 与 d1 同构可共用；查询语句只写一份。

## 7. 环境变量

Worker（`apps/api-worker/wrangler.jsonc` 的 `vars` 与 secret；该文件只在本地存在，仓库里是 `wrangler.example.jsonc` 模板）：

| 变量                    | 说明                                 |
| ----------------------- | ------------------------------------ |
| `DB`                    | D1 绑定，类型 `D1Database`           |
| `DB_DRIVER`             | 固定 `d1`，用于启动校验              |
| `APP_ORIGIN`            | 前端地址，Cookie 与跳转用            |
| `SESSION_TTL_HOURS`     | 会话有效期，默认 12                  |
| `LICENSE_PRIVATE_KEY`   | Worker Secret，PKCS#8 私钥           |
| `LICENSE_PUBLIC_KEY`    | 对应公钥，签发自检用                 |
| `BACKUP_BUCKET`         | R2 绑定，类型 `R2Bucket`，备份写这里 |
| `BACKUP_RETENTION_DAYS` | 备份保留天数，默认 14，上限 90       |
| `ALERT_WEBHOOK_URL`     | 可选，备份失败时 POST `{ text }`     |
| `HEALTHCHECK_PING_URL`  | 可选，定时任务成功后 ping 一次       |

账号密码不进环境变量：环境变量是部署期配置，账号密码是运行期数据，混在一起会让改密、停用、多用户全部失效。

## 8. 目录结构

```
beehive/
├─ apps/
│  ├─ web/                 前端：pages / layouts / components / stores / api / locales / assets
│  └─ api-worker/          Worker 入口：routes / middleware / db(d1 适配器) / migrations / scripts
├─ packages/
│  └─ core/                与运行时无关：auth / license / repository / usecases / db(端口与类型)
├─ scripts/                本地环境一键搭好与清空
└─ docs/                   本文档与发布检查表
```

## 9. 接口与错误码

接口清单见 README。响应统一信封 `{ code, message, data }`，只有 `code === 0` 表示成功。

错误码按域分段：`40xx` 参数与状态冲突、`41xx` 授权、备份与账号校验、`4290` 限流、`50xx` 服务端、`51xx` 数据库、`52xx` 密钥。两份码表分别在 `apps/api-worker/src/lib/envelope.ts` 与 `apps/web/src/api/client.ts`，必须同步；前端只把码翻成 i18n 文案，不解析 `message`。

账号一侧的码：`4044` 账号不存在、`4096` 管理员账号受保护、`4097` 状态未变、`4143` 旧密码不对、`4144` 新旧密码相同；备份一侧 `4134` 备份没写成。前后端两份码表必须同时改，漏一份页面就会显示成兜底文案。

## 10. 安全边界

仓库公开、数据私有，安全措施按「代码谁都能看」来设计：

| 面     | 做法                                                                                                                                           |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| 数据   | 数据只在 D1，公网无直连入口，只有 Worker 通过 binding 访问；仓库不含任何库文件                                                                 |
| 口令   | PBKDF2-SHA256，迭代次数随哈希串保存；建号、建用户、改密、种子脚本统一 10 位下限                                                                |
| 会话   | HttpOnly + SameSite=Lax，线上加 Secure；令牌只存摘要，可吊销                                                                                   |
| 越权   | 写接口一律 `requireAdmin`；新建账号的角色在用例里固定，不从请求体读                                                                            |
| 撞库   | 同账号窗口内失败计数超限直接 429，被拦的请求不再比对密码                                                                                       |
| 响应头 | 接口侧 `securityHeaders` 中间件，静态资源侧 `public/_headers`：CSP、nosniff、DENY 嵌入、no-referrer、Permissions-Policy、HSTS（仅 https 来源） |
| 缓存   | `/api/*` 一律 `no-store`，授权与账号数据不进浏览器缓存                                                                                         |
| 收录   | `robots.txt` 全站 Disallow，页面带 `noindex`，响应带 `X-Robots-Tag`                                                                            |

三条边界要说清：

- 界面 CSP 里 `style-src` 保留 `unsafe-inline`，因为 Element Plus 用内联样式；脚本侧没有这个豁免，主题初始化脚本也从内联挪到了 `public/theme-init.js`，所以 `script-src` 能收到 `'self'`。
- 没有 CSRF token：状态变更全是 POST/PUT/DELETE 且只接受 JSON，表单类跨站提交拿不到 `Content-Type`，配合 SameSite=Lax 足够。真要放宽接口形态时，这一条要重新评估。
- 没有独立的管理后台：账号、审计、运维三页都在同一个前端里，靠路由 `meta.adminOnly` 与菜单过滤挡非管理员，接口侧再挡一次，两层都不依赖前端隐藏。
- 审计日志只写不删，也不给改：页面能做筛选与分页，删除留到最后一次运维清理，避免有人删掉自己的痕迹。

## 11. 备份与运维

定时任务写在 `wrangler.jsonc` 的 `triggers.crons`，每天 UTC 18:00（北京 02:00）跑一次 `scheduled`：

1. 导出项目与授权，序列化成一份 JSON。
2. 写进 R2 的 `backups/beehive-<ISO 时间>.json`。
3. 按 `BACKUP_RETENTION_DAYS` 删掉更早的对象，同一份记录写一行 `backup_runs`。
4. 清理过期会话，顺带把超出保留期的备份台账行删掉。
5. 成功则 ping `HEALTHCHECK_PING_URL`，失败则 POST `ALERT_WEBHOOK_URL`，两边都不配就只留记录。

「立即备份」走 `POST /api/ops/backup`，与定时任务共用 `runBackup`，区别只有 `trigger` 与是否写审计。备份不含账号与密码，恢复靠 `POST /api/backup`，按 id 覆盖。

运维页的判据只有三条：数据库连不上、最近一次备份失败、超过 36 小时没有新备份；再加上「30 天内到期的授权」。判据写在 `packages/core/src/usecases/ops.ts`，页面只负责显示，不在前端重算阈值。
