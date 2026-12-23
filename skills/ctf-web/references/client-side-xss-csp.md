# 客户端 XSS、CSP 绕过与浏览器侧信任边界

用于 Web 题的客户端攻击：反射/存储/DOM XSS、CSP/净化器绕过、CSPT、DOM clobbering、postMessage/XS-Leak、admin bot 与客户端访问门禁。缓存投毒/请求走私见 [cache-poisoning-request-smuggling.md](cache-poisoning-request-smuggling.md)；客户端门禁/会话见 [auth-access-control.md](auth-access-control.md)；SSTI/服务端模板求值见 [ssti-template-injection.md](ssti-template-injection.md)。

> 边界：本卡由旧版客户端材料**精选重写**，尚未在单题会话中逐项复现；浏览器/CSP/净化器/框架版本与 bot 行为差异大，必须实测。不写题名、WP、flag、固定 cookie 或实例地址；只在授权目标/受控 bot 上验证，不读取/外传无关真实数据。**响应中出现 payload 原文不等于 XSS 执行**；需要浏览器执行、CSP/净化结果或特权请求/flag 证据。

## 1. 找注入点与上下文

- 类型：反射（参数进入响应）、存储（资料/评论/配置/日志/缓存）、DOM（`location.hash`、`postMessage`、`innerHTML`、jQuery 选择器、`document.write`、React/Vue 危险 sink）。
- 上下文：HTML 文本、属性、事件/URL、`<script>`、JSON/JS 字符串、CSS、SVG/MathML、富文本/邮件；不同上下文编码/逃逸不同。
- 客户端资料来源：JS bundle/source map、模板、API 响应、dompurify/框架配置、CSP 头/meta、admin bot 代码（若可见）、`postMessage` 监听。
- 基线：用唯一 canary 看输入在响应/页面中的位置与转义；区分服务端转义、浏览器解析、净化器处理。
- 客户端门禁：只在前端隐藏/切换角色的，检查是否直接调 API；但“能调 API”仍需服务端证据，见 [auth-access-control.md](auth-access-control.md)。

## 2. XSS 与净化/过滤绕过

- 基础上下文逃逸：标签/属性闭合、事件处理、`javascript:`/`data:` URL、SVG/MathML、模板字符串、JS 上下文引号/换行/Unicode 转义；按实际上下文选择，不照搬 payload。
- 过滤器/编码：黑名单关键字、大小写/嵌套/注释/空白、HTML 实体/URL 编码/Unicode、mXSS、HTML 解析器与净化器二次解析差异。
- 净化器：DOMPurify 及版本/配置；通过“可信后端路由/白名单标签/属性/URL 协议/自定义 hook/命名空间”绕过的可能；mXSS/ mutation XSS；先确认输出是否真的经过净化。
- 框架 sink：React `dangerouslySetInnerHTML`、Vue `v-html`、Angular `bypassSecurityTrust*`、模板编译/动态 script、jQuery `html`/`$(location.hash)`；构架版本/安全配置决定。
- 受限注入：CSS/字体/时序泄漏、XS-Leak、postMessage 源校验、DOM clobbering、脚本 gadget、JSONP/XSSI、MIME/polyglot、协议相对 URL；需要浏览器证据。
- CSPT（Client-Side Path Traversal）：客户端把参数拼到内部 API 路径，借浏览器已登录上下文访问不该访问的接口；需客户端代码/路由与内部接口证据，不等同服务端路径穿越。
- 与缓存/走私、CORS/CSRF、GraphQL CSRF、OAuth 状态链组合时，按对应卡验证；不要把“能发跨域请求”自动等同于 XSS。

## 3. CSP 与浏览器信任边界

