# Web 认证、会话与访问控制绕过

用于 Web 题的登录/会话/权限边界：判断身份从哪来、服务端在哪一层校验、能否用别人的会话、旧会话、伪造 cookie、Host/转发头或路径解析差异绕过访问控制，最终访问受保护数据或执行受保护动作。Token 算法/头部攻击见 [JWT/JWE 卡](auth-jwt.md)，OAuth/OIDC/SAML/CORS/IdP 见 [OAuth/SAML 卡](auth-oauth-saml.md)，SQL/NoSQL 登录注入见 [SQL 注入卡](sql-injection.md)；登录受阻的候选空间与成功判据见 [login-evidence.md](login-evidence.md)；会话/框架异常差异见 [differential-diagnostics.md](differential-diagnostics.md)。

> 边界：本卡由 `ctf-web` 的旧版认证/访问控制材料**精选重写**，尚未在单题会话中逐项复现；所有 payload、路径、header 和框架行为必须按当前目标版本/配置重新验证。不写题名、WP、flag、固定凭据或实例地址。**HTTP 200、界面变化或 cookie 可设置都不等于服务端授权通过**；必须看到受保护数据、状态变化或 flag。

## 1. 先建“身份—校验点—终点”模型

- 身份来源：服务端 session cookie、签名 cookie、JWT/JWE、Basic/Bearer、API key、OAuth/SAML 断言、客户端角色字段、Host/转发头、内部服务头。
- 会话生命周期：登录/注册/刷新/登出/记住我/租户切换；旧 cookie 是否失效、是否轮换、是否跨路径/子域共享；同一账号多会话是否可重放。
- 保护对象：页面、API、隐藏路由、对象 ID、文件/导出、管理动作、flag 路径；区分“前端隐藏”“中间件拦截”“后端 handler 无校验”。
- 先拿基线：未登录、普通用户、另一普通用户、管理员/受限账号（若可得）；记录请求/响应、状态码、长度、Set-Cookie、重定向、错误文案、服务端副作用。
- 建立**成功判据**而不是只看状态码：能否读到别人的数据、能否执行只有管理员能做的动作、能否让目标状态变化、能否直接得到 flag。把“登录页 200/500”单列为异常证据。

## 2. 会话与 Cookie

- 先解码 cookie：Base64/hex/JSON/序列化/自定义分隔符；判断是随机 opaque session、客户端状态（role/isAdmin/balance），还是带 MAC/加密的 blob。
- 常见问题：
  - **客户端信任字段**：直接改 `role`、`admin`、`is_admin`、`plan`、`balance`、`user_id`、`tenant` 等；很多题验证“有没有签名”，而不是“字段是否来自服务端”。
  - **可预测/弱生成**：时间戳/PRNG 种子（如 PHP `srand(time())` 一类）、短随机数、用户名/IP/时间派生、顺序 ID；收集多次样本再判断，不要只凭一个 cookie 猜。
  - **固定/种子会话**：公开登录/注册/管理入口在未认证时下发会话 cookie；捕获后重放到受保护路由；再带该 cookie 枚举 `/internal`、管理 API、非 `/api` 路径。
  - **签名/校验缺陷**：比较截断哈希、只比较前缀、`if (hash(...))` 恒真、宽松相等/类型转换、CRC32/adler32/弱 MAC 被当认证；长度字段可截断/扩展的自定义格式。带签名/加密的 cookie 另看 [JWT 卡](auth-jwt.md) 与 [OAuth/SAML 卡](auth-oauth-saml.md)。
  - **固定/轮换问题**：登录后 session id 不变（fixation）、注销不失效、旧 token 仍可重放、跨子域 cookie 注入、Path/Domain 过宽。
  - **会话对象/反序列化**：cookie 解码后是 PHP/Java/Python 序列化对象时，链到 [PHP 反序列化卡](php-unserialize-lifecycle.md)/[PHP SSRF-POP 卡](php-ssrf-session-pop.md) 或反序列化专题。
- 做法：同一请求分别带/不带 cookie、换用户 cookie、改单字段、重放旧 cookie；保存每个响应的差异。不要仅凭“cookie 看起来像 base64”就认定可伪造。

## 3. 访问控制、IDOR 与隐藏接口

- **IDOR/对象级越权**：遍历对象 ID/UUID/文件名/会话 ID；用普通用户凭据访问别人的对象；未登录也能访问的 WIP/导出/内部接口；检查所有权校验发生在列表、详情还是写操作。
- **隐藏接口**：从 JS bundle、source map、swagger/openapi、`robots.txt`、错误堆栈、前端路由、历史响应找 `/internal`、`/admin`、`/debug` 等；**带认证后**再枚举，匿名 404 不代表不存在。
- **中间件/路由解析差异**（先看 [gateway-session-boundary](gateway-session-boundary.md) 与 [waf-allowlist-differentials](waf-allowlist-differentials.md)）：
  - 路径编码/规范化：`%2F`、`%61dmin`、双编码、`//`、`/.`、`;`、大小写、尾随点/空格；代理与后端各自解码顺序不同。
  - 方法/覆盖：`TRACE`、`OPTIONS`、`HEAD`、`X-HTTP-Method-Override`、`X-Original-URL`、`X-Rewrite-URL` 等绕过只对某方法/某路径生效的中间件。
  - 路径/路由匹配：前缀匹配、精确匹配、尾斜杠、扩展名、查询串路径参数；用无权限与有权限两端做差分。
