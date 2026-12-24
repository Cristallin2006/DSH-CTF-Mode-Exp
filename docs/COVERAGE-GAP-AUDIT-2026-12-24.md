# 注入卡片与知识库覆盖/能力缺口审计（2026-12-24）

审计对象：当前 `method-library/method-index.json`（**309 methods / 244 injectable / 65 root**）、`plugins/analysis-memory/knowledge-catalog.json`（**89 cards**）、`capability-sources/web/evals.yaml`、`metadata/` sidecars、`skills/*/references`、`tools/install-manifest.json`，以及近期运行/验证记录（[docs/runs/](./runs/README.md)、[WEB-CAPABILITY-GAP.md](WEB-CAPABILITY-GAP.md)、[REVERSE-CAPABILITY-GAP.md](REVERSE-CAPABILITY-GAP.md)、[EVALUATION-ANALYSIS-2026-12-23.md](runs/EVALUATION-ANALYSIS-2026-12-23.md)）。只读审计；本轮未改卡/知识库。

> 后续（2026-12-24）：补齐方案见 [COVERAGE-GAP-REMEDIATION-PLAN-2026-12-24.md](COVERAGE-GAP-REMEDIATION-PLAN-2026-12-24.md)。Step 1–5、Step 6 Phase A/B、路线级诱饵与工具层注册均已完成；工具层：Ghidra 12.1.3 实测可用、UE retoc/repak/Oodle 固化、Android SDK/emulator 封装（ES3.2 仍 blocked），注册到 doctor `TOOL_REGISTRY_LINUX` / runtime environment / PATH wrappers / skill 工具文档 / supervisor 规则 / tests；下一步方案见 [TOOLCHAIN-REGISTRATION-AND-NEXT-PLAN-2026-12-24.md](TOOLCHAIN-REGISTRATION-AND-NEXT-PLAN-2026-12-24.md)（Phase 0 预检→Phase 1 Ghidra native loader/key/VM→Phase 2 运行时→Phase 3 VM/WASM/AES→Phase 4 clean-room）。当前 **313 methods / 339 md / 248 injectable / 65 root**；catalog 125（canonical 68 / legacy 245；E2 10 / E1 58）；manifest 515；eval 131/114（116 唯一 expect，0 FP）；hash `405d614d22b3df531c5c76571a188d9556faad4480e50dfbd333a55edd4fa9be`；root 保持 65 不转。

## 0. 结论摘要

- **卡片层覆盖较广**：244 张 injectable 卡覆盖 Web/Pwn/Rev/Crypto/Misc/Traffic/Android/Attack-chain 等主要方向；Web、Pwn、Rev 库存最厚。**没有发现“整个方向完全无卡”的主干空白**（但 `ctf-forensics` 不在仓库 `skills/`，见 §2.3）。
- **知识库层明显落后于方法库**：catalog 只有 89 张，全部是 injectable（匹配 89/89），但 **155/244（63.5%）injectable 卡不在 knowledge-catalog**；仅 32 张有当前 sidecar（全为 Web）；eval 仅覆盖 **32 张 Web 卡（36 正例/34 负例）**，非 Web 0 条。`dsh_knowledge` 看到的只是方法库的一个子集，且看不到 evidence/verification/scope/review 字段。
- **能力证据缺口大于知识主题缺口**：近期本地验证集中在 Web（5 题）、Rev（QWB 3 + Asteroids + CGB）、Pwn（webz）；**0 官方/远端平台验收**；严格盲测首轮仅 6 题；Sourceless 预期 CVE/XSSI、Postviewer/SCF 未验证；多数卡仍是 E1/WP/legacy 来源。
- **最近三个已解难题尚未蒸馏成卡**：webz（zlib Huffman stale table → inflate_fast → z_stream/`zfree=system`）、cgb（SM83/MAME、自定义 boot ROM palette/VBK1、Feistel 求逆、WRAM 注入）、Asteroids（游戏状态→seed→AES/SHA→gdb 注入显示）在 `skills/` 中检索不到对应专卡。这是当前最直接的知识流失点。
- **不建议把 65 root 转成 injectable**（用户已确认）；主要工作应是 **知识库/评测对齐 + 近期难题蒸馏 + E2/机制验证**，而不是增加卡片总数。