- 读 CSP：`default-src`/`script-src`/`style-src`/`connect-src`/`img-src`/`frame-src`/`base-uri`/`object-src`、nonce/hash、`unsafe-inline`/`unsafe-eval`、strict-dynamic、trusted-types、沙箱/sandbox iframe、报告端点。
- 绕过方向：允许的 CDN/云函数/JSONP/静态托管上传脚本、nonce 复用/可预测、base 标签劫持、meta refresh/开放重定向、link prefetch、错误页/依赖脚本 gadget、`document.domain`/postMessage 源校验、`srcdoc`/data/blob 等；需要实际脚本执行/回连证据。
- CSP 不是 XSS 证明：先拿未受限上下文/无 CSP 端点或同源可控脚本；如果目标只允许内联/特定源，检查是否可借已允许资源或上传。
- Admin bot：bot 的 cookie/权限/访问 URL 限制；需让 bot 访问携带 payload 的页面/重定向；常见 `javascript:`/data URL、meta refresh、同域开放重定向、存储型 XSS、缓存投毒；bot 不访问外网时用受控回连/盲打 flag。
- 跨域/会话：HttpOnly/SameSite、CORS、origin 检查会限制窃取；需要证明能在目标源执行并读取受保护数据/执行动作/拿 flag。

## 4. 验证协议

1. 先记录反射/存储/DOM 位置与上下文；用最小执行证明（如页面出现受控 DOM/回调/脚本触发）确认 XSS，不以 payload 原文反射为证。
2. 对 CSP/净化器：记录策略/版本/配置；尝试最少的绕过路径；如果被拦，检查 CSP 违规/净化后 DOM；避免只靠报错猜测。
3. 对 bot/特权上下文：记录 bot 会访问的 URL、cookie/权限、CSP；用受控回连或 flag 读取证明影响；避免无关真实数据/公共回连。
4. 负对照：净化/转义版本、无 payload、跨源/无 cookie、不同 Content-Type；确认影响来自 XSS。
5. 记录浏览器/框架/版本、CSP、输入/输出编码、存储位置、bot 条件和时间；本地/远端、占位/真实 flag 分开。
6. DOM XSS 需确认 source→sink 的实际 JavaScript 路径（浏览器/调试/静态）；postMessage/XS-Leak 需源/目标与可观察泄漏证据。

## 5. 失败边界与反例

- 自动转义、严格 CSP、可信类型/净化器、HttpOnly/SameSite、bot 只访问白名单 URL 会限制利用；过滤 payload 原文反射不证明可执行。
- CSPT 需要客户端拼接路径且后端接口缺少授权；仅能改变请求路径不等于能读敏感数据。
- DOM clobbering/原型链/框架版本依赖；不同浏览器解析不同；CSP 报告/沙箱会改变行为。
- XSS 只能执行 JS 不等于能读 HttpOnly cookie/拿走 flag；可能需同源内部 API、CSRF/GraphQL、CSPT、缓存/走私链。
- 存储型 XSS 需触发者访问；bot 可能不访问、被 CSP 拦或只在隔离环境运行；用真实触发流程证明。
- 客户端模板/Vue/React 表达式不是服务端 SSTI；XSS 也不能证明服务端命令执行。
- 不要外传无关 cookie/密钥、不要对非授权目标投递、不要用 DoS/弹窗刷屏；只证明最小影响。

## 6. 检查清单

- [ ] 已定位输入源/上下文/存储与输出净化/CSP/框架配置，并用 canary 做基线。
- [ ] 已按上下文测试 XSS/过滤/净化/框架 sink/CSPT；必要时测 CSP 绕过与允许源。
- [ ] 已检查 admin bot/特权上下文、跨域/会话限制与可利用路径。
- [ ] 已证明浏览器执行/特权数据/动作/flag，记录负对照、版本/CSP/环境与边界。
- [ ] 未读取/外传无关真实数据；本地/远端、占位/真实 flag 分开。

## 相关高难专题

- 跨源脚本错误/XSSI 与 `file://` 本地文件泄漏：[xssi-error-prototype-file.md](xssi-error-prototype-file.md)
- 共享安全源 iframe shim、salt 绑定与客户端竞态：[client-side-scf-salt-race.md](client-side-scf-salt-race.md)
- 响应 charset 错位/多字节注入：[charset-response-xss.md](charset-response-xss.md)
- 单页 JS 密码门/DevTools 反调试：[client-side-js-safe-devtools.md](client-side-js-safe-devtools.md)
