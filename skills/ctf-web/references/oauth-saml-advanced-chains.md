# OAuth/SAML 高级链：令牌泄漏、Cookie Tossing 与签名包装

用于高难度 OAuth/OIDC/SAML 题：在基础流程校验之外，利用**前端信道泄漏、redirect_uri/开放重定向、state/账号链接、Cookie Tossing、SAML 签名包装（XSW）/解析差异/重放**构造账号接管或认证绕过。基础 OAuth/SAML/CORS 见 [auth-oauth-saml.md](auth-oauth-saml.md)；JWT/JWE 见 [auth-jwt.md](auth-jwt.md)；会话/账号接管见 [auth-access-control.md](auth-access-control.md)、[account-takeover-business-logic.md](account-takeover-business-logic.md)。

> 边界：本卡综合 2024–2025 公开研究/课程（Armour Infosec CC BY 4.0、NoorQureshi/security-skills MIT、PortSwigger/RFC 9700 等）并**原创改写**；未在单题会话中逐项复现。OAuth/SAML 链常涉及第三方 IdP、真实账号与令牌，**只可在自己拥有/明确授权的目标与测试账号上验证**；不写题名/WP/flag/实例地址；不窃取真实用户令牌、不攻击第三方 IdP、不把捕获凭据写入公共卡；仅取解题必需证据。

## 1. 版本与适用性（先核对）

- **研究窗口**：2024–2025 的 OAuth token leakage/redirect 链、Cookie Tossing（2024）、SAML XSW/parser differential 修复与现代浏览器 Referrer-Policy；旧的 2012 XSW 概念只作基础框架，不重复旧 payload/旧 CVE 列表。
- **OAuth 前端信道**：`response_mode=query/fragment` 的 code/token 会进入 URL；`Referer` 默认随浏览器变化——现代浏览器默认 `strict-origin-when-cross-origin`（Chrome 85+ 等），跨源剥离路径/查询；但同源/同站子资源、显式 `unsafe-url`/`no-referrer-when-downgrade`、日志/分析、浏览器历史、扩展、`postMessage`、开放重定向后再附着 fragment 仍会泄漏。`form_post`/`web_message` 行为依 RP 支持。
- **Cookie Tossing/OAuth**：需要可控子域/同站注入 + 应用使用 `Domain` cookie/无 `__Host-` 前缀/未校验 cookie 来源；Chromium 对 `__Host-`/SameSite/域 cookie 规则有版本差异；2024 研究针对 OAuth 流的 cookie tossing 属链式配置问题，非单一 CVE。
- **SAML 库/版本**：XSW 依赖“验签元素 ≠ 应用读取元素”；已知实例：Go `crewjam/saml` < 0.4.9（CVE-2022-41912）、Ruby-SAML < 1.12.4 / < 1.18.0（CVE-2025-25291，parser differential；以 advisory 为准）；CVE-2024-45409（Ruby-SAML XPath digest smuggling）需核对修复版本。签名排除（无签名断言被接受）、注释注入（旧类，可能被现代解析器缓解）与 audience/recipient/InResponseTo/时间校验缺失仍按目标版本/配置判断；SAML 库/XML-DSig 实现、IdP/SP 配置与是否禁用 DTD 决定结论。
- **不适用/修复**：严格 redirect_uri 完全匹配、PKCE/state 绑定、`form_post` + 严格 Referrer-Policy、`__Host-` cookie/Origin 检查/Cookie Tossing 防护、已修复 SAML 库/严格 XML 验签/完整断言校验、仅使用 `email_verified` 且已验证、IdP 侧多因素/绑定；不要对已修复版本套旧 XSW/旧 CVE。复核触发：浏览器 Referrer/Cookie 策略、OAuth provider/RP 实现、SAML 库/CVE、IdP 配置变化。

## 2. OAuth/OIDC 高级路径

- **前端 token/code 泄漏**：
  - `Referer`：回调页加载第三方/同站子资源、外链、像素/分析；检查 `Referrer-Policy`（meta/header）、是否显式 `unsafe-url`；同源/同站子资源仍可能收到完整 URL；query 中的 code 会被记录；fragment 默认不进 Referer（但浏览器历史/JS/重定向附着仍可读）。
  - 历史/缓存/日志/分析/扩展/postMessage：token/code 留在 URL、`window.opener`、`postMessage` 未校验 origin/targetOrigin；按目标页面与浏览器实测。
  - 重定向附着：开放重定向/允许的回调主机把 fragment/query 转发到攻击者；先找 allowlisted host 上的 open redirect/path traversal/子域接管。