## 1. 现有库存（数据）

| Skill | injectable | 字节 | root | 字节 | catalog 命中 | 备注 |
|---|---:|---:|---:|---:|---:|---|
| `pwn-exploit` | 66 | 733,363 | 0 | 0 | 32 | 库存第一；34 张不在 catalog |
| `ctf-web` | 55 | 435,138 | 22 | 450,876 | 38 | 库存第二；17 张不在 catalog |
| `ghidra-static` | 20 | 107,419 | 0 | 0 | 5 | 15 张不在 catalog |
| `re-dynamic` | 18 | 107,073 | 0 | 0 | 5 | 13 张不在 catalog |
| `ctf-crypto` | 16 | 81,304 | 19 | 584,084 | 3 | 13 张不在 catalog |
| `re-triage` | 13 | 71,810 | 0 | 0 | 2 | 11 张不在 catalog |
| `ctf-misc` | 11 | 50,711 | 14 | 254,056 | 0 | 11 张不在 catalog |
| `ghidra-core` | 8 | 43,005 | 10 | 46,267 | 0 | 8 张不在 catalog |
| `traffic-analysis` | 6 | 22,645 | 0 | 0 | 1 | 5 张不在 catalog |
| `ctf-attack-chain` | 6 | 12,423 | 0 | 0 | 1 | 5 张不在 catalog |
| `android-re` | 4 | 16,144 | 0 | 0 | 1 | 3 张不在 catalog |
| `vuln-audit` | 3 | 27,365 | 0 | 0 | 0 | 3 张不在 catalog |
| `re-unpack` | 2 | 4,795 | 0 | 0 | 0 | 2 张不在 catalog |
| `analysis-*` | 16 | 89,015 | 0 | 0 | 1 | 组织/记忆/编排参考；非 CTF 题方法 |
| **合计** | **244** | **1,802,210** | **65** | **1,335,283** | **89** | `ctf-supervisor`/`ctf-mode` 无方法卡（按设计） |

- 索引健康：0 duplicate IDs、0 dangling paths、335 md 全部归类；所有 injectable 均有 `references/*.md`；`method_lookup` gate 仍然只接受 injectable。
- 仓库 `skills/` 共 18 个目录；**没有 `ctf-forensics`**（profile 级 `/root/.dsh/skills/ctf-forensics` 仅 3 个 md/2 refs，不进本方法库）；README 的“覆盖 Web、逆向、密码学、Pwn、Android 和流量取证”中“取证”主要靠 profile 级技能，而非本仓库卡片。

## 2. 覆盖矩阵：哪里有卡、哪里薄/缺

状态：✅ 有可注入卡且有一定深度；◐ 有卡但薄/仅 E1；✗ 仓库方法库无对应卡。

