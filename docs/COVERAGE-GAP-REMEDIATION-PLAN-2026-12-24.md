# 覆盖与能力缺口补齐方案（2026-12-24）

依据：[COVERAGE-GAP-AUDIT-2026-12-24.md](COVERAGE-GAP-AUDIT-2026-12-24.md)。本方案把审计发现拆成**可逐步执行、可验收、可回滚**的步骤；每步单独提交/验证，不一次性大改，不批量 canonize，不转 65 张 root。

**总原则**
- 不追求卡数最大化；优先补**真实知识流失、证据缺口、知识库/评测不一致**。
- 公开卡不写题名/WP/flag/实例地址/密钥；来源与运行敏感值只进私有归档。
- 知识库更新分批：先“新且高价值/有本地证据”的卡（约 20–30 张），不一次把 244 张全 canonize。
- 每步完成标准：数据/测试/链接通过 + CI 绿 + 文档计数/hash 同步；未完成项显式保留。
- 65 root 保持 root；只在未来有真实需求证据时做 0–3 张微卡晋升。

**状态：** `[ ]` 未开始；`[~]` 进行中；`[x]` 完成（在对应步骤提交后勾选）。

---

## Step 1（P0）蒸馏最近三个已解难题为 injectable 卡 `[x]`

**目标**：把 webz（Pwn 435）、cgb（Game Boy RE）、Asteroids（RE）三个已解但未成卡的经验变成可检索、可注入的方法，防止知识流失。

**交付物**
- `skills/pwn-exploit/references/inflate-huffman-stale-table.md`：自定义 zlib/inflate 的 Huffman 表校验缺失 → stale 表项 → `inflate_fast` 越界/控制结构覆写（webz 机制；无题名/WP/flag/偏移）。
- `skills/re-dynamic/references/gameboy-sm83-mame.md`：Game Boy/SM83 ROM 的 MAME Lua 动态、定制 boot ROM palette/VBK1 表、隐藏屏/校验求逆/WRAM 注入与原程序显示边界（cgb 机制）。
- `skills/re-dynamic/references/state-derived-encrypted-flag.md`：游戏/状态派生 seed → SHA/AES → 终局显示、gdb 注入原程序验证/负对照/无自然通关边界（Asteroids 机制；可覆盖同类状态加密题）。
- 更新 `pwn-exploit` / `re-dynamic` 的 SKILL 决策表与参考列表；`tools/build_method_library.py` aliases；`tests/method-library.mjs` 正例 + lookalike 负例；`tools/install-manifest.json`；方法索引/构建产物；`README`/`CHANGELOG`/`SKILL-WEIGHT`/`COMPLETENESS`/hash。
- 私有来源：本仓库 `docs/runs/` 的 webz/cgb/Asteroids 档案与 `capability-sources/runs/...`；不新增敏感公开值。

**验收标准**
- [x] 3 张卡均为 injectable、无题名/WP/flag/实例地址/密钥；含信号、前置、可执行步骤、验证/负对照、失败边界、检查清单。
- [x] 检索：3 张卡在代表性查询 top-1；lookalike 负例不误抢（NES/Unity/WASM/whitebox 保持原 top-1；通用 Pwn heap/kernel/Dirty Pipe 查询排除新卡 top-3）。
- [x] 计数：**312 methods / 338 md / 247 injectable / 65 root**；manifest **496**；`ctf-web` 仍 55+22；构建/测试/链接通过；CI 绿；hash/文档同步。
- [x] `COVERAGE-GAP-AUDIT`/本方案/`README`/运行档案/权重/版本表 的 Step 1 状态更新。

**完成记录（2026-12-24）**：3 张卡已落地；`312 methods / 338 md / 247 injectable / 65 root`；manifest 496；`method-index` hash `d62ae3133cbf70ae84d2b81686daf3510359b132fd279b6ae958476418f95d5c`；`tests/method-library.mjs` 正例/lookalike/负例通过；运行档案、README、版本表、权重/计数/hash 同步；CI 与本轮提交记录见仓库历史。