- **redirect_uri/回调链**：精确匹配绕过（路径追加、`//`、`@`、子域/后缀、fragment/编码、端口/大小写）、开放重定向、已允许域上的反射/跳转；目标是让 code/token 到可控位置并证明实际送达/可用。
- **状态与账号链接**：state 缺失/未绑定会话（login CSRF/强制链接）；pre-account-takeover：用受害者邮箱在 IdP 注册（未验证邮箱）→ RP 按 email 信任/链接；`email_verified=false`/大小写/`+tag`/Unicode 规范化；code/token 注入（攻击者 code 注入受害者会话）、code 重放/无 PKCE、token audience/issuer 混淆、IdP mix-up/多 provider 选择错配。
- **Cookie Tossing + OAuth**：攻击者控制子域时，用 `Domain=.target` 写入同名 cookie（如 state/session/remember）覆盖/固定受害者 cookie；B 站/子域响应设置 cookie 再触发 OAuth；依赖 `__Host-`/SameSite/域校验/会话绑定；证明登录到攻击者/受害者账号或被强制链接。
- **OIDC ID Token**：若 RP 信任未验证 email/alg/aud/iss/nonce 或未绑定 code，按 [auth-jwt.md](auth-jwt.md) 处理；不要与普通 OAuth code 流混淆。

## 3. SAML 高级路径

- **基线**：捕获 `SAMLResponse`/`SAMLRequest`、ACS、RelayState、签名位置（Response vs Assertion）、NameID/属性、证书；确认 SP 校验元素、字段消费点、是否允许未签名/多断言。
- **XSW/解析差异**：保留有效签名元素供验签器检查，另注入未签名/篡改断言让应用读取（多断言、重复 ID、注释拆分、包装位置/命名空间）；需要“验签器解析结果 ≠ 应用读取结果”；CVE-2022-41912/CVE-2025-25291/CVE-2024-45409 等版本/库敏感；用本地 SAML 库/工具（如 SAML Raider 类）生成变体，但以目标库/版本为准。
- **签名排除/注释注入/重放**：无签名断言、签名覆盖不完整、注释注入 NameID（解析差异）、证书/密钥混淆、`NotOnOrAfter`/`InResponseTo`/Audience/Recipient 未校验导致重放/跨 SP 使用；旧注释技巧需按现代解析器/库版本验证，不作为默认可用。
- **XXE/解析器**：SAML XML 解析器可能受 XXE/DTD 配置影响（见 [xxe-xml.md](xxe-xml.md)），但现代 SAML 库常禁 DTD；先核对；不要与 XSW 混为一谈。
- **IdP/SP 链**：IdP 元数据/证书轮换、RelayState 开放性、ACS URL 校验、IdP 管理员/配置泄露、多 SP 信任；仅授权目标；不要攻击第三方 IdP。

## 4. 验证协议

1. 建正常登录基线：完整重定向链、cookie、token/断言、最终会话；记录 OAuth provider/RP、SAML 库/版本、浏览器/Referrer 策略。
2. 对每个假设单变量实验：控制 code/token 送达、cookie 覆盖、state/链接、断言验签/读取差异；证明 RP 实际接受并建立/接管目标账号（受保护数据/动作/flag）。
3. Cookie Tossing/OAuth：用受控子域与两个测试账号；证明 cookie 被写入/覆盖、流程受影响、最终账号归属；负对照（`__Host-`/无子域/域隔离）。
4. SAML XSW：用两个测试账号/本地 SP 复现；证明签名验证通过且应用读取篡改断言；记录库版本/CVE/严格修复对照；不要盲打生产。
5. 记录版本/库/配置、浏览器/策略、请求/回调/断言/状态、影响与边界；本地/远端、占位/真实 flag 分开。
6. 不窃取/保留无关真实令牌；不攻击第三方 IdP；只取题面所需；测试后销毁临时会话/令牌。

## 5. 失败边界与反例

- 精确 redirect_uri、PKCE、state 绑定、严格 Referrer-Policy/`form_post`、`__Host-`/Origin 检查、无开放重定向/子域控制、Cookie Tossing 防护会阻断。
- SAML 严格验签/覆盖完整断言/正确 ID 解析/audience/recipient/时间校验/已修复库会阻断 XSW/重放/注释；旧 XSW/旧 CVE payload 对现代库无效。
- 仅能拿到 code 但 token 校验/绑定失败、仅开放重定向无 code 泄漏、仅 `email_verified=false` 但 RP 拒绝/要求验证 → 无账号接管。
- OAuth `state` 有值但未绑定会话、`postMessage` 有 origin 检查但可绕过/不可绕过按实现；浏览器策略/库版本会改变。
- 单次回调异常/400/500、JSON 错误、签名验证失败不等于成功；需实际会话/账号/数据证据。
- 不要混淆 OAuth token 泄漏、SAML XSW、JWT 算法、普通会话/CSRF；各有独立边界与版本条件。
- 不攻击无关 IdP/真实用户、不外传令牌；不把研究案例的库版本/端点套所有目标。

## 6. 检查清单

- [ ] 已确认 OAuth/SAML 类型、库/版本、CVE/修复、IdP/RP 配置、浏览器 Referrer/Cookie 策略。
- [ ] 已测前端 token/code 泄漏（Referer/history/fragment/postMessage/redirect）与 redirect_uri/开放重定向。
- [ ] 已测 state/CSRF/账号链接/预接管/邮箱验证/ID token 与 Cookie Tossing（若可控子域）。
- [ ] 已测 SAML 验签/读取差异、XSW/签名排除/重放/audience/recipient 与版本修复对照。
- [ ] 已用自有测试账号证明接管/flag，记录版本/配置/边界；未攻击无关 IdP/用户或保留真实令牌。
