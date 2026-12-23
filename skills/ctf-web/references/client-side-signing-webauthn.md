# 客户端签名逆向与 WebAuthn 软件认证器

用于高难度客户端/认证题：API 请求携带 JS 计算的签名/HMAC/nonce/时间戳或加密体时，逆向/桥接签名器以重放与 fuzz；以及 WebAuthn/FIDO2 在 `attestation:"none"`（或 RP 不验证 attestation）时，用自建**软件认证器**完成注册/登录。XSS/CSP/侧信道见 [client-side-xss-csp.md](client-side-xss-csp.md)、[xs-leaks-browser-side-channels.md](xs-leaks-browser-side-channels.md)；OAuth/SAML 高级链见 [oauth-saml-advanced-chains.md](oauth-saml-advanced-chains.md)；账号接管/会话见 [account-takeover-business-logic.md](account-takeover-business-logic.md)。

> 边界：本卡综合 NoorQureshi/security-skills（MIT；client-side-signing-bypass/webauthn-software-authenticator/extension-reverse）、Armour Infosec CC BY 4.0 与公开 WebAuthn/浏览器资料并**原创改写**；未在单题会话中逐项复现。签名逆向/软件认证器用于授权目标与测试账号；不写题名/WP/flag/实例地址；不绕过真实用户/生产风控；WebAuthn 认证器只用于自有测试 RP/账号与授权题面；不窃取/保留真实私钥/令牌；仅取题面所需。

## 1. 版本与适用性（先核对）

- **客户端签名**：签名逻辑随前端构建/混淆器/浏览器版本变化（webpack/minified、WASM、JSVMP/自研 VM、CSP/nonce、source map）；密钥若在 JS/WASM 中则客户端可复现；服务端可能另有重放窗口/设备绑定/风险控制。无单 CVE；先证明签名保护了目标字段（见下“packet-first”），否则无需逆向。
- **WebAuthn**：依赖 RP 的 `attestation` 策略与验证实现。`attestation:"none"`（或无 attestation 校验）意味着 RP 不要求硬件认证器证明；软件生成的 P-256/ES256 密钥可被接受。若 RP 要求 `direct`/`enterprise` 并验证 attestation 证书链、AAGUID/厂商信任、或绑定特定 authenticator，软件认证器可能被拒绝；算法支持（-7 ES256、-257 RS256 等）、resident key/userHandle、UV/UP、signCount、origin/rpId 严格校验依 RP 与 WebAuthn 规范/实现版本；浏览器/平台认证器行为不同。
- **浏览器扩展**（可选分支）：MV2 vs MV3（Chrome/Edge/Firefox）、service worker/background/content script 权限与消息传递；扩展逆向/签名逻辑/凭据流动依扩展与浏览器版本；只做授权审计/自有扩展。
- **复核触发**：前端构建/混淆器/WASM/JSVMP、浏览器/DevTools、部分 RP 的 WebAuthn 策略/算法/attestation/浏览器实现变化；复核触发：目标前端/版本更新、WebAuthn RP 配置/库、浏览器/扩展版本。

## 2. 客户端请求签名逆向

- **先证明确实需要**（packet-first）：
  1. 原样重放捕获请求：成功 → 可能未签名/签名不覆盖目标字段，无需逆向。
  2. 延迟数分钟重放：仍成功 → 重放窗口宽/缺失（本身是发现）。
  3. 只改目标字段（对象 ID/数量/角色等）保留签名：成功 → 该字段未纳入签名，直接 fuzz。
  4. 只有改目标字段导致签名失败，才逆向签名器。
- **定位签名器**：DevTools Sources 对目标 XHR/fetch 设断点；命中后看 Call Stack 找到写入签名头/字段的帧；pretty-print 稳定行号；全局搜索 header/字段名；必须能指向生成值的具体代码，而不是函数名含 `sign`。
- **恢复调用/提取**：在写签名行断点读输入/输出；hook 原函数记录 `input→signature` 对；webpack 模块可直接从 console 调用；WASM/JSVMP 优先**桥接**（headless/浏览器驱动真实函数）而非完全重写；source map/符号辅助。
- **分类输入**：timestamp（每请求重新生成，测有效期窗口）；nonce/requestId（新鲜生成，测服务端是否拒绝复用）；deviceId/uuid（固定真实会话值）；body/path/id（目标字段，修改后重签）；嵌入密钥（若在 JS 中可离线伪造）。
- **浏览器外复现**：Python `requests`/Node/无头桥接重放；签名失败时**diff 被签名前的消息字符串**（JSON key 顺序、字段拼接顺序、空格、编码、大小写、路径/查询归一化）；确认服务端时区/时间、nonce 存储、签名算法/HMAC/加密体、签名长度/编码。
- **目标**：重放/篡改签名保护的 API，测试 IDOR/业务逻辑/越权/批量/加密请求体；只取授权数据/动作/flag；记录签名算法/输入/有效期/服务端校验/重放窗口；不把客户端签名当真正安全边界；不窃取无关密钥。

## 3. WebAuthn 软件认证器（attestation none）