| 方向 | 状态 | 已有覆盖（示例） | 缺口/风险 |
|---|---|---|---|
| **Web** | ✅ | 55 inj：认证/会话、SQLi、SSTI、XXE、LFI、GraphQL、XSS/CSP、缓存/走私、反序列化、原型链、OAuth/SAML、JWT、竞态、HTTP desync、XS-Leaks、Next.js、Web3、云 SSRF、CI 供应链、反扩展、QWB 2026 诱饵/绕过；GCTF 2025 7 卡 | 预期 CVE/XSSI 路径未验证；Postviewer/SCF 未跑；QWB 2026 Web1 BlindReview 无公开 WP；17 张 injectable 未进知识库；`web-decoy` 刚加但未进 catalog/eval |
| **Pwn** | ✅ | 66 inj：栈/堆/ROP/格式化串、kernel/Windows/QEMU、GC/JIT/浏览器/JS 字节码、KVM、RISC-V Keystone、DF/FMASK、TLS PSK、多阶段/两遍解析、游戏/协议 | 最近 webz（zlib stale Huffman）未成卡；`pwn-multiarch-2`/`classic-notes-app` 未跑/未蒸馏；ARM64/MIPS/PPC 原生 pwn 无专卡；浏览器/内核/Windows 多为 E1，无本仓库本地验证；34 张不在 catalog、无正式 eval |
| **Reverse** | ✅/◐ | 65 inj：triage、Ghidra 静态、Unicorn/异常/自修改、OLLVM、固件/OTA、.NET/pyc/Unity/BEAM/NES、Go/Rust/C++、加载期壳、白盒/VM、Android 4 卡 | cgb/Asteroids 未成卡；`rev-circo`/`rev-puzzlepuzzle`/`rev-fluffy` 未跑；Flutter/Dart、macOS/iOS/Mach-O、WASM、Swift、游戏机（NES 仅 1.2KB）、现代 VM/混淆、符号执行规模仍薄；R1 盲测 2/3、R2 route-fixed，非稳定 E2 |
| **Crypto** | ◐ | 16 inj：RSA、ECC/同源、格/LWE/PQ、PRNG/LFSR、分组/哈希、古典/DH、ZKP、自研密码、CRC、Falcon、部分已知因子 | 仅 3/16 在 catalog；无本地题验证/无正式 eval；侧信道/故障（仅 RSA 一卡）、MPC/秘密共享、后量子签名/协议、更多协议密码分析未单独成卡；基础仍依赖 19 张 root（保留合理） |
| **Misc** | ◐ | 11 inj：编码/媒体、Python/Bash jail、游戏/VM/约束、DNS/Linux 提权、RF/SDR、时序隐写、加密流量取证链、白盒模型/权重、TOTP 组件、平台 hint | **0 张在 catalog、0 正式 eval、无本地验证**；硬件/BPF/FPGA、AI/ML、OSINT、更多隐写/媒体、真实硬件实验仍缺；14 张 root 留深度 |
| **Traffic-analysis** | ◐ | 6 inj：pcap 分诊、未知协议、隧道/隐信道、USB/蓝牙、WPA/TLS/SMB3 | 仅 22.6KB；文档已承认薄；TLS1.3/QUIC、加密 C2、ICS/OT、大流量统计、与内存/磁盘取证联动未覆盖；5/6 不在 catalog、无正式 eval、无本地 pcap 题验证 |
| **Android-re** | ◐ | 4 inj：APK triage、DEX 索引、smali、工具 | 16KB；Flutter/Dart AOT、JNI/native .so、Frida/模拟器动态、加固/壳、iOS 未覆盖；3/4 不在 catalog、无 eval、无本地 APK/Flutter 题验证 |
| **Attack-chain** | ◐ | 6 inj：侦察、凭据、立足点、横向、Linux 提权、flag 收集 | 12.4KB；AD/云/K8s/多跳内网链、真实 pivot/权限实验几乎未覆盖；5/6 不在 catalog、无 eval、无本地链题 |
| **Vuln-audit / Re-unpack / Ghidra-core** | ◐ | 3 / 2 / 8 inj（+10 vendor root） | 均为薄/工具型；`fuzzing`、patch diff、unpack 只有少量卡；无 eval；`ghidra-core` 2 张 125B 占位入口卡 |
| **Forensics / DFIR** | ✗（仓库） | 无 `skills/ctf-forensics`；profile 级仅 3 md（内存镜像/磁盘时间线）；traffic 与 misc 有少量取证相关卡 | 磁盘/内存/注册表/文件系统/时间线/证据链无系统 injectable 卡；与 README 宣传不一致 |
| **硬件/嵌入式/BPF/ICS/OT/AI-ML/云原生** | ✗/◐ | 散落：Pwn QEMU/Windows、Rev 固件/OTA、Web 云 SSRF/CI、Misc RF/白盒模型；`misc-bpfbox`/`hwsim`/`mega-rust` 未跑 | 无独立硬件/FPGA/BPF/ICS/OT/AI-ML/云原生/K8s 卡片与 eval；这些是知识广度缺口，不必现在全部补，但应标为“未覆盖” |

