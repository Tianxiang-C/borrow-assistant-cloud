# 私有运行与公开代码分离

## 配置
在可信构建环境中单独提供 BORROW_WORKER_NAME、BORROW_D1_NAME、BORROW_D1_ID；这三个值用于构建配置，不写入 Git。新实例须使用独立 D1；迁移现有实例须核对原 Worker 和 D1 的准确标识。
在仓库根目录运行 `node cloud/render-config.mjs`；该命令拒绝覆盖已有配置，不打印私有值。生成的 cloud/wrangler.production.jsonc 被忽略。运行 `node --test cloud/*.test.mjs`。
从 cloud 目录使用经批准的 Wrangler 版本部署，例如 `npx --yes wrangler@4.167.0 deploy --config=wrangler.production.jsonc`。在独立测试环境验证之前，不执行生产部署。

## 运行时
在 Cloudflare 的 Worker 设置中单独配置 GITHUB_OAUTH_ORIGIN（完整 HTTPS origin，无尾部斜杠）、GITHUB_CLIENT_ID、GITHUB_CLIENT_SECRET、GITHUB_ALLOWED_USER_ID、GITHUB_SESSION_SECRET（64 位随机十六进制）、可选 ADMIN_TOKEN（强随机值）、AI 服务密钥、通知凭证。GitHub OAuth 回调 URL 为该 origin 加 /auth/github/callback。缺失 origin 时 OAuth 不启用。DISABLE_ADMIN_TOKEN=1 可关闭备用 Bearer 入口；确认 OAuth 正常后再启用。保持 ALLOW_LEGACY_MAC_SYNC 未设置。不要复制生产凭证到预览环境。密钥不写入构建命令、日志或示例。

## 发布门槛
- 新公开仓库从审核后的文件快照初始化独立 Git 历史；不要推送旧私人仓库、任何分支、tag、PR、日志或备份。
- 扫描完整候选目录、Git 历史及测试数据，使用 Gitleaks 等工具；人工核对私人域名、身份、真实借阅日期和文件路径。发现凭据先撤销，再处理历史。
- 禁止非生产分支和外部 PR 在生产 Cloudflare 环境构建；关闭预览部署或使用隔离 Worker、D1、OAuth App 和无生产密钥的环境。确认生产部署只来自受保护的 main；限制构建令牌权限。
- Actions 仅离线测试，使用只读权限、固定 action SHA、不持久化 checkout 凭据。外部 PR 不使用生产 Secrets，不使用 pull_request_target 或可接触生产数据的自托管 runner。
- 在测试 Worker/测试 D1 验证匿名访问、授权用户、CSRF、备用入口、实际提醒与 AI 配置；不发送真实借阅数据做测试。
- 迁移前备份生产 D1、记录 Worker 版本及当前构建设置；生产 DB 不重新初始化，不执行未经审查的迁移。保留原域名、绑定、Cron、Secrets。检查每日任务和读写，失败则恢复之前 Worker 版本与仓库连接。旧仓库保持私有。
- 本候选版本为登录会话增加 D1 注册与撤销表（成功登录时自动创建），旧版无注册记录的 Cookie 将失效，需要重新登录。退出当前设备撤销该 Cookie，退出所有设备撤销全部已注册会话。不改变借阅记录。
- 在 Cloudflare 配置独立的 AI_ENCRYPTION_SECRET（新的随机 64 位十六进制，不能与 GITHUB_SESSION_SECRET 相同）；新网页密钥使用独立密钥加密。已有旧密文仍用原会话根解密，设置页面点击“迁移旧 AI 密钥”并确认剩余为 0，测试所有模型后，才可轮换原会话根。迁移前备份 D1；旧程序无法读取新密文，回滚时应保留/恢复独立密钥兼容代码或重新配置 AI 密钥。切勿把密钥复制到仓库或测试环境。
- 经测试后开启 ENABLE_SECURITY_RATE_LIMITS=1：全账号共享 AI 请求每 UTC 分钟 12 次、每天 120 次，手动通知测试每分钟 3 次、每天 10 次；是请求数而非模型调用数，固定窗口可能跨边界突发。只对已通过身份认证的指定 POST 生效，D1 不可用时拒绝这些请求。对匿名请求另在 Cloudflare 配置边缘限流（尤其登录与回调），避免攻击者消耗 D1 写入额度；此配置需人工确认。
- 旧版批量写入和归还 API 默认关闭；现有网页使用经确认的新接口，不受此配置影响。不要设置 ALLOW_LEGACY_WRITES=1；只有明确需要旧客户端迁移时才临时开启。旧 Mac 同步还需单独许可。
- 每次发布前执行凭据扫描与回归验证；移动端安装需要在实际设备验证。

