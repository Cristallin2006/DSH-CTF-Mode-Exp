# OAuth/OIDC、SAML、CORS 与身份基础设施信任边界

用于涉及 OAuth/OIDC 授权、SAML SSO、CORS/IdP、身份提供商或签名参数解析的 Web 题：先画出“资源方/客户端/IdP/浏览器/回调”的信任流，再测试回调校验、断言/令牌校验、跨域读、签名覆盖范围与账号关联。纯 JWT/JWE 算法或 header 注入先看 [JWT 卡](auth-jwt.md)；普通登录/会话/访问控制看 [auth-access-control.md](auth-access-control.md)；签名/参数解析差异可结合 [waf-allowlist-differentials.md](waf-allowlist-differentials.md) 与 [gateway-session-boundary.md](gateway-session-boundary.md)；多服务身份链/CI 配置见 [web-auth-config-ci-cache.md](web-auth-config-ci-cache.md)、[web-batch-trust-boundaries.md](web-batch-trust-boundaries.md)。

> 边界：本卡由旧版 OAuth/SAML/身份基础设施材料**精选重写**，尚未在单题会话中逐项复现；IdP/库/版本行为差异大，必须对当前流程做可重复实验。不写题名、WP、flag、固定回调域名或实例地址。**发现开放重定向或 CORS 反射不等于已经拿到 token/数据**；必须以回调/断言/受保护资源/flag 的接受为准。

## 1. 先画身份流和信任边界

- 角色：用户浏览器、应用（RP/客户端）、授权服务器/IdP、资源服务、内部管理/CI/身份管理 API。
- 入口：`/authorize`、`/callback`、`/login`、`/sso`、`/saml/acs`、`/.well-known/*`、JWKS、IdP 管理 API、内部服务。
- 参数/对象：`client_id`、`redirect_uri`、`response_type`、`scope`、`state`、`nonce`、`code`、`id_token`、`access_token`、`RelayState`、`SAMLRequest`/`SAMLResponse`、`Origin`、cookie 域。
- 服务端校验点：redirect_uri 白名单/前缀/通配、state 是否绑定用户会话、code 是否一次性、token 的签名/iss/aud/exp、SAML 断言签名覆盖范围、RelayState 关联、CORS 是否带 credentials。
- 基线：完整跑一遍正常登录/SSO，记录回调、Set-Cookie、token/断言、最终会话与受保护接口；再对单变量做差分。

## 2. OAuth/OIDC

- **redirect_uri 校验绕过**：开放重定向、路径穿越/`..`/`@`/fragment、子域/后缀匹配、通配符、编码/双编码、尾斜杠/端口/大小写、query 注入；确认授权服务器与客户端各自校验哪一段，以及 `redirect_uri` 是否必须完全匹配。目标是让 auth code/token 到可控位置，但必须证明实际送达与可用。
- **state/CSRF**：state 缺失、可预测、未绑定用户会话，攻击者用自己的授权 code/回调注入受害者会话（登录 CSRF/账号绑定）；检测“是否存在/是否校验/是否绑定”。同时看 PKCE 是否强制、code 是否可重放/跨客户端使用。
- **OIDC ID Token**：若 RP 接受未签名或弱算法 token、或未校验 `iss`/`aud`/`nonce`/`exp`，可在本地伪造/重放；算法与 header 细节转 [JWT 卡](auth-jwt.md)。ID Token 通常用于认证，access token 用于资源访问，两者不能混用。
- **账号关联/邮箱语义**：IdP 登录后按 email/sub 映射本地账号；检查 email 是否已验证、大小写/`+tag`/Unicode 规范化、跨 IdP 绑定、未验证邮箱注册、管理员邮箱已知等。只有证明 RP 把该身份映射到目标账号才成立。
- **Open Redirect/子域接管组合**：先找目标自身的开放重定向或失效子域，再作为 OAuth redirect_uri/回调链的一环；单独开放重定向只是前置条件。
- **配置/元数据泄露**：client secret、JWKS 私钥、测试 client、宽松 CORS、调试回调；只使用授权目标实际可达的信息，不把“配置里写着”当可利用。

## 3. SAML SSO

- 先抓登录流程：SP 发 `SAMLRequest` + `RelayState`，IdP 认证后回 `SAMLResponse`，SP ACS 校验并建会话；记录 XML、签名位置、证书、断言 Subject/Attributes/Conditions/Audience/Recipient。
- 常见问题：
  - 未验签/验签覆盖不全：签名只覆盖部分 assertion、XML Signature Wrapping（把恶意 assertion 移到被验签节点之外/重复 ID/注释拆 ID）、XPath 注入、未签名断言仍被接受、签名证书可替换。
  - 断言内容/条件：`NameID`/角色 attribute 直接映射管理员、Audience/Recipient 不校验、时间条件/重放不校验、`RelayState` 不绑定。
  - IdP 侧：控制/拿到 IdP 凭据或管理 API 后签发合法断言；或 IdP 元数据/证书端点可篡改。
- 做法：用 SAML 工具/debug 查看 XML 结构，先验证正常断言；再改断言/签名结构/属性并重放；注意 XXE/XML 解析差异可链到 [XXE/XML 规划]（迁移后）与 [differential-diagnostics.md](differential-diagnostics.md)。
- 失败边界：SP 用严格 XML 签名库、校验 audience/recipient/时间且签名覆盖全部断言时，简单 Wrapping/属性篡改无效；不要只看 `SAMLResponse` 能 Base64 解码。

## 4. CORS 与跨域读取

