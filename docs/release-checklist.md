# 发布检查表

面向仓库维护者：把项目公开或打版本之前，按这份清单过一遍。**阻断**项不清零不发布，**应当**项在首个公开版本前补完。

## 1. 五条硬标准

1. **无秘密。** 私钥、`.dev.vars`、`.env`、含密码哈希的种子 SQL 只在本地磁盘，既不在版本库，也不在发布压缩包里。密钥一旦进过历史提交，就算删掉文件也算泄露，必须换钥。
2. **无业务数据。** 别人 clone 下来，`users` 只有自己初始化出来的那一个管理员，`projects` 与 `licenses` 都是空的。带客户名、邮箱、机器码的授权记录一条都不能留。
3. **可复现。** 干净机器上照 README 的命令能跑起来，不依赖作者本机的路径、证书、缓存。
4. **可移交。** 目录职责、命令、环境变量、部署步骤写清楚，接手的人不需要问作者。
5. **可贡献。** 许可证、贡献指南、安全策略、Issue 与 PR 模板、CI 五项齐全，别人提 PR 之前知道规矩在哪。

## 2. 阻断项

| 检查项           | 判据                                                                      | 处置                                                        |
| ---------------- | ------------------------------------------------------------------------- | ----------------------------------------------------------- |
| 工作区软链有效   | `npm run check` 全绿                                                      | 异常时删 `node_modules` 重跑 `npm install`                  |
| 秘密文件未入库   | `git status` 里不出现 `.dev.vars`、`.env`、`*.pem`、`data/`、`.wrangler/` | 漏了就补 `.gitignore`，已提交的按换钥处理                   |
| 本地库无业务数据 | `users=1`，其余表为 0                                                     | `npm run reset:local` → `npm run setup:local`               |
| 无真实客户信息   | 全库与全仓库搜不到客户名、邮箱、机器码                                    | 同上；截图与文档同步换掉                                    |
| 许可证           | 根目录有 `LICENSE`，与各 `package.json` 的 `license` 一致                 | 新增并统一                                                  |
| 秘密示例文件     | `.dev.vars.example` 存在，只有占位符                                      | 新增                                                        |
| 初始化命令       | 一条命令从零建表、生成密钥、建管理员                                      | 提供 `npm run setup:local`                                  |
| 重置命令         | 一条命令清空本地运行产物                                                  | 提供 `npm run reset:local`                                  |
| README 可复现    | 目录树与真实结构一致，命令能照抄跑通                                      | 按真实结构重写                                              |
| CI               | 工作流跑 `npm ci` + `npm run check` + `npm run build:web`                 | 见 `.github/workflows/ci.yml`                               |
| 贡献入口         | `CONTRIBUTING.md`、`SECURITY.md`                                          | 新增                                                        |
| 仓库元数据       | 根 `package.json` 有 `description`、`license`、`repository`、`author`     | 补齐                                                        |
| 截图与演示       | README 里有真实界面截图，用的是演示数据                                   | 按 `docs/images` 的规格补                                   |
| 无示例数据       | 迁移与脚本里没有 INSERT 演示项目、演示授权                                | 删掉或改成为空库                                            |
| 安全响应头       | 接口有 CSP 等响应头，静态资源有 `_headers`                                | 缺了补 `middleware/securityHeaders.ts` 与 `public/_headers` |
| 不被收录         | 有 `robots.txt` 全站 Disallow，页面 `noindex`                             | 缺了补 `public/robots.txt` 与 `index.html` 的 meta          |
| 文档无内部过程   | 文档里没有阶段编号、验收记录、内部决议口吻                                | 删或改写                                                    |
| 备份桶已建       | 线上有 `beehive-backups`，`r2_buckets` 的 `bucket_name` 与之一致          | `npx wrangler r2 bucket create beehive-backups`             |
| 迁移已跑全       | 云端 `backup_runs` 表存在                                                 | 按文件名顺序执行 `migrations/*.sql`                         |
| 定时任务生效     | `triggers.crons` 有 `0 18 * * *`，部署后 `backup_runs` 出现 `cron` 记录   | 缺了就补 `wrangler.jsonc` 并重新部署                        |
| 管理员唯一       | `SELECT username FROM users WHERE role='admin'` 只有一行                  | 多出来的降级或删除                                          |

## 3. 应当项

| 检查项     | 判据                                                                                |
| ---------- | ----------------------------------------------------------------------------------- |
| 自动化测试 | `npm test` 覆盖规范化序列化、签名验签、备份解析、账号改密与状态、审计分页、运维判据 |
| 依赖更新   | `.github/dependabot.yml` 在跑                                                       |
| 变更记录   | `CHANGELOG.md` 按版本记录                                                           |
| 编辑器统一 | 根级 `.editorconfig`、`.nvmrc`                                                      |
| PWA 文案   | manifest 的 `description` 与站点语言一致                                            |

`apps/api-worker/scripts/license-selftest.mjs` 用的是 `MACHINE-TEST` 这类合成值，属于自检工具，不算业务数据。

## 4. 本地初始化与重置

| 命令                  | 做什么                                                                                       | 不做什么                                     |
| --------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------- |
| `npm run setup:local` | 缺密钥就生成密钥对并写 `.dev.vars`；对本地 D1 跑迁移；提示输入管理员密码并写库；打印登录信息 | 不装依赖，不动源码                           |
| `npm run reset:local` | 删 `.wrangler/`（本地库）、`data/`（密钥与临时 SQL）、`.dev.vars`、`apps/web/dist/`          | 不动 `node_modules/`、不删源码、不删 `docs/` |

约定：`reset:local` 不可逆，执行时必须手工键入 `reset` 才继续；`setup:local` 遇到已存在的密钥与已存在的管理员时只提示、不覆盖，避免把已签发的授权签废。

清理范围与理由：

| 路径                         | 内容                     | 为什么必须清                 |
| ---------------------------- | ------------------------ | ---------------------------- |
| `apps/api-worker/.wrangler/` | 本地 D1 实体库           | 业务数据与客户信息都在这里   |
| `apps/api-worker/data/`      | RSA 私钥、公钥、种子 SQL | 私钥泄露等于授权可被任意伪造 |
| `apps/api-worker/.dev.vars`  | 私钥与公钥的单行版本     | 同上                         |
| `apps/web/dist/`             | 构建产物                 | 体积大且带旧哈希，会误导上传 |

## 5. 发布前自检

四条命令全过，再加一次人工看 `git status`：

```powershell
npm ci
npm run check
npm run build:web
npm run reset:local   # 清完再跑一次 setup:local 确认能重建
```

`git status` 要确认跟踪清单里没有：`.dev.vars`、`.env`、任何 `*.pem`、`data/`、`.wrangler/`、`dist/`、`node_modules/`。

## 6. 发布顺序

1. 阻断项清零。
2. 建本地 Git 仓库，首次提交前跑上面的自检命令。
3. 推远端前在网页端看一遍文件列表，重点看有没有 `data`、`.wrangler`、`.env` 这类目录漏进提交。
4. 打 `v1.0.0` 标签，版本号与 `package.json`、README 徽章对齐。