- **面**：WebAuthn/passkey/FIDO2 登录；`navigator.credentials.create/get`；`/register/begin|finish`、`/auth/begin|finish`；`register/begin` 返回 `attestation:"none"` 或 RP 不验证 attestation；可注册（开放注册或有邀请/注册令牌）。
- **注册**：生成 P-256（ES256）密钥对；构造 COSE 公钥（kty EC2、alg -7、crv P-256、x/y）；`authData = sha256(rpId) + flags + signCount + attestedCredentialData`（AAGUID、credId len/id、COSE key）；`attestationObject` CBOR `{fmt:"none", attStmt:{}, authData}`；`clientDataJSON`（`type:"webauthn.create"`, challenge 原样、origin 精确含 scheme/port、crossOrigin false）；POST register/finish（base64url 无 padding）。
- **登录**：`auth/begin` 拿新 challenge；`clientDataJSON` type `webauthn.get`；`authData = sha256(rpId)+flags(UP|UV)+signCount`；签名 = ECDSA-SHA256(privkey, authData || sha256(clientDataJSON))；按 RP 决定 `userHandle`（resident/discoverable 流程）；POST auth/finish → 会话；再访问受保护资源/flag。
- **约束**：`origin`/`rpId` 必须匹配（rpId 为 host 无端口）；challenge 原样（base64url/字节一致）；算法/凭证类型/COSE 字段；attestation `none` 才可用软件认证器；`direct`/企业 attestation、证书链/AAGUID 校验、用户验证策略（UV）、resident key/userHandle、signCount 校验、origin/port/scheme、RP 库实现均可能影响；WebAuthn 规范/库版本差异。
- **验证**：在自有测试 RP/账号完成注册+登录+访问受保护资源；负对照：错误 origin/rpId、错误 challenge、算法不支持、RP 要求 attestation 校验（应失败）；记录 RP 配置/库/算法/attestation/浏览器或库工具；不要用真实用户/生产凭据。

## 4. 浏览器扩展逆向（可选分支）

- 解包 `.crx`/`.xpi`；看 manifest 权限（`<all_urls>`、cookies、webRequest、storage、nativeMessaging）、background/service worker、content scripts、消息传递/外部连接；跟踪签名/凭据/令牌流；MV2 vs MV3 生命周期/权限差异。
- 仅对授权/自有扩展或题面；不窃取扩展用户数据/凭据；不发布恶意扩展；记录扩展/浏览器版本、权限、消息/存储/签名路径。

## 5. 验证协议

1. 签名：先 packet-first 判定目标字段是否受签名保护；在本地/授权环境捕获、断点、hook、桥接；重建请求并验证服务端接受；对目标字段 fuzz 并证明越权/flag；记录签名算法/输入/有效期/重放/归一化/边界。
2. WebAuthn：用测试 RP/账号验证注册+登录；记录 `attestation`、算法、rpId/origin、flags/userHandle/signCount；负对照（错误 origin、强制 attestation 校验、错误 challenge）；证明会话/受保护数据/flag。
3. 扩展：仅授权/自有扩展；记录 manifest/权限/消息流/签名/凭据路径；不在真实用户环境安装/滥用。
4. 记录前端构建/浏览器/RP 库/版本、签名输入/输出、服务端校验、测试账号、负对照；本地/远端、占位/真实 flag 分开；不保留真实私钥/令牌/用户数据。

## 6. 失败边界与反例

- 目标字段未被签名/签名可重放/宽有效期 → 无需逆向或风险在重放；但若服务端另有绑定/风控仍可能失败。
- 签名失败常因被签名消息字符串顺序/编码/空格/路径/时间/算法不一致；不是“算法不可逆”；需 diff 输入而非输出。
- WASM/JSVMP/加密体/远程密钥/设备绑定/服务端 nonce 校验/风控可能阻断桥接/重放；CSP/调试保护可能限制；不把客户端签名当强认证。
- WebAuthn：`attestation:"direct"`/验证证书链/AAGUID/UV/resident key/算法不支持/origin-port-rpId 不匹配/challenge 不匹配会拒绝软件认证器；浏览器/RP 库版本差异；软件认证器不是“绕过密码学”，而是利用 RP attestation/策略缺口。
- 扩展 MV3 service worker 生命周期/权限/浏览器差异；不能把旧 MV2 假设套 MV3。
- 单次 401/签名错误/注册成功不证明目标接受；需完整登录/受保护数据/flag 与负对照。
- 不窃取真实私钥/令牌/用户数据；不攻击无关 RP/用户；不伪造 attestation 证书链/真实硬件声明；仅授权测试与题面。

## 7. 检查清单

- [ ] 签名：已 packet-first 确认保护字段，定位/桥接签名器，重建请求并证明 API 越权/flag。
- [ ] 已 diff 预签名消息、记录算法/输入/nonce/时间/编码/重放窗口与服务端校验。
- [ ] WebAuthn：已确认 attestation/算法/rpId/origin/UV/resident key 条件，用软件认证器完成注册/登录并证明影响。
- [ ] 已做错误 origin/challenge/强制 attestation 等负对照；记录 RP/库/浏览器版本。
- [ ] 扩展分支仅授权/自有；未窃取真实私钥/令牌/用户数据；本地/远端分开。

## 相关高难专题

- 单页 JS 密码门/DevTools 反调试与候选验证：[client-side-js-safe-devtools.md](client-side-js-safe-devtools.md)
