# 框架缓存投毒链：Next.js 内部缓存、SSR/SSG 与缓存欺骗

用于高难度缓存/框架题：不只打 CDN 缓存键，而是利用**框架内部缓存**、SSR/SSG 数据路径、内部请求头、`Cache-Control` 降级与 `stale-while-revalidate` 构造缓存投毒/欺骗/XSS/DoS。基础缓存键/CL.TE 见 [cache-poisoning-request-smuggling.md](cache-poisoning-request-smuggling.md)；Next.js RSC/Flight 见 [nextjs-rsc.md](nextjs-rsc.md)；客户端 XSS 见 [client-side-xss-csp.md](client-side-xss-csp.md)。

> 边界：本卡综合 Next.js 内部缓存研究（2024–2025）与开源课程/研究（PortSwigger Top 10 2025、Armour Infosec CC BY 4.0、zhero 2025）并**原创改写**；未在单题会话中逐项复现。缓存投毒会影响共享缓存/其他用户，**只可在自己拥有/明确授权的非关键端点或本地同版本复现上测试**；不写题名/WP/flag/实例地址；不污染生产流量、不 DoS 公共页面。**看到缓存头/一次 JSON 回显不等于投毒成功**；需证明内部/CDN 缓存状态与受害者实际收到被污染内容。

## 1. 版本与适用性（先核对）

- **Next.js CVE-2024-46982（内部缓存 "stale elixir"）**：受影响 **Next.js 13.5.1–14.2.9、Pages Router、使用 `getServerSideProps` 的非动态 SSR 路由**；仅 App Router 的部署、Vercel 托管部署不受影响；修复版本 **13.5.7 / 14.2.10+**（以 GHSA-gp8f-8m3g-qvj9 / 当前 advisory 为准）。机制：`x-now-route-matches` 被当作 SSG 条件，使 SSR 响应的 `Cache-Control` 从 `private, no-cache, no-store, max-age=0, must-revalidate` 变成可缓存（如 `s-maxage=1, stale-while-revalidate`），再配合 `__nextDataReq`/数据路由把 JSON `pageProps` 缓存到普通 HTML 端点，造成 DoS/存储型 XSS/缓存欺骗。
- **Next.js 后续 race 条件（CVE-2025-32421）**：Pages Router 特定错误配置下的 race→cache poisoning；修复于 **14.2.24 / 15.1.6**（剥离入站 `x-now-route-matches`；Vercel 不受影响）；可经 CDN 剥离该头 + `Cache-Control: no-store` 缓解；具体以当前 advisory/版本为准。
- **不能外推的点**：`__nextDataReq`/数据路由本身不等同 CVE-2024-46982；它是否可利用取决于缓存键是否包含 URL 参数、CDN/缓存规则与是否存在共享缓存（研究中指出该参数部分不在 CVE 修复范围）；`x-invoke-status` 等内部头早已在 14.2.7 修复；不要拿旧版本 payload 扫所有 Next.js。
- **通用框架模式（版本/部署敏感）**：SSR 数据接口/内部头/路由匹配、`Cache-Control` 生成、CDN 缓存键与 Vary、`stale-while-revalidate` 重验证、SSG/ISR/边缘缓存。其他框架/CDN 需按自身实现核对，不能假定 Next.js 结论通用。
- **复核触发**：Next.js 版本/路由类型/托管平台/CDN、框架缓存与 header 处理更新、修复版本/新 CVE；`review_after` 短周期；以 GHSA/advisory 为准。

## 2. 画清“谁在缓存、键是什么”

1. 识别缓存层：框架内部缓存（Next.js data cache/SSG/ISR、stale-while-revalidate）、CDN/边缘、反向代理、浏览器；它们可有不同键/TTL/Vary。
2. 找 SSR/SSG 面：Pages Router 路由、`getServerSideProps`（动态/非动态）、`getStaticProps`、`/_next/data/{buildId}/...json`、`__NEXT_DATA__`、`__nextDataReq`、内部 header（`x-now-route-matches`、`x-invoke-*`、`x-middleware-*` 等；版本决定是否仍受信任）。
3. 基线：合法页面与数据请求的响应头（`Cache-Control`、`Content-Type`、`Age`/缓存状态、ETag）、缓存键/参数/header 影响；用唯一参数/头/canary 观察是否被框架/CDN 缓存。
4. 区分**内部缓存**与 CDN：内部缓存命中不要求外部缓存；测试时优先选择非关键/隔离端点；用 cache-buster 只验证键是否生效，但研究指出内部缓存可能无法用普通 cache-buster 避免副作用，需格外谨慎。

## 3. 利用链