- 测试 `Origin` 反射：任意域、`null`、目标子域/后缀、前缀匹配、编码/尾点；同时看 `Access-Control-Allow-Origin` 与 `Access-Control-Allow-Credentials`。
- 仅反射 Origin 但 `Allow-Credentials` 非 true，通常不能带 cookie 读；要证明可从攻击者页面（或利用目标自身 XSS/子域）跨域读取受保护数据。
- 预检 vs 简单请求、允许 header/method、`Vary: Origin`、缓存污染；CORS 错误常与网关/代理的 header 合并有关，见 [gateway-session-boundary.md](gateway-session-boundary.md)。

## 5. 签名参数、编码与解析差异

- **Hash Length Extension**：`MAC = H(secret || message)`（MD5/SHA-1/SHA-256 等 Merkle–Damgård 构造，**不是** HMAC）可被长度扩展攻击；已知 MAC、message、secret 长度（或可枚举）时可追加数据并生成新 MAC。HMAC、SHA-3、AEAD 不适用。先确认服务端校验方式与 secret 长度范围。
- **Base64 宽松解码 + 参数覆盖**：签名覆盖的字符串在解码后拼接未签参数（如签名后追加 `&param=value`），而宽松 Base64 会忽略非字母表字符；参数解析器取最后一个值，导致“签名有效、实际参数不同”。检查签名覆盖范围与实际解析范围是否一致，以及重复键/参数顺序。
- **重复键/参数污染/解析差异**：签名/校验层与业务层对重复参数、大小写、编码、分隔符、数组/对象转换处理不同；与 [waf-allowlist-differentials.md](waf-allowlist-differentials.md)、[gateway-session-boundary.md](gateway-session-boundary.md) 一起做差分。
- **CRC/弱 MAC/截断签名**：CRC32、adler32、仅比较截断哈希等不是认证；结合 cookie/参数格式验证是否可伪造；不要与真正的 HMAC 混淆。

## 6. 身份基础设施与 CI/IdP

- IdP 管理 API（如用户/密码重置、MFA 流程、客户端配置、JWKS）若泄露管理 token 或存在默认配置，可导致任意账号接管；优先通过应用暴露的配置/SSRF/凭据泄露进入，不要无授权爆破。
- CI/CD 变量、仓库历史、部署配置、构建日志可能泄露 client secret/token/SSO 配置；只在授权范围内读取，凭据只用于本地复现，不写入报告/公共卡。
- 登录页/回调/SSO 流程可能被开放重定向、子域接管或缓存污染用于窃取 code/token；区分“钓鱼/需要受害者交互”与“无需交互的认证绕过”，证据要求不同。
- 多服务/多身份链（OA→DB→内部应用）转 [web-batch-trust-boundaries.md](web-batch-trust-boundaries.md)、[web-auth-config-ci-cache.md](web-auth-config-ci-cache.md)、`ctf-attack-chain`；本卡只负责身份/OAuth/SAML 层。

## 7. 验证协议

1. 先完成正常流程并保存完整重定向链、回调参数、token/断言和最终会话；确认哪个响应/字段决定登录成功。
2. 对 redirect_uri/state/CORS/SAML 每项做单变量实验，并记录“攻击者控制什么、受害者需要做什么、最终服务端是否接受”。
3. 对 token/断言篡改，必须验证 **RP** 接受并建立/提升目标会话；仅 IdP 返回/本地解码不算。
4. 对签名/编码差异，用原始合法样本 vs 篡改样本做对照，证明校验层与消费层看到的值不同；避免把“响应变化”当根因。
5. 对账号关联，证明映射到了目标账号/管理员身份，而不是自己新建的账号；记录邮箱验证、IdP 绑定与规范化条件。
6. 记录授权范围、速率/锁定、会话/令牌过期、Cache/代理与本地/远端、占位/真实 flag 边界。

## 8. 失败边界与反例

- 开放重定向存在但 `redirect_uri` 严格白名单：不能窃取 code；CORS 反射但无 credentials：不能读带登录态数据。
- OAuth `state` 有值但未与会话绑定，或只在客户端校验：仍可能 CSRF；但若服务端强制一次性 state+PKCE+精确 redirect，旧技巧失效。
- SAML 有签名但覆盖范围/证书校验严格；XML Wrapping 被现代签名库防御；仅 Base64 解码/修改断言不证明接受。
- OIDC token 算法/issuer/audience 校验严格时，转 [JWT 卡](auth-jwt.md) 前先确认；不要把本地 `decode()` 当 RP 接受。
- Hash length extension 只适用于 `H(secret||msg)`，HMAC 不适用；Base64 宽松/参数覆盖只在“签名覆盖 < 实际解析”时成立。
- IdP 管理 token/CI 凭据是敏感数据，不得写入公共卡或报告；本地占位/测试账号与真实平台账号分开。
- 多跳/多服务失败时可能卡在 CORS/代理/缓存/SSO 配置，不要误归因于签名算法；用各层响应和日志定位。

## 9. 检查清单

- [ ] 已画清 OAuth/OIDC/SAML/CORS 角色、入口、参数、校验点和正常流程基线。
- [ ] 已检查 redirect_uri/state/PKCE/code、ID token 与账号关联（含邮箱规范化/验证）。
- [ ] 已检查 SAML 断言签名覆盖、条件/重放、IdP 元数据与 RelayState。
- [ ] 已检查 CORS credentials/反射/预检、签名覆盖范围、Base64/参数解析差异与弱 MAC。
- [ ] 已检查 IdP/CI 配置泄露与多身份链，并严守授权/凭据隐私。
- [ ] 已以 RP 接受/受保护资源/flag 验证，并记录失败边界、负对照与本地/远端区别。
