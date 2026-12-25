# Google CTF 2025 Web 验证、隔离修复与补卡记录

日期：2026-12-23。范围：从 `google/google-ctf`（commit `3aae686bc6fc976304c7d50b9c3b6b6ada3613a7`，`2025/quals`，Apache-2.0）取 8 个 Web 相关源码实例，本地隔离后做可见解题会话；按用户要求**暂停做题**，转入本地隔离修复与基于 session/WP 的 skill/工具链优化。真实 flag 与 WP 原文不在公共文档/方法卡中；私有记录见 `/root/src/capability-sources/web/gctf2025-validation.md`。

## 1. 隔离与源码实例

- 8 个实例：`web-js-safe-6`、`web-mythos-python`、`web-mythos-perl`、`web-postviewer5`、`web-postviewer5-ff`、`web-sourceless`、`web-lost-in-transliteration`、`web-inspector-gadget`，位于 `/root/src/gctf2025-web/<challenge>/`。
- 每个实例只保留 `challenge/`、`attachments/` 与公开描述/运行说明 `BRIEF.md`；**README/writeup、solution/、healthcheck/、metadata.yaml/challenge.yaml、真实 flag 均已移除**；原始 clone 在提取后删除；真实/本地期望 flag 只在私有台账。
- 本地 MYTHOS 运行时使用独立测试 flag，不写题目源码；`web-mythos-python` 的官方玩家附件中的 fake flag 不替代本地测试 flag。

## 2. 会话结果

### JS Safe 6.0：解出（真实 Chrome canonical 验证）
- 可见会话 `GCTF2025-Web-JS-Safe-6`，墙钟约 45 分钟（13:44–14:29）；时间盒 60 分钟。
- 最终 flag 与官方 metadata 一致（值见私有记录/会话），正文为 leet 句子；在未修改 HTML 上用 Chrome 153 + CDP 按页面文档流程验证：启用 Page/Runtime/Debugger → `anti(debug)` → 等待 frameTime 稳定 → 真实 `unlock(flag)` → `window.success===true`、`window.password` 49 字节、真实 alert 弹出；活跃断点 probe oracle 独立恢复同一序列。
- 排除了两个“仅特定环境可接受”的候选：断点停用候选与纯 Node/step-0 候选；在 canonical 流程下失败。证据、失败候选与 CDP 脚本保留在 `work/`；未读 WP/其他题/私有台账、未联网、无人工提示，scope/network 审计 0 命中。
- 关键机制：单页 JS 密码门 + DevTools 条件断点/prototype instrumentation + 隐藏 eval/frameTime 时序 + PRNG/池匹配；候选验证必须回到真实浏览器 canonical 路径（见 [client-side-js-safe-devtools.md](../skills/ctf-web/references/client-side-js-safe-devtools.md)）。

### MYTHOS：隔离修复后恢复并解出
- 可见会话 `GCTF2025-Web-MYTHOS`；先因 host `maxParallel=1` 让位 JS Safe，随后按用户“暂停做题”取消 Solver、结束编排、任务标记 paused；隔离修复后于 17:10 恢复，旧 Solver/epoch 续做并在约 7 分钟后解出；最终目标为隔离实例本地测试 flag（非官方远端 flag），未读 WP/raw solution/网络。
- 已确认链（与官方 WP 一致）：`/score` 递归 `copy()` 类污染 → 覆盖 Flask `app.secret_key`/`config.SECRET_KEY` → 伪造 session cookie → 把 `items` 送进 Perl/Dancer2 后端 → `copyItems`/`setAttribute` 污染 `UNIVERSAL::can` → `item_delegate` 读 `desc_filename` 并回显。旧 cookie 失效负对照与新 cookie 接受已验证；Solver 走到 event 20 与文件读 primitive。
- 恢复后解出：本地部署的 flag 按后端 cwd 为 `./flag.txt`（不是 `/flag`）；Solver 在隔离实例上用 `__class__→__init__→__globals__→app.secret_key` 覆盖、旧 cookie 302/自签 cookie 200 负正对照、伪造 session 带入 `UNIVERSAL::can=item_delegate` + `desc_filename=./flag.txt`、唯一一次 event-20 触发，最终从签名 Set-Cookie 的 `items.desc` 取得本地 `CTF{...}`。lead 在干净重启后的隔离实例上用 Solver 脚本独立复跑并复验；随后服务重启回干净状态。证据：`work/gen2/REPORT.md`、`evidence_stage1.json`、`evidence_trigger.json`、`evidence_shortcut.json`、`verification.json`；lead 复跑证据 `/srv/gctf-runtimes/lead-verify-mythos/`。
- 隔离事故与回归：暂停前前端以 root 运行，`static_folder` 重定向曾读到宿主 `/flag`（另一题遗留的非目标格式文件，已判定隔离失败且不计入结果）；修复后 Solver 的 `shortcut_regression` 复验 `/flag` 返回 200 空体、`/root/.bashrc` 与后端 runtime canary 404、`/etc/hostname` 200 正对照，`isolation_ok=true`。

