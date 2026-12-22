# 浏览器扩展逆向：MV2/MV3、权限与消息边界

用于高难度浏览器/扩展题：解包并审计 `.crx`/`.xpi`，从 manifest 权限面出发追踪 background/service worker、content script、页面注入、消息传递、存储/签名/凭据/流量逻辑，定位供应链或特权边界问题。请求签名/WebAuthn 见 [client-side-signing-webauthn.md](client-side-signing-webauthn.md)；客户端 XSS/CSP/侧信道见 [client-side-xss-csp.md](client-side-xss-csp.md)、[xs-leaks-browser-side-channels.md](xs-leaks-browser-side-channels.md)；OAuth/SAML 见 [oauth-saml-advanced-chains.md](oauth-saml-advanced-chains.md)。

> 边界：本卡综合 NoorQureshi/security-skills 的 `web-extension-reverse`（MIT）、Armour Infosec CC BY 4.0 与浏览器扩展资料并**原创改写**；未在单题会话中逐项复现。扩展可读所有页面/cookie/本地消息、调用宿主二进制；**只可在自有/授权扩展、隔离浏览器/VM 中分析**；不写题名/WP/flag/实例地址/密钥；不安装/执行未授权恶意扩展到真实浏览器、不窃取真实用户 cookie/凭据/私钥、不攻击无关扩展商店/用户；仅取题面所需。

## 1. 版本与适用性（先核对）

- **格式/浏览器**：Chrome/Edge `.crx`（CRX3 头 + zip；也常可从浏览器 profile 的 `Extensions/<id>/<version>/` 直接读解包目录）、Firefox `.xpi`（zip）；**MV2 vs MV3** 决定逻辑位置：MV2 可用 `background.scripts`/`webRequestBlocking`；MV3 使用 `background.service_worker`、`declarativeNetRequest`、受限远程代码/更严格 CSP；Chrome/Edge/Firefox 对 MV2 支持/策略与 API 实现不同；版本会改变可用性。
- **权限/API 差异**：`<all_urls>`/`host_permissions`、`tabs`、`cookies`、`webRequest`/`webRequestBlocking`、`declarativeNetRequest`、`debugger`、`nativeMessaging`、`storage`、`scripting`、`externally_connectable`、`web_accessible_resources`、`content_security_policy`、`permissions` 与可选权限；MV3 service worker 生命周期/持久性、Offscreen Documents、`chrome.runtime` 消息；
- **攻击面**：扩展页面/弹窗、content script（isolated world vs MAIN world）、页面 `postMessage`/`window`、`externally_connectable`（网页可驱动扩展）、nativeMessaging（调用宿主程序）、webRequest 重写/读流量、cookie/storage 秘密、签名/加密/代理逻辑、供应链（商店更新/权限扩张/依赖/远程配置）。
- **复核触发**：浏览器 MV2/MV3 政策、Chrome/Edge/Firefox 版本与 API 行为、扩展商店/签名机制、目标扩展版本/权限、CSP/Offscreen/nativeMessaging 配置；无单 CVE（具体漏洞按扩展/浏览器版本）。

## 2. 解包与权限面优先

1. **获取/解包**：`.xpi` zip；`.crx` 可剥 CRX 头或从 profile 读解包目录；保留原始 hash/版本；源 map/打包脚本；Workbox/webpack 等；不要修改原始证据。
2. **先读 manifest**：`permissions`、`host_permissions`、`optional_permissions`、`background`、`content_scripts`（matches/run_at/world）、`web_accessible_resources`、`externally_connectable`、`content_security_policy`、`nativeMessaging`/`commands`、`declarative_net_request`；判断 MV2/MV3 与逻辑入口。
3. **权限评分/风险面**：`<all_urls>`/宽 host（读所有站点/cookie/内容）、`webRequest`/`webRequestBlocking`（MITM 级）、`debugger`、`cookies`、`nativeMessaging`（逃逸到宿主二进制，按需转二进制逆向）、`externally_connectable`（网页驱动）、`scripting`/`tabs`、`history`/`bookmarks`/`downloads`；高风险组合优先。
4. **数据/秘密地图**：`chrome.storage.*`/IndexedDB/localStorage/cookies/remote config 里的 token/key/签名材料/端点；`runtime.onMessage`/`sendMessage`/`connect`/`postMessage` 的发送者/接收者与信任边界；网络请求的目标/证书/重写规则。

## 3. 追踪逻辑与利用

