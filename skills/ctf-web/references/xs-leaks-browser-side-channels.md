# XS-Leaks 与浏览器侧信道：连接池、ETag 与导航 oracle

用于高难度客户端/浏览器题：不读取跨源响应，而是观察浏览器对受害者跨源请求/导航的副作用（连接池调度、ETag 长度、HTTP 431、history 长度、frame/error/缓存等），把一位 oracle 组合成二进制/前缀搜索。基础 XSS/CSP 见 [client-side-xss-csp.md](client-side-xss-csp.md)；缓存/框架链见 [cache-poisoning-request-smuggling.md](cache-poisoning-request-smuggling.md)、[framework-cache-poisoning-chains.md](framework-cache-poisoning-chains.md)。

> 边界：本卡综合 2025 年高难研究（PortSwigger Top 10 2025、Armour Infosec CC BY 4.0、XS-Leaks Wiki 概念）并**原创改写**；未在单题会话中逐项复现。XS-Leaks 可在真实浏览器里探测受害者跨源会话，**只可在自己拥有/明确授权的目标与测试浏览器/测试账号上验证**；不写题名/WP/flag/实例地址；不针对无关真实用户、不读取响应内容。单次时序差/某浏览器行为不等于稳定 oracle；需分布、对照与目标浏览器版本。

## 1. 版本与适用性（先核对）

- **研究窗口**：2025 年的确定性/低噪声变体（连接池请求排序、ETag 长度/HTTP 431/history 链）与成熟 XS-Leaks 家族（frame counting、error events、cache probing、timing、navigation/window refs）；旧式 XS-Search 基础只作框架，不再堆旧 payload。
- **连接池排序（XSS-Leak，2025）**：仅 **Chromium 系浏览器**；Chromium 调度同优先级请求时按 port→scheme→host 字典序释放 socket（约 256 全局并发、每 origin 6 连接）。研究者报告 Chrome 认为是 WAI、短期不会修；但**浏览器版本/调度策略变化会改变结论**，必须固定/记录 Chromium 版本并实测；Firefox/Safari 不适用。
- **ETag 长度/HTTP 431/history 链（2025）**：已验证范围是 **Node.js + Express + EJS + express-session + jshttp/etag（1.8.1）**、Node 默认 `max_http_header_size` 16 KiB、Chromium `history.length` 行为；不是通用所有服务器/框架的结论；无 CVE；其他服务器可能生成可变 ETag 但未证明该链。
- **浏览器缓解/平台条件**：Chrome/Firefox 缓存分区（Chrome 86/Firefox 85 起）削弱跨站 cache probing；CORB/ORP、CORP、COOP/COEP、`frame-ancestors`/XFO、SameSite、Timer 粗化/跨源隔离会改变可用通道；iframe vs popup 防御不同（XFO 挡 iframe 不挡 popup；COOP 挡 popup 不挡 iframe）。必须按目标浏览器/版本/响应头实测。
- **复核触发**：Chromium 网络栈/连接池/缓存分区更新、Node 头限制、框架 ETag 生成、目标响应头（COOP/COEP/CORP/Cache-Control）、浏览器版本；`review_after` 短周期。

## 2. 先定义 oracle 与目标秘密

- 目标状态：是否存在结果/账号/文档、是否管理员、重定向到哪个子域、localStorage/查询参数/ETag/响应大小差异、资源是否已缓存。
- 攻击者页面需要：能触发目标请求/导航（iframe、popup、fetch no-cors、form、CSRF）并观察浏览器侧效应（完成时序/顺序、`window.length`、`history.length`、error/load、缓存命中、ETag/431 等）。
- 一个 oracle = 布尔函数；设计前缀/二分搜索；控制噪声/速率；先本地复现单字符，再扩到秘密；记录目标浏览器/版本、目标响应头、登录态/CSRF 条件。
- 不把 XS-Leak 与 XSS（读响应）、CORS（读响应）、CSRF（写）混为一谈；XS-Leak 是**测量**，常不依赖目标代码漏洞，而依赖浏览器平台/部署配置。

## 3. 现代通道与利用

