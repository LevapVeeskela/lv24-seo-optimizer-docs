---
title: 发行与更新
description: 已验证的引擎 0.18.2 发布、桌面版 0.10.0、安全升级及历史发布说明。
---

# 发行与更新

## 已验证的发布状态（2026-12-17）

引擎 **0.18.2** 已在 [PyPI](https://pypi.org/project/lv24-seo/0.18.2/)、[npm](https://www.npmjs.com/package/@lv24/seo/v/0.18.2) 和 MCP Registry 发布。制品已与标签 `v0.18.2`（`025c2e98b`）的[发布工作流](https://github.com/LevapVeeskela/lv24-seo-optimizer/actions/runs/49923105752)核对。参见 [GitHub Release](https://github.com/LevapVeeskela/lv24-seo-optimizer/releases/tag/v0.18.2)。桌面版 **0.10.0** 已在 [GitHub Releases](https://github.com/LevapVeeskela/lv24-seo-optimizer-desktop/releases/tag/v0.10.0) 发布，内置引擎 **0.18.0**；发布资源集合、`latest.json` 与 `SHA256SUMS.txt` 清单均已核对（标签 `v0.10.0`，`e59372955`）。

- [引擎发布说明](https://github.com/LevapVeeskela/lv24-seo-optimizer/blob/v0.18.2/docs/releases/0.18.2.md) · [桌面版发布说明](https://github.com/LevapVeeskela/lv24-seo-optimizer-desktop/blob/20bf3de19a8682d0285d0c3c0bceea58b785c24b/docs/releases/0.10.0.md)
- SQLite schema 17 与 20 个 MCP 工具契约保持不变；升级前请停止旧写入进程并验证备份，不要降级已迁移的数据库。
- 引擎 0.18.2 加强隔离 Chromium 回放：显式仅 CPU 启动参数（`--disable-gpu`、`--disable-gpu-compositing`）、严格的精确设备清单检查以及规范化回放响应/帧校验；schema 17 和 20 个 MCP 工具保持不变。
- Desktop 0.10.0 内置引擎 0.18.0（非 0.18.2），新增基于证据的诊断、受限主题与内容衰退分析、离线回归检查、带显式恢复的受管抓取任务以及可选的云模型审查。
- Desktop 应用内更新支持 Windows NSIS、macOS .app 和 Linux AppImage；DEB、RPM 和 portable ZIP 为手动更新。操作系统安装包仍未签名或仅 ad-hoc 签名；updater 签名独立。

## 历史发布快照（2026-11-18）

下表记录 2026-11-18 教程快照的历史版本：

| 产品 | 版本 | 发布日期 | 说明 |
|---|---|---|---|
| 引擎 | `lv24-seo 0.15.2` | 2026-11-18 | `auth status` 为每个数据源增加 `access`（`service_account`、`token`、`oauth`、`none`），与可选 OAuth 分开；25 个 CLI 命令、12 个 MCP 工具和模式 v5 |
| 桌面 | `0.9.8` | 2026-11-18 | Connected 徽章使用引擎数据访问摘要；保存的令牌和 GSC 服务账号显示 Connected，OAuth 仍为可选；引擎 0.15.2 和 `MIN_ENGINE_VERSION` 0.15.2 |

桌面版本与引擎版本相互独立，但桌面固定精确引擎，并拒绝低于最低版本的引擎。`0.9.8` 捆绑 `0.15.2` 并要求至少 `0.15.2`，因此已安装的 `0.15.1` 引擎会被报告为不兼容。`0.9.7` 是上一个版本；`0.9.8` 使用数据访问摘要完成 Connected 徽章修复。OAuth 令牌由引擎存入系统钥匙串；桌面从不接收或渲染。Indexing automation 卡片为只读：渲染 `indexing status`、`indexing history` 和 `schedule status`，没有写入、确认或 `--allow-write` 控件。

## 引擎 0.15.2

2026-11-18 发布。补丁版本：`auth status` 现在说明每个数据源实际如何认证数据访问，因此保存的
令牌或服务账号不会仅因未配置 OAuth 应用而被误判为“未连接”。CLI 仍为 25 个顶层命令，MCP 仍为
12 个工具，SQLite 模式仍为 v5。

### 按数据源的数据访问状态

变更：

- **`auth status --json` 中的 `access`。** 每个数据源（`gsc`、`yandex`、`metrika`、`bing`、`crux`、`psi`）获得带 `mode` 和 `ready` 的 `access` 对象。
- **模式。** `service_account` 表示配置了 GSC `service_account_file`；`token` 表示保存了 Webmaster/Metrika/Bing/CrUX/PSI 静态令牌或 API 密钥；`oauth` 表示保存了 OAuth refresh token；`none` 表示没有数据访问凭据。
- **与 OAuth 分开。** `access` 描述数据访问，`oauth` 描述可选 OAuth 应用是否可用。现有 `providers`、`present`、`missing` 和 `oauth` 字段不变。
- **无值。** `auth status` 只报告模式和存在性，从不报告密钥；不调用数据源。

本版本记录的验证：

| 检查 | 结果 |
|---|---|
| PyPI / npm / MCP Registry | `lv24-seo 0.15.2` 已发布；GitHub Release 为 Latest |
| 发布工作流 | 运行 `44403810604` |
| 本地门禁 | `ruff check`、`ruff format --check`、`mypy src`、registry `--check` 和完整离线 `pytest -q` 通过 |
| 测试 | 每种模式、GSC 服务账号优先级、Metrika 共享 Yandex refresh token，以及空服务账号路径 |

0.15.2 的已知限制：

- `access` 报告配置/存在性，而不是实时数据源调用；过期或撤销的令牌仍会在下次读取时发现。
- 语法有效但未注册的 OAuth client id 无法在本地检测。

## 引擎 0.15.1

2026-11-18 发布。补丁版本：从文档复制的 client id 在构建同意 URL 之前被拒绝，而不是打开返回
HTTP 400 的数据源页面。CLI 仍为 25 个顶层命令，MCP 仍为 12 个工具，SQLite 模式仍为 v5。

### OAuth 占位 client id

变更：

- **文档示例被拒绝。** 占位列表包括 `0123456789abcdef0123456789abcdef`（Yandex）、`1234567890-abc.apps.googleusercontent.com`（Google）以及 `your-google-client-id` / `your-yandex-client-id`。它们在构建同意 URL 之前返回 `CONFIG_INVALID`，并给出注册链接和确切的配置键。
- **连接器内检查。** `yandex_oauth.authorization_url()` 自己检查该值，而不只是 CLI 包装层，因此所有调用方都受到保护。真实 client id 不受影响。
- **就绪状态一致。** `auth status` 和 `doctor` 已把占位符报告为 `oauth_client_missing`。
- **桌面保护。** 桌面 `0.9.5` 在就绪状态为 `oauth_client_missing`、`oauth_client_secret_missing` 或 `oauth_redirect_invalid` 时禁用 **Connect**，并在第一次 **Open** 进行中忽略第二次点击，因此错误配置不会打开重复的同意标签页。
- **未改变。** 没有新的依赖、数据源调用或写入门控变更。令牌/刷新流程和真实 client id 不变。

本版本记录的验证：

| 检查 | 结果 |
|---|---|
| PyPI / npm / MCP Registry | `lv24-seo 0.15.1` 已发布；GitHub Release 为 Latest |
| 发布工作流 | 运行 `44385097574` |
| 本地门禁 | `ruff check`、`ruff format --check`、`mypy src`、registry `--check` 和完整离线 `pytest -q` 通过 |
| 测试 | 文档占位符、`authorization_url()` 检查和未改变的真实 client-id 路径；完整离线测试集通过 |

0.15.1 的已知限制：

- 语法有效但未注册的 32 位十六进制 Yandex client id 无法在本地检测；数据源仍会返回 400。请注册应用并使用其 ClientID。
- `oauth_client_secret_missing` 仍需要 `auth set --provider yandex_oauth_secret --stdin`（或 Google 等价命令）才能让 Connect 工作。

## 引擎 0.15.0

2026-11-18 发布。抓取器新增四个规则包，补齐 `siteaudit-mcp` 审查中发现的审计缺口。没有新依赖、
数据源调用或写入门控变更。

### 四个抓取规则包

- **`security-headers`（medium）。** 对状态 200 的 HTML 页面检查 HSTS（HTTPS 上 `max-age` 至少 180 天）、CSP（缺失或含 `unsafe-inline`/`unsafe-eval`）、X-Frame-Options（除非 CSP 声明 `frame-ancestors`）、X-Content-Type-Options（`nosniff`）、Referrer-Policy（非 `unsafe-url`）、Permissions-Policy，以及每个 `Set-Cookie` 的 cookie 标志：HTTPS 上的 `Secure`、`HttpOnly`、`SameSite=None` 且无 `Secure`。cookie 值绝不进入发现。
- **`tls-certificate`（high）。** Fetcher 在 `PageData.tls` 中记录协议、加密套件、证书到期、签发者、subject 和 SAN。规则报告不可读证书为 `unknown`、到期（已过期、14 天内、30 天内）、TLS 1.0/1.1、SAN/CN 主机名不匹配（支持单层通配符）以及 RC4/3DES/NULL/EXPORT 套件。到期时间使用页面 `fetched_at`，因此结果确定。
- **`schema-required`（medium）。** 检查 Product、Offer、BreadcrumbList、FAQPage（含嵌套 Question name/acceptedAnswer）、Recipe、JobPosting、VideoObject、LocalBusiness、Course 和 SoftwareApplication 的必需属性。展开 `@graph` 容器和 `@type` 列表；空值视为缺失；每页发现数量有上限。不与 `jsonld-required`、`jsonld-event` 或 `jsonld-organization` 重叠。
- **`a11y-basics`（medium）。** 输入缺少 label、`aria-label`、`aria-labelledby` 或 `title`；按钮缺少可见文本或可访问名称；链接缺少文本、可访问名称或图片 alt；缺少 `<main>` 或跳过链接；标题层级跳跃大于一。

`FetchResult`/`PageData` 现在携带 `tls`、`set_cookie`（每个值）和 `fetched_at`；`PageData` 还携带 `link_details`、`inputs`、`buttons`、`headings`、`has_main` 和 `has_skip_link`。规则集从 30 增至 **34**，发现仍自动。

本版本记录的验证：

| 检查 | 结果 |
|---|---|
| PyPI / npm / MCP Registry | `lv24-seo 0.15.0` 已发布 |
| 发布工作流 | 运行 `44383306623` |
| 本地门禁 | `ruff check`、`ruff format --check`、`mypy src`、registry `--check` 和完整离线 `pytest -q` 通过 |
| 测试 | 每个规则的正向/负向/边界、畸形输入、JSON-safe details 和发现测试；TLS 与 Set-Cookie 的 fetcher 测试 |

0.15.0 的已知限制：

- `security-headers` 只检查存在性和少数弱值，不检查完整 CSP 策略质量。
- `tls-certificate` 需要 fetcher 捕获的 TLS 事实；没有这些事实的页面为 `unknown`，而不是静默通过。
- `schema-required` 只检查列出的类型；嵌套 `Product.offers` 不作为独立项。
- `a11y-basics` 是启发式子集，不是 WCAG 符合性审计；重复 href 保留第一个锚点的可访问名称数据。

## 引擎 0.14.1

2026-11-18 发布。补丁版本：Windows 任务计划程序任务不再在登录会话中打开控制台窗口。CLI 仍为
25 个顶层命令，MCP 仍为 12 个工具，SQLite 模式仍为 v5。

### 隐藏的 Windows 计划任务

变更：

- **生成的 WScript 启动器。** `schedule install --target windows` 现在写入 `<name>.xml` 和 `<name>.vbs` 到 `~/.config/lv24-seo/schedule/`，并注册 `C:\Windows\System32\wscript.exe //B //Nologo "<name>.vbs"`。启动器以带 BOM 的 UTF-16 写入，让 Windows Script Host 能读取非 ASCII 路径。
- **隐藏运行与退出码。** 启动器通过 `WScript.Shell.Run(command, 0, True)` 运行真实命令：不创建窗口，引擎仍获得任务工作目录，进程会被等待。`WScript.Quit code` 把引擎退出码传给任务计划程序。
- **三个状态产物。** `schedule status --target windows` 列出已注册的 `task`、`xml` 和 `vbs` 启动器。缺失或变更的启动器会让任务显示 `outdated`（任务未注册时为 `partial`）；`schedule uninstall` 会连同 XML 和 task 一起删除启动器。cron 和 systemd 不变。
- **一次性重装。** 由引擎 `0.14.0` 或更早版本安装的任务会保留控制台动作，直到重新安装一次：`lv24-seo schedule install --kind indexing --target windows --allow-write`。在此之前 `schedule status` 显示 `outdated`。
- **未改变。** 没有新的必需依赖、数据源调用，也没有写入门控或写入密钥变更。MCP、模式和 CLI 数量不变。

本版本记录的验证：

| 检查 | 结果 |
|---|---|
| PyPI / npm / MCP Registry | `lv24-seo 0.14.1` 已发布 |
| GitHub Release | `v0.14.1`；发布工作流运行 `44330203996` |
| 本地门禁 | 发布提交上 `ruff check`、`ruff format --check`、`mypy src`、registry `--check` 和完整离线 `pytest -q` 通过 |
| 计划任务测试 | 生成的启动器（隐藏 `Run`、等待退出码、路径引号）、XML 动作、三个状态产物、两个文件的 install/uninstall、命令和周期变更场景 |
| Windows 主机 | 任务已重新安装并在 Windows 11 上运行，没有控制台窗口 |

0.14.1 的已知限制：

- 启动器依赖 Windows Script Host（`wscript.exe`），受支持的 Windows 版本均自带。它是生成文件；请重新安装计划，而不是编辑它。
- 由旧引擎安装的任务会显示为 `outdated`，需要重新安装一次。
- 任务计划程序的 “Last Run Result” 现在反映引擎退出码；数据源层失败仍记录在 `indexing history`，而不是任务结果。

## 引擎 0.14.0

2026-11-18 发布。OAuth 失败现在可以自诊断：`auth status` 和 `doctor` 能准确指出缺少的前置条件，
而不是返回通用错误。CLI 仍为 25 个顶层命令（18 个命令组 + 7 个命令），MCP 仍为 12 个工具，
SQLite 模式仍为 v5。

### OAuth 就绪诊断

变更：

- **`auth status --json`。** 为 `gsc`、`yandex` 和 `metrika` 增加 `oauth` 对象。每项包含 `state`、`detail`、`client_id_present`、`client_secret_present`、`access_token_present`、`refresh_token_present`、`expires_at`、`scopes_recorded`、`next_action` 和 `limitations`。现有 `providers`/`present`/`missing` 字段不变。
- **`doctor --json`。** 增加 `gsc_oauth`、`yandex_oauth` 和 `metrika_oauth` 检查，包含 `id`、`ok`、`detail`、`code` 和 `next_action`。缺少应用是带注册链接的警告，不会崩溃。检查为非致命：`healthy` 和退出码仍只取决于现有致命检查。未配置的数据源标记为可选。
- **稳定状态。** 检查为离线：只读配置和密钥存储，不访问数据源。
- **优先级。** redirect、client id、client secret、token、scope，最先显示需要修复的那一项。
- **记录作用域。** `gsc_token_scopes`、`yandex_token_scopes` 和 `yandex_metrika_token_scopes` 以空格分隔保存授予的作用域，并加入 `OAUTH_SECRET_NAMES`；公开的 `SECRET_NAMES` 元组保持稳定。登录和刷新记录数据源返回的列表（响应省略时记录请求的列表）；`auth logout` 删除它。
- **未改变。** 没有新的必需依赖，就绪检查不调用数据源，现有令牌/密钥名称和 login/logout 行为不变。

八个稳定代码：

| 代码 | 含义 | 修复 |
|---|---|---|
| `oauth_client_missing` | `[auth.<provider>].client_id` 为空或为文档化占位符 | 注册应用并设置 client id（Google Desktop app 或 Yandex OAuth 应用） |
| `oauth_client_secret_missing` | 已设置 client id，但缺少 client secret | `auth set --provider gsc_oauth_secret\|yandex_oauth_secret --stdin` |
| `oauth_token_missing` | client id 和 secret 已设置，但没有 access/refresh token | `auth login --provider gsc\|yandex\|metrika` |
| `oauth_token_expired` | 存储的到期时间已过；会说明是否可刷新 | 运行任意读取命令；没有 refresh token 时重新登录 |
| `oauth_scope_missing` | 记录的 token 作用域不包含配置的作用域 | 重新登录并授予作用域，或从 `[auth.*].scopes` 移除 |
| `oauth_scope_unknown` | 未记录作用域（作用域记录之前保存的授权）；是警告，不是误判通过 | 执行一次登录或刷新以记录作用域 |
| `oauth_redirect_invalid` | Google redirect 不是回环，或 Yandex 不是 `verification_code` | 清除 `[auth.*].redirect_uri` 或设置有效值 |
| `oauth_ready` | client id、secret、token、作用域和 redirect 全部就绪 | 无需操作 |

本版本记录的验证：

| 检查 | 结果 |
|---|---|
| PyPI / npm / MCP Registry | `lv24-seo 0.14.0` 已发布 |
| GitHub Release | `v0.14.0`；发布工作流运行 `44203408208` |
| 本地门禁 | 发布提交上 `ruff check`、`ruff format --check`、`mypy src`、registry `--check` 和完整离线 `pytest -q` 通过 |
| 测试 | `tests/unit/test_oauth_status.py` 覆盖三个数据源的全部状态、作用域 round-trip/delete、redirect 矩阵、`auth status` 向后兼容、`doctor` 代码以及“输出/repr/日志中无令牌”规则 |
| 数据源调用 | 无：就绪检查为离线 |

0.14.0 的已知限制：

- redirect 在 token 状态之前检查，因此错误的 redirect 必须先修复，之后才会显示登录建议。
- `oauth_scope_unknown` 是警告：在作用域记录之前创建的 token 无法证明其权限。
- 未配置的数据源在 `doctor` 中仍显示为 `ok:false` 的 OAuth 检查，并带“optional”说明；它不改变 `healthy` 或退出码。
- 在注册真实的 Google Desktop client 和 Yandex OAuth 应用之前，实时 OAuth 同意仍未验证。

## 引擎 0.13.1

2026-11-18 发布。同一天两个版本加入 Google Search Console、Yandex Webmaster 和 Yandex Metrika 的
OAuth 连接器，随后加入桌面 Connect 卡片所需的 Yandex URL-only 模式。CLI 仍为 25 个顶层命令
（18 个命令组 + 7 个命令），MCP 仍为 12 个工具，SQLite 模式仍为 v5。

### 0.13.0 - Google 与 Yandex 的 OAuth 连接器

变更：

- **Google Search Console。** `auth login --provider gsc [--no-browser] [--port N] [--code CODE] [--json]` 使用 Google Cloud **Desktop app** 客户端、`127.0.0.1:<port>/callback` 回环回调、S256 PKCE 和随机 `state`；`access_type=offline` 与 `prompt=consent` 获取 refresh token。访问令牌、刷新令牌和到期时间存入系统钥匙串；client secret 通过 `auth set --provider gsc_oauth_secret --stdin` 设置一次。`OAuthTokenProvider` 在锁内于到期前 60 秒刷新，并在每次调用时读取存储，因此运行中的 MCP 进程能看到 CLI 登录。`--no-browser` 把 URL 打印到 stderr，让 stdout 保持单个 JSON 文档；`--code` 复用已保存的 PKCE verifier，并需要 `--port` 或 `[auth.gsc].redirect_uri` 精确重复 redirect。优先级为 OAuth 授权、服务账号文件、静态 `gsc_token`；`doctor` 能识别 OAuth 授权。
- **Yandex Webmaster 与 Metrika。** `auth login --provider yandex|metrika [--no-browser] [--code CODE] [--json]` 使用一个可携带 `webmaster:hostinfo` 和 `metrika:read` 的 Yandex OAuth 应用，并为两个引擎保留独立令牌槽，便于分别撤销。API-access 应用使用 `https://oauth.yandex.ru/verification_code` redirect：用户批准访问，Yandex 显示短代码，CLI 交换它；这在桌面、SSH 和没有回环服务器的 VPS 上都可用。交换使用 form-encoded，刷新使用 `grant_type=refresh_token`，刷新失败映射为 `AUTH_INVALID` 并给出确切的 `auth login` 命令。`auth logout --provider yandex|metrika` 删除对应的 OAuth 令牌。
- **配置与密钥。** `[auth.gsc]` 和 `[auth.yandex]` 保存 `client_id`、`scopes` 和 `redirect_uri`；`LV24_SEO_GSC_CLIENT_ID`、`LV24_SEO_GSC_REDIRECT_URI`、`LV24_SEO_YANDEX_CLIENT_ID` 和 `LV24_SEO_YANDEX_REDIRECT_URI` 可覆盖。client secret 绝不进入配置：`OAUTH_SECRET_NAMES` 保持公开 `SECRET_NAMES` 元组稳定，`auth set --provider gsc_oauth_secret|yandex_oauth_secret --stdin` 保存配套密钥。`auth login` 文本输出显示 `OAuth login for ...`、作用域和到期时间；JSON 不含令牌。
- **未改变。** 没有新的必需依赖（使用现有 `httpx` 客户端和系统钥匙串），CLI 数量、MCP、模式或配置版本均未改变。Bing Webmaster、IndexNow、CrUX 和 PSI 仍使用密钥，因为这些数据源没有 OAuth；服务账号、静态令牌和 API 密钥路径继续工作。

本版本记录的验证：

| 检查 | 结果 |
|---|---|
| PyPI / npm / MCP Registry | `lv24-seo 0.13.0` 已发布 |
| 发布工作流 | 运行 `44194701424` 通过 |
| 本地门禁 | 发布提交上 `ruff check`、`ruff format --check`、`mypy src`、registry `--check` 和完整离线 `pytest -q` 均通过 |
| OAuth 测试集 | 34 个 Google OAuth 测试和 32 个 Yandex OAuth 测试：PKCE/state/URL、真实 `127.0.0.1` 回环回调、通过 `httpx.MockTransport` 的代码交换与刷新、到期边界、store/delete、来源优先级、CLI `--code`/`--no-browser`、缺失密钥、错误映射和无令牌信封/repr |
| 实时同意 | 未执行：发布时没有注册 Google Cloud Desktop client 或 Yandex OAuth 应用 |

0.13.0 的已知限制：

- Google OAuth 应用处于 **Testing** 时，refresh token 在 7 天后过期；无人值守 GSC 自动化应继续使用服务账号。公开应用需要 Google 验证敏感作用域 `webmasters.readonly`。
- Yandex `verification_code` 流程无法在分开的 `--no-browser` 和 `--code` 命令之间验证 `state`；代码只有 10 分钟有效，且仍需要 client secret。推荐使用单条交互命令。
- 长时间运行的 MCP 进程会缓存数据源客户端；进程内过期的令牌会在下一次构建客户端时刷新。
- Bing、IndexNow、CrUX 和 PSI 按设计没有 OAuth 连接器。
- 发布时未验证实时同意；注册步骤见 Google 和 Yandex OAuth 指南。

### 0.13.1 - Yandex 连接器的 URL-only 模式

变更：

- `auth login --provider yandex|metrika --url-only --json` 返回 `{provider, flow, authorization_url, scopes, target}`，不打开浏览器、不向 stderr 打印、不交换代码、不写令牌。桌面显示 URL，用户批准访问，第二次带 `--code <code>` 的调用完成授权。
- `--url-only` 仅适用于 Yandex；`--provider gsc` 保留回环流程。交互流程和 `--code` 未改变。
- 占位 client id（例如 `your-client-id`）会被拒绝并给出设置操作，而不是启动注定失败的授权。

本版本记录的验证：

| 检查 | 结果 |
|---|---|
| PyPI / npm / MCP Registry | `lv24-seo 0.13.1` 已发布 |
| 发布工作流 | 运行 `44195481192` 通过 |
| 单元测试 | `login_yandex(..., url_only=True)` 返回授权 URL 且不保存令牌 |
| 本地门禁 | `ruff check`、`ruff format --check`、`mypy src`、registry `--check` 和完整 `pytest -q` 通过 |
| 实时同意 | 仍在等待注册的 Yandex OAuth 应用/client ID |

0.13.1 的已知限制：

- `--url-only` 不会在分开的 URL 和代码步骤之间验证 `state`；验证代码很短命，且仍需要 client secret。
- 在配置真实的 Google Cloud Desktop client 和 Yandex OAuth 应用之前，实时同意仍未验证。
- 相对 0.13.0 没有 API、CLI 数量、MCP、模式或配置变更。

## 桌面 0.9.8

2026-11-18 发布。完成 Connected 徽章修复，并与 `0.9.7` 捆绑相同的 `lv24-seo 0.15.2`、
`MIN_ENGINE_VERSION` `0.15.2` 和契约。`0.9.7` 是上一个版本。

变更：

- **Connected 使用数据访问状态。** `0.9.7` 捆绑了引擎 `0.15.2`，但前端仍从 OAuth refresh token 推导 Connected/Not connected。`0.9.8` 读取 `auth status --json` 的 `access` 摘要，因此保存的 Yandex/Metrika 令牌、GSC 服务账号以及 Bing/CrUX/PSI 密钥都显示为 **Connected**。
- **OAuth 分开。** 当数据源无需 OAuth 应用即可工作时，OAuth 徽章显示 **“OAuth not configured (optional)”**；在配置真实 OAuth 客户端前 Connect 保持禁用。
- **后备。** 没有 `access` 的旧引擎保留之前的 OAuth 后备逻辑。
- **引擎未变。** Sidecar 与 `0.9.7` 是同一个 `lv24-seo 0.15.2` 构建；四个抓取规则包、Indexing automation 卡片、隐藏的 Windows 计划任务启动器和两阶段写入门控不变。

本版本记录的验证：

| 检查 | 结果 |
|---|---|
| GitHub Release | [`v0.9.8`](https://github.com/LevapVeeskela/lv24-seo-optimizer-desktop/releases/tag/v0.9.8)；18 个资产 |
| 发布工作流 | 运行 `44412281938` 通过 |
| 本地门禁 | 发布提交上 `npm run typecheck`、`npm test`、`npm run build`、`npm run contract:check`、`cargo fmt --check`、`cargo clippy --all-targets -- -D warnings` 和 `cargo test` 通过 |
| 测试 | 808 个 Vitest 测试和完整 Rust 测试集 |
| 契约与固定 | 引擎 `0.15.2`；Windows x64 SHA-256 `e72d38efc11fb6613a0fa557ade373f6eb5b59059fe49455095924b448d47a18`，14,608,556 字节 |

0.9.8 的已知限制：

- `access` 报告配置/存在性，而不是实时数据源调用；过期或撤销的令牌仍会在下次读取时发现。
- 语法有效但未注册的 OAuth client id 无法在本地检测。
- OAuth 仍为可选，自动刷新仍需要真实注册的应用。

## 桌面 0.9.7

2026-11-18 发布。捆绑 `lv24-seo 0.15.2` 并把 `MIN_ENGINE_VERSION` 提升到 `0.15.2`。引擎新增
`access` 摘要，Connected 徽章本应使用它，但前端补丁缺失：保存的 Yandex/Metrika 令牌和 GSC
服务账号仍显示为“Not connected”。`0.9.8` 完成该修复。`0.9.6` 是上一个版本。

验证：18 个资产，契约与 `0.15.2` 一致，Windows sidecar 固定已校验。要获得徽章修复，建议使用
`0.9.8`。

## 桌面 0.9.6

2026-11-18 发布。保持捆绑的 `lv24-seo 0.15.1`、`MIN_ENGINE_VERSION` `0.15.1`、契约和四个抓取
规则包不变。`0.9.5` 是上一个版本。

变更：

- **已有令牌时 OAuth 标记为可选。** 如果数据源已有保存的令牌或服务账号，只缺可选的 OAuth 应用，Connect 卡片显示 **“OAuth not configured (optional)”**，而不是 “Not ready” 徽章，并说明保存的令牌/服务账号已在使用，OAuth 仅用于自动刷新令牌。
- **Connect 保持禁用。** 在配置真实 OAuth 客户端之前按钮不可用，因此文档示例 client id 无法打开同意标签页。
- **引擎未变。** Sidecar 与 `0.9.5` 是同一个 `lv24-seo 0.15.1` 构建；四个抓取规则包、Indexing automation 卡片、隐藏的 Windows 计划任务启动器和两阶段写入门控不变。

本版本记录的验证：

| 检查 | 结果 |
|---|---|
| GitHub Release | [`v0.9.6`](https://github.com/LevapVeeskela/lv24-seo-optimizer-desktop/releases/tag/v0.9.6)；18 个资产 |
| 发布工作流 | 运行 `44397172779` 通过 |
| 本地门禁 | 发布提交上 `npm run typecheck`、`npm test`、`npm run build`、`npm run contract:check`、`cargo fmt --check`、`cargo clippy --all-targets -- -D warnings` 和 `cargo test` 通过 |
| 测试 | 806 个 Vitest 测试和完整 Rust 测试集 |
| 契约 | 引擎 `0.15.1` |

0.9.6 的已知限制：

- OAuth 仍为可选；若要用自动刷新代替保存的令牌或服务账号，仍需要真实的 Google Desktop client 或 Yandex OAuth 应用。
- 语法有效但未注册的 OAuth client id 无法在本地检测；数据源仍会返回 400。

## 桌面 0.9.5

2026-11-18 发布。捆绑 `lv24-seo 0.15.1` 并把 `MIN_ENGINE_VERSION` 提升到 `0.15.1`，因此已安装的
`0.15.0` 引擎会被报告为不兼容。`0.9.4` 是上一个版本。

变更：

- **四个抓取规则包。** 捆绑引擎新增 `security-headers`、`tls-certificate`、`schema-required` 和 `a11y-basics`；规则集从 30 增至 34。报告和 Diagnostics 屏幕无需 UI 改动即可显示新的 issue ID。
- **占位 client id。** 文档示例 `0123456789abcdef0123456789abcdef`、`1234567890-abc.apps.googleusercontent.com` 和 `your-*-client-id` 在构建同意 URL 之前返回 `CONFIG_INVALID`。
- **Connect 保护。** Connect 卡片在就绪状态为 `oauth_client_missing`、`oauth_client_secret_missing` 或 `oauth_redirect_invalid` 时禁用 **Connect**，并在第一次 **Open** 进行中忽略第二次点击，因此错误配置不会打开重复的同意标签页。
- **引擎与契约。** Sidecar 为 `lv24-seo 0.15.1`；契约从 `0.15.1` 重新生成。Windows x64 固定为 `cd70636a…1922`（14,607,761 字节）；Linux 和 macOS 为 `null`，由 rebuild-aware 报告覆盖。
- **未改变。** 只读 Indexing automation 卡片、Connect 就绪状态、隐藏的 Windows 计划任务启动器、两阶段写入门控、12 个 MCP 工具和 SQLite 模式 v5。

本版本记录的验证：

| 检查 | 结果 |
|---|---|
| GitHub Release | [`v0.9.5`](https://github.com/LevapVeeskela/lv24-seo-optimizer-desktop/releases/tag/v0.9.5)；18 个资产 |
| 发布工作流 | 运行 `44388939536` 通过 |
| 本地门禁 | 发布提交上 `npm run typecheck`、`npm test`、`npm run build`、`npm run contract:check`、`cargo fmt --check`、`cargo clippy --all-targets -- -D warnings` 和 `cargo test` 通过 |
| 测试 | 完整 Vitest 和 Rust 测试集通过 |
| 契约与固定 | 引擎 `0.15.1`；Windows x64 SHA-256 `cd70636a4f490c3ab592fb3b16ac2456d9cf9e57f08c676e05b84110ff361922`，14,607,761 字节 |

0.9.5 的已知限制：

- 新规则是启发式，不是完整的安全或 WCAG 符合性审计；确切边界见引擎说明。
- 由 `0.9.3` 或更早版本创建的现有计划任务仍需要重新安装一次以使用隐藏启动器。
- 低于 `0.15.1` 的引擎会被报告为不兼容。

## 桌面 0.9.4

2026-11-18 发布。捆绑 `lv24-seo 0.14.1` 并把 `MIN_ENGINE_VERSION` 提升到 `0.14.1`，因此已安装的
`0.14.0` 引擎会被报告为不兼容。Indexing automation 和 Connect 卡片不变；04:00 的索引任务不再打开
控制台窗口。

变更：

- **隐藏的 Windows 计划任务。** 从桌面安装的任务（`schedule install --kind indexing --target windows --allow-write`）现在通过 `wscript.exe //B //Nologo` 注册生成的 `<name>.vbs` 启动器；启动器隐藏运行引擎、等待并转发退出码。`schedule status` 列出 task、XML 和启动器；`schedule uninstall` 删除两个文件。
- **一次性重装。** 由桌面 `0.9.3` 或更早版本安装的任务会保留控制台动作，直到重新安装一次；桌面通过引擎状态把任务显示为 outdated。
- **引擎与契约。** 捆绑的 onedir sidecar 为 `lv24-seo 0.14.1`；契约（`config.schema.json`、CLI 夹具）从 `0.14.1` 重新生成。Windows x64 审核固定为 `2bdf0077…0503`（14,582,464 字节）；Linux 和 macOS 固定仍为 `null`，由 rebuild-aware CI 报告覆盖。
- **未改变。** 只读 Indexing automation 卡片、Connect 就绪状态、两阶段写入门控、12 个 MCP 工具和 SQLite 模式 v5。

本版本记录的验证：

| 检查 | 结果 |
|---|---|
| GitHub Release | [`v0.9.4`](https://github.com/LevapVeeskela/lv24-seo-optimizer-desktop/releases/tag/v0.9.4)；资产由手动 **Desktop build** 工作流以 `engine_version=0.14.1` 生成（请核对标签的 `latest.json` 和 `SHA256SUMS.txt`） |
| 发布工作流 | 运行 `44334023386` 通过 |
| 本地门禁 | 发布提交上 `npm run typecheck`、`npm test`、`npm run build`、`npm run contract:check`、`cargo fmt --check`、`cargo clippy --all-targets -- -D warnings` 和 `cargo test` 通过 |
| 测试 | 完整 Vitest 和 Rust 测试集通过 |
| 契约与固定 | 引擎 `0.14.1`；Windows x64 SHA-256 `2bdf0077887f3d0da29b9dce217ace6964d942469be5f3a03deaf336db3e0503`，14,582,464 字节 |

0.9.4 的已知限制：

- 现有 Windows 计划任务需要重新安装一次以替换控制台动作。
- 启动器依赖 Windows Script Host（`wscript.exe`），受支持的 Windows 版本均自带。
- Indexing 卡片仍为只读；安装或修改任务仍是单独的门控操作。
- 低于 `0.14.1` 的引擎会被报告为不兼容。

## 桌面 0.9.3

2026-11-18 发布。在 Connect 卡片中展示引擎的 OAuth 就绪报告，并保持捆绑的 `lv24-seo 0.14.0`、
`MIN_ENGINE_VERSION` `0.14.0`、契约和 Windows sidecar 固定不变。`0.9.2` 是上一个版本。

变更：

- **Connect 卡片中的就绪状态。** 对 Google Search Console、Yandex Webmaster 和 Metrika，卡片显示状态标签、引擎 `detail`、确切的 `next_action`、本地语言的有效期、是否记录了作用域以及限制。
- **状态色调。** 只有 `oauth_ready` 显示为成功。缺少 client id、缺少 client secret、需要登录、缺少作用域和 redirect 无效使用操作色调。令牌过期（带刷新提示）和作用域未知是警告，不是失败。
- **中性后备。** 缺少 `oauth` 对象、跳过数据源或未知状态时显示中性的“Readiness unavailable”提示，并给出引擎 `>= 0.14.0` 的提示；绝不显示为 Ready。现有连接行继续工作。
- **密钥。** 卡片只解析存在性布尔值和时戳；不读取、不存储、不渲染任何令牌或密钥值。
- **引擎未变。** Sidecar 与 `0.9.2` 是同一个 `lv24-seo 0.14.0` 构建；契约和 Windows x64 固定（`33d2611c…02d0`，14,580,661 字节）不变。

本版本记录的验证：

| 检查 | 结果 |
|---|---|
| GitHub Release | [`v0.9.3`](https://github.com/LevapVeeskela/lv24-seo-optimizer-desktop/releases/tag/v0.9.3)；18 个资产，`latest.json` 为 `0.9.3`，`SHA256SUMS.txt` 有 17 行 |
| 发布工作流 | 运行 `44209259452` 通过 |
| 本地门禁 | 发布提交上 `npm run typecheck`、`npm test`、`npm run build`、`npm run contract:check`、`cargo fmt --check`、`cargo clippy --all-targets -- -D warnings` 和 `cargo test` 通过 |
| 测试 | 804 个 Vitest 测试和 169 个 Rust 测试 |
| 契约与固定 | 引擎 `0.14.0`；Windows x64 SHA-256 `33d2611c0766c2b1160c80c35cfd51b86f6fbb7e26a9bb508aec0a32053b02d0`，14,580,661 字节 |

0.9.3 的已知限制：

- 卡片逐字显示引擎的英文 `detail`/`next_action`；只有标签、有效期和布局被本地化。
- 就绪状态证明本地前置条件一致，不代表数据源接受了同意。实时 OAuth 同意仍需要注册的 Google Desktop client 和 Yandex OAuth 应用。
- 低于 `0.14.0` 的引擎会被报告为不兼容。

## 桌面 0.9.2

2026-11-18 发布。Integrations 新增只读 **Indexing automation** 卡片，捆绑 `lv24-seo 0.14.0`，
并把 `MIN_ENGINE_VERSION` 提升到 `0.14.0`，因此已安装的 `0.13.x` 引擎会被报告为不兼容。没有新的
写入面。

变更：

- **Indexing automation 卡片。** Integrations 屏幕渲染 `indexing status`、`indexing history` 和 `schedule status`；没有写入、确认或 `--allow-write` 控件。
- **计划。** 显示 `Scheduled`/主机状态和文档化的 **Daily 04:00** 节奏（任务名 `lv24-seo-indexing`）。
- **按数据源。** Bing、Yandex、GSC 和 IndexNow 行，包含 `submitted`、`indexed`（仅 GSC）、`pending` 和配额：Bing 每日/每月剩余、Yandex 剩余、GSC/IndexNow 已用/上限。没有状态的数据源显示“No data yet”，绝不是零。
- **最近运行与历史。** 最新 `indexing history` 行，含状态、提交/检查数和最多五个 `error_items`（URL、代码、消息）；来自 `indexing history --limit 30` 的紧凑 7/30 天按日/数据源表格。
- **诚实性。** 每次渲染都包含 `data_age_days` 和 `limitations`；GSC `indexed_total` 聚合标记为已弃用，并与逐 URL 判定分开。Bing/Yandex/IndexNow 显示没有逐 URL 索引计数，而不是编造数字。
- **兼容性与桥接。** 如果引擎返回 `INVALID_COMMAND`，卡片显示“Indexing status needs engine >= 0.13.1”并隐藏表格。`indexing_status`（`provider`、`limit`、`live`）、`indexing_history`（`limit`）和 `schedule_status`（`kind`、`target`）进入白名单；Rust 校验每个值，拒绝写入标志和跨命令参数，并使用 120 秒超时。`--live` 是唯一的数据源调用；缺少凭据会成为限制，而不是失败。
- **引擎与契约。** 捆绑的 onedir sidecar 为 `lv24-seo 0.14.0`；契约（`config.schema.json`、包括 `stats` 的 CLI 夹具）从 `0.14.0` 重新生成。Windows x64 审核固定记录构建出的 `0.14.0`（`33d2611c…02d0`，14,580,661 字节）；Linux 和 macOS 固定仍为 `null`，由 rebuild-aware CI 报告覆盖。

本版本记录的验证：

| 检查 | 结果 |
|---|---|
| GitHub Release | [`v0.9.2`](https://github.com/LevapVeeskela/lv24-seo-optimizer-desktop/releases/tag/v0.9.2)；资产由手动 **Desktop build** 工作流以 `engine_version=0.14.0` 生成（请核对标签的 `latest.json` 和 `SHA256SUMS.txt`） |
| 本地门禁 | 发布提交上 `npm run typecheck`、`npm test`、`npm run build`、`npm run contract:check`、`cargo fmt --check`、`cargo clippy --all-targets -- -D warnings` 和 `cargo test` 通过 |
| 测试 | 784 个 Vitest 测试和 169 个 Rust 测试 |
| 契约 | 与引擎 `0.14.0` 一致 |
| Sidecar 固定 | Windows x64 已按固定 SHA-256 校验（`33d2611c0766c2b1160c80c35cfd51b86f6fbb7e26a9bb508aec0a32053b02d0`，14,580,661 字节）；Linux 和 macOS 由 rebuild-aware 报告覆盖 |

0.9.2 的已知限制：

- 卡片只读：显示计划状态，但不能安装、编辑或运行任务。
- `--live` 刷新时读取 Bing 和 Yandex 配额；缺少凭据会显示为限制。
- Bing、Yandex 和 IndexNow 不提供逐 URL 索引计数；卡片显示无值并带 `no_per_url_index_count`，而不是编造数字。
- GSC `contents[].indexed` 聚合已弃用，可能为零。
- 低于 `0.14.0` 的引擎会被报告为不兼容。

## 桌面 0.9.1

2026-11-18 发布。Integrations 新增 OAuth Connect 卡片，捆绑 `lv24-seo 0.13.1`，并把 `MIN_ENGINE_VERSION` 提升到 `0.13.1`，因此已安装的 `0.12.x` 引擎会被报告为不兼容。没有新的写入面。

变更：

- **Connect 卡片。** Integrations 新增 **Connectors** 卡片，覆盖 Google Search Console、Yandex Webmaster 和 Yandex Metrika。令牌由引擎存入系统钥匙串；桌面从不接收、渲染或记录令牌。
- **Google Search Console。** **Connect** 运行 `auth login --provider gsc`。引擎打开系统浏览器，启动 `127.0.0.1` 回环回调和 S256 PKCE，并等待同意；卡片显示“在浏览器中完成登录”的提示，成功后刷新 `auth status`。缺少 client id 或 secret 时显示引擎的 `next_action` 和授权指南，而不是通用错误。
- **Yandex Webmaster 与 Metrika。** **Connect** 调用 `auth login --provider yandex|metrika --url-only`，显示授权 URL 和 **Open Yandex** 按钮。批准访问后，用户粘贴 `https://oauth.yandex.ru/verification_code` 页面上的代码并点击 **Finish**；交换后代码从状态中清除。两个引擎使用独立令牌槽。
- **状态与桥接。** 卡片读取 `auth status`（`gsc_oauth`、`yandex_oauth`、`metrika_oauth`），显示 `Connected`、`Not connected` 或 `Not checked`。client secret 通过 `auth set --provider gsc_oauth_secret|yandex_oauth_secret --stdin` 设置一次；UI 没有密钥输入框。`auth_login` 以 `provider`、`noBrowser`、`port`、`code` 和 `urlOnly` 进入白名单；Rust 在启动引擎前拒绝写入标志、跨数据源组合和非法端口/代码，`open_oauth_url` 只接受 `https://oauth.yandex.ru/authorize?...`。
- **引擎与契约。** 捆绑的 onedir sidecar 为 `lv24-seo 0.13.1`；契约（`config.schema.json`、包括 `stats` 的 CLI 夹具）从 `0.13.1` 重新生成。Windows x64 审核固定记录构建出的 `0.13.1` 可执行文件；Linux 和 macOS 固定仍为 `null`，由 rebuild-aware CI 校验报告覆盖。

本版本记录的验证：

| 检查 | 结果 |
|---|---|
| 已发布资产 | `v0.9.1` 上 18 个资产；`latest.json` 报告 `0.9.1`，`SHA256SUMS.txt` 有 17 行 |
| 发布工作流 | 运行 `44199591548` 通过 |
| 本地门禁 | 发布提交上 `npm run typecheck`、`npm test`、`npm run build`、`npm run contract:check`、`cargo fmt --check`、`cargo clippy --all-targets -- -D warnings` 和 `cargo test` 通过 |
| 测试 | 763 个 Vitest 测试和 167 个 Rust 测试 |
| 契约 | 与引擎 `0.13.1` 一致 |
| Sidecar 固定 | Windows x64 已按固定 SHA-256 校验（`0b02b8a0…`，14,567,729 字节）；Linux 和 macOS 由 rebuild-aware 报告覆盖 |

0.9.1 的已知限制：

- **实时 OAuth 同意尚未验证**：发布时没有注册 Google Cloud Desktop client 或 Yandex OAuth 应用。在配置真实 client id/secret 之前，卡片显示引擎的设置错误。
- Google OAuth 应用处于 **Testing** 时 refresh token 在 7 天后过期；无人值守 GSC 仍使用服务账号。公开应用需要 Google 验证 `webmasters.readonly`。
- Yandex `verification_code` 流程无法在分开的 URL-only 和代码步骤之间验证 `state`；代码很短命，且仍需要 client secret。
- Bing Webmaster、IndexNow、CrUX 和 PSI 仍使用密钥；卡片不为它们提供 OAuth。
- `MIN_ENGINE_VERSION` 为 `0.13.1`，因此 `0.12.x` 引擎被拒绝。卡片没有 `--allow-write`、确认令牌或数据源写入路径。
- 没有索引状态卡片：`indexing status|run|history` 仍仅限 CLI 和调度器。

## 引擎 0.12.2

2026-11-17 发布。同一天三个版本加入配额感知的索引自动化，并修复两个索引缺陷。CLI 现在有 25 个顶层命令（18 个命令组 + 7 个命令），MCP 接口仍为 12 个工具，SQLite 模式升到版本 5。

### 0.12.0 - 配额感知的索引自动化

变更：

- **`indexing` 命令组。** `indexing status [--provider all|bing|yandex|gsc|indexnow] [--limit 50] [--live] [--json]`、`indexing run [--provider ...] [--from-sitemap|--sitemap-url ABS|--url ABS ...] [--max-submit N] [--max-inspect N] [--force] [--allow-write] [--json]` 和 `indexing history [--limit 20] [--json]`。默认从项目 sitemap 读取队列（根加五个子文档，10,000 个 URL），并与显式 `--url` 合并；站外 URL 跳过，每个上限都会报告（`queue_cap`、`sitemap_truncated`、`sitemap_off_host`）。
- **优先级与幂等性。** 先处理从未提交的 URL，再处理 sitemap `lastmod` 晚于 `last_submitted_at` 的 URL，然后处理 `last_checked_at` 早于 `check_interval_days` 的 URL。`last_submitted_at` 晚于 `lastmod` 的 URL 会被跳过，除非使用 `--force`。不带 `--allow-write` 时只检查和规划；带上后引擎重新读取配额、重建计划、校验计划哈希、通过 `WriteGate` 生成并消费内部确认令牌，并为每个数据源写入一行 `indexing_runs`。
- **配额感知规划。** Bing 读取 `GetUrlSubmissionQuota`（每日/每月剩余；每批 500 个 URL；每月重置未公开）。Yandex 读取 `recrawl/quota` 的 `quota_remainder`，每个 URL 一个请求。GSC URL Inspection 受本地 `quota_usage` 计数器限制（默认每站每天 2,000），因为 Google 不暴露剩余量。IndexNow 有本地每日上限（默认 1,000）和每次 POST 10,000 个 URL 的边界。
- **诚实的索引计数。** 只有 GSC URL Inspection 提供逐 URL 判定（`PASS`/`Submitted and indexed` → `indexed`；`NEUTRAL`/`FAIL` → `not_indexed`；其他为 `unknown`）。GSC sitemap 的 `contents[].indexed` 聚合单独作为 `indexed_total` 报告，并始终标记 `gsc_indexed_count_deprecated`。Bing `GetUrlInfo` 只给 `http_status` 和 `last_crawled_at`，因此已抓取的 URL 是 `crawled`，不是 `indexed`（`bing_no_per_url_index_status`）。Yandex 和 IndexNow 没有逐 URL 状态；其 `indexed_total` 为 `null`，并带 `no_per_url_index_count`。Bing Site Scan 没有公开 API，因此每个 Bing 条目都带 `site_scan_no_api`。
- **状态。** `indexing status` 按数据源显示 `urls`、`submitted`、`crawled`、`queued`、`indexed`（样本）、`indexed_total`（GSC 聚合）、`pending`、`quota` 和 `limitations`。`write_secret_present` 只报告是否设置了 `LV24_SEO_WRITE_SECRET`；值永远不会进入信封。`--live` 现在读取 Bing 和 Yandex 配额。
- **调度器与存储。** `schedule install --kind indexing` 为 cron、systemd 和 Windows 任务计划程序渲染每日 `lv24-seo-indexing` 任务，时间 `04:00`，命令为 `indexing run --allow-write --config <abs> --json`。模式 v5 新增 `indexing_state`、`indexing_runs` 和 `quota_usage`；现有数据库就地迁移，幂等且只追加。`[indexing]` 配置：`enabled=false`、`providers=["bing","yandex","indexnow","gsc"]`、`max_submit_per_run=500`、`max_inspect_per_run=20`、`stale_days=7`、`check_interval_days=7`、`gsc_inspect_daily_limit=2000`、`indexnow_daily_limit=1000`。

### 0.12.1 - 索引客户端生命周期

`indexing run` 对 Bing 和 Yandex 返回 `internal_error`，因为索引引擎在读取配额与检查/提交阶段之间关闭了数据源客户端，而 `SeoService` 仍把已关闭的客户端留在缓存中。`SeoService` 不再向索引引擎传入 `close_client` 回调；它自己持有并缓存整个运行期间的数据源客户端，引擎丢弃本地引用而不是关闭共享客户端。回归测试使用可关闭的假 Yandex 客户端。`indexing status --live` 不受影响；没有 API、CLI、模式或配置变更。

### 0.12.2 - 诚实映射 Yandex 重新抓取 5xx

当 Yandex 返回空响应体的 5xx 网关超时时，`yandex recrawl` 和 `indexing run --provider yandex` 报告 `UPSTREAM_UNAVAILABLE: invalid JSON response from recrawl/queue`。`YandexWebmasterClient.recrawl_enqueue` 现在先检查 `status >= 500`，并抛出带 HTTP 状态和 `retryable: true` 的 `UPSTREAM_UNAVAILABLE`；`202`、`409 URL_ALREADY_ADDED` 和 `429 QUOTA_EXCEEDED` 行为不变。一个 504 空响应体的离线测试断言消息不再包含 “invalid JSON”。

本版本记录的验证：

| 检查 | 结果 |
|---|---|
| PyPI / npm / MCP Registry | `lv24-seo 0.12.0`、`0.12.1` 和 `0.12.2` 已发布 |
| 发布工作流 | 运行 `44155371533`（0.12.0）、`44157740063`（0.12.1）和 `44160332890`（0.12.2）通过 |
| `indexing status --live`（lv24.by） | Bing 每日剩余 99 / 每月 1399，Yandex 150，GSC 0/2000，IndexNow 0/1000，`write_secret_present: true` |
| 首次 `indexing run`（lv24.by） | 提交 5 个 Bing + 5 个 IndexNow URL；检查 15 个 GSC URL，其中 3 个已索引；Yandex POST 在数据源侧返回 HTTP 504，由每日任务重试 |
| `schedule install --kind indexing` | 已安装 `lv24-seo-indexing`，时间 04:00 |
| 本地门禁 | 每个打标签的提交上 `ruff check`、`ruff format --check`、`mypy src`、registry `--check` 和离线 `pytest` 均通过 |

0.12.2 的已知限制：

- 只有 GSC 提供逐 URL 索引判定。Bing、Yandex 和 IndexNow 返回 `indexed_total: null` 并带 `no_per_url_index_count`；GSC 的站点地图聚合已弃用并单独保留。
- Bing Site Scan 没有公开 API；桌面只打开官方页面。
- IndexNow 没有状态 API，也没有公开配额；本地每日上限是保守保护。
- 计划提交需要 `[indexing] enabled=true` **以及** 调度器环境中的 `LV24_SEO_WRITE_SECRET`；生成的命令永远不包含密钥。
- `indexing run` 每次最多检查 `max_inspect_per_run` 个 URL（默认 20）；大站点需要多次运行采样，`meta.truncated` 会说明。
- Yandex 重新抓取可能返回数据源侧 5xx。`0.12.2` 诚实报告 `UPSTREAM_UNAVAILABLE`；没有客户端重试，每日任务会在下次运行重试。

## 引擎 0.11.0

2026-11-17 发布。每个受支持的平台都获得此前仅存在于适配器、部分实现或缺失的读取 API。
CLI 现在有 24 个顶层命令；MCP 接口仍为 12 个工具，SQLite 模式仍为版本 4。

变更内容：

- **GSC URL Inspection。** `gsc inspect --url ABS [--language en-US] [--config ABS] [--json]` 端到端接通 URL Inspection。结果映射完整的 `indexStatusResult`（`verdict`、`coverageState`、`robotsTxtState`、`indexingState`、`lastCrawlTime`、`pageFetchState`、`googleCanonical`、`userCanonical`、`crawledAs`、`sitemap[]`、`referringUrls[]`）、`richResultsResult`（`verdict`、`detectedItems[].items[].issues[]`）和 `inspectionResultLink`。`--language` 本地化人类可读状态。限制为 `one_url_per_call`、`url_inspection_quota_2000_per_day`、`inspection_reflects_last_crawl`：这是关于最后一次抓取的报告，不是实时测试。
- **GSC 站点地图。** `gsc sitemaps [--sitemap-index URL]` 和 `gsc sitemap --path URL` 映射 `path`、`lastSubmitted`、`lastDownloaded`、`isPending`、`isSitemapsIndex`、`type`、`errors`、`warnings` 和 `contents[{type,submitted,indexed}]`。GSC 的 `indexed` 计数标记为已弃用（`indexed_deprecated`、`sitemap_indexed_count_deprecated`），索引的子站点地图 URL 报告为未暴露（`sitemap_index_children_not_exposed`），而不是猜测。提交/删除仍为 `WRITE_DISABLED`，因为引擎只签署 `webmasters.readonly`。
- **GSC 查询过滤器。** `gsc query` 新增 `--type`、可重复的 `--filter dimension:operator:expression`、可重复的 `--filter-list dimension:expr1,expr2`、`--data-state`、`--aggregation`、`--search-appearance` 和 `--branded`。当 Google 返回时，响应增加 `responseAggregationType` 和不完整数据的 `metadata`（`firstIncompleteDate`/`firstIncompleteHour`）。现有默认值和每页 25k 行、每次调用 50k 行的上限不变。更丰富的选择器仅限 CLI。
- **Yandex 事件修复。** `search-urls/events/history` 读取的是 `events` 列表，但 API 返回 `indicators{APPEARED_IN_SEARCH,REMOVED_FROM_SEARCH}[{date,value}]`，因此每次调用都报告 `empty_history` 并丢弃真实数据。客户端现在按日期合并 appeared/removed 序列。2026-10-02 的实时窗口返回 57 appeared / 0 removed。当事件端点在日期窗口上重置连接时，客户端不带窗口重试，在本地过滤并警告 `client_side_date_filter`。
- **Yandex 读取深度。** `yandex indexing` 接受 `--date-from/--date-to`，并把事件序列与索引 HTTP 序列合并。`yandex samples --kind indexing|events [--limit] [--offset]` 分页读取提供商样本端点，诚实报告 `total`/`truncated`（每页 100 条）。`yandex sitemaps [--id] [--parent-id] [--limit] [--from]` 读取站点地图列表和详情（`sitemap_id`、`sitemap_url`、`last_access_date`、`errors_count`、`urls_count`、`children_count`、`sources[]`、`sitemap_type`）；添加/删除未实现。`yandex history --kind sqi|in-search|queries|query [--query-id]` 读取 SQI、搜索中页面、全部查询和单查询序列。`yandex queue [--id]` 读取重新抓取任务及提供商 `count`。
- **Yandex 重新抓取已接通。** `yandex recrawl` 用 `--allow-write` 规划，用 `--confirm TOKEN` 应用：每个 URL 一次 `POST`，受 `quota_remainder` 限制，处理 `202`（`task_id`、`quota_remainder`）、`409 URL_ALREADY_ADDED` 为 `already_queued`，以及 `429 QUOTA_EXCEEDED`，其余 URL 放在 `not_attempted`。没有批量端点。
- **Bing 读取深度。** `bing pages`（`GetPageStats`）、`bing traffic`（`GetRankAndTrafficStats`，每日）、`bing crawl`（`GetCrawlStats`，六个月每日分桶）、`bing urlinfo --url URL|domain:HOST`（`GetUrlInfo`）、`bing children --url ... [--page] [--pages]`（`GetChildrenUrlInfo`，读取 POST，最多 10 页）、`bing users`（`GetSiteRoles`，只读）、`bing sites`（`GetUserSites`）和 `bing joins --query|--page`（`GetQueryPageStats`、`GetPageQueryStats`、`GetQueryPageDetailStats`）。`Date(-62135596800000)` 哨兵映射为 `null` 并标记 `never_crawled`；`TotalChildUrlCount` 作为单独字段保留。
- **诚实的空答案。** 统计和关联增加 `no_rows_for_window`，`crawl` 始终增加 `crawl_stats_six_month_window`，查找/列表增加 `provider_returned_no_rows`。零行不再被呈现为“零展示”。
- **自然搜索 Metrika。** 新增只读 `metrika` 组：`pages`、`goals`、`queries`、`devices`、`countries`、`engagement` 和 `bytime`。SEO 采集器应用 `filters=ym:s:lastTrafficSource=='organic'`；`stats` 和 `report weekly` 暴露 `organic_visits`/`organic_users`，并把全部流量明确保留为 `all_visits`/`all_users`。`metrika pages` 返回自然搜索落地页及访问/用户、跳出率、平均时长、页面深度和浏览量。`metrika goals` 查询已配置的目标 id，可按 `page` 或 `source` 分组；空列表是诚实警告，超过五个目标会按 Metrika 的 20 指标上限截断。抽样字段（`sample_share`、`sample_size`、`sample_space`、`data_lag`、`contains_sensitive_data`、`total_rows_rounded`）带入 meta 和 limitations；只有 `sampled=false` 才算精确。
- **CrUX 与 PSI 深度。** `cwv audits --url ABS [--strategy mobile|desktop] [--category ...]` 返回最多 100 条有界 Lighthouse 审计（`id`、`title`、`score`、`display_value`、去除 HTML 的描述、`details_type`、可节省量、`items_count`）。`runtimeError`、CAPTCHA 和重定向变成警告/限制，而不是干净运行。`cwv collect` 新增可重复的 `--category`。`cwv history (--url ABS | --origin ABS) [--device] [--weeks 1..40]` 读取每周 CrUX p75 行，诚实报告缺口和截断。`collectionPeriod.firstDate/lastDate` 现在决定 `data_age_days`；两天启发式仅作为 `crux_period_missing` 的回退，`urlNormalizationDetails` 产生 `crux_url_normalized`。
- **IndexNow 规则。** 密钥必须匹配 `[A-Za-z0-9-]{8,128}`，并在规划前验证。同主机 `keyLocation` 目录前缀会被强制执行。响应映射 `200 accepted`、`202 accepted_pending`、`400` 格式、`403 AUTH_INVALID`（带精确的预期密钥 URL）、`422` 主机/密钥不匹配和 `429` 配额/垃圾提交。密钥绝不被回显。
- **接口与模式。** 24 个顶层 CLI 命令（17 个组和 7 个命令，新增 `metrika`）、12 个 MCP 工具（10 个读取类：7 个纯只读加 3 个本地状态写入者；2 个受限写入）、3 个资源和 3 个提示不变，模式版本 4 且无迁移。`seo_indexing_triage` 增加可选 `url` 输入并返回一次 GSC 检查；`schemas/tools.json` 因该输入重新生成。GSC 站点地图读取和更丰富的搜索选择器仅限 CLI，因此不增加第 13 个工具。

本次发行记录的验证：

| 检查 | 结果 |
|---|---|
| PyPI | `lv24-seo 0.11.0` 已发布 |
| npm | `@lv24/seo 0.11.0` 已发布 |
| MCP Registry | `io.github.LevapVeeskela/lv24-seo 0.11.0` 已发布 |
| 发布 workflow | 运行 `44126291380` 通过（build、verify、PyPI、npm、MCP Registry） |
| 桌面版 | `0.9.0` 已发布，内置引擎 `0.11.0` |
| `gsc inspect` `/` | `PASS`，“Submitted and indexed”，规范 URL 匹配，`crawledAs: MOBILE` |
| `gsc sitemaps` | 3 个站点地图；3179 和 1551 已提交；一个是索引 |
| `gsc query --filter country:equals:BLR --data-state all` | 返回过滤行；存在 `metadata.firstIncompleteDate` |
| `yandex indexing` 日期窗口 | 427 行事件；2026-10-02 = 57 appeared / 0 removed |
| `yandex sitemaps` / `history` / `queue` | 1 个站点地图含 6532 个 URL；898 个 SQI 点；28 个任务 |
| `bing sites` / `users` / `urlinfo` | 1 个站点；1 个 `Administrator`；8380 个子 URL，哨兵日期为 `null` |
| `bing pages` / `traffic` / `crawl` / `joins` | 0 行，带 `no_rows_for_window`，不是零展示 |
| `metrika pages` / `goals` / `devices` / `countries` | 4 个自然搜索落地页；5 个目标；3 个 Smartphones + 1 个 PC；白俄罗斯 4 |
| `cwv audits` / `cwv history` | 58 条审计；0 行历史，带 `low_traffic` + `crux_period_missing` |
| 本地门禁 | `ruff check`、`ruff format --check`、`mypy src`、registry `--check` 和离线 `pytest` 在标记提交上全绿 |

0.11.0 的已知限制：

- Bing 统计和关联对 `lv24.by` 返回 0 行，因此其字段语义由夹具而非实时非空响应覆盖。`GetSiteMoves` 已退役（实时 404），未接通。
- 即使 `GetUrlInfo` 报告 8380 个子 URL，Bing `GetChildrenUrlInfo` 对该主机仍返回 0 行；引擎报告提供商答案，而不是合成行。
- Yandex `indexing/samples` 对该主机在提供商侧重置连接；它表现为 `UPSTREAM_UNAVAILABLE`，而不是空数据。
- Yandex 站点地图添加/删除未实现；重新抓取的 `202/409/429` 处理仅离线覆盖（未发出实时 POST）。
- Metrika 隐藏少于 10 个用户的搜索词，Google 保留关键词；目标名称不解析（仅 id）。
- CrUX 没有 `lv24.by` 的字段数据，历史 API 上限为 40 个周期。
- `lv24.by` 未配置 IndexNow 密钥文件；原生 Bing URL 提交仍是可用的写入路径。Google 不参与 IndexNow。
- Bing Site Scan 没有公开 API：桌面只打开官方页面，引擎无法导入其报告。

## 桌面 0.9.0

2026-11-17 发布。它在引擎 `0.11.0` 上增加只读 Diagnostics 屏幕，捆绑 `lv24-seo 0.11.0`，并把
`MIN_ENGINE_VERSION` 提高到 `0.11.0`，因此已安装的 `0.10.x` 引擎会被报告为不兼容。没有新的写入接口。

变更内容：

- **只读 Diagnostics 屏幕。** 侧边栏新增 **Diagnostics**（`/diagnostics`），包含五个标签页：Google（`gsc_inspect`、`gsc_sitemaps`）、Yandex（`yandex_indexing`、`yandex_sitemaps`、`yandex_queue`）、Bing（`bing_pages`、`bing_traffic`、`bing_crawl`、`bing_urlinfo`、`bing_joins`）、Metrika（`metrika_pages`、`metrika_goals`、`metrika_devices`、`metrika_countries`、`metrika_engagement`、`metrika_bytime`）和 Core Web Vitals（`cwv_audits`、`cwv_history`）。每个命令都经过固定的 `cli_run` 白名单；屏幕没有写入按钮、确认令牌或 `--allow-write` 路径。
- **Google 标签页。** `gsc_inspect` 检查恰好一个绝对 URL，显示判定、覆盖状态、robots/索引状态、最后抓取、抓取状态、Google/用户规范 URL、`crawledAs`、引用 URL、富媒体问题及检查链接。`gsc_sitemaps` 列出已提交的站点地图及类型、索引标志、错误、警告和各内容提交数。GSC 已弃用的 `indexed` 计数会标注；索引的子站点地图 URL 不暴露。
- **Yandex 标签页。** `yandex_indexing` 显示日期窗口内的 appeared/removed 事件和索引 HTTP 分桶。`yandex_sitemaps` 列出站点地图 id、URL/错误数和最后访问。`yandex_queue` 列出重新抓取任务及提供商总数。提供商重置或空答案显示为 `client_side_date_filter` / `provider_returned_no_rows`，而不是零数据。
- **Bing 标签页。** `bing_pages`、`bing_traffic`、`bing_crawl`、`bing_urlinfo` 和 `bing_joins` 展示页面统计、每日点击/展示、六个月抓取分桶、URL 索引/抓取详情以及查询/页面关联。空统计渲染 `no_rows_for_window`；查找渲染 `provider_returned_no_rows`。`Date(-62135596800000)` 哨兵显示为“never”，而不是 0001。
- **Metrika 标签页。** `metrika_pages`、`metrika_goals`、`metrika_devices`、`metrika_countries`、`metrika_engagement` 和 `metrika_bytime` 仅限自然搜索。标签页显示 `meta.organic_only`、抽样字段和所有限制。
- **Core Web Vitals 标签页。** `cwv_audits` 列出有界 Lighthouse 审计及评分、显示值和可节省量；`cwv_history` 列出带收集周期的每周 CrUX p75 行。低流量 URL 显示明确的 `low_traffic` 空状态，而不是空白表格。
- **诚实的报告外观。** 每个标签页都渲染引擎的 `total`、`truncated`、`data_age_days` 和 `limitations`（或说明未报告限制）。提供商空答案是明确状态，绝不是零。面板不会自动重试读取。
- **桥接加固。** Rust 桥接增加 18 个白名单命令 id，并在启动引擎前拒绝：每个诊断命令上的写入标志（`allowWrite`、`confirm`）和令牌；未知的 `group`、`strategy`、`device` 或 `category` 值；属于其他命令的参数；以及 Bing 读取的 `--site` 覆盖（目标仍为 `providers.bing.site`）。Webview 无法传递可执行文件、shell 字符串或任意标志。诊断命令需要配置且不可取消，与其他短读取相同。
- **引擎 0.11.0 与契约。** `MIN_ENGINE_VERSION` 为 `0.11.0`；已安装的 `0.10.x` sidecar 会被报告为不兼容，而不是以 `CLI_INVALID_JSON` 失败。捆绑的 onedir sidecar 为 `lv24-seo 0.11.0`。契约（`config.schema.json`、包括 `stats` 的 CLI 夹具）从引擎 `0.11.0` 重新生成。Bing URL 提交、Bing 站点地图提交和 IndexNow 保留现有两阶段门控；GSC 站点地图提交和 Bing 站点地图删除仍为 `WRITE_DISABLED`。

本次发行记录的验证：

| 检查 | 结果 |
|---|---|
| 已发布资产 | `v0.9.0` 覆盖 Windows x64、Linux x64 和 macOS arm64/x64；`latest.json` 和 `SHA256SUMS.txt` 由手动发布 workflow 发布 |
| 本地门禁 | `npm run typecheck`、`npm test`、`npm run build`、`npm run contract:check`、`cargo fmt --check`、`cargo clippy --all-targets -- -D warnings`、`cargo test` 在发布提交上全绿 |
| 测试 | 742 个 Vitest 测试和 163 个 Rust 测试通过 |
| 契约 | 与引擎 `0.11.0` 一致 |
| Sidecar 固定 | Windows x64 通过固定 SHA-256 验证（`db02d1b3…`，14,478,498 字节）；Linux 和 macOS 由 rebuild-aware 报告覆盖 |
| 发布 workflow | 运行 `44138417407` 通过；`v0.9.0` 共 18 个资产；`latest.json` 为 `0.9.0`；每个目标都需要 sidecar 校验和报告 |

0.9.0 的已知限制：

- Metrika 目标仅显示为总计；桌面不暴露引擎可选的 `--dimension page|source` 选择器。
- CWV 历史“all devices”省略设备过滤，而不是发明合并行。
- Bing 读取使用 `providers.bing.site`；桌面没有 `--site` 覆盖。
- Bing Site Scan 仍无公开 API：Integrations 卡片只打开官方页面，无法导入扫描报告。
- 低于 `0.11.0` 的引擎会被报告为不兼容。请更新引擎或安装捆绑 sidecar。
- Diagnostics 面板不会自动重试；读取失败会显示引擎错误和手动重试。
- 该屏幕设计为只读：不增加重新抓取、站点地图或 URL 提交操作。

## 引擎 0.10.0

2026-11-17 发布。它把 Bing URL 提交变成真正的受限写入，并增加只读的 Bing 配额、站点地图源和
抓取问题视图。CLI 现在有 23 个顶层命令；MCP 接口仍为 12 个工具，SQLite 模式仍为版本 4。

变更内容：

- **Bing URL 提交。** `bing submit [--url ABS …] [--from-sitemap] [--sitemap-url ABS] [--site URL] [--allow-write] [--confirm TOKEN]` 通过 Bing Webmaster `SubmitUrlbatch` 发送 URL。`--url` 可重复并与 `--from-sitemap` 合并；`<urlset>` 直接读取，`<sitemapindex>` 限制为根加五个子站点地图和 10,000 个 URL，显式 URL 先去重，站点外 URL 被跳过，`meta.truncated`、`meta.total` 和 `meta.limitations` 报告每个上限或跳过。计划显示 URL 数、500 URL 批次数和 `meta.quota` 中的当前剩余配额；它不联系写入端点。应用会重新获取站点地图，如果 URL 集合变化，则以 `CONFIRM_REQUIRED` 使令牌失效。
- **每批 500 个 URL 与诚实状态。** `SubmitUrlbatch` 在客户端按每日和每月窗口预检配额后，以显式 500 URL 批次调用。批次成功为 `200 {"d": null}`，没有按 URL 的状态，因此结果说 `status: accepted` 和 `accepted`，绝不是“已索引”；报告 `duplicates_removed`、`batches`、`batch_size` 和 `quota_after`。Bing 未记录提交幂等性，重复 URL 可能消耗配额（`submit_idempotency_undocumented`），但 SQLite 写入账本仍会让重放的确认令牌返回 `status: skipped` 和 `reason: duplicate`。缺少 `providers.bing.site` 为 `CONFIG_INVALID`，缺少 `bing_api_key` 为 `AUTH_REQUIRED`，密钥绝不会出现在错误中。
- **Bing 配额。** `bing quota` 读取 `GetUrlSubmissionQuota`。`DailyQuota` 和 `MonthlyQuota` 是**剩余**提交量，不是总量：行包含 `daily_remaining` 和 `monthly_remaining` 以及 `raw` 中的提供商对象，绝不计算已用/总量。限制 `quota_monthly_can_bind_first` 和 `quota_monthly_reset_undocumented` 说明月度窗口可能先于每日窗口耗尽，且 Bing 不公布月度重置时间表。
- **Bing 站点地图源。** `bing sitemaps [--details FEED_URL]` 读取 `GetFeeds`，映射 URL、类型、状态、提交时间、最后抓取、URL 数、文件大小和压缩。`LastCrawled`（回退到 `Submitted`）限定 `data_age_days`；`Status` 是自由格式的提供商字符串，例如 `Success`，不是抓取或索引状态。Bing 不提供按 URL 的站点地图错误，也没有分页，因此结果带有 `no_per_url_sitemap_errors` 和 `sitemap_status_is_not_crawl_status`。`--details` 读取站点地图索引子项的 `GetFeedDetails`；它是选项，不是单独命令。
- **Bing 抓取问题。** `bing issues` 读取 `GetCrawlIssues`，返回 URL、HTTP 代码、入链和 `Issues` 位掩码解码后的标签（`1=301`、`2=302`、`4=4xx`、`8=5xx`、`16=robots`、`32=malware`、`64=important_robots`、`128=dns`、`256=timeout`）。未知位通过 `unknown_crawl_issue_bits` 报告，而不是猜测。该源没有日期，因此 `data_age_days` 为 `0`，也没有严重性。
- **Bing 错误映射。** Bing 以 HTTP 400 加数字 `ErrorCode` 返回认证失败，而不是 401/403。适配器把 `3` 映射为 `AUTH_INVALID`、`14` 为 `PROPERTY_NOT_FOUND`、`7` 为 `INVALID_INPUT`、`4/5` 为 `QUOTA_EXCEEDED`，保留 401/403/404/429/5xx 作为回退，并且绝不回显提供商消息或 API 密钥。
- **接口与模式。** 23 个顶层 CLI 命令（16 个组和 7 个命令，新增 `bing`）、12 个 MCP 工具（10 个读取类：7 个纯只读加 3 个本地状态写入者；2 个受限写入）、3 个资源和 3 个提示不变，模式版本 4 且无迁移。`schemas/tools.json` 未变。Bing URL 提交、配额、站点地图和问题仅限 CLI 和桌面端：不增加第 13 个 MCP 工具，`seo_sitemap_submit` 仍提交站点地图，而不是 URL 批次。

本次发行记录的验证：

| 检查 | 结果 |
|---|---|
| PyPI | `lv24-seo 0.10.0` 已发布 |
| npm | `@lv24/seo 0.10.0` 已发布 |
| MCP Registry | `io.github.LevapVeeskela/lv24-seo 0.10.0` 已发布，`isLatest: true` |
| CI | 运行 `44068127891` 全绿 |
| 发布 workflow | 运行 `44068457680` 全绿 |
| 桌面 | `0.8.0` 已发布并捆绑引擎 `0.10.0`；资产名为 `0.8.0` / `-0.8.0-` |
| `bing quota`，已配置工作区 | 每日剩余 100，每月剩余 1400 |
| `bing sitemaps`，已配置工作区 | 1 个源，`Status: Success` |
| `bing issues`，已配置工作区 | 0 行 |
| `bing submit --url`，已配置工作区 | 1 个 URL，1 个批次，`accepted`；写入后配额剩余 99 |
| `bing submit --from-sitemap` 计划 | 限制为 3366 个 URL 中的 99 个，`truncated: true` 和 `bing_quota_cap` |

0.10.0 的已知限制：

- `DailyQuota` 和 `MonthlyQuota` 是剩余提交量，不是总量；绝不计算已用/总量。
- 月度窗口可能先于每日窗口耗尽，且 Bing 不公布月度重置时间表。
- `SubmitUrlbatch` 不返回按 URL 的状态：结果说 `accepted`，绝不是“已索引”。幂等性未记录，重复 URL 可能消耗配额。
- `GetFeedDetails` 在本发行中仅依据文档实现，未对实时响应验证；在下次实时检查前，请把 `bing sitemaps --details` 视为未确认。
- `GetFeeds` 不提供按 URL 的站点地图错误，也不提供抓取或索引状态；`Status` 是自由格式的提供商字符串。
- `GetCrawlIssues` 没有日期（`data_age_days` 为 `0`）和严重性；未知位掩码会报告，而不是猜测。
- Bing URL 提交是提供商网络写入：不可取消、不会自动重试，也没有回滚。重试前请审核新计划。

## 桌面 0.8.0

2026-11-17 发布。它在 Integrations 中增加 Bing URL 提交以及只读站点地图、抓取问题和配额卡片，
保留现有的站点地图、IndexNow 和 Site Scan 卡片以及每会话写入密钥，捆绑 `lv24-seo 0.10.0`，
并把 `MIN_ENGINE_VERSION` 提高到 `0.10.0`，因此已安装的 `0.9.x` 引擎会被报告为不兼容。

变更内容：

- **Bing URL 提交卡片。** Integrations 构造 `bing submit --config <path> [--url <abs> ...] [--from-sitemap] [--sitemap-url <abs>] --allow-write [--confirm <token>] --json`。计划发送写入同意但不发送令牌，读取当前配额，不联系写入端点。卡片显示 URL 数、500 URL 批次数、剩余配额和引擎限制，**Apply** 发送审核后的令牌。取消或失败的应用会丢弃计划并要求重新审核。
- **URL 列表、站点地图或两者。** URL 每行一个和/或从项目站点地图读取。外壳合并两个来源，要求至少一个，最多接受 10,000 个 URL，并在引擎启动前拒绝相对 URL、重复写入标志或没有同意的令牌。引擎直接读取 `<urlset>`，并把 `<sitemapindex>` 限制为根加五个子站点地图和 10,000 个 URL；站点外 URL 被跳过，每个上限都会报告。应用会重新获取站点地图，如果 URL 集合变化，则以 `CONFIRM_REQUIRED` 使令牌失效。
- **已接受，不是已索引。** `SubmitUrlbatch` 在每日和每月配额预检后以显式 500 URL 批次运行。批次成功没有按 URL 的状态，因此结果说 **accepted**，绝不是已索引，并报告批次和写入后的配额。重复 URL 可能消耗配额，因为 Bing 未记录提交幂等性；写入账本仍会把重放令牌拒绝为 `skipped`/`duplicate`。
- **只读站点地图、问题和配额卡片。** `bing_sitemaps` 显示 URL、提供商状态、最后抓取和 URL 数，并说明 Bing 没有按 URL 的站点地图错误或分页。`bing_issues` 显示 URL、HTTP 代码、入链和解码后的标签（`1=301`、`2=302`、`4=4xx`、`8=5xx`、`16=robots`、`32=malware`、`64=important_robots`、`128=dns`、`256=timeout`）；未知位保持可见，不编造严重性或日期。`bing_quota` 显示每日和每月剩余提交量，说明月度窗口可能先耗尽且重置时间表未记录，并且绝不计算已用或总量。读取失败会显示引擎错误和手动重试；不会在后台轮询。
- **现有 Bing 接口。** 站点地图提交卡片、从站点地图运行 IndexNow 和官方 Bing Site Scan 打开器保留。目标站点来自 `providers.bing.site`；桌面端不接受每次运行的 `--site` 覆盖。缺少站点为 `CONFIG_INVALID`，缺少 `bing_api_key` 为 `AUTH_REQUIRED` 并在 Settings 中提示，密钥绝不会出现在错误或结果中。
- **引擎 0.10.0 与契约。** Sidecar 增加 `bing submit`、`bing quota`、`bing sitemaps` 和 `bing issues`。契约从 `lv24-seo 0.10.0` 重新生成；只有夹具版本字符串变化，命令接口不会加入夹具。`MIN_ENGINE_VERSION` 为 `0.10.0`，因为旧引擎会用 `CLI_INVALID_JSON` 回应新命令。每会话写入密钥和审核计划流程不变。

本次发行记录的验证：

| 检查 | 结果 |
|---|---|
| 已发布资产 | `v0.8.0` 上 18 个，覆盖 Windows x64、Linux x64 和 macOS arm64/x64，包括 Windows portable `.zip.sha256` |
| 更新清单 | `latest.json` 报告 `0.8.0` |
| CI | 运行 `44070978027` 全绿 |
| 发布 workflow | 运行 `44074365838` 全绿 |
| 应用内更新 | 在 Windows NSIS 上通过 Rust 更新器验证 `0.7.0 → 0.8.0`：**Desktop 0.8.0**、**Engine 0.10.0** 和引擎就绪 |
| 工作区冒烟测试 | 重启后的构建加载了已配置工作区，未暴露查询数据 |
| Bing URL 提交 | 1 个 URL 的计划产生 1 个批次；应用报告 `accepted`，不是 indexed |
| Sitemaps 卡片 | 1 个源，`Status: Success` |
| 抓取问题卡片 | 返回 0 个问题 |
| 配额卡片 | 每日剩余 99，每月剩余 1399 |
| Bing Site Scan 打开器 | 在默认浏览器中打开官方 Bing 页面；未报告扫描已启动 |
| 捆绑引擎 | sidecar `lv24-seo 0.10.0`；`MIN_ENGINE_VERSION` 为 `0.10.0` |

0.8.0 的已知限制：

- 桌面端没有 `--site` 覆盖；目标来自活动 `seo.toml` 中的 `providers.bing.site`。
- 只读配额、站点地图和问题卡片不会自动重试；加载失败需要手动重试。
- Bing URL 提交是提供商网络写入：不是可取消的后台运行，不会自动重试，也没有回滚。重放令牌通过账本返回 `skipped`/`duplicate`，但 Bing 未记录提交幂等性，重复 URL 可能消耗配额。
- 已接受不是已索引：Bing 对 `SubmitUrlbatch` 不返回按 URL 的状态。
- 配额是剩余量，不是已用或总量；月度窗口可能先耗尽，重置时间表未记录。
- `GetFeedDetails` 是面板中的说明，不是屏幕；索引子项只在引擎侧展开。
- `MIN_ENGINE_VERSION` 为 `0.10.0`，因此 `0.9.x` 引擎会被拒绝。
- Linux 和 macOS 的 sidecar 固定值仍为 `null`；发布门控依赖 rebuild-aware 报告。

## 引擎 0.9.0

2026-11-17 发布。它把 Bing 站点地图提交变成真正的受限写入，并让 IndexNow 从项目站点地图读取 URL
列表、从 `seo.toml` 读取主机和密钥。CLI 仍有 22 个顶层命令；MCP 接口仍为 12 个工具，SQLite 模式
仍为版本 4。

变更内容：

- **Bing 站点地图提交。** `sitemap submit --provider bing [--property SITE] [--url ABS] [--allow-write] [--confirm TOKEN]` 通过当前的 Bing Webmaster JSON 端点 `POST .../SubmitFeed` 发送站点地图，载荷为 `{"siteUrl": …, "feedUrl": …}`。站点来自 `providers.bing.site` 或 `--property`，站点地图来自 `--url` 或 `<project.base_url>/sitemap.xml`，密钥来自 `bing_api_key` 秘密；缺少站点、base URL 或密钥会在任何网络调用前失败。HTTP 401/403 映射为 `AUTH_INVALID`，404 为 `PROPERTY_NOT_FOUND`，429 为 `QUOTA_EXCEEDED`，5xx 为 `UPSTREAM_UNAVAILABLE`，其他 4xx 为 `INVALID_INPUT`，密钥绝不会出现在错误中。`--provider` 默认为 `gsc`，因此现有脚本仍保留 GSC 计划。
- **两阶段 Bing 写入。** 计划和应用都需要 `--allow-write` 和 `LV24_SEO_WRITE_SECRET`；计划不联系提供商，也不创建数据库。应用添加 `--confirm TOKEN`，SQLite 幂等账本在所选工作区记录声明，重放返回 `status: skipped` 和 `reason: duplicate`。提供商失败会释放声明。Bing 站点地图删除仍为 `WRITE_DISABLED`。
- **从站点地图运行 IndexNow。** `indexnow submit --from-sitemap [--sitemap-url ABS] [--url ABS …]` 在计划阶段以只读方式获取并解析站点地图，主机来自 `providers.bing.site`，密钥来自 `providers.bing.indexnow_key`，密钥位置来自 `providers.bing.indexnow_key_location` 或 `https://<host>/<key>.txt`。`<urlset>` 直接读取；`<sitemapindex>` 限制为根加五个子站点地图和 10,000 个 URL。URL 会去重，显式 `--url` 先合并，主机外的 URL 被跳过。`meta.truncated`、`meta.total` 和 `meta.limitations` 说明被截断的内容，而不是声称清单完整。
- **计划令牌绑定站点地图。** 应用时会重新获取站点地图；如果 URL 集合发生变化，令牌以 `CONFIRM_REQUIRED` 失效，且不会提交任何内容。稳定的站点地图会提交刷新后的合并列表，上限 10,000 个 URL。缺失或不匹配的密钥文件为 `INVALID_INPUT` 并给出确切的密钥文件位置；缺少 `providers.bing.indexnow_key` 时，计划阶段返回 `AUTH_REQUIRED`。IndexNow 仍仅限 CLI 和桌面端：不增加第 13 个 MCP 工具。
- **MCP `seo_sitemap_submit`。** 工具保留名称和 12 工具接口。输入增加可选 `provider`（`gsc|bing`，默认 `gsc`）、可选 `property` 和可选 `sitemap_url`；Bing 的 URL 默认为 `<project.base_url>/sitemap.xml`。Bing 应用走与 CLI 相同的 `SeoService.submit_sitemap` 路径。GSC 提交和 Bing 删除仍返回 `WRITE_DISABLED`。
- **配置与接口。** `[providers.bing]` 增加公开的 `indexnow_key` 和可选 `indexnow_key_location`；Bing Webmaster API 密钥仍是秘密，绝不会从 `seo.toml` 读取。22 个顶层 CLI 命令（15 个组和 7 个命令，未增删命令）、12 个 MCP 工具（10 个读取类：7 个纯只读加 3 个本地状态写入者；2 个受限写入）、3 个资源和 3 个提示不变，模式版本 4 且无迁移。由于 `seo_sitemap_submit` 输入变化，`schemas/tools.json` 重新生成。

本次发行记录的验证：

| 检查 | 结果 |
|---|---|
| PyPI | `lv24-seo 0.9.0` 已发布 |
| npm | `@lv24/seo 0.9.0` 已发布 |
| MCP Registry | `io.github.LevapVeeskela/lv24-seo 0.9.0` 已发布 |
| CI | 运行 `44038720401` 全绿 |
| 发布 workflow | 运行 `44039013284` 全绿 |
| 桌面 | `0.7.0` 已发布并捆绑引擎 `0.9.0`；资产名为 `0.7.0` / `-0.7.0-` |
| Bing 站点地图，已配置工作区 | 计划 → 应用 → 通过 JSON `SubmitFeed` 返回 `submitted` |
| IndexNow，已配置工作区 | 在密钥和托管的密钥文件存在前，计划返回 `AUTH_REQUIRED`；未提交任何 URL |

0.9.0 的已知限制：

- Bing 站点地图提交需要 Bing Webmaster API 密钥；没有密钥时计划在任何网络调用前返回 `AUTH_REQUIRED`。Bing 站点地图删除仍为 `WRITE_DISABLED`。
- IndexNow 需要公开密钥和位于 `https://<host>/<key>.txt` 或所配置位置的可用密钥文件；文件缺失或不匹配时返回 `INVALID_INPUT`，不会提交任何内容。
- 站点地图发现限制为根加五个子站点地图和 10,000 个 URL；主机外 URL 被跳过，上限通过截断和限制字段报告。
- 计划令牌绑定站点地图 URL 集合并于五分钟后过期；站点地图变化需要新计划。
- GSC 站点地图提交、Bing 站点地图删除和 Yandex 重新抓取仍为 `WRITE_DISABLED`；IndexNow 没有 MCP 工具。
- Bing Webmaster 界面仍是抓取问题和站点地图状态的权威；API 结果只说明 Bing 接受了什么，不说明重新抓取的速度。

## 桌面 0.7.0

2026-11-17 发布。它增加 Bing 索引面板，打开官方 Bing Site Scan 页面而不声称扫描已启动，生成每会话
写入密钥，捆绑 `lv24-seo 0.9.0`，并把 `MIN_ENGINE_VERSION` 提高到 `0.9.0`，因此已安装的 `0.8.x`
引擎会被报告为不兼容。

变更内容：

- **Bing 站点地图提交。** Integrations 屏幕增加站点地图提交卡片，构造 `sitemap submit --provider bing --config <path> [--url <abs>] --allow-write [--confirm <token>] --json`。计划发送写入同意但不发送令牌，只生成计划，不调用 Bing。卡片显示动作、目标、摘要、计划哈希、TTL、载荷详情和限制，**Apply** 发送审核后的令牌。缺少密钥时显示 `AUTH_REQUIRED` 并在 Settings 中给出提示。
- **从站点地图运行 IndexNow。** `indexnow_submit` 构造 `indexnow submit --from-sitemap --config <path> [--sitemap-url <abs>] --allow-write [--confirm <token>] --json`。卡片显示引擎状态和已提交 URL 数，以及跳过或重复行和截断标志。主机、密钥和密钥位置来自 `providers.bing.site`、`providers.bing.indexnow_key` 和 `providers.bing.indexnow_key_location`；站点地图变化会使计划令牌失效。
- **Bing Site Scan 打开器。** Bing 没有启动 Site Scan 的公开 API，因此 `open_bing_sitescan` 只在默认浏览器中打开硬编码的官方页面 `https://www.bing.com/webmasters/sitescan?siteUrl=<percent-encoded>`。桌面端不启动、轮询或导入扫描，也绝不报告扫描已启动。
- **每会话写入密钥。** 启动时外壳从操作系统 CSPRNG 取 32 字节，仅将 64 字符十六进制 `LV24_SEO_WRITE_SECRET` 保存在 Rust 内存中（释放时清零），并在 `env_clear()` 后设置到每个引擎子进程。它绝不会写入设置、argv、日志、诊断或 webview。同一会话的计划和应用共用该密钥，因此旧计划令牌会被拒绝，UI 会重新生成计划。
- **引擎 0.9.0 与契约。** Sidecar 增加带幂等账本的 Bing `SubmitFeed`、从有界站点地图一键运行 IndexNow，以及新的 Bing 配置键。契约从 `lv24-seo 0.9.0` 重新生成；`seo_sitemap_submit` 输入模式增加可选 `provider`。`MIN_ENGINE_VERSION` 为 `0.9.0`，因为 `0.9.0` 之前的引擎会用 `CLI_INVALID_JSON` 回应新命令。

本次发行记录的验证：

| 检查 | 结果 |
|---|---|
| 已发布资产 | `v0.7.0` 上 18 个，覆盖 Windows x64、Linux x64 和 macOS arm64/x64，包括 Windows portable `.zip.sha256` |
| 更新清单 | `latest.json` 报告 `0.7.0` |
| CI | 运行 `44041103066` 全绿 |
| 发布 workflow | 运行 `44043493145` 全绿 |
| 应用内更新 | 在 Windows NSIS 上通过 Rust 更新器验证 `0.6.0 → 0.7.0`：**Desktop 0.7.0**、**Engine 0.9.0** 和引擎就绪 |
| 工作区冒烟测试 | 重启后的构建加载了已配置工作区，未暴露查询数据 |
| Bing 站点地图提交 | 从 Integrations 卡片计划和应用；应用返回 `duplicate`，因为同一站点地图已从 CLI 提交，账本阻止了第二次提供商调用 |
| IndexNow 计划 | 在 `providers.bing.indexnow_key` 和托管的密钥文件存在前返回 `AUTH_REQUIRED`；未提交任何 URL |
| Bing Site Scan 打开器 | 在默认浏览器中打开官方 Bing 页面；未发起 API 调用，也未报告扫描已启动 |
| 写入密钥 | 外壳每会话生成 `LV24_SEO_WRITE_SECRET` 并传给每个引擎子进程；计划调用发送 `allowWrite: true` |

0.7.0 的已知限制：

- Bing Site Scan 在 Bing 页面启动；桌面端只打开页面，不启动、监控、取消或导入扫描。
- IndexNow 仍需要托管的密钥文件；文件缺失或不匹配时不会提交任何内容。
- 站点地图提交和 IndexNow 是提供商网络写入：它们不是可取消的后台运行，不会自动重试，也没有回滚。重试前请审核新计划。
- 计划令牌绑定审核过的计划和应用会话；站点地图变化、新会话或 TTL 过期都需要新计划。
- GSC 站点地图提交/删除、Bing 站点地图删除和 Yandex 重新抓取仍为 `WRITE_DISABLED`。
- `MIN_ENGINE_VERSION` 为 `0.9.0`，因此 `0.8.x` 引擎会被拒绝。
- Linux 和 macOS 的 sidecar 固定值仍为 `null`；发布门控依赖 rebuild-aware 报告。

## 引擎 0.8.0

2026-11-16 发布。它增加 Core Web Vitals 写入器、Google Search Console 服务账号认证、更丰富的 Yandex Webmaster 指标、非破坏性的 `backup restore --to`、调度器生命周期以及两项提供商修复。CLI 现在有 22 个顶层命令；MCP 接口仍为 12 个工具，SQLite 模式仍为版本 4。

变更内容：

- **CWV 写入器。** `cwv collect --url ABS [--url ABS …] [--device phone|desktop|tablet|all] [--source crux|psi|both] [--limit 1..50]` 是周报 `cwv` 分区背后的写入器。CrUX 按 URL 和设备查询（`mobile` 是 `phone` 的别名），每个返回的 p75 成为一行 `metric_daily` 字段行（`source=crux`、`scope`、`key=<绝对 URL>`、`metric`、`value`、`report.timezone` 中的获取日期、`accuracy=crux_field_28d`）。PSI 行保留在 `data.lab` 中且绝不持久化，因此实验室分数不会污染字段序列；每次包含 PSI 的运行都会报告 `cwv_lab_ignored`，而 PSI 没有 `tablet`，所以 `tablet` 会以 `psi_tablet_unsupported` 跳过。CrUX 是 28 天滚动窗口，因此 `meta.data_age_days` 至少为 2；低流量 URL 为 `low_traffic` 且不写行，绝不写零。`--limit` 将 URL 限制为 50（默认 10）；`meta.total`、`meta.processed`、`meta.pairs_total`、`meta.pairs_processed` 和 `meta.calls` 明确上限，达到上限的运行设置 `meta.truncated: true` 和 `cwv_url_cap`。CrUX 需要密钥（任何调用前 `AUTH_REQUIRED`），持久化需要存储（`CONFIG_INVALID`）。`report weekly` 和 `seo_weekly_report` 读取截至今天的已存储 CWV 行，因此一次采集会出现在同一运行中。
- **GSC 服务账号。** 读取 `providers.gsc.service_account_file`（绝对路径）和 `LV24_SEO_GSC_SERVICE_ACCOUNT_FILE`；文件优先于已存储的 `gsc_token`，环境变量优先于文件。`gsc_token` 若是服务账号 JSON 对象（`type: service_account` 加 `private_key`）也会被接受。适配器签署 RS256 JWT（`iss`、`scope=webmasters.readonly`、`aud`、`iat`、`exp`），在密钥的 `token_uri` 用 JWT-bearer grant 交换，并在过期前 60 秒刷新；普通令牌保留历史 `Authorization: Bearer` 行为且不刷新。`properties` 报告 `token_source: service_account_file|secret|missing` 并标记 GSC 就绪；`doctor` 增加非致命 `gsc_auth` 检查。两者都不打印 JSON 或私钥，`auth status` 仍只检查钥匙串、环境和文件密钥。相对、缺失、不可读或无效文件为 `CONFIG_INVALID`；被拒绝的交换为 `AUTH_INVALID` 且绝不回显响应体。现在需要 `cryptography>=43`（Apache-2.0 OR BSD-3-Clause）。
- **更丰富的 Yandex 指标。** `yandex queries` 和 `yandex_query_performance` 在展示、点击和位置旁提供 `avg_click_position`，提供商发送时返回 `query_id`，并把未映射指标保留在 `extra_indicators` 中而不是丢弃整行；旧版 `indicators` 列表形式仍被接受。`yandex indexing` 和 `yandex_indexing_state` 将 `indexing/history` 系列（`HTTP_2XX` … `OTHER`，大小写均可）合并为每个日期一行（`http_2xx` … `other`）；省略的系列保持缺失，未知系列保留在 `extra_indicators` 中。`summary.site_problems` 在现有计数器旁携带严重性 → 数量，省略的计数器保持缺失而不是变成 `0`。
- **非破坏性恢复。** `backup restore --file ABS --to ABS_DIR` 把归档解压到新目录，绝不触碰当前工作区。归档会像就地计划一样重新校验（清单、成员集合和名称、大小、每个 SHA-256）。目标必须是绝对路径、不存在且父目录存在；已存在、非空或符号链接目标为 `INVALID_INPUT`，绝不合并或覆盖。归档中的绝对路径、`..`、反斜杠和符号链接在解压前被拒绝，数据库在移入前后都通过 `PRAGMA quick_check`，暂存目录会被删除。没有数据库的归档生成仅配置目录，带 `database.in_archive: false` 和明确警告；不会凭空创建空数据库。不涉及 `--allow-write` 和令牌；与 `--to` 一起传任一者，或 `--to` 与 `--config` 一起传，都是 `INVALID_INPUT`。两阶段就地恢复不变。
- **调度器生命周期。** `schedule install` 默认只生成计划：打印 cron 块、systemd 用户单元或任务计划程序 XML 以及它将运行的命令，带 `dry_run: true` 和 `installed: false`。只有 `--allow-write` 才写入；`--print` 仍是默认计划的别名，并优先于 `--allow-write`。生成的任务嵌入绝对 `--config` 路径并从配置目录运行。`schedule status` 只读，报告 `installed|outdated|partial|missing|unknown`、预期路径以及每个产物的 `exists`/`matches`；`unknown` 表示无法检查主机调度器，此时 `matches` 为 `null`。`schedule uninstall` 默认只生成计划，带 `--allow-write` 时只删除自己管理的 cron 块、两个 `<job>.service`/`<job>.timer` 单元或命名任务；第二次运行是 no-op（`removed: false`、`state: missing`），绝不动无关行和任务。丢失结束标记的 cron 块会被保守修复，信封会警告。
- **修复。** Yandex Metrika `stat/v1/data` 现在发送文档化的 1-based `offset`；此前的 `0` 在每次调用时被 HTTP 400 拒绝，使 Metrika 卡片看起来已配置但为空。分页按已返回行推进。CLI `--json` 输出进行 ASCII 转义，人类输出会降级不可编码字形而不是中止，因此在旧版 Windows 代码页（cp1251/cp866）上重定向的已完成报告不再在打印警告时因 `UnicodeEncodeError` 失败。
- **接口与模式。** 22 个顶层 CLI 命令（15 个组和 7 个命令，新增 `cwv`）、12 个 MCP 工具（10 个读取类：7 个纯只读加 3 个持久化本地状态的工具；2 个受限写入仍返回 `WRITE_DISABLED`）、3 个资源和 3 个提示不变。模式保持版本 4，不应用迁移；`schemas/tools.json` 不变。组合和恢复仍仅限 CLI，`schedule status`/`uninstall` 尚无桌面屏幕。

本次发行记录的验证：

| 检查 | 结果 |
|---|---|
| PyPI | `lv24-seo 0.8.0` 已发布 |
| npm | `@lv24/seo 0.8.0` 已发布 |
| MCP Registry | `io.github.LevapVeeskela/lv24-seo 0.8.0` 已发布 |
| CI 矩阵 | 运行 `43962847574` 在 Ubuntu、Windows 和 macOS 上全绿 |
| 发布 workflow | 运行 `43964671274` 全绿 |
| 桌面 | `0.6.0` 已发布并捆绑引擎 `0.8.0`；资产名为 `0.6.0` / `-0.6.0-` |

0.8.0 的已知限制：

- `cwv collect` 需要 CrUX API 密钥和本地存储；没有密钥时在任何网络调用前返回 `AUTH_REQUIRED`，仅 PSI 无法填充周报 `cwv` 分区。
- PSI 是实验室数据且绝不存储；`tablet` 会被跳过，因为 PSI 没有该形态。
- CWV 获取日期使用 `report.timezone` 而不是 UTC，因此午夜附近的采集可能落在与 UTC 消费者不同的日期。
- `schedule status` 是文件级的：它将生成的产物与当前规格比较，不询问主机调度器任务是否启用、上次运行或是否成功。在 Windows 上，在 `schedule install` 之外编辑的任务可能仍显示为 `outdated`。
- `backup restore --to` 只解压文件，绝不合并行或设置；归档中没有令牌，因此之后需要重新认证。
- Yandex 指标覆盖取决于提供商返回的内容；缺失指标保持缺失（`null`），`extra_indicators` 不是跨 API 版本的稳定模式。

## 桌面 0.6.0

2026-11-16 发布。它增加可取消的后台运行，只在确认后发送调度器写入同意，捆绑 `lv24-seo 0.8.0`，并把 `MIN_ENGINE_VERSION` 提高到 `0.8.0`，因此已安装的 `0.7.x` 引擎会被报告为不兼容。

变更内容：

- **可取消的后台运行。** `crawl`、`report_weekly`、`logs_analyze`、`backup_create`、`backup_restore` 和 `schedule_install` 接受来自 webview 的稳定 run id。Rust 运行器在 spawn 前注册 `run id → 确切子进程 PID`；其他命令的 run id 会以 `RUN_NOT_CANCELLABLE` 拒绝，因此短读取保持同步路径。运行存在于一个根 `RunStore` 而不是页面上：应用布局显示带类型、耗时、状态和 **Cancel** 的持久横幅，离开路由不会清除它，所有活动运行都会列出，最新的已取消运行会保留到关闭。`run_cancel(runId)` 在确认仍是引擎映像或受跟踪子进程后，只向该确切注册子进程（以及 Unix 上的进程组）发信号；绝不按名称匹配。未知或已完成的运行返回 `false`，UI 不会声称取消。已取消运行返回 `RUN_CANCELLED`，与成功和失败运行分开显示。
- **计划任务安装发送同意。** 引擎 `0.8.0` 使 `schedule install` 默认只生成计划；桌面端请求确认，并只在用户确认其显示的计划后追加 `--allow-write`。外壳仍在 spawn 引擎前以 `CONFIRM_REQUIRED` 拒绝没有 `allowWrite=true` 的安装，因此 webview 无法绕过新的默认值。仅计划预览和仅打印产物仍然可用，安装像其他长任务一样可取消。
- **引擎 0.8.0。** Sidecar 增加 GSC 服务账号、`cwv collect` 写入器、`backup restore --to`、`schedule status`/`uninstall`、更丰富的 Yandex 指标、Metrika 1-based offset 修复和 Windows JSON 输出修复。`properties` 增加 `token_source`，`doctor` 增加 `gsc_auth`。`MIN_ENGINE_VERSION` 为 `0.8.0`，因为强制性的 `schedule install --allow-write` 同意需要它；恢复、组合和 CWV 已经要求 `0.7.0`。
- **外壳与契约。** 契约从 `lv24-seo 0.8.0` 重新生成；增量变化是 `gsc_auth` 检查、`properties.token_source` 和 `config.schema.json` 中的 `providers.gsc.service_account_file`。契约生成器把 `PYTHON_KEYRING_BACKEND` 固定为 null 后端，因此带有真实提供商令牌的开发机不会把令牌存在性泄漏到固定装置中。桌面端尚未为 `schedule status`/`uninstall` 或 `cwv collect` 增加屏幕。

本次发行记录的验证：

| 检查 | 结果 |
|---|---|
| 已发布资产 | `v0.6.0` 上 18 个，覆盖 Windows x64、Linux x64 和 macOS arm64/x64，包括 Windows portable `.zip.sha256` |
| 更新清单 | `latest.json` 报告 `0.6.0` |
| CI | 运行 `43966588931` 全绿 |
| 发布 workflow | 运行 `43969832204` 全绿 |
| 应用内更新 | 在 Windows NSIS 上通过 Rust 更新器验证 `0.5.0 → 0.6.0`：**Desktop 0.6.0**、**Engine 0.8.0** 和引擎就绪 |
| 工作区冒烟测试 | 真实工作区已使用捆绑引擎加载；已检查提供商就绪状态和覆盖率，未暴露查询数据 |
| Sidecar | Windows x64 固定自 PyPI `0.8.0`（`sha256 5fb932c8…`，14,365,502 字节）；Linux 和 macOS 重新构建并通过 rebuild-aware 报告 |

0.6.0 的已知限制：

- 取消不是回滚，也没有任务队列。已取消运行可能留下部分报告、抓取、备份或调度器产物；已取消的就地恢复保留恢复前副本，但可能已替换一个文件，因此重试前请构建新计划。
- 计划任务安装只在确认后、只在本机修改主机。桌面端不管理、修复或卸载任务；请使用 CLI 的 `schedule status`/`schedule uninstall`。
- 恢复替换数据库和配置，绝不合并；令牌被排除，因此需要重新认证。`backup restore --to` 仅限 CLI。
- GSC 服务账号在表单外配置：桌面端没有 `service_account_file` 字段；请在 `seo.toml` 或环境中设置。
- 没有存储的字段行时 CWV 卡片为空；`cwv collect` 是 CLI 命令，最多显示五个模板。
- `MIN_ENGINE_VERSION` 为 `0.8.0`，因此 `0.7.x` 引擎会被拒绝。
- Linux 和 macOS sidecar 固定值仍为 `null`；发布门控依赖 rebuild-aware 报告。

## 引擎 0.7.0

2026-11-16 发布。它增加两阶段项目恢复、只读的多站点组合、按 URL 模板和设备分组的 Core Web Vitals，以及带持久索引事件的模式 v4。CLI 现在有 21 个顶层命令，MCP 接口仍为 12 个工具。

变更内容：

- **两阶段恢复。** `backup restore --file ABS --config ABS` 验证归档并返回计划，包含归档与清单哈希、目标配置和数据目录、当前与归档数据库哈希、配置动作（`create`、`replace` 或 `write_alongside`）以及有效期 300 秒的 `confirm_token`。应用需要 `--allow-write` 和令牌；只有 `--allow-write` 时仅生成计划，只有令牌时返回 `WRITE_DISABLED`，归档变化、工作区变化、令牌过期或重放都会得到 `CONFIRM_REQUIRED`。替换前当前数据库会复制到 `<db>.pre-restore-<utc>`（配置被替换时复制到 `seo.toml.pre-restore-<utc>`），每个成员哈希都会重新校验，恢复后的数据库通过 `PRAGMA quick_check`，文件原子替换。未通过校验的配置会并排写为 `seo.toml.restored-<utc>`。
- **多站点组合。** `portfolio list --root ABS [--limit 1..50]` 在绝对目录下最多三层扫描 `seo.toml`，跳过隐藏目录、`node_modules`、`__pycache__`、`venv` 和符号链接目录，并为每个站点返回一行：配置路径、名称、属性、基础 URL、数据目录、数据库是否存在、抓取次数、报告快照、问题计数和最后活动时间。它不调用提供商、不读取令牌、不写磁盘。损坏的配置或不可读的数据库成为该站点的 `error`，其余站点仍会扫描；扫描上限为 50 个站点，并报告真实 `total` 和 `truncated: true`。
- **模式 v4 与索引事件。** 迁移 v4 增加 `indexing_events`，以 `(provider, property_id, url, event, event_date)` 为键。只要存在存储，`yandex indexing` 和 MCP `yandex_indexing_state` 就会保存提供商报告的按 URL 事件：重放更新 `last_seen` 而不重复，`first_seen` 不可变，`meta.indexing_events` 报告 `new`、`existing`、`skipped` 和 `truncated`，存储失败变成警告而不是提供商读取失败。周报摘要现在读取这些事件，因此 `indexing_event` 证据不再依赖调用方提供行。
- **按模板的 Core Web Vitals。** 当存储中有比较窗口的 CrUX/PSI 字段行时，`report weekly` 和 `seo_weekly_report` 增加 `cwv` 分区，按规范化 URL 模板（`/blog/{id}`）和设备（`phone`、`desktop`、`tablet`）分组。最多显示五个模板，先显示回归项，包含各指标 p75、上一 p75、差值、回归标记和 `poor_metrics`。回归是 p75 上升至少 5%（CLS 高于 0.01），模板 p75 是该组中最差页面的 p75，而不是全站平均。来源聚合、实验室/PSI 分数以及没有 URL 或已知设备的行绝不会并入模板；它们通过 `cwv_template_missing`、`cwv_device_missing`、`cwv_lab_ignored` 和 `cwv_values_ignored` 报告。
- **接口与模式。** 21 个顶层 CLI 命令（14 个组和 7 个命令，新增 `portfolio` 和 `backup restore`）、12 个 MCP 工具（10 个读取类：7 个纯只读和 3 个持久化本地状态的工具；2 个受限写入仍返回 `WRITE_DISABLED`）、3 个资源和 3 个提示不变。模式版本为 4；迁移是增量的，并在下次打开时应用。`yandex_indexing_state` 现在带有 `writes_local_state: true` 和 `readOnlyHint: false`。组合和恢复仅限 CLI。

本次发行记录的验证：

| 检查 | 结果 |
|---|---|
| PyPI | `lv24-seo 0.7.0` 已发布 |
| npm | `@lv24/seo 0.7.0` 已发布 |
| MCP Registry | `io.github.LevapVeeskela/lv24-seo 0.7.0` 已发布 |
| CI | 发布提交上 Linux、Windows 和 macOS 全绿 |

0.7.0 的已知限制：

- `portfolio list` 只报告本地历史；它从不调用提供商，因此本地存储为空的站点没有远程索引状态和流量。
- 组合扫描每次运行上限为 50 个站点；更大的机构需要扫描更窄的根目录。
- `backup restore` 替换文件，绝不合并行或设置。令牌被排除，因此恢复后需要重新认证；被其他 CLI 或桌面进程打开的数据库在 Windows 上无法替换。
- 恢复令牌防止意外或过期应用；它不是访问控制。
- 索引事件仅来自 Yandex Webmaster 索引调用；没有 URL、事件名称或事件日期的行会被跳过，每次调用最多考虑 500 行提供商数据。
- CWV 分区需要存储的 CrUX/PSI 字段行，且最多显示五个模板。CWV 和组合数据不会在变更摘要中归因。

## 桌面 0.5.0

2026-11-16 发布。它在 Backup 页面增加恢复流程、经确认的计划任务安装、Portfolio 页面和 CWV 卡片，捆绑 `lv24-seo 0.7.0`，并把 `MIN_ENGINE_VERSION` 提高到 `0.7.0`，因此 `0.6.x` 引擎被报告为不兼容。

变更内容：

- **恢复。** 备份面板增加恢复区。`pick_backup_archive` 选择归档；第一次调用只生成计划，**Restore now** 在有令牌前保持禁用。应用时显示确认对话框，并用 `--allow-write` 和计划令牌调用 `backup_restore`。计划显示归档与清单哈希、目标配置和数据目录、当前与归档数据库哈希、配置动作以及 300 秒令牌有效期。归档变化、工作区变化、令牌过期或重放都会得到 `CONFIRM_REQUIRED`。
- **计划任务安装。** Integrations 的计划卡片有 **Preview artifact** 和 **Install on this host** 两种模式。安装会在确认对话框（显示配置和任务类型）后为每周或每日报告写入 cron 条目、systemd 用户定时器或 Windows 任务计划程序任务；它只影响本机。
- **组合。** Portfolio 页面在所选目录下最多三层扫描 `seo.toml`，每次扫描最多检查 50 个站点。行包含配置路径、名称、属性、基础 URL、数据目录、数据库是否存在、抓取次数、报告快照、问题计数和最后活动时间。可按未解决问题、名称、最后活动或错误优先排序，按名称、属性或路径过滤；打开一行会通过常规 shell 流程切换工作区。损坏的配置或不可读数据库成为该站点的错误，其余站点仍会扫描。
- **CWV 卡片。** 周报渲染引擎的 `cwv` 分区，按规范化 URL 模板和设备显示上一 p75、差值和回归标记，并显示截断、最早证据日期、跳过行和引擎限制。最多显示五个模板，先显示回归项。
- **外壳与引擎。** 新增白名单命令 `backup_restore`、`portfolio_list` 和 `schedule_install`，都在外壳中做参数校验；`pick_backup_archive` 是新增命令，`pick_directory` 也会批准组合根目录和备份输出目录。契约从 `lv24-seo 0.7.0` 重新生成。

本次发行记录的验证：

| 检查 | 结果 |
|---|---|
| 已发布资产 | `v0.5.0` 上 18 个，包括 Windows portable `.zip.sha256` |
| CI | 发布提交上 Linux x64、Windows x64 和 macOS arm64 + x64 全绿 |
| 应用内更新 | 在 Windows NSIS 上通过 Rust 更新器验证 `0.4.0 → 0.5.0`：**Desktop 0.5.0**、**Engine 0.7.0** 和引擎就绪 |
| Sidecar | Windows x64 固定自 PyPI `0.7.0`；Linux 和 macOS 重新构建并通过 rebuild-aware 报告 |

0.5.0 的已知限制：

- 恢复会替换数据库和配置，绝不合并；`.pre-restore-<utc>` 副本是唯一回滚手段。
- 计划任务安装会修改主机；删除或修复任务需要手动完成。
- 没有 CrUX/PSI 字段行（带 URL 和设备）时 CWV 卡片为空。
- 组合只报告本地历史，每次扫描最多检查 50 个站点。
- 没有取消和后台运行：恢复、计划任务安装、组合扫描或报告构建都会运行到完成。
- `MIN_ENGINE_VERSION` 为 `0.7.0`，因此 `0.6.x` 引擎会被拒绝。

## 引擎 0.6.0

2026-11-16 发布。它增加本地 nginx 日志分析、周报中的归因变更摘要、带模式 v3 的发现/任务生命周期、可移植项目备份和第 12 个 MCP 工具。CLI 现在有 20 个顶层命令。

变更内容：

- **日志分析。** `logs analyze --file ABS [--bot …]` 只读取一个不超过 100 MiB 的本地 nginx JSON 访问日志，返回 `bot_daily` 行（按日期、机器人和状态类的命中、字节和 p95 请求时间）以及带按机器人拆分的 `crawl_waste` 汇总。重定向、错误、资源、`/api/` 调用和带跟踪参数的请求都算浪费，每个请求只计一次。路径必须是绝对路径和普通文件；glob、UNC/设备路径和更大的文件会在读取前以 `INVALID_INPUT` 失败。文件只以只读方式打开一次，不会上传或存储。
- **第 12 个 MCP 工具。** `seo_log_analysis(file, bot="")` 只读（`readOnlyHint: true`、`writes_local_state: false`），不需要服务、存储或工作区，返回与 CLI 相同的 `data`、`meta` 和 `warnings`。
- **归因变更摘要。** 当两个 GSC 窗口可比较且存储中有抓取问题或页面时，周报增加 `Attributed change digest` 分区：每个重要变化都配上候选原因（`new_crawl_issue`、`resolved_crawl_issue`、`indexing_event`、`page_state`、`unexplained`）、置信度、最多三行证据和 `next_action`。没有匹配证据时保持 `unexplained` 并带限制；条目最多 8 个，每个条目证据最多 3 行。
- **任务生命周期（模式 v3）。** `tasks list`、`tasks add` 和 `tasks update` 管理以 `(kind, property_id, url, rule_id)` 为键的发现，状态为 `open`、`in_progress`、`verified`、`dismissed`。`add` 幂等并报告 `created`、`existing` 或 `reopened`；再次发现的已验证项会重新打开，已忽略项保持忽略。只接受文档化的转换，`list` 最新优先且有界（1–1000，默认 200），`--payload` 拒绝形似凭据的键。迁移是增量的。
- **可移植备份。** `backup create --out ABS [--force]` 写入 `lv24-seo-backup-YYYYMMDDTHHMMSSZ.zip`，包含 `manifest.json`（每个成员的大小和 SHA-256）、脱敏的 `seo.toml`（`storage.data_dir` 重置为 `./data`）以及通过 SQLite 备份 API 生成的一致 `data/seo.sqlite3` 副本。密钥、令牌、日志和缓存绝不包含；源为只读，归档原子写入。未实现恢复。
- **接口与模式。** 20 个顶层 CLI 命令（13 个组和 7 个命令）、12 个 MCP 工具（10 个读取类，包括 `seo_log_analysis`，加 2 个仍返回 `WRITE_DISABLED` 的受限写入）、3 个资源和 3 个提示不变。模式版本为 3；`ReportSection` 增加可选的 `total`、`truncated` 和 `data_age` 字段，并发首次打开会重试 WAL 切换而不是在 `SQLITE_BUSY` 上失败。

本次发行记录的验证：

| 检查 | 结果 |
|---|---|
| PyPI | `lv24-seo 0.6.0` 已发布 |
| npm | `@lv24/seo 0.6.0` 已发布 |
| MCP Registry | `io.github.LevapVeeskela/lv24-seo 0.6.0` 已发布 |
| CI | Linux、Windows 和 macOS 全绿 |

0.6.0 的已知限制：

- 机器人识别仅基于 User-Agent：伪造的 UA 不是已验证爬虫，非搜索爬虫归为 `other`。
- 日志分析一次只接受一个不超过 100 MiB 的文件；没有轮转、glob、远程获取或持久日志历史。
- `backup create` 没有恢复命令；清单是手动恢复的契约，令牌被排除。
- 任务仅限 CLI；目前没有 MCP 工具或报告分区使用它们。
- 摘要只解释 GSC 标题变化；Yandex、Metrika、Bing、CrUX 和 PSI 不归因，索引事件仅在调用方提供时出现。

## 桌面 0.4.0

2026-11-16 发布。它增加 Logs、Tasks 和 Backup 页面以及报告摘要卡片，捆绑 `lv24-seo 0.6.0`，并把 `MIN_ENGINE_VERSION` 提高到 `0.6.0`，因此 `0.5.x` 引擎被报告为不兼容。

变更内容：

- **Logs 页面。** 原生 `pick_log_file` 选择一个 nginx JSON 访问日志（不超过 100 MiB）；不是来自对话框或应用自身数据/导出目录的路径会以 `PATH_NOT_APPROVED` 拒绝。页面显示机器人过滤、解析摘要（总数、已解析、已跳过）、带按机器人拆分的抓取浪费、机器人汇总表和 JSON/CSV 导出。机器人仅按 User-Agent，结果标记为分诊。
- **Tasks 页面。** 最新优先的发现，包含属性、类型、状态、规则、URL、时间和存储的证据；支持过滤和最多 500 行的限制。状态变化遵循允许的转换，非法转换会带允许集合被拒绝，添加表单幂等，证据上限 16 KiB 并拒绝形似凭据的键。
- **Backup 页面。** `backup create` 把归档写入导出目录或原生对话框选择的目录；面板显示路径、大小、SHA-256、是否包含数据库、属性和快照数量、成员表以及引擎限制。未实现恢复，面板会说明。
- **摘要卡片。** 周报渲染引擎的归因变更摘要，包含原因、置信度、最多三行证据和下一步操作，以及 `showing N of M`、最早证据日期和跳过行数。
- **外壳与引擎。** 新增允许列表命令 `logs_analyze`、`tasks_list`、`tasks_add`、`tasks_update` 和 `backup_create`，都在外壳中校验参数；`pick_directory` 现在也批准备份输出目录。契约从 `lv24-seo 0.6.0` 重新生成。

本次发行记录的验证：

| 检查 | 结果 |
|---|---|
| 已发布产物 | `v0.4.0` 上共 18 个，包括 Windows 便携 `.zip.sha256` |
| CI | 发布提交上 Linux x64、Windows x64 和 macOS arm64 + x64 全绿 |
| 应用内更新 | `0.3.0 → 0.4.0` 通过 Rust 更新器在 Windows NSIS 上验证：**Desktop 0.4.0**、**Engine 0.6.0** 和 engine ready |

0.4.0 的已知限制：

- 未实现备份恢复；请手动解压归档，并在验证前保留源工作区。
- 机器人分诊仅基于 User-Agent；没有反向 DNS 或已发布 IP 检查。
- 没有取消和后台运行：抓取、日志分析、报告构建、任务刷新或备份都会运行到完成。
- 一次一个日志文件，最多 100 MiB；没有轮转或持久日志历史。
- 摘要是基于证据的分诊，不是因果证明。

## 引擎 0.5.3

2026-11-16 发布。它让代理写入变成两阶段，把抓取移出 MCP 事件循环，为 CI 增加 `--strict`
退出码，并用类型化代码替换通用存储故障。没有模式迁移，也没有新的 CLI 命令或 MCP 工具：接口仍为
十一个工具，变化在于输入、退出码和错误码。

变更内容：

- **两阶段 MCP 写入。** `seo_recrawl_request` 和 `seo_sitemap_submit` 接受 `allow_write`（默认 `false`）、`plan_hash` 和 `confirm_token`。不带令牌的调用是 dry run，返回计划、计划哈希和 300 秒令牌；应用必须回传哈希和令牌。哈希不匹配返回 `CONFIRM_REQUIRED`，重放返回 `status: skipped` 和 `reason: duplicate`，数据源失败会释放声明以便重试。`LV24_SEO_WRITE_SECRET` 必需；空密钥返回 `WRITE_DISABLED`。随附的 `SeoService` 仍没有重新抓取或站点地图写入适配器，因此即使 `allow_write=true`，两个工具仍返回 `WRITE_DISABLED`：契约已就位，数据源调用尚未接通。
- **抓取移出事件循环。** `seo_crawl_site` 在工作线程上运行，使用自己的短生命周期存储，并有 600 秒硬预算。预算耗尽后，客户端收到可重试的 `UPSTREAM_UNAVAILABLE`，建议减小 `max_urls`；工作线程在后台结束，服务器继续响应其他工具。其余工具仍在 owner loop 上串行。
- **`--strict` 与退出码 5。** `stats`、`gsc query`、`yandex queries`、`yandex indexing`、`crawl`、`report weekly` 和 `report diff` 接受 `--strict`。总会设置 `meta.strict`；截断响应保持 `ok: true` 但退出 `5`，并由 `meta.limitations` 说明缺失内容。不带该标志时截断仍退出 `0`。`report diff --markdown` 遵循同一退出码。
- **写入账本跟随 `--config`。** 写入应用从所选工作区的数据目录打开幂等账本，因此 `--config /srv/site/seo.toml` 会把声明记录在 `/srv/site/data`，即使 shell 在别处。此前账本从工作目录解析，会静默关闭重放保护。
- **类型化存储错误。** `STORE_LOCKED`（可重试）、`STORE_CORRUPT`（带 `detail.backup_path`）和 `STORE_UNAVAILABLE` 取代通用 `INTERNAL` 信封。损坏文件会在任何其他操作之前复制到自身旁边；原文件绝不会被移动或删除。三个代码都像 `INTERNAL` 一样退出 `1`。
- **诚实的数据源数据。** 被截断的 GSC 结果完全省略 `total`，而不是把精确计数与 `truncated: true` 并列；`data_age_days` 不低于文档所述 3 天延迟。Metrika 的 `limit` 是页大小：客户端用 `offset` 遍历到 10,000 行和 100 页，把没有 `total_rows` 的完整页标记为截断，并且绝不翻页聚合调用。Bing 从最新行日期推导 `data_age_days`，而不是硬编码 0。已加载的 Yandex 主机若历史为空，返回 `total: 0` 和 `empty_history`，而不是 `degraded_host`；Webmaster 的普通 `count` 不再被当作总计。
- **站点地图范围。** 站点地图自身 origin 之外的 `<loc>`（起始地图 origin 加上每个已读文档的最终 origin）会被丢弃并一次性报告为 `off_origin_loc`，因此索引绝不会把读取器带到另一个站点。
- **`doctor` 把已声明数据目录视为致命项。** 当配置或 `LV24_SEO_DATA_DIR` 指定目录时，缺失或不可用的目录会导致检查失败；`meta.data_dir_declared` 说明属于哪种情况。
- **较小修复。** 含未终止托管块的 crontab 会被保守修复：只删除看起来像 lv24-seo 条目的行，并警告操作员检查 `crontab -l`。抓取会遵守一次 `429` `Retry-After`，而不是把限流当成页面答案。

本次发行记录的验证：

| 检查 | 结果 |
|---|---|
| PyPI | `lv24-seo 0.5.3` wheel 和 sdist 已发布 |
| npm | `@lv24/seo 0.5.3` 已发布并带 `latest` 标签 |
| MCP Registry | `io.github.LevapVeeskela/lv24-seo 0.5.3` 已发布 |
| 发布 workflow | 在打标签的提交上全绿：verify、build、PyPI、npm 和 MCP Registry 任务 |
| 测试 | 1,205 个离线测试通过，包括已安装 wheel 的 CLI 信封契约；Ubuntu、Windows 和 macOS CI 通过 |

0.5.3 的已知限制：

- 引擎服务仍未提供重新抓取或站点地图写入处理器：CLI 应用和每次 MCP 写入调用都返回 `WRITE_DISABLED`，不会发送任何内容。只有 IndexNow 会到达数据源。
- Metrika 遍历每次调用停在 10,000 行和 100 页；更大的表会被截断并说明。
- Bing 对空或没有日期的数据源报告 `data_age_days: 0`；这不是新鲜的证据。
- `STORE_LOCKED`、`STORE_CORRUPT` 和 `STORE_UNAVAILABLE` 没有专用 CLI 退出码；它们退出 `1`，必须从 `error.code` 读取。
- `--strict` 不适用于写入命令；计划有效时 dry run 退出 `0`。
- `doctor` 把不可用的已声明数据目录视为致命项，因此故意缺失的目录现在会导致检查失败而不是警告。

## 桌面 0.3.0

2026-11-16 发布。它把外壳变成覆盖整个工作流的界面：无需终端的入门、抓取屏幕、报告比较与导出、更安全的
设置保存流程、集成片段和诚实的运行状态。它捆绑 `lv24-seo 0.5.3`（与 `0.2.3` 相同），并让
`MIN_ENGINE_VERSION` 保持 `0.5.2`。

变更内容：

- **无需终端的入门。** 三步项目向导（文件夹、站点、检查）通过外壳运行 `lv24-seo init`，在创建任何内容之前显示确切的配置和数据路径，并在文件夹已有配置时提供 **Open existing seo.toml** 而不是覆盖。`settings.json` 中的 `knownConfigs` 记住最多 20 个规范化配置路径，因此重启后可重新激活以前的工作区；外壳仍会校验它们，所以该列表只是便利，不是权限绕过。标题栏的站点芯片打开最多 8 个最近工作区，并把被移动或删除的配置报告为缺失。
- **属性面板。** 仪表板渲染 `lv24-seo properties`：已配置的数据源、目标以及令牌状态（`present`、`missing`、`not required`、`unknown`），并链接到对应设置区。
- **抓取屏幕。** 有边界的 `lv24-seo crawl --json` 运行，带汇总计数、截断徽章、引擎警告和限制；按严重性、规则和文本过滤问题，并使用结果中的分面；表格最多渲染 500 行，而 JSON 和 CSV 导出包含引擎返回的每一行。切换工作区会重置屏幕。
- **报告比较与导出。** 不调用数据源即可比较两个最新存储的周报快照：标题变化、新增/解决/未变问题、机会以及新增或解除的限制，并明确标注 **not comparable** 而不是静默比较。JSON 使用文档化的 `lv24-seo.report/v1` 负载；CSV 为扁平结构（`section,metric,value,delta`）。HTML 报告不变。
- **设置保存流程。** 底部粘性保存栏显示脏状态、变更字段数、校验错误和警告以及上次备份；**Ctrl+S / Cmd+S** 可从页面任意位置保存；**Only changed** 只显示与 `seo.toml` 不同的字段。应用级草稿保护在离开 Settings、切换工作区、重新加载或关闭窗口前询问是否丢弃未保存编辑，并在无法安装关闭保护时明确说明。
- **建议。** 跨标题、操作、查询和页面搜索；按报告顺序或严重性排序；批量 **Queue all visible** 和 **Export all visible**，并说明写入和失败的任务数。
- **集成。** 为 Claude Desktop、OpenCode、VS Code 和 Cursor 生成 JSON 格式的 MCP 片段，并为 Codex CLI 等基于 TOML 的宿主提供 TOML 形式；片段不含令牌。计划运行**仅打印**：屏幕渲染 `lv24-seo schedule print` 产物，绝不安装 cron 条目、unit 或任务。
- **报告窗口与运行状态。** 每个工作区可选择 7、28 或 90 天窗口和 2 或 3 天数据源延迟，按 `seo.toml` 路径保存，统计和周报共用。运行显示实时耗时、上次运行时长和时间戳、截断与限制徽章，并明确说明 `0.3.0` 没有取消按钮。
- **外壳与安全。** 新增允许列表命令 `init`、`schedule_print`（仅活动配置）和 `pick_directory`（原生目录对话框，其结果被批准用于 `init`），持久化并校验的 `knownConfigs`，以及仅用于确认丢弃关闭路径的 `core:window:allow-destroy` 能力。

本次发行记录的验证：

| 检查 | 结果 |
|---|---|
| 已发布产物 | `v0.3.0` 上共 18 个，包括 Windows 便携 `.zip.sha256` |
| CI | 发布提交上 Linux x64、Windows x64 和 macOS arm64 + x64 全绿 |
| 应用内更新 | `0.2.3 → 0.3.0` 通过新的 Rust 更新器在 Windows NSIS 上验证：**Desktop 0.3.0**、**Engine 0.5.3** 和 engine ready |
| 引擎 | `lv24-seo 0.5.3` 不变；契约和已审查的 Windows sidecar 固定值与 `0.2.3` 相同 |

0.3.0 的已知限制：

- 没有取消，也没有后台运行：抓取、报告构建或统计刷新会运行到完成，离开屏幕不会把运行移入队列。
- 计划运行仅打印；不会安装计划任务，也不会编辑 MCP 客户端配置。
- 桌面端不执行数据源写入。
- 配置路径批准按进程生效，外加持久化的 `knownConfigs` 列表；两者之外的路径仍需要原生对话框。
- Windows ACL 加固是尽力而为，操作系统包仍未签名或仅 ad-hoc 签名。

## 桌面 0.2.3

2026-11-16 发布。它把更新下载移入 Rust，让配置路径成为由对话框批准的权限，在打开之前拒绝网络路径，
并修复可能误报保存或工作区状态的 UI。它捆绑 `lv24-seo 0.5.3`，并让 `MIN_ENGINE_VERSION` 保持 `0.5.2`，
因此已安装的 `0.5.2` 引擎仍被接受。

变更内容：

- **更新器移入 Rust。** webview 能力列表只保留 `updater:allow-check`。`update_install` 重新检查端点，拒绝与面板公告不同的版本（`UPDATE_VERSION_MISMATCH`），下载、验证签名并启动安装器；进度以 `update://progress` 到达。`update_cancel` 在安装器启动前丢弃下载并返回 `UPDATE_CANCELLED`；安装开始后面板保持原状，不会声称发生了并未发生的取消。
- **由对话框批准的配置路径。** `pick_config` 记录原生对话框返回的文件；`settings_set` 只接受活动路径或已批准路径，其他一律以 `PATH_NOT_APPROVED` 拒绝。`storage.data_dir` 中的 UNC 共享、`\\?\` 或 `\\.\` 设备会在解析前以 `INVALID_PATH` 和 `detail.reason: network_or_device_path` 拒绝。
- **脱敏与超时。** 引擎 stderr 在到达 webview、日志或诊断包之前会被脱敏，且发生在 300 字符预览截断之前。TOML 解析器错误也会脱敏。超过预算的辅助任务以 `PATH_TIMEOUT` 失败，而不是让屏幕挂起。
- **工作区与 UI 状态。** `shell_status` 报告 `configExists`；被移动或删除的配置显示带 **Choose config** 的工作区缺失横幅，而不是通用统计错误。提供商区块有显式启用开关，它是 `providers.<id>.present` 的唯一写入者。校验是三态的（`valid`、`invalid`、`skipped`），因此双击或切换工作区不再把有效草稿报为无效。跳过链接保持 hash 路由不变，路由级错误边界隔离渲染失败并提供重新加载。
- **发布流水线。** 拉取请求 CI 运行发布脚本测试；Rust 矩阵包含发布所用的 Intel macOS runner；Rust 固定为 `1.95.0`。`latest.json` 在创建草稿之前按 `contracts/latest.schema.json` 校验。一个经过测试的允许列表同时驱动校验和文件与上传列表，Windows 便携 ZIP 附带 `.sha256` sidecar，由发布闸门重新计算并比较。

### 桌面 0.2.3 产物

`0.2.3` 发布 18 个产物：安装器、已签名更新包、Windows 便携 ZIP 及其 `.sha256` sidecar、`latest.json` 和
`SHA256SUMS.txt`。

| 产物 | 平台 | 用途 |
|---|---|---|
| `LV24.SEO.Optimizer_0.2.3_x64-setup.exe` + `.exe.sig` | Windows x64 | NSIS 用户安装器；已签名更新包 |
| `LV24-SEO-Optimizer_0.2.3_x64-portable.zip` + `.zip.sha256` | Windows x64 | 便携构建；仅手动，校验和由发布闸门重新计算 |
| `LV24.SEO.Optimizer_0.2.3_aarch64.dmg` | macOS Apple silicon | 首次安装 |
| `LV24.SEO.Optimizer_0.2.3_x64.dmg` | macOS Intel | 首次安装 |
| `LV24.SEO.Optimizer_0.2.3_aarch64.app.tar.gz` + `.sig` | macOS Apple silicon | 已签名更新包 |
| `LV24.SEO.Optimizer_0.2.3_x64.app.tar.gz` + `.sig` | macOS Intel | 已签名更新包 |
| `LV24.SEO.Optimizer_0.2.3_amd64.AppImage` + `.AppImage.sig` | Linux x64 | AppImage；已签名更新包 |
| `LV24.SEO.Optimizer_0.2.3_amd64.deb`, `LV24.SEO.Optimizer-0.2.3-1.x86_64.rpm` | Linux x64 | 包管理器安装；仅手动 |
| `latest.json` | 全部 | 已签名更新清单 |
| `SHA256SUMS.txt` | 全部 | 每个已发布产物的 SHA-256 |

### 桌面 0.2.3 验证

| 检查 | 结果 |
|---|---|
| 已发布产物 | `v0.2.3` 上共 18 个，包括按归档重新计算的 Windows 便携 `.zip.sha256`；`SHA256SUMS.txt` 覆盖每个已发布产物 |
| CI | 发布提交上 Linux x64、Windows x64 和 macOS arm64 + x64 全绿 |
| 应用内更新 | `0.2.2 → 0.2.3` 在 Windows NSIS 上完成端到端验证：下载、签名验证、passive 安装和重启；界面报告 **Desktop 0.2.3**、**Engine 0.5.3** 和 engine ready |
| Sidecar | Linux 和 macOS sidecar 由发布 workflow 重新构建，rebuild-aware 校验和报告通过；Windows x64 从 PyPI `0.5.3` 固定（`sha256 24b51f43…`，14,175,608 字节） |

## 引擎 0.5.2

这是 0.5.x 系列的缺陷修复版本。它关闭了 0.5.1 之后发现的发布阻塞项：`seo.toml` 中的相对
`storage.data_dir` 会跟随 shell 的工作目录，CLI 构建写入门控时没有带上幂等账本，sitemap 抓取
错误会回显可能携带查询令牌的 URL，并且 GSC 在最后一页恰好填满行数上限时声称数据完整。

无模式迁移、无新 CLI 命令或 MCP 工具。JSON 信封保留现有键；`doctor` 增加附加字段
`meta.data_dir` / `meta.data_dir_source`，并可能携带警告。现有存储无需更改即可打开，已经使用
绝对 `data_dir` 的配置行为完全不变。

变更内容：

- **data-dir 锚定。** `seo.toml` 中写入的相对 `storage.data_dir` 现在相对于该文件所在目录解析，
  因此 `lv24-seo --config /srv/site/seo.toml` 从任何工作目录都会使用 `/srv/site/data`。
  `init` 创建 `<config dir>/data` 并写入 `data_dir = "./data"`。内置默认值（没有 `[storage]`
  块）和 `LV24_SEO_DATA_DIR` 仍有意保持进程作用域。`doctor --json` 报告 `meta.data_dir` 和
  `meta.data_dir_source`（`config` 或 `working directory`），`config show --json` 报告有效路径。
- **绝对调度器路径。** `resolve_config_path` 始终返回绝对、规范化路径。`schedule install` 和
  `schedule print` 嵌入该绝对 `--config` 参数，并使用配置的父目录作为工作目录，因此任务从任何
  调度器工作目录运行都会读取同一配置。
- **可安全重放的 CLI 写入。** 带 `--confirm` 的写命令打开工作区 SQLite 账本并传给
  `WriteGate`。重放同一令牌会返回 `status: skipped` 和 `reason: duplicate`，提供方只被调用一次。
  试运行不打开账本，也不创建数据库。没有初始化工作区时命令仍可运行，但信封会警告：在令牌五分钟
  有效期内没有重放保护。
- **sitemap 警告脱敏。** sitemap 抓取失败只报告异常类型（`HTTPError`、`TimeoutError` 等），
  绝不报告 URL 或查询字符串。失败仍然可见且机器可读，但 `?key=…` 不会泄漏到警告、
  `limitations[]` 或 MCP 负载中。
- **GSC 精确上限的诚实报告。** 恰好填满 50,000 行上限的 GSC 最后一页会报告
  `truncated: true` 和 `rows_cap_50000`；调用方设置更小上限时会产生指名该行数限制的警告。零上限
  也会被报告为上限，而不是空结果。完整的一页不能证明后面没有更多行。
- **可选的脱敏日志。** `LV24_SEO_LOG_LEVEL` 只在两个进程入口安装脱敏处理器：CLI 回调和
  `lv24-seo mcp serve`。未设置变量时不会改变调用方的日志配置。当 stderr 不是终端（管道、
  调度器日志、MCP 宿主）时，每条记录输出一行 JSON；否则输出普通行。MCP 传输只写 stderr；
  stdout 保持协议输出。
- **小型修复。** 崩溃留下的 pending 写声明仍没有 TTL；删除 `data/seo.sqlite3` 会重置账本；
  `doctor` 不会因相对 data-dir 而失败。

本版本记录的验证：

| 检查 | 结果 |
|---|---|
| 离线测试套件 | 1141 passed, 1 skipped |
| `ruff check` | 干净 |
| `ruff format --check` | 干净 |
| `mypy src` | 干净 |
| MCP registry `--check` | 干净（接口面未变） |

0.5.2 的已知限制：

- 通过符号链接访问的配置会把 data-dir 锚定在链接旁，而不是目标旁，因为符号链接被有意保留。
  `LV24_SEO_DATA_DIR` 仍是进程作用域覆盖。
- 崩溃留下的 pending 写声明没有 TTL，会被视为进行中，直到操作员释放。这是有意为之：错误的
  重试可能重复提供方写入。
- 没有 data-dir 就没有重放保护；令牌在完整五分钟窗口内仍然有效。
- 恰好有 50,000 行 GSC 数据且上限后没有更多行的站点也会被报告为截断。这是有意为之：完整一页
  不能证明不存在下一行。
- 日志仍是可选项。脱敏规则覆盖敏感键、已知令牌前缀和不透明长值，但不保证识别每种提供方特有的
  密钥形态。

## 桌面 0.2.2 产物

`0.2.2` 是 `0.2.x` 预览的加固补丁。它修复了引擎 sidecar 被占用导致的更新失败，使 Rust 桥以
持久且私密的方式写入配置和设置，清除过期的 UI 状态，并捆绑 `lv24-seo 0.5.2`。

| 产物 | 平台 | 用途 |
|---|---|---|
| `LV24.SEO.Optimizer_0.2.2_x64-setup.exe` + `.exe.sig` | Windows x64 | 当前用户 NSIS 安装器；已签名更新包 |
| `LV24-SEO-Optimizer_0.2.2_x64-portable.zip` | Windows x64 | 便携构建；仅手动 |
| `LV24.SEO.Optimizer_0.2.2_aarch64.dmg` | macOS Apple silicon | 首次安装 |
| `LV24.SEO.Optimizer_0.2.2_x64.dmg` | macOS Intel | 首次安装 |
| `LV24.SEO.Optimizer_0.2.2_aarch64.app.tar.gz` + `.sig` | macOS Apple silicon | 已签名更新包 |
| `LV24.SEO.Optimizer_0.2.2_x64.app.tar.gz` + `.sig` | macOS Intel | 已签名更新包 |
| `LV24.SEO.Optimizer_0.2.2_amd64.AppImage` + `.AppImage.sig` | Linux x64 | AppImage；已签名更新包 |
| `LV24.SEO.Optimizer_0.2.2_amd64.deb`, `LV24.SEO.Optimizer-0.2.2-1.x86_64.rpm` | Linux x64 | 包管理器安装；仅手动 |
| `latest.json` | 全部 | 已签名更新清单 |
| `SHA256SUMS.txt` | 全部 | 每个已发布产物的 SHA-256 |

Windows 安装器需要 Windows 10/11 x64 和 WebView2 运行时；NSIS 安装器可以获取它，
portable ZIP 不能。Linux 包在 Ubuntu 22.04 上构建，glibc 2.35 基线，仅 x64。macOS
需要 macOS 13 或更高；Apple silicon 使用 `aarch64` DMG，Intel 使用 `x64` DMG。

### 更新前清理 sidecar

引擎 sidecar 位于已安装的资源目录中，因此正在运行的 `lv24-seo` 进程会锁定该文件，NSIS 安装器
无法替换它。安装器启动前，外壳调用 `prepare_update`，只停止**本应用实例在启动时登记的引擎
PID**。不会按映像名称匹配，因此另一个已安装副本、便携构建、终端中的 `lv24-seo` 或无关进程都
不会被触碰。短暂等待（2 秒）确认进程已退出。

如果清理失败，安装会被 `UPDATE_ENGINE_BUSY` 阻止，而不是启动一个会在中途失败的安装器。该错误
可重试：关闭占用 sidecar 的运行，然后再次点击按钮。

### 密钥与配置

- Yandex Metrika 在提供方列表、Settings 徽章、密钥对话框和 en/ru/zh 标签中保留自己的 auth
  提供方（`metrika`、`yandex_metrika_token`）。它绝不借用 Webmaster 令牌。
- 桌面端和 CLI 每个提供方共享**同一个操作系统钥匙串条目**（服务 `lv24-seo`）。在终端通过
  `lv24-seo auth set --provider <p> --stdin` 输入的令牌会出现在桌面的 `auth status` 中，无需
  重新输入；桌面端输入的令牌对 CLI 可见。
- 通过 `LV24_SEO_*` 提供的令牌在 UI 中显示为**只读**：桌面端无法删除环境变量，因此会明确说明，
  而不是提供一个无效的删除按钮。`auth logout` 返回 `deleted: false` 时会如实展示。
- 工作区、报告、doctor 和密钥状态会在工作区变化或引擎离线时清除。无法执行的操作会被禁用，而不是
  点击后失败。en/ru/zh 消息目录保持一致；缺少键是测试失败。
- 配置和设置写入是原子且 **fsync** 的（文件和父目录）。临时草稿和备份权限为 `0600`；配置读取
  上限为 8 MiB；设置按字段加载；Windows 保留设备名和结尾点/空格在每个路径组件中都会被拒绝。
  配置验证的 stderr 在到达 UI 或日志前会脱敏。

## 自动更新矩阵

| 包类型 | 应用内更新 | 行为 |
|---|---|---|
| Windows NSIS | 是 | 下载已签名 setup `.exe`，停止受跟踪的 sidecar PID，以 passive 模式运行安装器，重启 |
| macOS `.app` | 是 | 下载已签名 `.app.tar.gz`，替换应用，重启 |
| Linux AppImage | 是 | 下载已签名 AppImage，替换，重启 |
| Windows portable ZIP | 否 | Settings 指向发布页；下载并解压新 ZIP |
| Linux deb | 否 | Settings 指向发布页；用包管理器升级 |
| Linux rpm | 否 | Settings 指向发布页；用包管理器升级 |
| MSI | 否 | 不生产 MSI；MSI 安装按手动处理 |
| 未知包类型 | 否 | Settings 指向发布页 |

仅手动是刻意设计。deb 或 rpm 安装由包数据库管理；MSI 不由本项目生产，NSIS 更新包无法替换它；
portable ZIP 没有可替换的安装器，且可能位于可移动介质上。桌面端报告已安装的包类型，并对这些
情况禁用应用内安装器。它不会假装手动包已被更新。

Windows NSIS 路径现已完成九次端到端验证：`0.2.0 → 0.2.1`、`0.2.1 → 0.2.2`、
`0.2.2 → 0.2.3`、`0.2.3 → 0.3.0`、`0.3.0 → 0.4.0`、`0.4.0 → 0.5.0`、`0.5.0 → 0.6.0`、`0.6.0 → 0.7.0`
和 `0.7.0 → 0.8.0`。第九次运行中，已安装的 `0.7.0` 通过 Rust 更新器升级，下载并验证已签名包，安装并重启后
报告 **Desktop 0.8.0**、**Engine 0.10.0** 且引擎就绪；Bing URL 提交、站点地图、抓取问题和配额卡片已加载。
`0.9.7 → 0.9.8` 是下一个应用内更新来源。任何带应用内更新器的 `0.2.x` 安装都可直接升级到 `0.9.8`；
`0.1.0` 没有更新器，需要一次手动安装。

`0.2.1 → 0.2.2` 更新由旧的 `0.2.1` 更新器执行，其中没有新的受跟踪 PID 清理。如果首次更新期间
有 sidecar 正在运行，请在其退出后重试，或手动安装 `0.2.2`。`0.2.2 → 0.2.3` 及后续更新使用受跟踪 PID
清理，并在无法停止受跟踪 sidecar 时以 `UPDATE_ENGINE_BUSY` 阻止。

## 发布流水线

桌面 workflow 是手动且 owner-gated 的。它没有 push、pull-request 或 tag 触发器。所有者启动
**Actions → Desktop build → Run workflow** 并批准 `desktop-release` 环境；非所有者运行会被跳过。

| 输入 | 默认值 | 含义 |
|---|---|---|
| `engine_version` | `0.15.2` | sidecar 中捆绑的精确引擎版本 |
| `signed` | `false` | 请求操作系统签名/公证；此零支出仓库未配置 |
| `publish` | `false` | 所有矩阵构建通过后创建 GitHub release |
| `tag` | 空 | `vX.Y.Z` 发布标签；`publish=true` 时必填 |

默认值与 `0.9.8` 固定版本一致。如果传入不同版本，发布门控会拒绝清单不匹配。

| Runner | Target | 包 |
|---|---|---|
| `windows-latest` | `x86_64-pc-windows-msvc` | NSIS |
| `ubuntu-22.04` | `x86_64-unknown-linux-gnu` | AppImage、deb、rpm |
| `macos-15` | `aarch64-apple-darwin` | DMG + app |
| `macos-15-intel` | `x86_64-apple-darwin` | DMG + app |

所有 runner 都是标准 GitHub-hosted runner。不使用更大 runner、付费分钟、付费存储或付费签名
服务。构建产物保留 7 天；GitHub release 是持久分发渠道。

## Sidecar 固定与校验和

发布 sidecar 是 PyInstaller **onedir** 树，在匹配的主机上构建；PyInstaller 不交叉编译。引擎、
Python、Pydantic、Typer 和 PyInstaller 版本固定在 `scripts/cli-checksums.json`。`0.9.8` 保持
引擎 `0.15.2`（与 `0.9.7` 相同）、Python `3.12`、Pydantic `2.14.3`、Typer `0.29.0` 和 PyInstaller `6.22.3`。

PyInstaller onedir 输出不是字节可复现的。因此校验和政策分为三部分：

- **本地发布构建 — 严格。** `scripts/verify-sidecar.mjs` 必须匹配已提交的 SHA-256 和大小；
  `--write` 在审查后更新固定值。`null` 表示“尚未审查”，不是“已验证”。
- **CI 重建 — 重建感知。** 构建 job 以 `--no-hash` 运行验证器，并把实际 SHA-256 记录到
  `release/sidecar-checksums-<target>.json`。
- **发布门控 — 基于报告。** 发布 job 要求每个交付 target 都有有效报告：target 名称匹配、
  `hashPolicy: "rebuild"`、`ok: true`、64 位十六进制哈希、正大小和精确引擎版本。

对于 `0.9.5`，Windows x64 有已审查的本地固定值（`cd70636a…1922`，14,607,761 字节）；Linux 和 macOS sidecar 由发布 workflow 重新构建并通过
rebuild-aware 报告，其已审查固定值仍为 `null`，直到在这些主机上审查本地构建。`0.9.6` 的 Windows 固定值没有沿用，因为可执行文件随引擎变化。校验和报告是 CI 证据，不是发布产物。
`SHA256SUMS.txt` 覆盖安装器、更新包、签名和 `latest.json`；sidecar 可执行文件位于这些包内，
不单独列出。手动安装的用户应使用 `SHA256SUMS.txt` 校验下载的产物。

```bash
node scripts/verify-sidecar.mjs \
  --root src-tauri/engine \
  --target x86_64-pc-windows-msvc \
  --engine-version 0.15.1
```

## `latest.json`、签名与发布

更新签名使用免费的 Ed25519/minisign 密钥，与操作系统代码签名分开。公钥内嵌在应用中；私钥是
仓库密钥，只传给构建步骤。启用了 `requireSignedVersion`，因此公告版本绑定到已签名包。更新器
只接受高于当前版本的版本，因此不能降级。

`scripts/stage-release-assets.mjs` 展平并规范化包名，写出各平台的 `updater-<platform>.json`
元数据。`scripts/merge-latest-json.mjs` 将它们合并为 `latest.json`：

- 必需的通用键：`windows-x86_64`、`linux-x86_64`、`darwin-aarch64`、`darwin-x86_64`；
- 更新器探测的 bundle 别名：`windows-x86_64-nsis`、`linux-x86_64-appimage`、
  `darwin-aarch64-app`、`darwin-x86_64-app`；
- 可选的 `linux-x86_64-deb` 和 `linux-x86_64-rpm`，仅在 Tauri 生成对应签名时；
- 每个 URL 都指向 `releases/download/<tag>/` 下；
- 每个签名都与磁盘上的 `.sig` 文件核对；
- 每个引用的产物都必须存在；
- 说明来自 `docs/releases/<version>.md`（如果存在）。

发布先创建为 **draft**。产物在 draft 状态下上传，`latest.json` 最后上传，然后 job 通过
`gh release edit --draft=false` 发布并核对远程产物名称。`releases/latest/download/latest.json`
只会解析到已发布版本，因此用户不会看到上传到一半的清单。重跑会复用现有 draft、清空其产物，
并拒绝覆盖已发布版本。

## 版本固定

桌面版本必须在 `package.json`、`src-tauri/tauri.conf.json`、`src-tauri/Cargo.toml`、Git 标签
和发布标题中一致。引擎固定值位于 `scripts/cli-checksums.json`；workflow 显式传入
`engine_version`，发布门控要求它与清单一致。

当前源码中 `src-tauri/src/commands.rs` 的 `MIN_ENGINE_VERSION` 为 `0.15.1`。`0.9.5` 捆绑引擎
`0.14.0`，因此最低版本与捆绑引擎一致，`0.13.x` 引擎会被视为不兼容。外壳接受不低于该
版本的引擎，并把更旧版本标记为离线并显示通知。更新的引擎会通过门控，但不是发布测试过的固定
版本。开发构建可通过 `LV24_SEO_BIN` 使用其他版本；UI 会将其标记为外部并仍检查最低版本。只有
设置 `LV24_SEO_ALLOW_PATH_ENGINE=1` 时才使用 `PATH` 中的引擎。

## 从 0.1.0 一次性升级

`0.1.0` 没有更新器、端点和公钥。它无法发现或安装 `0.9.8`。请手动下载并安装一次 `0.9.8`
（Windows 上的 NSIS 安装器或便携 ZIP）。之后，`0.9.8` 安装在使用支持自动更新的包类型时，
可以自动更新到后续版本。

## 更早的版本

- **引擎 0.15.2** 在 `auth status` 中为每个数据源增加 `access`（`service_account`、`token`、`oauth`、`none`），把数据访问与可选 OAuth 分开。
- **桌面 0.9.7** 捆绑引擎 `0.15.2`，但仍从 OAuth 推导 Connected；**桌面 0.9.8** 使用数据访问摘要完成徽章修复。
- **桌面 0.9.6** 在保存的令牌或服务账号已连接数据源时把 OAuth 标为可选；在配置真实 OAuth 客户端前 Connect 保持禁用。
- **引擎 0.15.1** 在构建同意 URL 前以 `CONFIG_INVALID` 拒绝文档中的占位 OAuth client id；真实 id 和令牌流程不变。
- **引擎 0.15.0** 新增四个抓取规则包（`security-headers`、`tls-certificate`、`schema-required`、`a11y-basics`），规则集从 30 增至 34。
- **桌面 0.9.5** 捆绑引擎 `0.15.1` 和 `MIN_ENGINE_VERSION` `0.15.1`，加入四个规则包，并在 OAuth 客户端缺失或配置错误时禁用 Connect。
- **引擎 0.14.1** 通过生成的 `.vbs` 启动器和 `wscript.exe //B //Nologo` 隐藏 Windows 计划任务，提供三个状态产物和一次性重装。
- **桌面 0.9.4** 捆绑引擎 `0.14.1` 和 `MIN_ENGINE_VERSION` `0.14.1`；04:00 任务不再打开控制台窗口，卡片不变。
- **桌面 0.9.3** 在 Connect 卡片中加入 OAuth 就绪状态、中性 unavailable 后备，并且不渲染任何令牌或密钥；引擎 `0.14.0` 和 sidecar 固定不变。
- **引擎 0.14.0** 加入 OAuth 就绪诊断：`auth status` 的 `oauth` 对象、`doctor` 检查、八个稳定代码和记录的作用域，不调用数据源。
- **桌面 0.9.2** 加入只读 Indexing automation 卡片，捆绑引擎 `0.14.0` 并把 `MIN_ENGINE_VERSION` 提升到 `0.14.0`。

- **引擎 0.13.0** 加入 Google Search Console 与 Yandex Webmaster/Metrika 的 OAuth 连接器、钥匙串令牌、`[auth.gsc]`/`[auth.yandex]` 和 `auth set --provider *_oauth_secret` 路径，CLI 数量、MCP 工具和模式不变。
- **桌面 0.9.1** 加入 OAuth Connect 卡片，捆绑引擎 `0.13.1` 并把 `MIN_ENGINE_VERSION` 提升到 `0.13.1`；没有新的写入面。

- **引擎 0.11.0** 增加全平台读取深度：GSC URL Inspection、站点地图和可筛选的搜索分析；Yandex 事件/站点地图/历史/队列和受限重新抓取；Bing 页面/流量/抓取/URL/关联；自然搜索 Metrika；CrUX 历史和 PSI 审计；24 个 CLI 命令和 12 个工具。
- **引擎 0.10.0** 把 Bing URL 提交变成受限的 `SubmitUrlbatch` 写入，并增加只读配额、站点地图源和抓取问题视图、23 个 CLI 命令和 12 个工具。
- **桌面 0.8.0** 增加了 Bing URL 提交和只读站点地图、抓取问题和配额卡片，捆绑引擎 `0.10.0`，并把 `MIN_ENGINE_VERSION` 提高到 `0.10.0`。
- **桌面 0.7.0** 增加了 Bing 索引面板（站点地图计划/应用、从站点地图运行 IndexNow、Site Scan 打开器）和每会话写入密钥，捆绑引擎 `0.9.0`，并把 `MIN_ENGINE_VERSION` 提高到 `0.9.0`。
- **引擎 0.9.0** 把 Bing 站点地图提交变成受限的 `SubmitFeed` 写入，增加从有界站点地图一键运行 IndexNow 和 MCP 可选 `provider` 输入，同时保留 22 个 CLI 命令和 12 个工具。
- **桌面 0.5.0** 增加了恢复流程、经确认的计划任务安装、Portfolio 页面和 CWV 卡片，捆绑引擎 `0.7.0`，并把 `MIN_ENGINE_VERSION` 提高到 `0.7.0`。
- **引擎 0.7.0** 增加了两阶段恢复、只读组合、按 URL 模板和设备的 CWV、带 `indexing_events` 的模式 v4 和 21 个 CLI 命令。
- **桌面 0.4.0** 增加了 Logs、Tasks 和 Backup 页面及报告摘要卡片，捆绑引擎 `0.6.0`，并把 `MIN_ENGINE_VERSION` 提高到 `0.6.0`。
- **引擎 0.6.0** 增加了本地 nginx 日志分析和第 12 个 MCP 工具、归因变更摘要、带模式 v3 的任务生命周期、可移植备份和 20 个 CLI 命令。
- **桌面 0.3.0** 增加了项目向导、抓取屏幕、报告比较与导出、设置保存流程、集成、按工作区的报告窗口和运行状态。
- **引擎 0.5.3** 让 MCP 写入变成两阶段，把抓取移出事件循环，增加 `--strict` 退出码 `5`、类型化存储错误
  和诚实的 GSC/Metrika/Bing/Yandex 数据。
- **桌面 0.2.3** 把更新安装移入 Rust 并支持真实取消，让配置路径成为由对话框批准的权限，拒绝网络和设备
  路径，并在 webview 之前脱敏引擎输出。
- **桌面 0.2.2** 修复了 sidecar 被锁定导致的更新失败，让配置写入持久且私密，清理了过期 UI 状态，
  并捆绑引擎 `0.5.2`。
- **引擎 0.5.2** 把相对 `storage.data_dir` 锚定到配置文件，把写入账本接入 CLI 应用，脱敏站点地图
  抓取错误，并把恰好填满上限的 GSC 页面报告为截断。
- **桌面 0.2.1** 修复了 Yandex Metrika 令牌接口，并明确了 CLI/桌面共享钥匙串。它是第一个通过
  应用内更新器从 `0.2.0` 交付的版本。
- **桌面 0.2.0** 是首个多平台版本：Windows NSIS 和便携 ZIP、Linux AppImage/deb/rpm、macOS
  DMG 和已签名更新包。
- **引擎 0.5.1** 修复了写入门控重试、抓取文本上限、MCP 注解和可达限制。它把恰好达到上限的
  GSC 最后一页视为完整；`0.5.2` 改变了这一判断，把完整最后一页视为可能截断。

## 回滚

没有自动降级。回滚是手动安装旧版本。

| 故障 | 响应 |
|---|---|
| 安装器有问题但应用可用 | 发布修复补丁；不要在同一标签下覆盖产物 |
| `latest.json` 有问题 | 发布修复补丁；draft 门控防止部分清单可见 |
| 更新密钥泄露 | 轮换密钥，发布带新公钥的手动版本；自动更新无法跨越轮换 |
| 引擎回归 | 固定之前的引擎版本，重建并发布补丁 |
| 需要旧桌面版本 | 手动安装；更新器拒绝降级 |

不要移动或复用已发布标签。保留上一版本产物用于回滚。如果需要禁用端点，请发布手动版本并记录。

## 校验下载

`SHA256SUMS.txt` 覆盖每个已发布产物。校验你准备安装的文件：

```bash
sha256sum -c SHA256SUMS.txt --ignore-missing
```

在 macOS 上，基础系统提供 `shasum -a 256 -c SHA256SUMS.txt`。在 Windows 上，将
`Get-FileHash <file> -Algorithm SHA256` 与对应行比较。不要运行哈希不匹配的文件。

默认情况下，操作系统包未签名（Windows、Linux）或仅 ad-hoc 签名（macOS）。更新签名认证的是
更新，而不是首次手动下载。SmartScreen 和 Gatekeeper 警告是预期行为；校验校验和并使用文档化的
**More info → Run anyway** 或 **Open Anyway** 流程。不要全局禁用这些保护。

更新信任见[安全与隐私](/zh/security/)，sidecar 布局见[架构](/zh/architecture/)。

Source: `_source/engine-releases-0.15.2.md`, `_source/engine-releases-0.15.1.md`, `_source/engine-releases-0.15.0.md`, `_source/engine-releases-0.14.1.md`, `_source/engine-releases-0.14.0.md`, `_source/engine-CHANGELOG.md`, `_source/engine-releases-0.13.1.md`, `_source/engine-releases-0.13.0.md`, `_source/engine-releases-0.12.2.md`, `_source/engine-releases-0.12.1.md`, `_source/engine-releases-0.12.0.md`, `_source/engine-releases-0.11.0.md`, `_source/engine-releases-0.10.0.md`, `_source/engine-releases-0.9.0.md`, `_source/engine-releases-0.8.0.md`, `_source/engine-releases-0.7.0.md`, `_source/engine-releases-0.6.0.md`, `_source/engine-releases-0.5.3.md`, `_source/engine-releases-0.5.2.md`, `_source/desktop-releases-0.9.8.md`, `_source/desktop-releases-0.9.8-update.md`, `_source/desktop-releases-0.9.7.md`, `_source/desktop-releases-0.9.7-update.md`, `_source/desktop-releases-0.9.6.md`, `_source/desktop-releases-0.9.6-update.md`, `_source/desktop-releases-0.9.5.md`, `_source/desktop-releases-0.9.5-update.md`, `_source/desktop-releases-0.9.4.md`, `_source/desktop-releases-0.9.4-update.md`, `_source/desktop-releases-0.9.3.md`, `_source/desktop-releases-0.9.3-update.md`, `_source/desktop-releases-0.9.2.md`, `_source/desktop-releases-0.9.1.md`, `_source/desktop-releases-0.9.0.md`, `_source/desktop-releases-0.8.0.md`, `_source/desktop-releases-0.7.0.md`, `_source/desktop-releases-0.6.0.md`, `_source/desktop-releases-0.5.0.md`, `_source/desktop-releases-0.4.0.md`, `_source/desktop-releases-0.3.0.md`, `_source/desktop-releases-0.2.3.md`, `_source/desktop-releases-0.2.2.md`, `_source/desktop-releases-0.2.1.md`, `_source/desktop-releases-0.2.0.md`, `_source/desktop-release.md`, `_source/desktop-security.md`.