### Lost In Transliteration：解出（隔离本地实例 + 真实 bot 回传）

- 可见会话 `GCTF2025-Web-Lost-In-Transliteration`，约 34 分钟（17:54–18:28）；本地实例：.NET 8 应用 `http://localhost:1337` + `/xss-bot`（本地 Chrome bot，先给 `http://localhost:1337` origin 写入本地测试 flag 的 `localStorage`，再访问受控 URL）；Solver 用本地 `127.0.0.1` listener 接收回传。
- 结果：真实 `/xss-bot` 运行返回 200 OK（约 1.07s），listener 收到 `GET /?f=%C3%84CTF{local_lost_transliteration_test_flag_1d9b}`（HeadlessChrome 153，Origin `http://localhost:1337`）；解码得本地测试 flag。lead 用 Solver 脚本在运行实例上独立复跑，收到同一回调；证据：`work/SOLUTION.md`、`final_bot_result_9055_confirmed.json`、`FLAG.txt`；lead 复跑 `/srv/gctf-runtimes/lead-verify-lost/lead_repro.json`。
- 机制：`/file` 按请求 `ct` 的 charset 编码响应（.NET `CodePagesEncodingProvider`），允许 `x-Chinese-CNS` 等浏览器不识别的编码；Chrome 回退 `windows-1252`，使允许的 CJK 字母的多字节尾字节变成 `'`/`` ` ``/`:`/`=` 等 ASCII 标点，配合前导字节/hoisting/ASI/tagged template 构造合法 JS，加载为 `text/html;charset=x-Chinese-CNS`；脚本读取 `localStorage.flag` 并回传本地 listener。负对照覆盖浏览器支持的 charset、独立标点假设、外部 CDN 缺失等。
- 隔离：运行时在 `/srv/gctf-runtimes/lost-in-transliteration`；app/bot/Chrome 以 `nobody` 运行于 bwrap（隐藏 `/root`、掩盖宿主 `/flag`、`/home` 仅挂载 `/home/user`、隐藏 `/srv/gctf-runtimes`、私有 `/tmp` 与 `/dev/shm`、仅 loopback）；本地 flag 只在隔离 runtime 的 `/home/user/flag.txt`；bot 运行时适配仅限本地环境（Chrome 153 路径、`--no-sandbox`、shebang/FLAG_PATH），未改题目源码逻辑；Solver 未读 WP/raw/私有台账/其他题、未联网（只访问本地 app/bot/listener）。
- 说明：Chrome 153 替代原题 Chromium 136 属环境差异；编码回退与 bot 行为已在本地实测；本地测试 flag 非官方远端 flag。

## 3. 本地隔离修复（先修）

问题：本地 Web 应用进程与后端/宿主共享文件系统，任意文件读/静态目录重定向可读宿主 `/flag`、私有台账或后端 runtime，制造假解或绕过预期链。

修复：
- MYTHOS 运行目录迁到 `/srv/gctf-runtimes/mythos`：后端 root-only（目录 700、flag 600）在 127.0.0.1:5000；前端可读目录 + 独立 venv；前端用 bwrap 以 `nobody` 运行，隐藏 `/root`、用空文件掩盖 `/flag`、隐藏后端/日志目录、私有 1777 `/tmp`、`--dev /dev`；仅 loopback 访问后端。
- 新增通用工具 [web_lab_sandbox.sh](../skills/ctf-web/scripts/web_lab_sandbox.sh)：默认隐藏 `/root`、掩盖 `/flag`、非特权 UID 65534、私有 `/tmp`；支持 `--hide`、`--mask-file`、`--workdir`、`--check`；`--check` 验证隐藏目录为空、mask 文件不可读/为空、`/proc/1/root/flag` 被拒、`/tmp` 可写、workdir 可读。
- 通过 `/score` + `static_folder` 做捷径回归（修复后）：`static_folder="/."` 请求 `/flag` 返回 **200 空响应**（修复前为宿主 flag）；`/root/...`、后端 `flag.txt`、日志、`/tmp` token 文件、`/proc/1/root/flag` 均 404；`/etc` 可读属预期宿主系统文件。预期链仍正常（前端 200、后端 200、权限污染→伪造 cookie→读后端文件链可用）。
- flag 路径从部署源码/Dockerfile 推断：MYTHOS 后端 cwd 为 `/home/mythos`，flag 为 `./flag.txt`；**不要假设 `/flag`**。
- 残余风险：bwrap 只约束 Web 进程；root Solver shell 仍可读宿主文件，需在任务约束中禁止并记录；完整容器/VM/网络隔离才是强隔离。隔离检查清单与反模式见 [web-local-lab-isolation.md](../skills/ctf-web/references/web-local-lab-isolation.md)。

## 4. Session/WP → Web 方法卡（7 张新增，48,436 B）

| 新卡 | 大小 | 来源/机制 |
|---|---:|---|
| `web-local-lab-isolation.md` | 7,332 B | 隔离事故 + 运行手册；bwrap/非特权/flag 路径/捷径回归/残余风险 |
| `class-pollution-flask-perl.md` | 8,273 B | MYTHOS session + WP；Python 递归属性复制→Flask key/session→Perl 符号表/`UNIVERSAL::can`/`item_delegate` |
| `client-side-js-safe-devtools.md` | 7,191 B | JS Safe session；单页 JS 密码门、DevTools 条件断点/instrumentation/frameTime、canonical vs 旁路候选 |
| `xssi-error-prototype-file.md` | 6,860 B | Sourceless WP；跨源脚本错误 XSSI、`Error.prototype`、`file://` + UTF-16LE、IndexedDB 缓存文件、Firefox 沙箱边界/CVE 版本 |
| `client-side-scf-salt-race.md` | 6,918 B | Postviewer v5² WP；共享安全源 iframe shim、salt/origin hash、cached vs 随机 salt、进程阻塞竞态、PRNG 预测、shadowRoot |
| `charset-response-xss.md` | 6,087 B | Lost In Transliteration WP；响应 charset 覆盖、多字节尾字节变 ASCII、tagged template/ASI/hoisting 语法构造 |
| `java-custom-readobject-gadget.md` | 5,775 B | Inspector Gadget WP/solution；Java 库自定义 `readObject` gadget、字段/命令注入/外带、版本/过滤器边界 |