- **Host/转发头**：`Host`、`X-Forwarded-Host/For/Proto`、`Forwarded`、内部可信头；用于 Host 校验绕过、重置链接/缓存污染、把请求伪装成本机/内部服务。注意目标前后端对“可信头”的处理不同，必须确认哪一层在消费。
- **客户端门禁**：仅 JS 校验访问码/隐藏按钮/参数（如 `?access=...`、`window.override...`），直接调用 API 或修改前端状态即可；但要看后端是否真的重新校验。
- **子域接管/开放重定向**：dangling CNAME、失效的 SaaS 子域、开放重定向；常与 OAuth 回调、cookie 作用域、密码重置链组合，见 [OAuth/SAML 卡](auth-oauth-saml.md)。

## 4. 认证逻辑缺陷

- **密码/凭据推断**：目标是否用可预测的公开数据/结构化 ID 作为密码或 OTP？先找资料接口、公开字段、掩码格式，再评估候选空间；小空间才做有限候选，避免无条件爆破。
- **比较/校验缺陷**：恒真哈希判断、只比较前缀、空值/缺失值绕过、宽松相等/类型转换、数组 vs 字符串、Unicode/大小写/空白规范化、重复参数取最后一个（解析差异见 [waf-allowlist-differentials](waf-allowlist-differentials.md)）。
- **NoSQL / 查询注入登录绕过**：Mongo 类操作符/`$where`/正则注入、JSON body 类型混淆、字符串 vs 对象；简单“恒真”有时会被后续凭据比对拦住，需用布尔/时间 oracle 逐字符提取或找可绕过检查的分支。链到 [SQL 注入卡](sql-injection.md)。
- **OTP/验证码/找回密码**：PRNG 种子/时间窗口、OTP 重用/跨账号/跨步骤、响应中泄露、限速缺失；`srand(time())` 等只保留必要候选，不以无限爆破代替原理验证。
- **账号关联/规范化**：邮箱 `+tag`/大小写/Unicode、OAuth 身份映射、管理员邮箱已知；是否命中已有账号、是否要求邮箱验证；与 OAuth/OIDC 的账号合并逻辑联动。
- **多步认证状态机**：先完成部分步骤再跳步/改参数/重放第一步；检查服务端会话中记录的“已完成到哪一步”，而不是只看客户端传的 step/otp。
- **多租户/角色边界**：用户可改 tenant/org/workspace/role；管理 API 对普通用户开放；内部服务信任来自网关的 header，绕过网关直连或伪造 header。
- **信息泄露辅助**：错误文案/响应时间/状态码/跳转地址/隐藏路由差异可辅助推断，但必须用可重复差分确认；不要用单次 500/长度变化直接下结论。

## 5. 验证协议

1. 用同一入口比较：未认证 / 普通用户 A / 普通用户 B / 目标对象；记录 status、长度、重定向、内容关键词、Set-Cookie、DB/文件副作用。
2. 对越权/绕过，证明**服务端**接受了伪造身份或缺少授权：读到目标私有数据、执行受保护写操作、得到 flag、或以目标身份获得新会话。
3. 对每个猜测做负对照：换回原 cookie/去掉篡改字段/换无关 ID；若结果相同，可能只是页面模板或缓存，不是授权通过。
4. 多次重复确认（尤其时间/PRNG/竞态/缓存）；记录请求顺序、并发数、会话顺序与过期时间。
5. 本地/远端、占位 flag/真实 flag、候选/已确认分栏；细节见 [core-observations.md](core-observations.md)、[login-evidence.md](login-evidence.md)。

## 6. 失败边界与反例

- 登录页返回 200 或 302 不代表登录成功；可能只是重定向回登录页并带错误参数。看目标页/受保护 API/服务端状态。
- 认证通过 ≠ 授权通过：能登录普通账号不等于能访问管理员对象；反之，未登录能访问 WIP 接口也可能只是无数据。
- 只改客户端字段/JS 变量、只伪造 UI 状态，不能作为服务端绕过证据；必须在 API/后端层验证。
- cookie 名称像管理员（`role=admin`）不等于后端采用；服务端可能另有签名/会话映射。必须看消费结果。
- 500/错误页可能来自解析异常或限流；`%2F`、Host header、TRACE 等技巧有框架/代理前置条件，不能在未确认时当通用绕过。
- 代理/CDN 缓存、WAF、速率限制、会话过期会掩盖或制造差异；区分“被拦截”“未认证”“后端异常”“成功”。
- 不要把本地测试账号/测试 flag 当远端管理员或真实 flag；不要把公开的 OAuth 登录授权等同于拿到管理员身份。
- 单点登录/会话问题跨多服务时，加入多阶段 Web 链（迁移后）或 [web-batch-trust-boundaries](web-batch-trust-boundaries.md)、[web-auth-config-ci-cache](web-auth-config-ci-cache.md)、`ctf-attack-chain`，不要在本卡里硬拼。

## 7. 检查清单

- [ ] 已列出身份来源、会话生命周期、保护对象、成功判据与基线账号/响应。
- [ ] 已区分服务端 session、客户端信任字段、签名/加密 cookie、JWT/OAuth/SAML 等不同机制并选对专题卡。
- [ ] 已测试 cookie 字段篡改、旧会话重放、公开入口种子 cookie、可预测会话（有样本依据）。
- [ ] 已测试 IDOR、隐藏接口、路径/方法/中间件差异、Host/转发头与客户端门禁（有对照）。
- [ ] 已检查认证逻辑缺陷（比较/规范化/NoSQL/OTP/多步状态/账号关联）并有限度验证。
- [ ] 已用受保护数据/动作/flag 证明服务端接受，记录负对照、错误/限流/缓存/环境边界与本地/远端区分。
