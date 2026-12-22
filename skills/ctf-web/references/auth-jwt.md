# JWT/JWE 令牌攻击：算法、密钥与头部注入

用于 Web 题的 JWT/JWE/签名 token 场景：先确认服务端到底“验什么、用什么 key、信哪些 header/claims”，再判断是无签名、算法混淆、密钥解析注入、加密 token 伪造，还是 claims/状态逻辑问题。通用认证/会话/访问控制见 [auth-access-control.md](auth-access-control.md)；OAuth/OIDC/SAML/CORS 身份基础设施见 [auth-oauth-saml.md](auth-oauth-saml.md)；JKU 类外联请求见 [url-parse-ssrf.md](url-parse-ssrf.md)；cookie 解码后的对象/序列化见 [php-unserialize-lifecycle.md](php-unserialize-lifecycle.md)。

> 边界：本卡由旧版 JWT/JWE 材料**精选重写**，尚未在单题会话中逐项复现；不同库/框架/版本对 `alg`、key 类型、JKU/JWK、JWE 的处理差异很大，必须针对当前服务端验证路径实测。不写题名、WP、flag、固定密钥或实例地址。**本地能解码/改 payload 不等于服务端接受**；`alg:none`、算法混淆等都不是通用漏洞，必须有受保护动作/数据/flag 的接受证据。

## 1. 先拆 token 和服务端信任路径

- token 格式：3 段（JWS/JWT：`header.payload.signature`）还是 5 段（JWE 紧凑格式：`header.enckey.iv.ciphertext.tag`）；还是自定义签名/加密 cookie。
- 解码 header/payload：`alg`、`enc`、`typ`、`kid`、`jku`、`jwk`、`x5u`/`x5c`；claims：`sub`/`role`/`admin`/`iss`/`aud`/`exp`/`nbf`/`iat`/`balance`/`tenant`/`email`/`token_use`。
- 服务端验证来源：固定公钥/对称密钥、JWKS 端点、数据库/文件按 `kid` 取 key、还是直接把 header 里的 key 当 key；用 `decode()` 还是 `verify()`；是否校验 `alg`/`aud`/`iss`/`exp`/token 类型。
- 找目标端点：哪些 API/页面接受该 token、哪些 claims 驱动权限或金额、哪些端点暴露公钥/JWKS/密钥配置。
- 基线：有效 token、改 payload 但保留原签名、过期 token、另一个用户 token；记录哪些被接受/拒绝。把“前端可解码”与“服务端接受”分开。

## 2. 算法与签名校验缺陷

- **算法 None/空签名**：把 `alg` 改为 `none`/`None`/`NONE`、去掉签名或保留空段，检查服务端是否接受。很多现代库默认拒绝；不要因本地解码成功就判断可用。
- **算法混淆（如 RS256→HS256）**：服务端同时接受非对称与对称算法，并用同一“公钥”材料做 HMAC 校验；攻击者用公钥字符串当 HMAC key 重新签名。前提是：算法由 token header 选择 + key 用法混用 + 公钥可得；先确认公钥格式（PEM/DER/原始字节）与库对 key 的解析方式。
- **弱 HMAC 密钥**：仅当确认是 HS256/HS384/HS512 且密钥空间小时，用字典/候选离线验证；`hashcat`/脚本只是验证候选，不要在没有依据时长时间爆破。找到候选后仍要证明服务端接受。
- **只 decode 不 verify / 校验实现缺陷**：库的 `decode()` 与 `verify()` 混用、忽略返回值、只检查 token 结构、签名比较非恒定时间/截断、重复 header/JSON 键、宽松 Base64URL、`alg` 大小写/空白等。构造“改 payload + 保留原签名”的 token，直接打受保护接口验证。
- **密钥轮换/可预测 key**：`kid` 指向可预测 key、默认空 key、测试 key 仍在生产配置；先枚举公开 JWKS/配置，不盲猜。

## 3. Header 驱动的 key 解析注入

- `jwk`：服务端从 token header 内嵌 JWK 取公钥时，攻击者生成自己的密钥对、签 token、把匹配公钥塞进 `jwk`；若服务端接受，就是“自签自验”。
- `jku`/`x5u`：服务端从 header 指定的 URL 拉 key；测试是否未限制域名/协议/内网地址（同时是 SSRF 面）。需要可控回调/本地服务时，确保在授权目标范围内，并记录 outbound 行为；外联解析差异见 [url-parse-ssrf.md](url-parse-ssrf.md)。
- `kid` 注入：`kid` 被拼进文件路径、SQL 查询、缓存 key 或命令时，可能路径穿越/可预测文件/注入；例如指向空内容或已知内容的文件、或注入“已知 key”分支。前提是服务端真的用 `kid` 查 key。
- `x5c`/证书链、key 混淆、大小写/重复 `kid`、header 与 payload 双重 keys；构造后必须验证服务端使用哪个 key。
- 失败边界：服务端固定 key 校验时，JKU/JWK/KID 技巧通常无效；有些库只取 `kid` 做日志；SSRF 被出站策略阻断时不能假设已窃取 token。