本文件提供部署与迁移检查点，不代表实际部署或正式安全认证。


## 现有实例迁移检查点
1. 保持当前生产连接不变。先在隔离仓库或测试环境执行离线测试，核查 Cloudflare 预览构建隔离；若测试失败先修复。
2. 全量审查候选文件（包含测试和工作流），执行专业凭据扫描；从已脱敏文件初始化独立 Git 历史，不继承原私有仓库的历史。
3. 在隔离测试环境验证登录、过期和撤销、密钥迁移、备份与回滚、限流、提醒及读写。使用独立的 OAuth App、D1 和模拟凭据；不要复制生产借阅数据。确认公开仓库权限、外部 PR 与预览构建设置。
4. 保存生产 Worker 当前版本标识、现有构建配置、D1 安全备份；核对原 DB binding 和现有 Secrets 的配置状态（不读取或输出明文）。在原 Worker 增加独立 AI_ENCRYPTION_SECRET，保留原 GITHUB_SESSION_SECRET，确认 GITHUB_OAUTH_ORIGIN 已正确配置。
5. 确认构建根目录为 cloud 时，拟用构建命令 `node render-config.mjs && node --test *.test.mjs`，部署命令 `npx --yes wrangler@4.167.0 deploy --config=wrangler.production.jsonc`；三项 BORROW_* 只存在受信任的构建环境。实际 Cloudflare 构建配置和权限必须在后台核对，不能假定已经配置。
6. 仅切换原 Worker 的仓库连接，不新建生产 D1，不运行初始化脚本，不改原域名或定时任务。先验证重新登录、原借阅与聊天记录、旧 AI 密文读取、原通知配置。稳定观察期间暂不点击“迁移旧 AI 密钥”、不保存新的网页 API Key、不轮换会话签名根，避免产生旧程序无法读取的新密文。
7. 若出现异常，在未生成新密文前恢复原 Worker 版本与仓库连接，不恢复或覆盖整库；注意旧程序不支持服务端会话撤销，因此若回滚涉及疑似被盗会话，应先限制访问并制定签名根与旧 AI 密文的兼容处置方案。稳定确认后再迁移旧 AI 密钥，核对剩余为 0 及模型连接，再考虑关闭备用管理密钥或轮换签名根。迁移后的回滚必须使用能读新密文的兼容版本；不得通过覆盖生产全库丢失迁移后新增的记录。

上述步骤是发布检查点，必须结合部署者的实际环境验证。

## 独立运行时检查
运行 `bash cloud/integration/run-local.sh`（Node.js 22、Bash、curl、可下载固定版本 Wrangler 的网络环境）。脚本复制代码到临时目录，清空子进程环境和 HOME，使用虚构 D1 标识及模拟密钥，执行 Wrangler dry-run、仅本地 SQL 初始化、workerd HTTP 集成测试并清理临时数据。不调用真实 GitHub OAuth、AI、微信或邮件服务，不部署远程 Worker。实际 Cloudflare 帐号、OAuth 回调和生产部署权限仍需现场验证。