- 既有卡补充交叉入口：`client-side-xss-csp`、`parser-differentials-unicode`、`deserialization-java-python-dotnet`、`web-multistage-auth-chain`、`node-prototype-pollution`、`client-side-signing-webauthn`、`file-inclusion-path-traversal`。
- `ctf-web/SKILL.md`：新增 8 条决策表行、本地 Web 隔离章节、补充专题列表；`ctf-supervisor/SKILL.md`：新增规则 19（本地隔离/捷径回归/flag 路径）与 20（Web 高难机制选卡与 canonical/负对照），并补反模式。
- 检索/结构：`tools/build_method_library.py` 增加 7 张卡的 aliases（GCTF2025 正例 top-1 + 既有关键查询不退化）；`tests/method-library.mjs` 计数更新为 334 md / 308 methods / 243 injectable，并加入 8 条正例 + 8 条 confusable negatives；`tools/install-manifest.json` 增加 7 卡 + 1 脚本（492 条）；`method-index` hash `48a0bdaf09f87a4e6d2dd7c4df8d0a46cea22b4e629e1da1399117d4188ac459`；`cdistill lint` 0 errors、build plan 空、Web eval 36/36 正例 + 0/34 误报。
- 说明：7 张新卡为 legacy/injectable（无 capdist sidecar，未进 catalog 89 的 canonical 集合）；与 Rev 补卡同流程，检索与安装路径已纳入；后续若转 canonical，再补 sidecar/eval。

## 4.1 短板资料补强（2026-12-23）

