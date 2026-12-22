# HTTP desync 终局：HTTP/2/3 降级、0.CL 与解析器差异

用于高难度 HTTP 请求走私/desync：在 CDN/边缘、WAF、反向代理与源站之间，利用 HTTP 版本降级与解析器差异构造现代 desync（V-H/H-V、CL.0、0.CL、Expect 类、H2.CL/H2.TE/H2.0、H2 CONNECT 等）。基础 CL.TE/TE.CL 概念见 [cache-poisoning-request-smuggling.md](cache-poisoning-request-smuggling.md)；本文只保留 2023–2026 的现代研究/部署边界，不复述旧式入门 payload。

> 边界：本卡由 2023–2026 公开研究与开源课程**原创改写**（PortSwigger Research 2025 HTTP/1.1 Must Die、HTTP/2 CONNECT、Armour Infosec CC BY 4.0、NoorQureshi/security-skills MIT），未在单题会话中逐项复现。desync 会破坏共享连接池中其他用户的请求，**只可在自己拥有或明确书面授权的隔离目标/本地复现上测试**；不写题名/WP/flag/具体目标；避免 DoS、公共缓存污染和读取无关流量。**发现解析差异、单次 400/超时不等于可利用**；需可重复的差异→受控影响证据。

## 1. 版本与适用性（先核对）

- **研究窗口**：2023–2025 的 desync endgame 与降级研究；2019 年 CL.TE/TE.CL 基础假设已知（见现有 B3 卡/训练数据）。关注 2024 TE.0、2025 HTTP/1.1 Must Die（0.CL、Expect-based、V-H/H-V、响应队列投毒）、H2 CONNECT、HTTP/2→HTTP/1.1 降级。
- **受影响结构**：任意“边缘支持 HTTP/2/3，但上游/内部用 HTTP/1.1 或再次转发”的链；HTTP/1.1 前端/后端；共享连接池、CDN、WAF、云 LB、反向代理。漏洞位于**降级点/代理链的解析差异**，不是 HTTP/2 帧本身。
- **天然缓解**：端到端 HTTP/2+、严格 RFC 9113 中介、拒绝歧义 CL/TE/伪头注入、禁用上游 HTTP/1.1、修复的 CDN/代理/源站；但 2025 研究指出许多“修复”只覆盖特定变体，HTTP/1.1 上游仍会在未来变体中暴露。
- **具体变体的边界**：CL.0/0.CL/Expect 类依赖前端对 CL、body、Expect、100-continue 与 early-response 的处理；H2.CL/H2.TE 依赖降级时复制/重算长度或转发 TE；H2 CONNECT 依赖边缘允许 CONNECT 且后端支持；IIS behind ALB 的 H-V 是厂商未修复的特定组合；不同 CDN/代理补丁不同。使用前查当前厂商公告/版本/配置（如严格 desync 缓解、丢弃无效头）并实测。
- **不适用**：端到端 H2/H3、严格规范化并拒绝歧义请求的中介、无共享连接池/无缓存、对特定变体已打补丁的链。不要因旧 payload 失效就判无解，也不要因单次差异就判可利用。复核触发：CDN/代理/源站升级、WAF 规则、HTTP 版本/连接池配置变化、新研究发布。

## 2. 从解析差异入手（而不是盲打 payload）

1. **画链与版本**：客户端→CDN/边缘→WAF/代理→源站；每段 HTTP 版本、是否降级、连接复用、缓存、请求/响应 framing；记录 `Server`/`Via`/CDN 头与 WAF 行为。
2. **探测解析差异**：用带空格/制表/重复/大小写/下划线/隐藏/畸形头的请求，比较“正常请求/省略/重复/畸形”的响应差异；区分：
   - **V-H**：畸形头对前端可见、对后端隐藏；
   - **H-V**：对前端隐藏、对后端可见。
   关注响应差异/由哪层产生，而不是固定状态码；警惕 WAF 拦截/限流/缓存噪声。可用 HTTP Request Smuggler v3 等工具做差异检测；工具只给候选，需人工确认。
3. **优先可复现的小差异**：Content-Length、Transfer-Encoding、Expect/100-continue、Host/路由头、`\r\n`/空白、重复头、路径/查询归一化；在老式 `/robots.txt` 或纯超时 detector 被 WAF 指纹化的环境，转向差异检测与早期响应范式。
4. **不要跳步**：先证明差异（不发走私请求），再构造最小受控 desync；避免在共享生产入口试错。

## 3. 现代原语与分支

