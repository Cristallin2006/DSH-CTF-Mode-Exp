# 关键机制验证与 E2 记录（2026-12-24 Step 4）

依据 [COVERAGE-GAP-REMEDIATION-PLAN-2026-12-24.md](COVERAGE-GAP-REMEDIATION-PLAN-2026-12-24.md) Step 4：优先验证 [WEB-CAPABILITY-GAP.md](WEB-CAPABILITY-GAP.md) 中两条最显眼的机制缺口——**Sourceless 预期 CVE-2025-5263 / Error 原型 XSSI** 与 **Postviewer/SCF 环境可行性**，并把已有本地运行证据写回卡/sidecar/catalog。所有结果为本地/隔离环境证据；**无官方或远端平台验收**；不把本地测试目标/临时合成目标当官方 flag。

## 1. Sourceless 预期机制：CVE-2025-5263 Error 原型 XSSI

### 1.1 环境

- 漏洞版本：Firefox **138.0.4**（Puppeteer 构建，原题 bot 版本）。
- 修复版本：Firefox **139.0**（Mozilla 归档，SHA256 与官方 `SHA256SUMS` 校验一致；`139.0` 为 CVE-2025-5263 修复版本线）。
- 隔离工具：Puppeteer 24.x + 隔离本地 fixture / 本地 Sourceless app 运行时（bwrap、`nobody`、本地目标 `/flag.txt`、本地 listener）；不访问外网/真实 flag。
- 关键对照：`security.fileuri.strict_origin_policy=true`（严格 file 来源隔离）与 Puppeteer 默认 `false` 分开测试，避免把自动化宽松配置当成 CVE。

### 1.2 CVE 隔离实验（严格 file 来源策略）

页面通过 `<script charset="utf-16le" src="file:///...fixture">` 加载受控字节（fixture 解码为合法 JS 标识符），污染 `ReferenceError.prototype.name` getter；另做不污染 getter 的负对照。

| 浏览器 | strict_origin_policy | getter | `window.onerror` | getter 还原字节 | 判定 |
|---|---|---|---|---|---|
| Firefox 138.0.4 | `true` | 定义 | `Script error.` | `ABCD`（fixture 正确还原） | **CVE 触发** |
| Firefox 138.0.4 | `true` | 未定义（负对照） | `Script error.` | 无 | 无泄漏 |
| Firefox 139.0 | `true` | 定义 | `Script error.` | **无** | **修复版不触发** |
| Firefox 138.0.4 | `false`（Puppeteer 默认） | 定义 | 完整 `ReferenceError: ...` | `ABCD` | 自动化宽松路径，非 CVE 专属证据 |

**结论**：在严格 file 来源策略下，138.0.4 的 `window.onerror` 仍是 `Script error.`，但 Error 原型 getter 能收到跨源错误消息并还原内容；139.0 不再触发。这直接把“控制台错误格式化走共享 Error 原型（CVE-2025-5263）”与“Puppeteer 关闭 strict file origin 的未预期路径”分开了。

### 1.3 完整预期链（本地 app runtime）

1. HTTP 页面用 IndexedDB 写入 exploit HTML blob；Firefox profile 在 `userDataDir/storage/default/http+++<host>+<port>^userContextId=<N>/idb/<db>.files/1` 落盘（本地实测文件可读）。
2. 触发 bot 访问该 `file://` 路径；HTML 以 `file://` 文档执行。
3. 页面内 `<script charset="utf-16le" src="file:///flag.txt">` 触发跨源 `ReferenceError`；getter 将错误消息中的标识符按 UTF-16LE 反解为字节。
4. 本地 listener 收到完整目标文本；负对照（未污染/getter 关闭/修复版）不复现。

**目标内容边界**：本机原合成测试目标字节按 UTF-16LE 解码后包含非法 JS 标识符码元（U+3234 类），只会得到 `SyntaxError`，不会走 `ReferenceError` getter；因此完整链测试使用**临时 UTF-16LE 兼容合成目标**，测试后恢复原目标并通过 SHA256 校验。官方目标文本在原题中兼容该编码；这说明“目标字节须能解码为合法标识符/或改用其他编码或原语”是重要失败边界，不能因一次 `SyntaxError` 判 CVE 不存在。

**证据**：私有 `/srv/gctf-runtimes/sourceless/step4/evidence/step4-results.json` 与 `capability-sources/runs/GCTF2025-Sourceless/step4-mechanism-validation.json`（含版本、SHA256、结果；公开文档不记录测试目标值/真实 flag）。

## 2. Postviewer/SCF 环境可行性（暂缓完整复现）