**边界/风险**：卡只能写通用机制与边界，不能泄漏具体 flag/seed/密文/偏移；Asteroids/CGB 的动态验证依赖注入，必须写成“注入/模拟验证 ≠ 自然通关”；webz 仅本地/libc 范围，不写成通用远程。

**下一步（Step 2）**：把这三张卡纳入第一批 knowledge-catalog/sidecar/eval（与 QWB Web 8 + decoy + GCTF Web 7 一起，目标 20–30 张）；不要一次性 canonize 全部。

---

## Step 2（P0）知识库与评测对齐（第一批 20–30 张） `[x]`

**目标**：解决 catalog 89 vs 244 injectable、155 张未入知识库、eval 只覆盖 32 张 Web 的核心不一致。

**步骤**
1. 选第一批优先卡（按“新 + 高价值 + 有本地/新 WP 证据”）：
   - Step 1 的 3 张新卡；
   - QWB 2026 Web 8 张 + `web-decoy-identification` + `web-local-lab-isolation`；
   - GCTF 2025 Web 7 张（JS Safe/MYTHOS/Lost/Sourceless/Inspector/SCF/XSSI/Java readObject 等）；
   - 视成本追加 QWB Pwn/Rev 新卡与核心 Crypto/Misc 新卡。目标首批 20–30 张，不全量。
2. 为每张补/复用 sidecar（`capability-sources/web/metadata` 或对应域目录）：evidence_level、scope（untested/version-bound/local-verified）、verification、last_reviewed/review_after、related、source_refs；不复制 WP/flag。
3. 更新 `knowledge-catalog.json`；让 catalog 投影包含（或另开子字段）evidence_level/scope/verification/review 信息；保证 `dsh_knowledge` 能区分 E1/E2 与版本边界。
4. 扩展 `capability-sources/web/evals.yaml`：为第一批卡加正例 + confusable negatives；把 `web-decoy`/QWB/GCTF 卡纳入正式 eval；目标 Web 正例覆盖 32→≥45 张，负例同步；cdistill lint/build/eval 通过。
5. 更新 `COMPLETENESS`/权重/文档；不修改 root。

**验收标准**
- [x] 第一批 **24** 张卡（16 Web + 3 高难蒸馏 + 5 QWB Pwn/Rev）同时出现在 `method-index`（injectable）与 `knowledge-catalog`，sidecar 字段完整；catalog 113、canonical 56 / legacy 256、unmatched=0。
- [x] catalog 增加可选 `evidence_level/scope/verification/last_reviewed/review_after/status`，`knowledge.mjs` 校验并在 `search`/`read_reference` 投影；缺失=legacy/未复核；`cdistill` adapter/测试同步（`2d93db5`）。
- [x] 正式 eval 扩至 **60 正 / 47 负**（0 FP）：第一批 24 张均有正例；Web 覆盖 32→48 张；旧 36/34 无回归；`cdistill eval` 通过。
- [x] 未 canonize 的 256 张卡明确列 legacy/后续批次（Web 仅 `web-tools` 工具入口未入 catalog）；不静默遗漏。

**完成记录（2026-12-24）**：24 张 sidecar + catalog 113 + manifest 508（补齐 12 张 QWB/迁移卡路径）+ eval 60/47；canonical 56 / legacy 256；`method-index` hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；cdistill adapter commit `2d93db5`；目标仓库提交见本轮历史。

**边界**：不要为了数量批量复制旧卡；有 WP 派生/未本地验证的卡必须标 E1/untested/version-bound。

**隐私规则边界（2026-12-24 补充）**：`PRIVACY_RULES.flag_literal` 只覆盖常见 `flag`/`CTF`/`0ops` 前缀字面量，**不覆盖自定义前缀、无前缀随机/UUID/hex/base64 串或编码串**；因此通过 lint 不等于“绝无敏感目标串”。公开卡一律不写具体目标串、具体前缀或目标格式字面量，只写“题面/平台规定的目标串（前缀/花括号/长度/字符集/编码均可不同）”这类泛化描述；来源、实例值与真实格式只留私有 ledger；人工隐私复核仍是必需。