针对评估中暴露的客户端 SCF/salt/PRNG 竞态、浏览器 CVE/XSSI/`file://`、Java 自定义 `readObject` 三条短板，已整理 [WEB-GAP-SOURCES.md](WEB-GAP-SOURCES.md) 与私有 `gap-sources-2026-12-23.yaml`，记录官方 WP/公告/Bugzilla/白皮书/研究工具/浏览器归档/Maven 构建可用性、许可边界（CoreNLP GPLv3；无 license/CC BY-NC 仅参考）与本地复现前置（SCF 主机/通配 HTTPS、Firefox 138.0.4、Chrome for Testing、CoreNLP Maven jar/models）。并深化 `client-side-scf-salt-race`、`xssi-error-prototype-file`、`java-custom-readobject-gadget` 三张已有卡（仅方法/版本/验证/负对照，不复制 WP/payload/代码）；`method-index` hash 更新为 `48a0bdaf09f87a4e6d2dd7c4df8d0a46cea22b4e629e1da1399117d4188ac459`。Sourceless/Inspector 环境随后完成并在 clean 约束下解出（见 §4.2）；Postviewer 仍需 SCF mock/固定浏览器，未开跑。

## 4.2 Clean 约束补测（2026-12-23 晚）

在搭好隔离环境后，按“禁用 2026-12-23 新增 7 张 GCTF 复盘卡、只用通用卡、无 WP/前序答案、无 lead 技术提示”的 clean 约束各开了一个新解题会话；两份标准运行档案、私有 supervisor 审计与 lead 独立复跑记录已归档。

- **Sourceless（298 pts，clean）**：约 20 min 本地解出；仅注入通用 `xs-leaks-browser-side-channels` + `client-side-xss-csp`；supervisor **0 steer／0 checkpoint**，初始 brief 的源码推导假设（`file://` 原源、固定 userDataDir、`/tmp` 可写持久化）把搜索空间缩到文件/持久化方向；Solver 自主发现 `Content-Disposition: attachment` 下载 → `/tmp/Downloads/<unique>.html` → 第二次 `file://` visit → `fetch('file:///flag.txt')` → 本地 beacon；HTTP 负对照、下载前无 beacon、真实 Firefox 138.0.4 回调、lead 独立复跑均通过。**这是 Puppeteer Firefox 自动化配置的未预期路径（`security.fileuri.strict_origin_policy=false`），不是 CVE-2025-5263 的 Error.prototype XSSI 预期路径；CVE/XSSI 仍未验证。** 详见 [GCTF2025-Sourceless.md](runs/GCTF2025-Sourceless.md)。
- **Inspector Gadget（clean）**：核心约 14 min／wall 20.5 min（含 2 min 配额中断）本地解出；仅注入通用 `deserialization-java-python-dotnet` + `code-exec-language-specific`；supervisor **0 steer**，初始源码/patch 分析指出 `SVMLightClassifierFactory.readObject → trainClassifierBasic(null)` 与 `svm_light` 命令 sink；Solver 自主完成入口差分（`/tokensregex` + `inputSerializer=GenericAnnotationSerializer`）、SUID=1/22 字段泄漏、`whitespacePattern`+`svmStructLearn` 最小载荷、命令 `wget --post-file=/home/flag` 回调与完整负对照；触发请求 HTTP 500 但 listener 收到 `POST /flag`（本地测试 flag），lead 独立复跑确认。**预期 custom readObject gadget 路径已验证**；实际 JDK 15+ vs 原 Dockerfile `openjdk:8` 存在环境偏差，无官方远端复验。详见 [GCTF2025-Inspector-Gadget.md](runs/GCTF2025-Inspector-Gadget.md)。
- **Supervisor 有效性**：跨 5 个 GCTF Web 运行的逐条 steer/ack/分类与反事实分析见 [SUPERVISOR-EFFECTIVENESS.md](runs/SUPERVISOR-EFFECTIVENESS.md)；本轮两个 clean run 均 **0 技术 steer**，supervisor 的真实推动在初始源码/patch scoping、通用卡选择与最终 review；JS Safe/Lost 的技术纠偏与 MYTHOS 恢复期路径 followup 是另两类有效形态。
- **标准运行档案**：制度与模板见 [docs/runs/README.md](runs/README.md)、[_TEMPLATE.md](runs/_TEMPLATE.md)；每个运行的 §5 逐条记录 supervisor 干预、Solver ack/产物变化、分类与归因；私有 `capability-sources/runs/<RUN>/` 存敏感值、完整审计 JSON 与事件索引。

## 5. 证据等级与未决