- **CL.0**：前端隐藏/忽略 `Content-Length` 或忽略带 body 的请求，后端仍按 CL 读取；V-H 常见。前端可能拒绝 GET body，可试 OPTIONS/HEAD 等；需验证后端如何消费 body。适合作为较稳的降级路径。
- **0.CL**：前端看不到 CL（H-V），把后续内容当下一请求；后端看到 CL 等待 body，常规会与前端互等死锁。破局依赖**early-response gadget**：让后端不等 body 就先响应（如静态文件、重定向、特殊文件名/错误路径；具体因服务器/OS/版本而异），再利用 400/错误/响应差异；可借 double-desync 把 0.CL 转成 CL.0，注意前端注入头与精确长度。
- **Expect 类 desync**：利用 `Expect: 100-continue`（或其混淆形式）使前端提前响应/忽略 body，形成 0.CL/CL.0；受前端/后端对 Expect 处理与响应头移除影响；需实测。
- **HTTP/2→HTTP/1.1 降级**：H2.CL（伪造/复制 content-length 与 DATA 总长不一致）、H2.TE（TE 被转发/重写）、H2.0（隐式零长/早期响应）、CRLF/伪头注入被再序列化；H2 端到端本身没有这些歧义，**漏洞在降级点**。
- **H2 CONNECT**：边缘允许 CONNECT 时可用于内部端口探测/隧道（2025 研究）；只在授权目标、确认处理路径与权限边界后验证；与 [web-proxy-internal-binary.md](web-proxy-internal-binary.md)、[web-multistage-auth-chain.md](web-multistage-auth-chain.md) 衔接。
- **响应队列/缓存结合**：response queue poisoning、请求前缀注入、HEAD/GET 混合、缓存投毒可导致 XSS/重定向/越权；与 [cache-poisoning-request-smuggling.md](cache-poisoning-request-smuggling.md)、[framework-cache-poisoning-chains.md](framework-cache-poisoning-chains.md) 联用；仅证明控制下的 canary/受害请求。
- **浏览器驱动/客户端 desync**：是独立旧分支（训练数据/按需）；现代环境若目标只允许浏览器连接复用，再评估；不在此展开旧 payload。

## 4. 验证协议

1. 仅在隔离/授权目标；先保存基线合法请求与响应，用最小差异探测确认 V-H/H-V 或版本降级行为，记录原始字节/头/连接。
2. 构造单次受控 desync，证明第二个请求/响应或受控连接被后端按预期处理；避免影响无关用户/缓存。
3. 进一步证明实际影响：受保护路径/动作/认证绕过、可控缓存/受害者响应、内部端口/服务可达（按题面）；使用 canary/测试账号，不读取无关用户数据。
4. 负对照：严格中介/端到端 H2、移除歧义头、修复版本/配置、禁用连接复用、缓存破坏参数；确认差异来自解析链。
5. 记录 CDN/代理/源站产品与版本、HTTP 版本、WAF/缓解配置、注入头/长度、连接复用/时序、请求数；本地可复现优先。
6. 避免 DoS/流量放大/生产缓存污染；结束前清理/验证无残留；本地/授权模拟器 vs 远端真实结果分开。

## 5. 失败边界与反例

- 端到端 HTTP/2/3、严格 RFC 9113 中介、拒绝歧义/无效头的云 LB、WAF/Desync Guardian 严格模式、已修复 CDN/源站会阻断特定变体；但不同变体/配置可能仍有效。
- 旧 CL.TE/TE.CL 检测常被 WAF/超时 gadget 指纹化；旧 payload 不工作不代表现代 desync 不存在；差异检测与具体版本/拓扑更关键。
- 0.CL 需要 early-response gadget；某些服务器/OS（如 Apache 对错误更保守）没有可用 gadget；double-desync 依赖精确头长/前端注入头，可能不稳定。
- 无共享连接池、每请求独立连接、无复用、随机后端池会降低/消除影响；单次 400/504/连接重置可能只是超时/错误。
- 仅 V-H/H-V 差异不等于可利用；需要能控制后续请求/响应或数据面影响。
- 不要污染公共缓存/无关用户、不要做 DoS、不要读取非授权流量；把本地模拟结果当远端成功是错误。
- 研究案例中的 CDN/厂商修复不是永久保证；升级/配置/新变体会改变适用性，必须复核。

## 6. 检查清单

- [ ] 已确认链拓扑、HTTP 版本/降级点、共享连接池/缓存、WAF/缓解与当前版本公告。
- [ ] 已做差异探测（V-H/H-V、CL/TE/Expect/头/路径）并排除 WAF/噪声/缓存；未把单次异常当漏洞。
- [ ] 已选最小原语（CL.0/0.CL/Expect/H2 降级/H2 CONNECT/响应队列）并证明受控影响。
- [ ] 已做严格中介/端到端 H2/修复版本/移除歧义头等负对照；记录版本/配置/时序。
- [ ] 仅在授权/隔离目标测试；未 DoS/污染无关流量；本地/远端分开。