**下一步（Step 3）**：为 Pwn/Rev/Crypto/Misc/Traffic/Android/Attack-chain 建域级正/负例评测（每域先 6–12 条），把目前仅 Web+Step1/2 的 60/47 扩展为多域；不一次 canonize 剩余 256 张。

---

## Step 3（P0）非 Web 正式评测集 `[x]`

**目标**：让 Pwn/Rev/Crypto/Misc/Traffic/Android/Attack-chain 的检索质量有正/负例约束，而不是只靠零散测试。

**步骤**
1. 每域先建 6–12 条正例 + 6–12 条 confusable negative（从近期 WP/卡标题/易混卡提取，不复制敏感内容）：
   - Pwn：堆/kernel/Windows/QEMU/GC/JIT/browser/DF/FMASK 等互相区分；
   - Rev：VM/混淆/固件/Unicorn/.NET/Android/Go/Rust/白盒/异常流；
   - Crypto：RSA/ECC/格/PRNG/分组/ZKP/自研密码/故障；
   - Misc：jail/games/encodings/RF/secrets/白盒；
   - Traffic：pcap/TLS/隧道/USB/WiFi/SMB；
   - Android/Attack-chain：APK 静态、动态、pivot/凭据/横移等。
2. 选择承载：`tests/method-library.mjs` 全量 lookups + 新增域级 eval（cdistill adapter 或独立 `evals/`）；记录 top-1/top-3 与误报。
3. 对失败项修正 aliases/tags/卡标题或加 anti-signals，不靠硬编码 query 特判。

**验收标准**
- [x] 每个域至少 6 正 + 6 负：新增 Pwn 12/10、Rev 12/10、Crypto 12/10、Misc 11/9、Traffic 6/7、Android 6/7、Attack 6/7；正式 eval **125 正 / 107 负**全过、0 FP；旧 60/47 无回归；`tests/method-library.mjs` 加域级守卫。
- [x] 首轮 GC/FSOP/OLLVM/UPX/Android Manifest/format-string/kernel 失败均有归因（旧卡 tags 稀疏/近邻词重叠）并用 `ALIASES` 修正后复测；无 query 特判。
- [x] 覆盖边界写入 [NONWEB-EVAL-2026-12-24.md](NONWEB-EVAL-2026-12-24.md): forensics 无仓库卡、iOS/Flutter/ARM64 无专卡、Android 仅 4 卡、多数非 Web 卡仍 legacy、词法检索不等于本地验证/平台接受。

**完成记录（2026-12-24）**：正式 eval 扩至 **125 正 / 107 负**（覆盖 111 张卡：Web 48 + 非 Web 63）；新增域级 65 正/60 负；0 FP；aliases 修正 7 处检索稀疏；`tests/method-library.mjs` 加域级正/负守卫；`method-index` hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；catalog 113 / manifest 508 不变；目标提交见本轮历史；详见 [NONWEB-EVAL-2026-12-24.md](NONWEB-EVAL-2026-12-24.md)。

**下一步（Step 4）**：做机制验证与 E2——Sourceless 预期 CVE/XSSI（Firefox 138 Error prototype + Firefox 139 负对照）、Postviewer/SCF mock 可行性；不把域级检索 eval 通过当本地解题证据。

---

## Step 4（P0）关键机制验证与 E2 证据 `[x]`

**目标**：把“有卡/有 WP”升级为“预期机制被本地验证”，补上最显眼的能力证据缺口。