## 3. 知识库（knowledge-catalog）审计

### 3.1 关键数字

- `knowledge-catalog.json`：**89 cards**，全部能按 `(skill, reference)` 匹配到 injectable 方法（89/89），无 root、无 unmatched。
- 89 条都有 `signals/aliases/preconditions/failure_boundaries/counterexamples/tags`（非空）。
- 但：**155/244 injectable（63.5%）不在 catalog**；**220/309 methods（71.2%）不在 catalog**（含 65 root）。
- 分布极不均：Web 38/55、Pwn 32/66、Crypto 3/16、Misc **0/11**、Traffic 1/6、Android 1/4、Attack-chain 1/6、Ghidra-static 5/20、re-dynamic 5/18、re-triage 2/13、re-unpack 0/2、ghidra-core 0/8、vuln-audit 0/3、analysis-* 1/16。
- 当前 `metadata/` **仅 32 个 Web sidecar**；`cdistill lint` 报 canonical 32 / legacy 277，并警告 **277 张 legacy 无 sidecar/front matter，跳过严格卡片检查**；catalog 89 中仅 32 条与这 32 个 sidecar 对应，其余 57 条没有当前 sidecar。
- 正式 eval：`capability-sources/web/evals.yaml` 70 条（36 正例/34 负例），**全部期望 ctf-web**，只覆盖 32 张 Web canonical 卡；`cdistill eval` 36/36 + 0/34 FP。**非 Web 0 条正式 eval**；新加 `web-decoy`、QWB/GCTF/新 Web 卡也不在这 36 条里。
- `tests/method-library.mjs` 的检索回归更广，但仍以 Web/新 Pwn 卡为主；`android-re`/`ctf-attack-chain`/`vuln-audit`/`ghidra-core` 在测试中几乎没有专门 query，`traffic-analysis` 也仅少量。
- catalog 投影字段只有 `aliases/counterexamples/failure_boundaries/id/preconditions/reference/signals/skill/tags/title`；sidecar 里的 **`evidence_level`/`scope`/`verification`/`last_reviewed`/`review_after`/`related`/`source_refs`** 没有进入 catalog。`dsh_knowledge` 因此看不到 E1/E2、版本边界、验证状态与复核时间。

### 3.2 判断

- **知识库不是“全库”：** 它是 89 条 reviewed/canonical 子集，且以 Web B1–B4/Wave + 旧 Pwn 卡为主；2026-12 新加的 QWB Web 8 张、GCTF 7 张、诱饵 1 张、QWB Pwn 卡、QWB Rev 卡、crypto/misc 转化卡等大多未进 catalog。`dsh_knowledge` 与 `method_lookup` 的结果会不一致。
- **证据元数据未暴露：** 对使用者/监督者而言，catalog 卡无法区分“E1/未验证/version-bound”与“有本地 session 验证”，也没有 review 日期；这和之前强调的证据分级原则冲突。
- **评测只验证了 Web 子集：** 36/34 eval 通过不代表 Pwn/Rev/Crypto/Misc/Traffic/Android 的检索质量；对 66 张 Pwn、65 张 Rev、16 张 Crypto、11 张 Misc 卡，正式正/负例覆盖不足。

## 4. 能力缺口（证据层面）