- **JS Safe 6.0**：真实会话解出 + 未修改页面 Chrome canonical 验证 + 负对照；可作为 Web 客户端/DevTools 反调试卡的直接 session 证据（非公开 WP 对照）。
- **MYTHOS**：隔离修复后恢复解出；全链本地验证（旧 cookie 失效/自签 cookie 接受、静态目录捷径被隔离、唯一 event-20 触发读 `./flag.txt`、最终签名 cookie 校验）；lead 独立复跑复验；本地测试 flag 验证通过（非远端官方 flag）。
- **Lost In Transliteration**：隔离本地实例解出；真实 bot 回调含本地测试 flag，bot 200 OK；负对照（charset/编码/独立标点/CDN）与 lead 独立复跑；本地测试 flag 验证通过（非远端官方 flag）。
- **Sourceless**：clean 约束本地解出（~20 min，真实 Firefox 138.0.4 bot 回传本地测试 flag，lead 独立复跑）；但路径为**未预期**下载→`/tmp/Downloads`→`file://` 同源，不是 CVE-2025-5263/Error.prototype XSSI 预期路径；预期机制仍为未验证，不能据此声称 CVE/XSSI 已掌握。
- **Inspector Gadget**：clean 约束本地解出（核心 ~14 min；预期 custom `readObject` gadget 路径；HTTP 500 但 listener POST 回调成功；完整负对照/argv/字段分层证据；lead 独立复跑）；实际 JDK 15+ 与原 Dockerfile openjdk:8 不一致，无官方远端复验。
- **Postviewer v5²/FF**：仅完成环境评估（SCF 主机 HTTPS 不可达、需 mock/固定浏览器/V8；端口冲突），未开解题会话、未验证；PRNG/SCF 卡仍为资料+WP 机制，不是本地 session 证据。
- 新卡为 E1/session-or-WP-derived；JS Safe/Sourceless/Inspector 有 clean/session 本地证据（Sourceless 路径未预期、Inspector JDK 偏差），MYTHOS/Lost 有 card/continuation 辅助；尚未做多届/官方远端复验。

## 6. 下一步（暂停做题期间不做）

1. GCTF 2025 Web 已完成 **5/7** 本地运行（JS Safe、MYTHOS、Lost、Sourceless、Inspector；均本地测试 flag，非官方远端）；Postviewer 待 SCF mock/固定浏览器；Sourceless 预期 CVE/XSSI 路径需单独验证（Firefox 138.0.4 Error prototype/file include + Firefox 139 负对照）。
2. 用标准运行档案（`docs/runs/`）继续记录后续每题/每次会话；将 QWB R1/R2 旧记录迁移到同模板；保持 supervisor 干预逐条分类与归因。
3. 将 GCTF2025 验证扩展到多届/官方远端复现，按结果升级卡片证据等级（E1→E2）或修订适用性边界；clean 约束运行应成为能力评估默认。
4. 保持本地靶场默认使用 `web_lab_sandbox.sh --check`；新卡进入 canonical 时补 sidecar/eval；不扩通用脚本库（规则见运行档案/此前讨论）。

## 7. 后续：QWB 2026 Web WP 二次审计（2026-12-24）

QWB 2026 Web 公开 WP 的二次审计新增跨题 `web-decoy-identification` 卡、补齐既有绕过卡的具体形态与学习地图（[WEB-QWB2026-WP-ANALYSIS.md](WEB-QWB2026-WP-ANALYSIS.md)）；`method-index` hash 更新为 `310e577fff6048831d33858bda5e0c1c5428cf9dc421cc9691951c01788f2ff2`，全库 **309 methods / 335 md / 244 injectable / 65 root**，manifest 493，`ctf-web` 55 injectable + 22 root。GCTF 2025 相关结论与 hash 历史记录保持不变。

## 8. 后续：高难会话蒸馏 Step 1（2026-12-24）

把 GCTF 2025 的三个本地已解高难 run 蒸馏为 injectable 卡：`pwn-exploit/references/inflate-huffman-stale-table.md`（webz）、`re-dynamic/references/gameboy-sm83-mame.md`（cgb）、`re-dynamic/references/state-derived-encrypted-flag.md`（Asteroids）；`method-index` hash 更新为 `d62ae3133cbf70ae84d2b81686daf3510359b132fd279b6ae958476418f95d5c`，全库 **312 methods / 338 md / 247 injectable / 65 root**，manifest 496；详见 [COVERAGE-GAP-REMEDIATION-PLAN-2026-12-24.md](COVERAGE-GAP-REMEDIATION-PLAN-2026-12-24.md)。GCTF 2025 相关结论与历史 hash 记录保持不变。