**步骤**
1. **Sourceless 预期路径**：Firefox 138.0.4 Error.prototype / console error XSSI + `file://` 脚本包含/编码；匹配原题意图；同时做 Firefox 139（修复版）负对照；记录：预期路径是否成立、原未预期路径的边界；更新 `xssi-error-prototype-file` 等卡与私有台账。
2. **Postviewer/SCF**：评估并最小搭建 SCF mock（通配 HTTPS/信任证书/协议）或找到可复现替代；固定 Chrome/Firefox/V8 版本；先验证 SCF/salt/PRNG 可观测行为，再决定是否开题；记录 go/no-go 与成本。
3. **Web1 BlindReview**：公开 WP 仍缺；不臆测；如要做，按题面做受控差分/真值实验并归档，未解保持未验证。
4. **E2 记录**：把已有本地验证（GCTF Web 5、QWB Rev 3/R2、Asteroids/CGB、webz）写回对应卡/sidecar 的 verification/scope；无平台验收的明确标注；不把本地当官方。
5. 如时间允许：一次受控“有/无 supervisor / 被动/主动”对照实验（新题，预注册指标），补 supervisor 有效性证据。

**验收标准**
- [x] Sourceless 预期机制：Firefox 138.0.4 strict 策略下 Error 原型 getter 还原 fixture（onerror 仍 Script error.）；139.0 不还原；无 getter 负对照无还原；app/IndexedDB→file://→XSSI 完整链本地验证；明确目标字节须为合法 UTF-16LE 标识符（原合成目标 U+3234 仅 SyntaxError）与 Puppeteer strict=false 环境边界。
- [x] Postviewer：真实 SCF HTTPS 不可达；Chrome 153 + host-resolver-rules + ignore-cert + 本地通配 HTTPS mock shim 加载成功（传输可行性 GO）；完整 shim 协议/PRNG/V8 匹配未做 → 完整复现暂缓（no-go for now）。
- [x] `xssi-error-prototype-file`、`charset-response-xss`、`java-custom-readobject-gadget` E1→E2；`client-side-scf-salt-race` 保持 E1（附带可行性）；`web-class-pollution-flask-perl` 保持 E1；catalog 56 条带证据：**E2 9 / E1 47**；全部标注本地/版本绑定/无平台。

**完成记录（2026-12-24）**：Sourceless CVE-2025-5263 机制 138/139 对照 + 完整 IndexedDB→file://→XSSI 链本地验证；Postviewer/SCF 传输 mock 可行性探针 + 暂缓结论；3 张卡 E1→E2，1 张保持 E1 并补可行性，catalog E2 9 / E1 47；`method-index` hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；详见 [MECHANISM-VALIDATION-2026-12-24.md](MECHANISM-VALIDATION-2026-12-24.md)；目标提交见本轮历史。

**下一步（Step 5）**：Traffic/Forensics/Android/Attack-chain 深度、Pwn/Rev 缺口（multiarch/Flutter/iOS 等）、卡片治理（>20KB 旧卡/占位卡/legacy 检查）与文档同步；不转 65 root。

---

## Step 5（P1）领域广度与卡片治理 `[x]`

**目标**：补最薄的方向、清理质量/预算问题；按可部署题验证后再建卡。

**步骤**
1. **Traffic/Forensics/Android/Attack-chain**：
   - 确认 `ctf-forensics` 是否入仓或 README 明确 profile 级；选 1 个可本地部署的取证/流量/Android/内网题做验证；按需加 TLS1.3/QUIC、加密 C2、ICS/OT、内存/磁盘时间线、Flutter/Dart、JNI、Frida、AD/云/K8s 链的卡。
2. **Pwn/Rev 特定缺口**：
   - 评估/尝试 `pwn-multiarch-2`、`pwn-the-classic-notes-app`、`rev-circo`、`rev-puzzlepuzzle`、`rev-fluffy`、`misc-bpfbox` 等（先环境可行性，再决定是否开题/建卡）；
   - 需要时补 ARM64/MIPS/PPC、macOS/iOS/WASM/Swift/Flutter/游戏机/现代 VM/混淆/符号执行等卡（以真实题证据为准）。