## 4. JWE/加密 token

- JWE 是**加密**不是签名认证：5 段格式；服务端用自己的私钥/对称 key 解密并信任 claims。若公钥/加密 key 泄露（如 JWKS、接口、前端源码），可加密任意 claims 生成 token。
- 识别：5 段、`alg`/`enc`（RSA-OAEP、A256GCM、A128CBC-HS256 等）；服务端是否同时验签/校验 issuer/audience，还是只“能解密就信”。
- 做法：取公开 key → 用其加密修改后的 claims → 打受保护接口；检查是否接受、是否校验签名或 claims 绑定；注意 RSA1_5/算法降级等取决于库与配置，不假设。
- 不要把它与 JWS/JWT 混淆：JWE 公钥用于加密，JWS 公钥用于验签；同一公钥暴露不自动等于两种攻击都成立。

## 5. Claims 与状态逻辑

- 权限/身份 claims：`sub`、`role`、`admin`、`scope`、`tenant`、`email` 直接驱动授权；检查是否与数据库当前状态核对、是否在 token 签发后不失效。
- 业务数值：余额/积分/折扣/订单状态放在 token 里，服务端用其参与退款/结算而不核对历史；重放旧 token、循环操作、跨请求组合；“TOTP/一次性 token”若可重放，需验证服务端是否记录已用。
- 校验缺失/错误：`exp` 不验、`aud` 不验、`iss` 不验、只验签名不验 token 类型（access vs refresh vs id）、跨服务 audience 复用、JWT 放在 URL/日志/Referer 被窃取。需用服务端行为证明。
- 账号关联：OIDC 的 `email`/`sub` 与本地账号合并逻辑、邮箱规范化、未验证邮箱；见 [auth-oauth-saml.md](auth-oauth-saml.md)。
- 签名有效但逻辑可滥用（如余额重放）属于业务/状态缺陷，不要包装成“算法漏洞”；需要复现完整业务循环和最终收益（flag/额度/权限）。

## 6. 验证协议

1. 先拿合法 token，确认受保护资源/动作的基线；再对每条假设做单变量对照。
2. 每种伪造 token 必须打到**受保护端点**并观察：数据是否返回、动作是否执行、管理员/目标身份是否成立、flag 是否出现；仅 `200` 或“解析成功”不作数。
3. 对算法混淆：验证实际使用的 key 格式（PEM 公钥、DER、原始 modulus/exponent、对称 key）与库行为；换 key/换格式做负对照。
4. 对 JWE：确认 token 确为 5 段且服务端解密；验证 claims 被消费；记录加密算法和 key 来源。
5. 对 JKU/JWK/KID：记录服务端是否发起外联/读取指定 key；无外联/固定 key 时明确排除。
6. 记录 token 过期/轮换、登录态/数据库核对、重复提交、缓存/限流影响；本地/远端与占位/真实 flag 分开。

## 7. 失败边界与反例

- `alg:none` 被拒、算法混淆被 key 类型检查拦住、HMAC 密钥不可猜：是现代库的常见安全默认；不要照搬旧 payload。
- 仅能本地签名/解出 JWT、但目标服务端仍要求其他会话 cookie/CSRF/MFA，不构成认证绕过。
- 公钥可读不等于可伪造 JWS；公钥可读且 JWE 信任解密结果才是 JWE 伪造前提（还需密钥算法匹配）。
- `kid` 存在不等于可用于注入；若服务端用固定 key 或只允许已知 kid，路径/注入不成立。
- `jku` 外联可能被允许列表、DNS/出站策略或 HTTPS 校验证书阻断；不要因为本地回调未收到就放弃不记录边界。
- claims 改了 `sub=admin` 但服务端按数据库重新取用户，或对 refresh token 不支持该算法，仍不会提权。
- 只验证 `exp` 缺失不证明 token 可长期使用；服务端可能在 session/DB 层有额外过期。
- 本地解码用的 JWT 工具可能默认不验签（如某些 `jwt.decode` 配置），不能把工具输出当服务端接受。
- 链到 OAuth/OIDC/SAML 的 token/断言问题时，区分“应用如何验证 token”和“IdP 如何签发”；必要时转 [auth-oauth-saml.md](auth-oauth-saml.md)。

## 8. 检查清单

- [ ] 已拆 JWT/JWE/cookie 格式、header/claims、服务端验证路径与受保护目标。
- [ ] 已测试 none/算法混淆/decode-only/弱 key 等签名缺陷，并以受保护端点接受为准。
- [ ] 已检查 `kid`/`jwk`/`jku`/`x5u` 的 key 解析与可达性，记录外联/固定 key 边界。
- [ ] 若为 JWE，已确认加密形态、公钥来源、claim 信任与是否需要额外验签/audience 校验。
- [ ] 已检查 claims/权限/金额/过期/类型/账号关联等状态逻辑，并做负对照。
- [ ] 记录 token 生命周期、轮换/重复、限流/缓存/环境与本地/远端、占位/真实 flag。