1. **E1 → E2 未完成**：244 张 injectable 中只有少数有真实本地 run 证据（GCTF Web 5、QWB Rev 3 + R2、Asteroids/CGB、webz，以及若干旧 Pwn 验证）；多数卡是 WP/legacy 来源，`scope` 含 `untested/version-bound`；**0 官方/远端平台验收**。
2. **严格盲测样本小**：最近 8 个 GCTF/Pwn/Rev run：任务级 8/8 本地、严格盲测 6/6 任务级 / 5/6 目标机制（Sourceless 未预期路径）；QWB Rev R1 2/3、R2 route-fixed；无同题对照、无 token 采集、无控制实验；不能把“卡覆盖”当“临场能力”。
3. **明确的机制缺口**：
   - **Sourceless**：只验证了下载→`/tmp`→`file://` 未预期路径；**CVE-2025-5263 / Error.prototype XSSI 预期路径未验证**；Firefox 139 负对照未做。
   - **Postviewer/SCF**：未本地运行；SCF mock/固定浏览器/V8 版本缺口；SCF/salt 竞态、PRNG 卡仍是 WP/资料级。
   - **Web1 BlindReview**：QWB 2026 中 12 队解出，但公开 WP 缺失；方法库只有通用卡，无验证。
   - **QWB 2026 Web 动态靶机**：仅静态 WP 复盘，未本地重放；`web-decoy` 等新卡未进 knowledge catalog/eval。
   - **Traffic/Android/Attack-chain/Forensics**：无本仓库本地题验证；覆盖本身薄。
   - **Pwn/Rev/Crypto/Misc**：多数高难卡未在本地复现；webz/cgb/Asteroids 已解但未蒸馏。
4. **知识流失风险**：最近高难解出的 **webz**、**cgb**、**Asteroids** 没有对应专卡/catalog/eval；若后续不复盘，这三类能力仍是“一次性 session”。

## 5. 卡片质量/预算问题

- **超大卡**：23 张 injectable >12KB；8 张 >20KB：`pwn-exploit/format-string` 34.4KB、`kernel` 33.9KB、`rop-advanced` 33.3KB、`heap-techniques` 32.9KB、`rop-and-shellcode` 30.4KB、`overflow-basics` 27.0KB、`ghidra-static/ctf-patterns` 26.8KB、`pwn-exploit/kernel-bypass` 20.8KB；另有 `web-decoy` 15.4KB、`waf` 13.6KB。`adapter.policy.max_injectable_bytes: 20480` 未拦截 legacy；3 张 Pwn 大卡合计约 100KB，可逼近 128 KiB specialist 预算。
- **缺少显式验证/失败边界**（启发式，不等于缺陷）：26 张 injectable 未出现“验证/自检/检查清单/测试/负对照/证据/验收”类词，33 张未出现“失败/边界/反例/不适用/限制/误判/风险”类词；多为工具入口/旧 Pwn 大卡/分析策略卡，但部分实质方法卡（如 `pwn-exploit/advanced`、`heap-fsop`、`kernel*`、`ctf-patterns`、`nextjs-rsc`、`traffic-analysis/pcap-triage`）缺少明确失败边界或验证段落。
- **占位/超薄卡**：`ghidra-core/crypto-ident.md` 与 `unicorn-harness.md` 各 125B（“方法资料入口”），另有若干 <1.5KB 的 tools/decision 卡；作为入口可接受，但若被当作独立方法卡会造成“有卡无内容”的假覆盖。
- **legacy 质量未受控**：277 张 legacy 无 sidecar，lint 跳过严格检查；只有 32 张 Web canonical 有 sidecar/eval；legacy 卡数量和体积已占主体。

## 6. 建议优先级

### P0（建议先做，直接提升“可用知识/证据”）