3. **卡片治理**：
   - 拆分/瘦身 >20KB 旧卡（format-string/kernel/rop/heap/ctf-patterns 等）或明确“仅按需读取”；建立 `max_injectable_bytes` 对 legacy 的告警/注入策略；
   - 补实质卡的验证/失败边界段；处理 2 张 125B 占位卡；legacy 抽查/严格检查；
   - 同步 `REVERSE-CAPABILITY-GAP` 旧计数（299/234）与 `WEB-CAPABILITY-GAP` 历史计数，统一当前 hash/计数。
4. **root**：维持 65 root；不为归零转换；只有真实需求证据才做 0–3 张微卡。

**验收标准**
- [x] Forensics/DFIR：确认 profile 级 `ctf-forensics`（仓库无该 skill）；自制 ext4 镜像只读删除恢复验证（`fsstat`/`fls`/`icat` 恢复证据，哈希留存）；README 明确边界，不将上游全量入仓。Traffic：本地 pcap 工具分诊验证（gQUIC/TLS/DNS/HTTP/ARP）；Android：本地 APK 静态分诊验证（native libs/exported activity/cleartext）；Pwn multiarch、Rev puzzlepuzzle、Rev-circo/rev-fluffy/iOS 有明确 go/no-go（defer/not available）。
- [x] 超大卡 8 张（>20KB）列白名单+守卫、不新增大卡；2 张 125B 占位入口扩写为 1.1KB；5 张实质卡补边界/负对照；工具/入口卡豁免；治理守卫入 `tests/method-library.mjs`；REVERSE/WEB gap 计数与 README 取证表述同步；当前 312/338/247/65、catalog 113（E2 9/E1 47）、manifest 508、eval 125/107。
- [x] 新增/修改卡与文档无真实 flag/WP/实例地址/凭据；`cdistill lint`/eval、node/run.py/域级守卫/链接检查通过；CI 绿（见本轮提交）。

---

**完成记录（2026-12-24）**：领域探针与验证（Forensics 只读恢复、Traffic pcap、Android APK、Pwn multiarch/Rev puzzlepuzzle go-no-go）；卡片治理（8 张超大卡白名单+守卫、2 张 125B 占位扩写、5 张补边界、legacy/工具豁免）；旧文档同步；`method-index` hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；详见 [STEP5-BREADTH-GOVERNANCE-2026-12-24.md](STEP5-BREADTH-GOVERNANCE-2026-12-24.md)；目标提交见本轮历史。

**下一步（Step 6 续）**：游戏 RE/Pwn 深化 Phase B+（NES 本地注入、glibc 格式化串/堆/FSOP lab、multiarch-2 clean-room、Unity 真实样本、超大 Pwn 卡拆分、内核/QEMU/浏览器实验台）；Traffic/Android/其他领域按备赛价值选做；root 保持 65 不转。

---

## Step 6（专项，Phase A 完成）游戏 RE 与 Pwn 深化 `[~]`

> 专项方案与 Phase A 记录见 [GAME-RE-PWN-DEEPENING-PLAN-2026-12-24.md](GAME-RE-PWN-DEEPENING-PLAN-2026-12-24.md)。目标从“有卡可查”转向“本地实验台 + clean-room 验证 + 失败边界”；不继续用无证据 WP 卡填充。

