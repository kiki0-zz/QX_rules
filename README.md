# QX_rules

Loon 分流规则、去广告与功能插件集合，由 [@kiki](https://github.com/kiki0-zz) 日常使用并持续维护。

覆盖 Muse、ChatGPT、Claude、Google、Meta、Twitter/X、Telegram、YouTube、TikTok、Spotify、Apple、Cloudflare、Tailscale 等常用服务的分流规则，以及淘宝闪购、智行火车票、菜鸟、红果短剧等 App 的去广告插件。

> ## 🌐 插件站（推荐）
>
> **https://hub.kikinode.top**
>
> 所有插件一键导入 Loon 或复制订阅链接，不用翻仓库找文件。想要新插件也可以在站内底部留言，人多优先做。

> 规则和脚本会受目标服务、客户端版本和网络环境变化影响。使用前请阅读对应文件内容，并遵守当地法律、目标服务条款和版权要求。

## 插件订阅

插件统一命名为「功能@kiki」，描述开头带版本号，方便确认更新是否生效。订阅链接提供两种，指向同一文件，任选其一：

- **jsDelivr（推荐）**：CDN 加速，国内更快，更新生效更可控
- **GitHub raw（备用）**：官方直出，更新后有几分钟缓存延迟

| 插件 | 说明 | MITM | jsDelivr 订阅 | raw 订阅 |
| --- | --- | --- | --- | --- |
| 淘宝闪购去广告@kiki | 去开屏/弹窗广告，开屏接口本地秒回，拦截 QUIC 与 HTTPDNS | 需要 | [订阅](https://cdn.jsdelivr.net/gh/kiki0-zz/QX_rules@main/loon/master/TaobaoFlash_Kiki.plugin) | [订阅](https://raw.githubusercontent.com/kiki0-zz/QX_rules/main/loon/master/TaobaoFlash_Kiki.plugin) |
| 智行火车票去广告@kiki | 拦截 tripAds 开屏广告接口，不影响携程其他业务 | 需要 | [订阅](https://cdn.jsdelivr.net/gh/kiki0-zz/QX_rules@main/loon/master/Zhixing_Kiki.plugin) | [订阅](https://raw.githubusercontent.com/kiki0-zz/QX_rules/main/loon/master/Zhixing_Kiki.plugin) |
| 12306去广告@kiki | 放行 ad.12306.cn 避免被广告列表 DNS-REJECT 卡开屏，getAdList 本地秒回空广告，不动购票与行程接口 | 需要 | [订阅](https://cdn.jsdelivr.net/gh/kiki0-zz/QX_rules@main/loon/master/12306_Kiki.plugin) | [订阅](https://raw.githubusercontent.com/kiki0-zz/QX_rules/main/loon/master/12306_Kiki.plugin) |
| 叮咚买菜去广告@kiki | 拦截开屏与预加载广告（注：活动页可能弹登录，不用活动页可开） | 需要 | [订阅](https://cdn.jsdelivr.net/gh/kiki0-zz/QX_rules@main/loon/master/Dingdong_Kiki.plugin) | [订阅](https://raw.githubusercontent.com/kiki0-zz/QX_rules/main/loon/master/Dingdong_Kiki.plugin) |
| 菜鸟去广告@kiki | 清理首页横幅、搜索推荐、个人中心广告 | 需要 | [订阅](https://cdn.jsdelivr.net/gh/kiki0-zz/QX_rules@main/loon/master/Cainiao_Kiki.plugin) | [订阅](https://raw.githubusercontent.com/kiki0-zz/QX_rules/main/loon/master/Cainiao_Kiki.plugin) |
| 红果短剧去广告@kiki | 开屏及插播广告拦截，纯规则无脚本 | 不需要 | [订阅](https://cdn.jsdelivr.net/gh/kiki0-zz/QX_rules@main/loon/master/hongguo_ad_block.plugin) | [订阅](https://raw.githubusercontent.com/kiki0-zz/QX_rules/main/loon/master/hongguo_ad_block.plugin) |
| Spotify去广告@kiki | 首页视频广告与播放广告处理 | 需要 | [订阅](https://cdn.jsdelivr.net/gh/kiki0-zz/QX_rules@main/loon/master/spotify.plugin) | [订阅](https://raw.githubusercontent.com/kiki0-zz/QX_rules/main/loon/master/spotify.plugin) |
| 航旅纵横去广告@kiki | 去开屏广告，不动航班/值机/登录接口 | 需要 | [订阅](https://cdn.jsdelivr.net/gh/kiki0-zz/QX_rules@main/loon/master/AD_umetrip.plugin) | [订阅](https://raw.githubusercontent.com/kiki0-zz/QX_rules/main/loon/master/AD_umetrip.plugin) |
| 鲨鱼记账去广告@kiki | 去开屏并修复启动卡顿 | 需要 | [订阅](https://cdn.jsdelivr.net/gh/kiki0-zz/QX_rules@main/loon/master/ADshayujizhang.plugin) | [订阅](https://raw.githubusercontent.com/kiki0-zz/QX_rules/main/loon/master/ADshayujizhang.plugin) |
| 苹果分流@kiki | App Store、iCloud、TestFlight 直连；News/TV+ 走海外策略 | 不需要 | [订阅](https://cdn.jsdelivr.net/gh/kiki0-zz/QX_rules@main/loon/master/Apple_Kiki.plugin) | [订阅](https://raw.githubusercontent.com/kiki0-zz/QX_rules/main/loon/master/Apple_Kiki.plugin) |
| 苹果AI分流@kiki | Apple Intelligence、Siri、Private Cloud Compute | 不需要 | [订阅](https://cdn.jsdelivr.net/gh/kiki0-zz/QX_rules@main/loon/master/AppleIntelligence_Kiki.plugin) | [订阅](https://raw.githubusercontent.com/kiki0-zz/QX_rules/main/loon/master/AppleIntelligence_Kiki.plugin) |
| Meta分流@kiki | Meta / Muse 分流：Muse App、网页、Meta 登录统一代理 | 不需要 | [订阅](https://cdn.jsdelivr.net/gh/kiki0-zz/QX_rules@main/loon/master/Muse_Kiki.plugin) | [订阅](https://raw.githubusercontent.com/kiki0-zz/QX_rules/main/loon/master/Muse_Kiki.plugin) |
| 节点IP风险检测@kiki | 集成 Net.Coffee 风险评分、历史滥用分、场景适用、黑名单、入口/落地链路与地理坐标，长按节点触发 | 不需要 | [订阅](https://cdn.jsdelivr.net/gh/kiki0-zz/QX_rules@main/loon/master/IPRisk_Kiki.plugin) | [订阅](https://raw.githubusercontent.com/kiki0-zz/QX_rules/main/loon/master/IPRisk_Kiki.plugin) |
| 节点测速@kiki | 长按节点测单线程/多线程真实下载速度（CF 遇 403 自动切换 CacheFly/OVH 无盾分片，可选 Fast.com），严格控量不超下，不用切换策略组 | 不需要 | [订阅](https://cdn.jsdelivr.net/gh/kiki0-zz/QX_rules@main/loon/master/NodeSpeed_Kiki.plugin) | [订阅](https://raw.githubusercontent.com/kiki0-zz/QX_rules/main/loon/master/NodeSpeed_Kiki.plugin) |
| 京东去广告@kiki | 去开屏、东东/AI 悬浮球（切贴边平底栏）、活动胶囊/DSP 轮播卡/大促红横幅/直播/9.9包邮/角标、首页瀑布流非商品插卡与红角标、我的大促红横幅/弹窗/浮标/游戏/底部推荐、消息优惠与推荐、购物车与搜索冗余（保留首页双列对齐） | 需要 | [订阅](https://cdn.jsdelivr.net/gh/kiki0-zz/QX_rules@main/loon/master/JD_Kiki.plugin) | [订阅](https://raw.githubusercontent.com/kiki0-zz/QX_rules/main/loon/master/JD_Kiki.plugin) |
| PTZone移动版@kiki | PTZone iPhone 移动端适配 | 需要 | [订阅](https://cdn.jsdelivr.net/gh/kiki0-zz/QX_rules@main/loon/master/PTZone-Mobile.plugin) | [订阅](https://raw.githubusercontent.com/kiki0-zz/QX_rules/main/loon/master/PTZone-Mobile.plugin) |

安装提示：

1. 只导入自己需要的插件，不要一次性全部启用；同一 App 只开一个去广告插件。
2. 标注需要 MITM 的插件，需在 Loon 里开启 HTTPS 解密并信任证书。
3. 去开屏类插件首次启用后，建议卸载重装对应 App，清除本地缓存的开屏素材。
4. 苹果AI分流请放在苹果分流上方；分流类插件按提示选择策略组。
5. App 出现白屏、无法登录或播放异常时，先关闭相关插件排查冲突。

## 分流规则（`.list`）

目录：[loon/master](loon/master/)，订阅方式同上，把链接里的文件名换成对应 `.list` 即可。

| 文件 | 内容 |
| --- | --- |
| [Chatgpt.list](loon/master/Chatgpt.list) | ChatGPT / OpenAI |
| [Claude.list](loon/master/Claude.list) | Claude、Anthropic、Claude Code |
| [Google.list](loon/master/Google.list) | Google 服务 |
| [Meta.list](loon/master/Meta.list) | WhatsApp、Instagram、Facebook、Messenger |
| [Twitter.list](loon/master/Twitter.list) | X / Twitter |
| [Telegram.list](loon/master/Telegram.list) | Telegram 域名与网段 |
| [YouTube.list](loon/master/YouTube.list) | YouTube 及视频 CDN |
| [Tiktok.list](loon/master/Tiktok.list) | TikTok 及 ByteDance 海外域名 |
| [Spotify.list](loon/master/Spotify.list) | Spotify 分流（[说明](loon/master/Spotify.README.md)） |
| [Cloudflare.list](Cloudflare.list) | Cloudflare 域名与网段 |
| [Tailscale.list](loon/master/Tailscale.list) | Tailscale 控制面与 DERP |
| [Speedtest.list](loon/master/Speedtest.list) | Ookla Speedtest |
| [Qidian.list](loon/master/Qidian.list) | 起点读书及阅文核心域名 |
| [MahjongSoul.list](loon/master/MahjongSoul.list) | 雀魂麻将 |
| [Luokewangguo.list](loon/master/Luokewangguo.list) | 《洛克王国：世界》及腾讯服务 |
| [Pornhub.list](loon/master/Pornhub.list) | Pornhub 及 CDN |
| [GeoIP_CN.list](loon/master/GeoIP_CN.list) | 国内 IP 兜底（`GEOIP,CN`，选 DIRECT） |

## 脱敏主配置模板

[Kiki_Loon_Stable.lcf](loon/master/Kiki_Loon_Stable.lcf)：不含机场订阅 token、自建节点凭据、家庭网络信息或 MITM 证书私钥。导入后需自行恢复私有订阅与证书。

## 项目结构

```text
QX_rules/
├── Cloudflare.list      # Cloudflare 远程分流规则（根目录兼容）
├── loon/master/         # Loon 分流规则、插件与脱敏主配置
├── js/                  # 插件引用的辅助脚本
├── tools/ptzone-mobile/ # PTZone 插件构建源码
├── scripts/             # Loon MCP 自动化脚本
└── README.md
```

## 免责声明

- 本仓库仅用于个人学习、测试和网络规则研究。
- 部分规则和脚本在公开内容基础上整理，版权归原作者及相关权利人所有。
- 请勿将本仓库内容用于绕过付费、侵犯版权、破坏服务或其他违法用途。
- 如内容侵犯你的合法权益，请提交 Issue 说明具体文件和原因，我会及时核查处理。
- 使用本仓库造成的任何账号、设备、数据或服务问题，由使用者自行负责。

如果这些规则对你有帮助，欢迎点个 Star ⭐