- **入口调用图**：从 service worker/background → content scripts → 注入页面/MAIN world → popup/options/extension pages → nativeMessaging；注意消息是否校验 `sender`/`origin`/`tab`，是否把页面消息当可信（`externally_connectable`/`postMessage` 跨源）；content script isolated world 与页面 JS 的隔离/桥接。
- **特权/越权**：网页/低权限 content script 能否驱动扩展读任意站点/发请求/取 cookie/storage；`externally_connectable` 暴露的方法/参数校验；扩展页面 XSS（CSP 弱/DOM sink）→ 特权 API；`web_accessible_resources` 泄露页面/令牌；扩展消息 IDOR/参数注入。
- **流量/签名/凭据**：webRequest/DNR 重写、代理/端点/证书固定、签名/加密请求逻辑（与 [client-side-signing-webauthn.md](client-side-signing-webauthn.md) 互链）；storage 明文/弱加密/默认端点；OAuth/SSO/重定向/回调；nativeMessaging 宿主命令/参数注入（转二进制/Pwn 分析）。
- **供应链/更新**：扩展商店/更新 URL/签名/权限扩张、远程配置/脚本加载、第三方依赖/构建；恶意/被接管扩展；只在授权/隔离环境分析；不发布/安装到真实用户。
- **浏览器侧组合**：扩展可绕过页面 CSP/SameSite/跨域（需权限）；与 XSS/CSP/侧信道/CSWSH 组合，按实际权限/API 证明；不要假设扩展一定有权限。
- **动态分析**：Chrome/Edge 解包扩展加载到隔离 profile/VM；DevTools 附加 service worker/content scripts；hook `chrome.*`/`browser.*`、消息与 fetch；Firefox `about:debugging`；记录版本/权限/profile。
- **验证**：证明实际影响（读取目标站点私有数据/执行特权动作/泄露 token/改请求/flag）；负对照（权限不足/无 externally_connectable/Origin 校验/隔离世界/CSP）；不读取无关用户数据；不把分析工具/恶意样本执行在真实环境。

## 4. 验证协议

1. 记录扩展版本/浏览器/MV2-MV3/权限/来源；隔离 profile/VM；解包并保留 hash。
2. 静态追踪入口/消息/存储/网络/签名；列出可被网页/低权限上下文驱动的路径与特权；负对照（无权限/无 exposed API/严格 sender 校验）。
3. 动态验证在隔离浏览器：加载/调用路径、消息/请求/回调；证明读/写/特权动作/flag；不要攻击真实用户/站点。
4. 记录权限/API/消息边界、浏览器版本、触发条件、影响与本地/远程；不泄露真实密钥/凭据。
5. 供应链/恶意样本使用隔离/无网/快照；不安装到日常浏览器；分析后清理；不发布恶意扩展。

## 5. 失败边界与反例

- 权限不足/无可选权限、`externally_connectable` 未暴露/严格 sender 校验、isolated world 隔离、CSP/Trusted Types、MV3 service worker 生命周期/限制会阻断假设；浏览器/版本敏感。
- 扩展可读页面≠可绕过所有安全策略；`webRequestBlocking` 在 MV3 不可用；DNR 规则/权限有上限；不要套 MV2 假设到 MV3。
- `nativeMessaging` 需宿主 manifest/允许列表/安装；不是所有扩展可调用任意宿主；命令注入需参数/宿主语义验证。
- 商店签名/更新机制/企业策略/审批会限制供应链；公开扩展分析受授权/法律约束；不要对真实用户/商店实施攻击。
- 单次消息/请求/报错/存储可读不证明完整利用；需权限、跨源/特权影响与负对照。
- 不要窃取真实 cookie/token/私钥；不要修改/发布真实扩展；不要把课程/研究中的扩展 ID/端点/密钥带入卡。

## 6. 检查清单

- [ ] 已记录扩展版本/浏览器/MV2-MV3/权限/来源，隔离解包并读 manifest 权限面。
- [ ] 已静态/动态追踪 background/content/popup/消息/storage/网络/nativeMessaging 与信任边界。
- [ ] 已检查 externally_connectable/web_accessible/DOM/CSP/签名/流量/供应链与越权路径。
- [ ] 已在隔离环境证明实际数据/动作/flag，并做权限/隔离/校验负对照。
- [ ] 未窃取真实用户凭据/不安装/发布恶意扩展；本地/隔离 vs 目标分开；保留证据/清理。