**Phase A（已完成）**
- [x] 游戏 RE 卡深化：`nes-state-analysis`（NES/6502 状态写点/帧步进/注入证据/失败边界；MAME 0.264 headless iNES 环境探针）、`unity-runtime-fields`（Mono/IL2CPP/字段偏移/正负例）、`unity-scene-exploration`（运行类型/资源层/AssetBundle 边界）、`game-pwn`（游戏 RE↔Pwn/状态/存档/模拟器攻击面）；全部 E1（无本地原题复现）。
- [x] Pwn 深化：8 张 canonical（heap-fsop、qemu-device、browser-pwn、blind-oracle、tls-callback-psk、leak-finding、two-stage-service、game-pwn；E1/untested/version-bound）；Pwn catalog 35→43/67；5 张超大/含 WP 引用卡（format-string、heap-techniques、kernel、kernel-bypass、rop-advanced）明确延后拆分/清理。
- [x] 检索/评测：catalog 124（canonical 67 / legacy 245；E2 10 / E1 57）；manifest 514；eval 129 正/112 负（115 唯一 expect，0 FP）；新增 Game Boy↔NES、Unity runtime↔scene、盲读↔leak、TLS↔两段式等混淆负例。
- [x] 探针/go-no-go：MAME 0.264 可 headless 载入 iNES；pwn-multiarch-2（自定义多架构模拟器，需 .masm/$FLAG，defer）；puzzlepuzzle（arcade 缺失/GUI，defer）；rev-circo/rev-fluffy/iOS 无资产。
- [x] 文档/治理：新增深化方案；更新 plan/audit/weights/closure/gap/external/validation/reverse/README/CHANGELOG；无题名/WP/flag/地址泄漏；CI 绿。