- **SSR→SSG 降级**：让本应动态/不可缓存的 SSR 响应被框架判定为可缓存（如可信内部头/路由匹配），观察 `Cache-Control` 是否从私有/不可缓存变为可共享缓存；随后测试缓存是否真实保存。
- **数据请求→页面缓存**：用 `__nextDataReq`/数据路由让 SSR 页面的 JSON 数据请求被缓存到正常 HTML URL；若 `pageProps` 含请求反射（User-Agent、cookie、locale、Host、主题等），可导致 DoS（HTML 变成 JSON）或存储型 XSS（JSON 反射 XSS 到 HTML 上下文，注意 Content-Type 仍可能为 text/html）。先验证缓存/Content-Type/反射，再谈 XSS。
- **框架内部缓存 + CDN 组合**：`stale-while-revalidate` 可被用于缓存欺骗（让缓存重验证时保存受害者私有响应）或反复投毒；结合 CDN 规则/Vary/缓存键；需分清框架与边缘责任。
- **通用缓存投毒/欺骗链**：未 key 的 Host/转发头/路径/参数/内部头、缓存键归一化差异、stale 重验证、缓存欺骗（静态后缀/路径歧义）；与 [cache-poisoning-request-smuggling.md](cache-poisoning-request-smuggling.md)、[web-cache-deception 相关既有卡] 配合；XSS 路径转 [client-side-xss-csp.md](client-side-xss-csp.md)。
- **不要**：在公共主页面投毒/弹窗/清缓存；用高并发刷缓存；对第三方生产环境未经授权测试；把研究中的版本范围当所有部署。

## 4. 验证协议

1. 先确定版本/路由/托管/缓存架构；记录响应头与合法行为；用隔离端点/本地同版本 Next.js 复现优先。
2. 验证缓存键与状态：发放唯一 canary/请求，确认响应是否被框架/CDN 存储，以及干净请求（无攻击头/参数）是否收到被污染内容；记录 `Cache-Control`/`Age`/`Content-Type`/TTL。
3. 证明影响：DoS（正常 HTML 变成 JSON）、存储型 XSS（反射内容在 HTML 上下文执行）、缓存欺骗（受害者私有数据被缓存/被攻击者读取）；使用测试账号/受控浏览器；不读取无关用户数据。
4. 做负对照：App Router-only、Vercel/无共享缓存、修复版本（13.5.7/14.2.10+、14.2.24/15.1.6）、剥离内部头、`Cache-Control: no-store`、不同缓存键/参数、非反射页面；确认因果。
5. 记录 Next.js/框架版本、路由类型、托管/CDN、缓存配置、请求头/参数、TTL、时间窗、假设与失败边界；研究来源版本以 advisory 为准。
6. 清理/等待缓存过期；避免对生产造成持续影响；本地/远端、占位/真实 flag 分开。

## 5. 失败边界与反例

- App Router-only、Vercel 托管、修复版本（13.5.7/14.2.10+、14.2.24/15.1.6）阻断对应 CVE；不同补丁/配置可能只挡一种变体。
- 内部头被 CDN 剥离/覆盖、缓存键包含参数/头、无共享缓存/每用户缓存、`Cache-Control` 被覆盖/禁用会改变可利用性。
- `__nextDataReq` 本身不自动等于 CVE；仅 JSON 返回/内容类型变化不等于 XSS；反射内容需进入 HTML 上下文并可执行。
- 框架内部缓存与 CDN 缓存行为不同；cache-buster 可能只影响外部缓存，不保证内部安全；测试可能造成 DoS/污染。
- 其他框架/版本不能照搬 Next.js 头/参数/版本范围；CVE 编号/修复版本必须按 advisory 核对。
- 单次 200/JSON/缓存头出现不证明投毒；需要干净请求/受害者影响与负对照。
- 不要对生产做持续/自动化投毒，不要读取无关数据；研究中的案例目标/金额/bounty 不属于通用事实。

## 6. 检查清单

- [ ] 已核对版本/路由/托管/CDN 与当前 advisory；明确受影响/不受影响/修复版本。
- [ ] 已画清框架内部缓存、CDN 缓存与缓存键/Vary/Cache-Control/TTL，并用隔离端点/本地复现。
- [ ] 已验证内部头/数据路由/SSR-SSG 降级/LRU 或 stale 重验证/缓存欺骗等候选，并证明缓存状态改变。
- [ ] 已证明干净请求/受害者影响（DoS/XSS/欺骗/flag），并做修复版本/路由/头剥离/缓存键负对照。
- [ ] 未污染生产/未读无关数据；记录版本/配置/TTL/时间窗与本地/远端边界。