| 项 | 实测/结论 |
|---|---|
| 真实 SCF | `h748636364.scf.usercontent.goog` DNS 可解析（IPv4），但本地 HTTPS TCP 连接失败/超时；真实 SCF shim 不可用 |
| 源码依赖 | `safe-frame.js` 硬编码 `https://<hash>-h748636364.scf.usercontent.goog/google-ctf/shim.html?origin=...`；需通配 SCF 主机 + shim 协议（origin/hash/salt、MessageChannel、`Reloading iframe`、blob reload） |
| 最小 mock 传输探针 | **可行**：Chrome 153 + `--host-resolver-rules=MAP test-h748636364.scf.usercontent.goog 127.0.0.1` + `--ignore-certificate-errors` + 自签通配 HTTPS 证书 + 本地 443 mock → 加载 mock shim 返回 HTTP 200（title `SCF_MOCK_OK`） |
| 未完成/阻塞 | 完整 shim 协议与 Postviewer app/bot 联调；Chrome 版本未固定（本机 153），salt 依赖 `Math.random`，PRNG 预测与 V8 构建强绑定，需匹配的 Chrome for Testing/V8 与预测器；大数组/主线程阻塞竞态与端口冲突；完整复现成本高 |
| go/no-go | **传输 mock 可行性 GO；完整 Postviewer 本地复现暂缓（no-go for now）** |

因此 `client-side-scf-salt-race` 保持 E1/untested（附本次可行性边界），不声称本地复现；后续若要开题，先固定 V8/Chrome 并实现完整 shim 协议，再评估竞态/PRNG 验证。

## 3. E2 / sidecar 更新汇总

| 卡 | 原证据 | 新证据 | 依据/边界 |
|---|---|---|---|
| `xssi-error-prototype-file` | E1 | **E2** | 本次 Firefox 138.0.4 vs 139.0 严格策略 CVE 验证 + app/IndexedDB/file:// 完整链；本地/版本绑定、临时兼容合成目标、无平台 |
| `charset-response-xss` | E1 | **E2** | 既有本地 .NET 8 + Chrome 153 bot 回调（card-aided、负对照、lead 复跑）；Chrome 版本/非盲测边界 |
| `java-custom-readobject-gadget` | E1 | **E2** | 既有本地真实 Java 服务、预期 custom readObject gadget、回调/负对照/lead 复跑；JDK 15+ vs JDK 8、HTTP 500 但回调成功 |
| `client-side-scf-salt-race` | E1 | E1（补可行性） | 真实 SCF 不可达；Chrome 153 mock 传输可行；完整协议/PRNG/V8 未验证 → 暂缓 |
| `web-class-pollution-flask-perl` | E1 | E1（补记录） | 本地 MYTHOS 暂停未取目标；不声称复现 |
| `web-local-lab-isolation` / `client-side-js-safe-devtools` | E2 | E2 | 之前已有本地验证；本次无变更 |
| Step 1 三张（Pwn/Rev） | E2 | E2 | 之前已有本地 run；无变更 |
| `firmware-keymat-ota` | E2 | E2（补记录） | QWB R1 firmware 本地解出；无平台 |
| `trap-trace-instruction-decrypt` / `unicorn-sigtrap-trace-gates` | E1 | E1（补记录） | QWB R2 license route-fixed supervised；非干净单发 E2 |

同步更新：4 张卡正文增加了本地验证/边界小节；对应 sidecar 的 evidence/scope/verification/lifecycle/recheck 更新；`knowledge-catalog` 由 cdistill 重新投影；`WEB-VERSION-POLICY` 的对应行更新；`WEB-VALIDATION-GCTF2025` 追加 §11。

**证据口径**：E2 = 在原 artifact/环境上复现（本地/版本绑定）；E3 = 跨环境/远端/平台接受。本次全部为本地 E2，**无 E3/官方平台验收**；不把本地测试目标、临时兼容目标或 mock 探针写为官方通过。

## 4. 未决与下一步

- **Web1 BlindReview**（QWB 2026）：仍无可靠公开 WP；不臆测。
- **Postviewer 完整本地复现**：暂缓；需固定 Chrome/V8 + 完整 SCF mock 协议 + 竞态/PRNG 验证。
- **QWB 2026 Web 动态靶机**：仍只做静态 WP 复盘，未本地重放。
- 下一步按方案 **Step 5**：Traffic/Forensics/Android/Attack-chain 深度、Pwn/Rev 缺口、Pwn multiarch/Flutter/iOS 等、卡片治理（>20KB 旧卡、占位卡、legacy 检查）与文档同步；不转 65 root。

## 5. 复现/证据索引

- 本地运行：`/srv/gctf-runtimes/sourceless/`（Firefox 138.0.4 Puppeteer 缓存、Firefox 139.0 归档/解压、`step4/` 脚本与证据）；私有证据 JSON 见 §1.3。
- 复现步骤摘要：搭建 strict 策略 fixture → 138/139 对照 → IndexedDB 写 blob → `file://` 访问 → getter/本地 beacon；Postviewer：SCF TCP 探针 + Chrome host-resolver/TLS mock 探针。
- 不公开：真实 flag、实例地址、凭据、完整测试目标值；公开发布的卡/文档只保留泛化机制与边界。
