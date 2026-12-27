# QX_rules 项目规则

本文件为 `kiki0-zz/QX_rules` 仓库的常驻项目规则。所有针对本仓库的插件开发、维护、网站发布与 Loon 同步操作均需遵守以下规范。

## 开发与协作规范

- **方案先行确认（强制）**：凡涉及界面调整、功能增删、结构改动或方案变更，**必须先向用户给出清晰方案（必要时附示意图）并等待用户明确确认后再修改代码与提交**，禁止跳过确认直接改动。

## 插件新增 / 更新同步规则

- **日常默认同步（两联：仓库 → 用户 Loon）**：每次新增插件或更新现有插件，默认只执行 **GitHub 仓库（`main` 分支）→ 用户本机 Loon** 两联流程。**仓库与用户 Loon 两处版本完全一致即算完成。**
- **网站按需发布（不随每次插件更新自动推送）**：`https://hub.kikinode.top`（Cloudflare Worker `kiki-hub`）**平时不要每次顺手部署**；改为隔一段时间（如每 7 天或每 14 天）或**等用户明确指示推送/同步网站时**，再批量把仓库内积累的新增/改动插件同步上站。

### 1. 仓库（`kiki0-zz/QX_rules` 的 `main` 分支）

- **存放目录**：插件统一放在 `loon/master/` 下。
- **命名规范**：`#!name = 功能@kiki`（**中间无空格**，例如 `中国电信去广告@kiki`、`苹果分流@kiki`）。
- **图标规范**：`#!icon` 必须使用对应 App / 服务的**官方图标**（优先 App Store `mzstatic.com` 高清图标或可靠的官方图标源）。
- **版本号规范（十进制顺位进位）**：`#!desc` 开头必须前置 `vX.Y.Z` 版本号（例如 `v1.0.0 ...`）；新插件统一从 `v1.0.0` 起步，每次迭代按 `+0.0.1` 顺序递增（`v1.0.0 → v1.0.1 → ... → v1.0.9`），满 `.9` 进一（`v1.0.9 → v1.1.0`，`v1.9.9 → v2.0.0`），不跨段跳号，并同步更新 `#!date`。
- **README 同步**：在 `README.md` 的「插件订阅」表格中同步新增或更新对应一行（包含插件名、简明说明、MITM 标识、jsDelivr 与 GitHub raw 订阅链接）。
- **Git 提交与推送**：**只推 `main` 分支**；同一批相关改动（插件、脚本、README 等）批量合并成**一次 `git push`**，不要零碎多次推送或额外开分支。

### 2. 用户 Loon（通过 `loon-mcp` / `scripts/loon_mcp.py`）

- **订阅源**：用户本机 Loon 一律安装 **GitHub raw 订阅**（`https://raw.githubusercontent.com/kiki0-zz/QX_rules/main/loon/master/<文件名>.plugin`），确保更新及时无 CDN 缓存延迟。
- **安装后验证**：必须通过 Loon MCP 验证目标插件**已存在、版本与仓库一致、且处于 `enabled` 启用状态**。
- **删除 / 更新定位**：删除或更新插件时必须使用**确切的订阅 URL**；如果通过插件列表无法直接匹配到确切 URL，先读取当前激活 profile 的 `[Plugin]` 段获取准确订阅 URL 再执行操作。

### 3. 网站（`https://hub.kikinode.top`，Cloudflare Worker `kiki-hub` · 仅在用户要求时执行）

**仅当用户明确要求推送 / 同步网站（例如定期 7 天 / 14 天批量更新）时执行本节**：

- **卡片规范**：在 `PLUGINS` 列表中批量核对并新增或更新对应插件卡片：
  - **分类**：仅使用 `去广告` / `分流` / `工具` 三类（与 `.list` 分流规则区分）。
  - **MITM 标签**：按插件实际情况设置 `mitm: true/false`（需要 MITM 时展示「需 MITM」标签）。
  - **简介**：控制在精炼的**一行简介**。
  - **不显示版本号**：数据项中的 `version` 与仓库插件版本保持一致以便核对，但页面卡片 UI **不显示版本号**。
  - **操作按钮**：保留 **导入（`loon://import?plugin=...`）+ 复制订阅**。
- **部署与许愿池保护**：
  - 修改前先通过 Cloudflare API（使用 `$CLOUDFLARE_API_TOKEN`）读取当前线上 `kiki-hub` Worker 源码与配置作为基准，避免被过期的本地 `site/index.html` 覆盖；更新后同步刷新仓库内的 `site/index.html`。
  - 部署 `kiki-hub` 时，**必须完整保留许愿池 API 路由（`/api/feedback`、`/api/feedback/vote`）以及 `FEEDBACK` KV Namespace 绑定**（动态读取现有 bindings 后原样带回，禁止清空绑定）。
- **移动端自检**：每次网站部署后必须使用 **390px 移动端视口**自检并截图验证（确认卡片排版无溢出、图标加载正常、MITM 标签与一行简介完整、导入/复制按钮及许愿池入口正常）。

## 完成前验收清单

- **日常插件新增 / 更新（默认）**：
  1. **仓库**：`loon/master/<插件>.plugin` 版本号（`#!desc` 前置 `vX.Y.Z`）、官方图标、命名、以及 `README.md` 表格已同步并一次性推送至 `main`。
  2. **用户 Loon**：已加载最新 raw 订阅，校验插件存在、版本一致且 `enabled`。
  3. **网站**：默认不推送，等待用户明确通知后再批量同步。
- **网站批量发布（用户明确要求时）**：
  - `hub.kikinode.top`（`kiki-hub`）所有卡片信息与仓库最新版本一致、许愿池 API 与 `FEEDBACK` KV 绑定完好、`site/index.html` 已同步、390px 移动端自检截图通过。

## 安全规范

- 本仓库为**公开仓库**，严禁在任何文件或提交中写入 `LOON_MCP_URL`、`LOON_MCP_TOKEN`、`CLOUDFLARE_API_TOKEN`、Cloudflare Account ID / KV Namespace ID、机场订阅链接、节点凭据或 MITM 证书私钥。
- 所有外部服务调用均通过环境密钥变量（`$LOON_MCP_URL`、`$LOON_MCP_TOKEN`、`$CLOUDFLARE_API_TOKEN`）动态完成。