**Phase B（进行中）**
- [x] NES 本地状态注入 E2：MAME 0.264 + 未修改 iNES ROM + Lua 帧脚本；基线/无注入/相邻值 EF/F1 不进入结局，单字节注入进入原游戏结局画面；静态核对原比较分支；仅注入验证（自然可达性未证明）；`nes-state-analysis` E2；详见 [GAME-RE-PWN-DEEPENING-PLAN-2026-12-24.md](GAME-RE-PWN-DEEPENING-PLAN-2026-12-24.md) §8。
- [~] Unity 真实样本（本地无 Unity/IL2CPP 样本，需先取样本）；puzzlepuzzle 已做可行性：解压 780MB/17268×90300 网格、arcade 未装/GUI，直接静态求解不可行，defer；pwn-multiarch-2 已做格式/环境 triage（自定义 MASM StackVM/RegVM 模拟器，需逆 VM 后手写程序，defer）。
- [~] Pwn 本地 lab：受控 glibc 格式化串 lab 已完成（`%7$hhn` 单字节任意写正例 + 普通/错索引/错地址/相邻地址负对照；合成 lab，不升卡 E2）；multiarch-2 clean-room、堆/FSOP、两段服务/TLS、QEMU、内核、浏览器/JIT 待做。
- [x] Skill 优化设计/审计自动化（2026-12-25）：设计文档 `SKILL-OPTIMIZATION-DESIGN-2026-12-25.md`；`tools/cleanroom_audit.py`（self-test 10、第五轮 0 违规、第三轮旧目录枚举命中）、`tests/cleanroom-audit.mjs`；`ctf-supervisor` 规则 25、`ctf-mode`、`ue-native-vm-input-generator` §9、`ue-game-route-decoy` §8；eval 135/117；manifest 517；E2/E3/L1/泛化边界不变；详见设计文档。
- [x] 第五轮 clean-room 独立复测（2026-12-25）：仅原始附件+通用卡+系统工具（无 WP/旧产物/旧脚本；审计 0 禁止访问）；约 53 分钟独立解出（L1–L5、3941 输入、native+WASM FNV/flag）；`ue-native-vm-input-generator` 增 clean-room 验证（E2 本地/版本绑定；无平台）；全 0/全 1 负对照；详见 postmortem §8。
- [x] 第四轮学习性/重建本地验证（2026-12-25）：约 15min 解出（493 块表/3941 输入/FNV/独立 verifier）；`ue-native-vm-input-generator` E1→E2；非 clean-room；clean-room 第五轮待跑；详见 [RUN-POSTMORTEM-UE5-NATIVE-VM-2026-12-25.md](RUN-POSTMORTEM-UE5-NATIVE-VM-2026-12-25.md) §7。
- [x] 第三轮 UE native VM 复盘（2026-12-25）：p.bin→WASM→host/VM→3941 完成门槛→32B→0x30B→34B→FNV 已通；缺 493 块表/后继/seed/四轮变换→3941 输入；无 flag、00:32 取消；新增 `re-triage/ue-native-vm-input-generator`（E1）与 `ctf-supervisor` 规则 24/`ctf-mode` 分层；第四轮测试暂缓；详见 [RUN-POSTMORTEM-UE5-NATIVE-VM-2026-12-25.md](RUN-POSTMORTEM-UE5-NATIVE-VM-2026-12-25.md)。
- [x] 签名 Cookie KDF 复盘与并发优化（2026-12-25）：新增 `ctf-web/references/signed-cookie-kdf-recovery.md`（E2 本地离线、version-bound；无题名/WP/flag/key/地址）、[复盘](SIGNED-COOKIE-KDF-POSTMORTEM-2026-12-25.md)、`ctf-web/SKILL` 入口、`ctf-supervisor` 规则 26/27/反模式、既有 Web 卡的下游链边界、eval 正负例与 `tests/signed-cookie-kdf.mjs`（27 组）；移除全局跨任务 Solver 并发上限；当前 315/341/250/65、catalog 127（canonical 70/legacy 245；E2 12/E1 58）、manifest 518、eval 136/118、hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；E2 仅离线复算，未重跑完整远程链/平台。
- [x] 工具层补齐与注册（2026-12-24）：Ghidra 12.1.3 + wrappers/RPC ensure（doctor 全绿）；UE `retoc/repak`+Oodle 固化 `/opt/ctf-tools/ue`；Android SDK/emulator 封装（ES3.2 仍 blocked）；注册进 `doctor.py` `TOOL_REGISTRY_LINUX`、`/root/.dsh/runtime/environment.json`、PATH 包装、skill 工具文档、`ctf-supervisor` 规则 23、`tests/toolchain-registration.mjs`；下一步方案见 [TOOLCHAIN-REGISTRATION-AND-NEXT-PLAN-2026-12-24.md](TOOLCHAIN-REGISTRATION-AND-NEXT-PLAN-2026-12-24.md)（Phase 0 预检→Phase 1 native loader/key/VM→Phase 2 运行时→Phase 3 VM/WASM/AES→Phase 4 clean-room）。
- [x] 路线级诱饵/UE 路线（2026-12-24 失败复盘后补）：新增 `re-triage/ue-game-route-decoy`（E1/公开复盘+postmortem）；`ctf-supervisor` 硬规则 22/反模式、`ctf-mode` 职责、pwn/web/verification decoy 卡交叉链接；eval 131/114（116 唯一 expect，0 FP）；`ue-game-route-decoy` 不写题名/WP/flag/key/地址；私有 postmortem + 台账。
- [ ] 拆分 5 张超大 Pwn 卡后重新 canonical；清理剩余 24 张 Pwn 未入 catalog（超大/隐私/待证据）。
- [ ] 跨家族/新题 clean-room 验证；按备赛方向扩展（AI/ML、硬件、云原生等），不设“全领域覆盖”目标。

**下一步**：优先 Phase B 的 **NES 状态注入本地 E2** 与 **glibc 格式化串/堆 lab**、**pwn-multiarch-2 clean-room 时间盒**；每项先环境/证据，再决定是否开题/升 E2；root 保持 65 不转。

---

## 依赖、顺序与停损

- Step 1 独立可做；Step 2 依赖 Step 1 的新卡（先有卡再 canonize）；Step 3 可与 Step 2 并行但先做 Web/新卡；Step 4 是证据主线，可与 2/3 交错；Step 5 在 P0 稳定后做；Step 6 深化以本地 E2 与 clean-room 验证为主，不以加卡数衡量。
- 停损：若某环境（Postviewer SCF mock、Flutter/Android、硬件）成本明显超出时间盒，记录 go/no-go 与边界，不无限投入；不降低证据标准。
- 每次只推进一个 Step 的可验收切片，完成即提交并更新本页状态与计数/hash，避免大爆炸式改动。