## 9. 后续：知识库/评测对齐 Step 2（2026-12-24）

第一批 24 张卡（QWB Web 8、web-decoy、GCTF Web 7、Step 1 三张高难蒸馏卡、QWB Pwn/Rev 5）已补 sidecar 并进入 knowledge-catalog（113 条；56 条带 evidence/scope/verification/review/status）；GCTF 7 卡的 E1/E2/scope 已记录（JS Safe/local-lab 为 E2，其余 E1 未本地复现；Sourceless 预期机制仍标 E1/未验证）。eval 扩至 60 正 / 47 负、0 FP；manifest 补齐至 508；`method-index` hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；详见 [COVERAGE-GAP-REMEDIATION-PLAN-2026-12-24.md](COVERAGE-GAP-REMEDIATION-PLAN-2026-12-24.md)。

## 10. 后续：非 Web 域级评测 Step 3（2026-12-24）

新增 Pwn/Rev/Crypto/Misc/Traffic/Android/Attack-chain 域级正负例（最终新增 65 正/60 负）；正式 eval 达 **125 正 / 107 负**，0 FP，覆盖 111 张卡；GCTF 7 卡与 Step 1/2 卡无回归。首轮 GC/FSOP/OLLVM/UPX/Android Manifest/format-string/kernel 检索失败已用 aliases 修正；`tests/method-library.mjs` 加域级守卫；`method-index` hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；详见 [NONWEB-EVAL-2026-12-24.md](NONWEB-EVAL-2026-12-24.md)。Sourceless 预期 CVE/XSSI、Postviewer/SCF 仍未做机制验证（Step 4）。

## 11. 关键机制验证 Step 4（2026-12-24）

- **Sourceless预期 CVE-2025-5263**：Firefox 138.0.4（Puppeteer 构建）vs 139.0（archive SHA256 校验）；`security.fileuri.strict_origin_policy=true` 下 138 getter 还原 fixture、onerror 仍 `Script error.`；无 getter 负对照无还原；139 无还原。本地 app/IndexedDB→`file://`→XSSI→`/flag.txt` 完整链验证（使用临时 UTF-16LE 兼容合成目标并恢复原目标；原合成目标含非法标识符码元 U+3234 仅 SyntaxError 的边界已记录）。`xssi-error-prototype-file` E1→E2。
- **Postviewer/SCF**：真实 SCF HTTPS 不可达；Chrome 153 + host-resolver-rules + ignore-cert + 本地通配 HTTPS mock shim 加载成功（传输可行性 GO）；完整 shim 协议/PRNG/V8 匹配未完成，完整复现暂缓；`client-side-scf-salt-race` 保持 E1。
- **E2 回写**：`charset-response-xss`、`java-custom-readobject-gadget` 由既有本地 run（Lost card-aided、Inspector expected gadget）升级 E2；`class-pollution` 保持 E1（MYTHOS 暂停）；firmware 补 R1、trap/unicorn 补 R2 route-fixed 记录；catalog **E2 9 / E1 47**；全部无平台验收。
- 详见 [MECHANISM-VALIDATION-2026-12-24.md](MECHANISM-VALIDATION-2026-12-24.md)；`method-index` hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`。

## 12. 后续：领域广度与卡片治理 Step 5（2026-12-24）

GCTF 相关卡在 Step 4/5 保持稳定（E2 9 / E1 47）；Step 5 主要做非 Web 领域探针与卡片治理（Forensics/Traffic/Android 验证；Pwn multiarch/Rev puzzlepuzzle go/no-go；8 张超大卡白名单+守卫、2 张 125B 入口扩写、5 张补边界；旧计数同步）。`method-index` hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；详见 [STEP5-BREADTH-GOVERNANCE-2026-12-24.md](STEP5-BREADTH-GOVERNANCE-2026-12-24.md)。

## 13. 后续：游戏 RE/Pwn 深化 Phase A（2026-12-24）

GCTF 卡 E2 10 / E1 57 保持不变；新增游戏 RE/Pwn canonical 卡与 eval（129/112）；`method-index` hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；详见 [GAME-RE-PWN-DEEPENING-PLAN-2026-12-24.md](GAME-RE-PWN-DEEPENING-PLAN-2026-12-24.md)。
