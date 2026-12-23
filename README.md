# QX_rules

Loon 分流规则、去广告与功能插件、以及脱敏主配置模板集合。

仓库内容按个人日常使用维护，覆盖 ChatGPT、Claude、Google、Meta、Twitter、Telegram、YouTube、TikTok、Spotify、Cloudflare、Tailscale、起点读书、国内 IP 兜底以及部分常用 App 的规则和插件。

> 规则和脚本会受到目标服务、客户端版本和网络环境变化影响。使用前请阅读对应文件内容，并遵守当地法律、目标服务条款和版权要求。

## 项目结构

```text
QX_rules/
├── Cloudflare.list      # Cloudflare 远程分流规则（保持根目录兼容）
├── loon/master/         # Loon 分流规则（.list）、插件（.plugin）与脱敏主配置（.lcf）
├── js/                  # 插件引用的辅助脚本（.js）
├── tools/ptzone-mobile/ # PTZone-Mobile.plugin 的构建与测试源码
├── scripts/             # Loon MCP CLI 自动化脚本
└── README.md
```

## Loon 规则

目录：[loon/master](loon/master/)

### 分流规则（`.list`）

| 文件 | 内容 |
| --- | --- |
| [Cloudflare.list](Cloudflare.list) | Cloudflare 相关域名与网段 |
| [Chatgpt.list](loon/master/Chatgpt.list) | ChatGPT / OpenAI 相关域名和网段 |
| [Claude.list](loon/master/Claude.list) | Claude、Anthropic、Claude Code 相关域名 |
| [GeoIP_CN.list](loon/master/GeoIP_CN.list) | 国内 IP 兜底（仅含 `GEOIP,CN`，挂在 `ChinaASN.list` 之后并选 `DIRECT`） |
| [Google.list](loon/master/Google.list) | Google 服务和相关资源 |
| [Luokewangguo.list](loon/master/Luokewangguo.list) | 《洛克王国：世界》及腾讯服务、HTTPDNS |
| [MahjongSoul.list](loon/master/MahjongSoul.list) | 雀魂麻将分流规则 |
| [Meta.list](loon/master/Meta.list) | WhatsApp、Instagram、Facebook、Messenger 与共享媒体/登录域名合并规则 |
| [Pornhub.list](loon/master/Pornhub.list) | Pornhub、CDN 和页面依赖域名 |
| [Qidian.list](loon/master/Qidian.list) | 起点读书及阅文核心域名（福利中心广告放行需在本地 `[Rule]` 配置） |
| [Speedtest.list](loon/master/Speedtest.list) | Ookla Speedtest |
| [Spotify.list](loon/master/Spotify.list) | Spotify 稳定分流规则（[说明](loon/master/Spotify.README.md)） |
| [Tailscale.list](loon/master/Tailscale.list) | Tailscale 控制面与 DERP 域名 |
| [Telegram.list](loon/master/Telegram.list) | Telegram 域名、IPv4 和 IPv6 网段 |
| [Tiktok.list](loon/master/Tiktok.list) | TikTok、视频 CDN 和 ByteDance 海外域名 |
| [Twitter.list](loon/master/Twitter.list) | X / Twitter 稳定分流规则 |
| [YouTube.list](loon/master/YouTube.list) | YouTube、视频 CDN 和图片资源 |

### 插件（`.plugin`）

| 文件 | 内容 | 额外要求 |
| --- | --- | --- |
| [AppleIntelligence_Kiki.plugin](loon/master/AppleIntelligence_Kiki.plugin) | 苹果 AI、Siri、搜索及 Private Cloud Compute | 仅规则；排序在 `Apple_Kiki.plugin` 之前 |
| [Apple_Kiki.plugin](loon/master/Apple_Kiki.plugin) | 苹果综合分流（App Store、账号、iCloud、系统更新、TestFlight 直连；News/TV+/Private Relay 走代理） | 仅规则 |
| [AD_umetrip.plugin](loon/master/AD_umetrip.plugin) | 航旅纵横 Pro 安全去开屏广告 | 需要 MitM |
| [ADshayujizhang.plugin](loon/master/ADshayujizhang.plugin) | 鲨鱼记账开屏配置与广告处理 | 需要 MitM |
| [Cainiao_Kiki.plugin](loon/master/Cainiao_Kiki.plugin) | 菜鸟极简去广告 | 需要 MitM |
| [Gemini_Desktop_Kiki.plugin](loon/master/Gemini_Desktop_Kiki.plugin) | Gemini 桌面端适配 | 需要 MitM |
| [IPRisk_Kiki.plugin](loon/master/IPRisk_Kiki.plugin) | 节点 IP 风险检测（Kiki版 v0.7，[JS 源码](js/ip_risk_kiki.js)） | 仅长按节点手动触发，免 MitM |
| [Muse_Kiki.plugin](loon/master/Muse_Kiki.plugin) | Muse AI 分流 | 仅规则 |
| [PTZone-Mobile.plugin](loon/master/PTZone-Mobile.plugin) | PTZone iPhone 移动端适配（[说明](loon/master/PTZone-Mobile.README.md)） | 需要 MitM |
| [Zhixing_Kiki.plugin](loon/master/Zhixing_Kiki.plugin) | 智行火车票去开屏广告 | 需要 MitM |
| [hongguo_ad_block.plugin](loon/master/hongguo_ad_block.plugin) | 红果短剧去开屏 / 常见插播广告 | 免 MitM、无远程脚本 |
| [spotify.plugin](loon/master/spotify.plugin) | Spotify 去广告与首页兼容（[首页脚本](js/spotify-home-kiki.js)） | 需要 MitM，避免与其他 Spotify 插件同开 |

### 脱敏主配置模板

- [Kiki_Loon_Stable.lcf](loon/master/Kiki_Loon_Stable.lcf)：不含任何机场订阅 token、自建节点凭据、家庭网络信息或 MITM 证书私钥。在手机导入后需自行恢复私有订阅与证书，并重命名为私有文件名。

## 使用建议

1. 只导入自己需要的规则或插件，不要一次性全部启用。
2. 先确认本地策略组名称、规则顺序和最终匹配策略。
3. 使用 `[MitM]`、`[Rewrite]` 或 `[Script]` 时，确认已安装并信任客户端证书。
4. 如果 App 无法登录、白屏或播放异常，先关闭相关插件，检查是否与其他规则集或重写脚本冲突。
5. 规则更新由客户端的远程资源机制决定；服务端接口变化后，旧规则可能需要重新维护。

## 免责声明

- 本仓库仅用于个人学习、测试和网络规则研究。
- 部分规则和脚本可能来自公开网络或在公开内容基础上整理，版权归原作者及相关权利人所有。
- 请勿将本仓库内容用于绕过付费、侵犯版权、破坏服务或其他违法用途。
- 如果内容侵犯你的合法权益，请提交 Issue 说明具体文件和原因，我会及时核查处理。
- 使用本仓库造成的任何账号、设备、数据或服务问题，由使用者自行负责。