1. **蒸馏最近三个已解难题**（新卡，卡内无题名/WP/flag/实例地址）：
   - `pwn-exploit`：自定义 inflate/Huffman 校验缺失 → stale table 项 → `inflate_fast` 越界 → `z_stream` 覆写/回调控制（webz 的通用机制，不写题名/zlib 版本细节可写版本边界）。
   - `re-dynamic`/`re-triage`：Game Boy/SM83 运行与 MAME Lua 动态、定制 boot ROM 的 palette/VBK1 表、状态求逆/Feistel、WRAM 注入与原程序显示边界（cgb）。
   - `re-dynamic`：游戏/状态派生加密 flag：状态→seed→AES/SHA→原程序显示，gdb 注入与原程序/负对照边界（Asteroids；可合并到“状态派生 flag”卡）。
2. **知识库/评测对齐（分批）**：优先把“新且高价值/有本地证据”的卡纳入 catalog + sidecar + eval：
   - QWB 2026 Web 8 卡 + `web-decoy` + GCTF 7 卡 + `web-local-lab-isolation`；
   - 新蒸馏的 webz/cgb/Asteroids 卡；
   - 再按需纳入 Pwn/Rev/Crypto/Misc 的高价值新卡。
   不要一次性 canonize 244 张（会引入维护/检索成本）；目标先覆盖“新 WP/本地验证”约 20–30 张。
3. **补非 Web 正式 eval**：为 Pwn/Rev/Crypto/Misc/Traffic/Android/Attack-chain 各建最小正例/confusable-negative 集（每个领域先 6–12 条），覆盖新卡与易混卡；将 eval 从“Web 36/34”扩展为多域；检查 top-1/top-3 与预算。
4. **机制验证**：Sourceless 预期 CVE/XSSI（Firefox 138 Error prototype + Firefox 139 负对照）；Postviewer SCF mock/固定浏览器；Web1 BlindReview 仍无 WP，保留未知；把结果写回对应卡/evidence。

### P1（补广度/质量）

5. **Traffic/Forensics/Android 专项**：Traffic 增 TLS1.3/QUIC、加密 C2、ICS/OT、取证联动；Android 增 Flutter/Dart、JNI/native、动态 instrument（先跑 rev-fluffy/一个 APK）；仓库若宣称取证，补 `ctf-forensics` 或在 README 明确“profile 级”；Attack-chain 补 AD/云/K8s/多跳链。
6. **Pwn/Rev 特定缺口**：`pwn-multiarch-2`/`classic-notes-app`、ARM64/MIPS/PPC 原生 pwn、browser/JIT 本地验证；Rev 的 macOS/iOS/Mach-O、WASM、Swift、Flutter、现代 VM/混淆、硬件/FPGA；misc 的 BPF/hwsim/硬件/ML；先选 1–2 个可部署题验证再决定是否建卡。
7. **卡片治理**：拆分/瘦身 >20KB 旧卡或明确“只按需读取”；补齐实质卡的失败边界/验证段；处理两张 125B 占位卡；对 legacy 大卡建立注入上限/选择策略。**不建议转 root**（65 张按用户决定保留）。
8. **文档同步**：`REVERSE-CAPABILITY-GAP.md` 仍用旧计数（299/234），`WEB-CAPABILITY-GAP.md` 早段含历史计数；统一引用当前计数/hash，避免审计口径漂移。

### P2（可选/观察）

9. AI/ML、硬件/FPGA、云原生/K8s、ICS/OT、OSINT、Web3 深化等按备赛方向与出现频率决定；不追求“卡数覆盖一切”。
10. 如未来某 root 在真实 session 中反复成为瓶颈，再按证据提炼 0–3 张微卡（不批量转）。

## 7. 本轮未做/边界

- 未修改任何卡、知识库、eval 或 root；仅审计。建议的蒸馏/对齐/验证是下一步工作，不是已交付能力。
- 卡质量为启发式扫描，不能替代人工逐卡审查；E1/E2 判断以现有文档/运行记录为准。
- 动态靶机/官方平台未在本次审计中重放；Web1 BlindReview 无公开 WP，保持未知。