- **连接池排序 oracle（Chromium，2025）**：耗尽全局 socket 池（长挂起 `fetch`/sleep 端点），触发目标跨源请求/重定向，按同优先级race一个猜测主机名；释放一个 socket 并立即用“必然更小”的慢请求占位，观察猜测请求完成/阻塞；按 port→scheme→host 排序做二分；可用于子域、重定向目标、请求计数/端口/协议泄漏。重定向需先隔离 pending 请求（free/re-block），frame navigation 用匹配优先级（VeryHigh）；阈值按本地测量校准，不照抄固定毫秒。
- **ETag 长度/HTTP 431/history 链（Node/Express/jshttp-etag，2025）**：弱 ETag 可能把响应体大小编码进 ETag 前缀十六进制；通过 CSRF 填充让“命中/不命中”响应跨过十六进制位数边界；条件请求回带 `If-None-Match`，URL 膨胀使请求头跨过 Node `max_http_header_size` 得到 200 vs 431；结合 `history.length` 差异/导航行为做逐字符二分。适用性严格限定栈；只作机制参考，需核对目标 ETag 生成与头限制。
- **传统/泛化通道（现代缓解下选型）**：
  - XS-Search/`window.length`（frame counting）：跨源 `WindowProxy.length` 可读；iframe 受 frame-ancestors/XFO 限制，popup 受 COOP 限制；区分防御。
  - error/load events：资源类型/MIME、CORB/ORP/CORP 会影响 200 也触发 error；先确认 oracle 实际测什么。
  - 导航/window reference：重定向、404/login 跳转、`history.length`、下载（Content-Disposition）、`closed` 等；注意 COOP 切断引用。
  - cache probing：依赖缓存分区/无 `no-store`/可预测 URL；现代跨站分区下常失效。
  - timing/performance API：网络/执行/连接池时序；计时粗化、跨源隔离与统计噪声下需稳健阈值与大量对照。
- **链式组合**：XS-Leak 可放大 CSRF/缓存投毒/重定向/GraphQL 等，用于提取 flag（如 localStorage 经子域编码）、判角色、猜 token/宽度；利用源/目标/浏览器条件明确记录。

## 4. 验证协议

1. 固定浏览器（记录 Chromium/版本/平台）和本地目标副本；先测单次 oracle 的分布/阈值/误报率，做正例+负例（无状态目标、不同角色、不同响应头）。
2. 用受控测试账号/浏览器；验证从跨源页面可实际触发并观测，而非仅本地脚本假设；记录响应头（COOP/COEP/CORP/CSP/XFO/Cache-Control）与目标版本。
3. 证明提取到秘密/flag/角色；多次重复确认；检查是否依赖缓存分区/计时粗化/连接池容量；跨浏览器/不同版本复测（若题面指定）。
4. 对 ETag/431 类链：验证 ETag 生成、conditional request、Node 头限制、history 行为逐项成立；不要跨栈照搬。
5. 负对照：补上 COOP/COEP/CORP/分区/`no-store`/固定响应大小/禁用连接复用后 oracle 应失效；记录边界。
6. 不读取跨源响应、不攻击真实用户/生产账号、不外传无关数据；只取题面秘密；本地 vs 远端、占位/真实 flag 分开。

## 5. 失败边界与反例

- 非 Chromium、浏览器版本/调度策略/分区更新会改变连接池/history/缓存行为；旧博客结论不保证当前有效。
- ETag 链强绑定 Node/Express/jshttp-etag/头限制/CSRF 能力；其他服务器/框架/etag 实现不自动成立。
- COOP/COEP/CORP/frame-ancestors/SameSite/缓存分区/响应头统一会关闭相应 oracle；iframe/popup 防御不可混用。
- 目标状态不产生可观察差异、响应被缓存/统一化、WAF/限流、噪声/计时粗化、连接池优先级不匹配会导致失败；单次延迟差不是证据。
- XS-Leak 不是 XSS/CORS/CSRF；不能读取响应；只能推断；推断结果需与目标语义/flag 对应。
- 公共站点/真实用户测试可能违法或造成隐私影响；只用授权/自建/测试环境；不 DoS/不刷请求。
- 不要照搬 challenge 的固定阈值/主机名/字符集；按本地网络/浏览器校准。

## 6. 检查清单

- [ ] 已确认研究窗口、目标浏览器/版本、目标响应头与缓解（COOP/COEP/CORP/分区/Cache-Control）。
- [ ] 已定义状态差异与跨源触发/观察路径，先本地校准 oracle 分布与阈值。
- [ ] 已选现代通道（连接池/ETag-431-history/frame/error/cache/timing）并验证目标栈条件。
- [ ] 已用测试账号证明秘密/角色/flag 提取，做正负对照与跨浏览器/版本边界记录。
- [ ] 未读跨源响应/未针对无关真实用户；本地/远端、占位/真实 flag 分开。
