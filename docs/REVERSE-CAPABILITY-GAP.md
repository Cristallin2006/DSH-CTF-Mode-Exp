# 逆向能力盘点与强网杯难度评估

日期：2026-12-22/23（2026-12-24 计数同步）。基于当前 `method-index.json`（**314 methods / 249 injectable**；Step 1–5 + 游戏 RE/Pwn 深化后（含路线诱饵/输入生成器卡））、`qwb2026-wp-repo` 的 Reverse 3 题 WP 与现有 Rev 卡片目录；**2026 强网杯三题已做可见盲测，结果见 §2.1 与 [REV-VALIDATION-2026QWB.md](REV-VALIDATION-2026QWB.md)**。结论先说：

- **方法卡转化**：Rev+Android 技术方法卡已全部为 injectable（**69 张 / 约 386.2 KB**）；其中含 license 失败复盘卡与 2 张扩写入口卡，R2 route-fixed 已实际使用；root 仅剩 `ghidra-core` 的 10 份 **ghidra-rpc 引擎/vendor 文档**（约 45.2 KB，工具说明而非技术方法卡），不是遗漏的 Rev 技巧库。
- **强网杯逆向“游刃有余”**：**仍不能承诺“稳定游刃有余”**。2026 强网杯 R1 盲测 **2/3**（ELFStudy 17.3 min；firmware 活跃约 18–20 min；license 95 min 未解出）；失败复盘补卡后，**R2 route-fixed 在 ~43.6 min 解出 license**（见 §2.1/§2.2）。三题在不同轮次均已至少解出一次；但 R2 显式使用新卡/路由且有 supervisor guidance，**不是纯净单发**，且只覆盖一届 3 题；多届/无提示单发/更多高难机制仍需验证。

## 1. 当前逆向卡片库存

| Skill | injectable | injectable KB | root | root KB | 方法合计 KB | 说明 |
|---|---:|---:|---:|---:|---:|---|
| `re-triage` | 15 | 95.1 | 0 | 0 | 95.1 | triage、反分析、OLLVM、firmware/OTA、.NET IL、pyc、Unity、BEAM、NES 等 |
| `ghidra-static` | 20 | 104.9 | 0 | 0 | 104.9 | ctf-patterns、decompiler pitfalls、ELF loader slack、VM state inversion、Go/Rust、C++、exception flow、transform pipelines 等 |
| `re-dynamic` | 20 | 121.2 | 0 | 0 | 121.2 | Unicorn、trap-trace、verification decoy、state fingerprint、function oracle、symbolic checks、JS 补环境/反调试、Windows debug、re-owner/workbench |
| `ghidra-core` | 8 | 43.9 | 10 | 45.2 | 89.1 | injectable：headless、RPC commands、scripting、PyGhidra、Windows PowerShell、evidence/ledger（2 张入口卡已于 2026-12-24 扩写为 1.1KB 真实入口）；root：ghidra-rpc README/docs/flows/install/internals/quickstart/troubleshooting/VENDOR |
| `re-unpack` | 2 | 4.7 | 0 | 0 | 4.7 | unpack playbook、工具入口 |
| `android-re` | 4 | 15.8 | 0 | 0 | 15.8 | APK triage、DEX 索引、smali、tools |
| **Rev 合计** | **69** | **386.2** | **10** | **45.2** | **431.4** | 另有 PWN 67 张、Web 等跨域卡可辅助（如 kernel/windows/JS）；含 QWB 2026 复盘、license 失败复盘与高难会话蒸馏新增卡 |

- `ghidra-core` 的 10 张 root 是 **ghidra-rpc 引擎文档**（VENDOR、README、install、internals、quickstart、troubleshooting、android-apk/patch-analysis/binary-audit/vulnerability-research flows），用于工具执行/运维，刻意保留为按需读，不属于“遗漏的逆向方法卡”。其中 patch-analysis/Android/binary-audit flow 可在对应任务按需读取；若需要完全注入化，可将其提炼为短工具卡，但不是当前主要瓶颈。
- 69 张 Rev+Android 技术方法卡平均约 5.6 KB；最大的 `ghidra-static/ctf-patterns` 约 26.8 KB，其次 `re-dynamic/trap-trace-instruction-decrypt` 约 14.3 KB、`ghidra-core/rpc-commands` 约 13.1 KB、`re-triage/firmware-keymat-ota` 约 8.7 KB；整体单题加载不会接近 128 KiB 上限（Rev 两三大卡通常 20–40 KB）。

## 2. 2026 强网杯 Reverse 覆盖对照

`qwb2026-wp-repo` 的 Reverse 为 **3 题，3/3 已解出**，并已有专门 injectable 卡片映射（属于此前 WP 蒸馏 pass）：

| 2026 强网杯 Reverse | 核心难点 | 对应卡片/方法 |
|---|---|---|
| `Reverse1_ELFStudy` | 程序伪装成 ELF 查看器；真正的校验函数加密藏在 **LOAD 段尾页 slack**；用 `Elf64_Rela` + COPY + `STT_GNU_IFUNC` 在 `ld.so` 加载期执行自解密 stub；静态恢复校验 / 输入语义 | `ghidra-static/references/elf-loader-slack-iframe`；辅助 `re-dynamic`/`ghidra-static` 常规静态、`x86-edge-semantics`、`pcode-width-contracts`、`decompiler-pitfalls` 等 |
| `Reverse2_firmware` | x86-64 主程序 + RISC-V 固件 + OTA 包的双固件信任链；keymat 提取、OTA 分段、SM4-CTR/SM3 派生与 flag 解密 | `re-triage/references/firmware-keymat-ota`；辅助 `re-triage/firmware`、`ghidra-static/classic-crypto`、`crypto-ident` |
| `Reverse3_license` | SIGTRAP/单步异常逐条解密隐藏指令；环境/系统调用/输入混入解密状态；Unicorn 轨迹；Feistel/线性混合 + 约束枚举/查表 | `re-dynamic/references/trap-trace-instruction-decrypt`、`unicorn-sigtrap-trace-gates`、`whitebox-cipher-vm-hybrid`；辅助 `unicorn-harness`、`vm-state-inversion`、`transform-pipelines`、`state-fingerprint-oracle`、`symbolic-model-checks` |

结论：**2026 强网杯已出现的 3 类高难逆向（加载期壳/IFUNC、跨架构固件+OTA+国密、异常驱动自修改+约束恢复）在方法卡层面都有明确对应的专门卡片**，不是只有泛泛的“ELF 逆向/固件逆向”。这说明 Rev 卡片并非停留在入门/训练数据级，而是已经针对 QWB 难题做过 WP 蒸馏。

## 2.1 2026 强网杯 Reverse 盲测结果（2026-12-22/23）

三个**可见** supervised 会话（3081，`ctf-exp`，host `maxParallel=1`），只提供 `题目.md` + `附件/`，不提供 WP/flag/答案、不联网；原程序本地验证；详见 [REV-VALIDATION-2026QWB.md](REV-VALIDATION-2026QWB.md)。

| 题目 | 结果 | 活跃/墙钟时间 | 关键证据 |
|---|---|---|---|
| Reverse1 ELFStudy | **解出** | 17.3 分钟（墙钟=活跃） | 原 ELF 本地 `flag accepted`，负对照拒绝；初计划 `re-triage/triage` + `ghidra-static/ctf-patterns`，按需 `ghidra-core` |
| Reverse2 firmware | **解出** | 活跃约 18–20 分钟（triage ~2 min + 恢复后 ~16–18 min）；墙钟 137 min 因 host 排队/pause | 原 `fw_a` 输出 `twin-fw: verification ok`；30B OTA 载荷独立 SM4-CTR 解密；注入 `firmware-keymat-ota` |
| Reverse3 license | **未解出（95 分钟时间盒）** | solver 活跃 ~96 分钟 | 白盒 AES + anti-debug + SIGTRAP/TF 单步自修改 VM；未取得/验证 flag，如实 blocked；阶段二未注入 `trap-trace-instruction-decrypt` |

**结论**：2/3 解出；加载期/多架构固件类已达到“有实战证据”的水平；`license` 组合难度在 95 分钟内未解出，**不能称游刃有余**。测试同时暴露并已处理：① `trap-trace-instruction-decrypt` 映射卡未被阶段二计划选中（已加 `re-dynamic` 路由与 `ctf-supervisor` 规则）；② Ghidra RPC venv 缺 `ghidra_rpc` 模块（已从本地 engine editable 安装修复，headless 回退有效）；③ host `maxParallel=1` 导致多题排队开销，benchmark 应显式串行或独立并发 host；④ supervised 内部 guidance 存在，E2 证据需注明非纯单发。**失败复盘后已补 2 张 Rev 卡**：`re-dynamic/unicorn-sigtrap-trace-gates`（Unicorn 轨迹/环境语义/输入门/Feistel-8→4 降维/查表枚举）与 `re-dynamic/whitebox-cipher-vm-hybrid`（Chow/T-box + 保护 VM + g_acc/session/fold 验收边界），并把 `Reverse3_license` WP 映射、路由与监督规则更新；详见 [REV-LICENSE-POSTMORTEM.md](REV-LICENSE-POSTMORTEM.md)。

### 2.2 R2 route-fixed 复测（2026-12-23）

失败复盘补卡后，在全新隔离目录 `/root/src/rev-eval-qwb2026-r2/Reverse3_license` 重跑 `license`（可见会话 `Rev评测2-license-20261223`；只给题目+附件；禁止 WP/R1 旧产物/网络；120 分钟时间盒；route-fixed 允许使用新卡/路由）：

- **结果：解出**，Solver 返回约 **43.6 分钟**（会话墙钟 45.2 分钟）；20–30 分钟 checkpoint 已有稳定 Unicorn 轨迹、输入门清单与分层假设；未陷入注入/gate 修补。
- **卡/路线**：`unicorn-sigtrap-trace-gates`（lookup 第 1）、`whitebox-cipher-vm-hybrid`、`trap-trace-instruction-decrypt`、`runtime-dependent-verifier`；路径为 Unicorn SIGTRAP/TF 轨迹校准 → 输入相关指令解密门枚举 → Feistel/线性求逆 + 8→4 降维/2^32 搜索（6 个前半候选）→ 唯一候选交未修改原程序（正常 stdin、无调试器）输出 flag；lead 从原 ZIP 重新解出二进制独立复验，哈希/输出一致。
- **隔离/边界**：无 WP/答案/R1 旧产物/网络；无人工解题提示；supervisor guidance 活跃；**route-fixed supervised，不是纯净单发 E2**；R1 盲测 2/3、R2 补上 license，2026 三题在不同轮次均已至少解出一次。
- **复盘结论**：缺的不是“通用 Rev 能力为零”，而是**卡选择 + trace-first/白盒-VM 分层建模 + 证据边界**；补卡/路由对新卡有效，但需用无提示单发与多届题进一步确认。详见 [REV-VALIDATION-2026QWB.md](REV-VALIDATION-2026QWB.md) §2.1。

## 3. 为什么还不能说“游刃有余”

1. **缺少盲测/实战证据（E1，不是 E2）**：这 3 张/相关卡片来自赛后 WP 梳理（source-reported/案例映射），没有“只看题面、无 WP、限时、低人工”的独立盲测成绩；最近的 P002–P006 盲测全是 PWN，不是 Rev。没有 solve rate / 用时 / 提示次数 / 失败类型统计，“能覆盖”≠“临场能稳解”。
2. **样本量小**：只有最近一届 3 道 Reverse；强网杯/同类高难赛事历年题型变化大，单届 3 题不能代表“高难度逆向全谱”。
3. **部分高难分支未系统验证**：
   - 重度 VM/字节码/虚拟化保护（VMProtect/Themida/自研 VM）、控制流平坦化/混淆器新变种（OLLVM 卡片有，但现代魔改/多层混淆缺实测）；
   - 大规模 Go/Rust/C++/Swift 二进制与符号恢复；WASM；.NET 8/AOT/trimmed；Android native/JNI/加固；macOS/Mach-O；Windows 内核/驱动 RE（PWN 侧有较强 Windows 卡，但 Rev 视角未盲测）；
   - 约束求解/符号执行规模爆炸、多阶段解密/反调试/反仿真对抗；硬件/FPGA/协议固件（非 OTA）等；
   - 只读/无网络/工具受限的 Solver 沙箱中，Ghidra RPC、z3/angr、Unicorn、Frida、QEMU、反编译器是否就绪、版本是否匹配尚未做系统 preflight。
4. **工具/版本与卡片的版本管理未统一**：Ghidra/PyGhidra（当前卡有 Ghidra 12.1.3/PyGhidra 2026-09 实测经验）、Android/Unity/.NET/固件工具版本差异大；Rev 卡片尚未像 Wave A/B/C 那样建立 `version_window/applicability/review_after` 与统一复核流程。
5. **root vendor 文档非注入**：`ghidra-core` 的 patch-analysis/Android/apk/binary-audit flows 只在 root；正常任务可由 Solver 按需读，但若要求所有相关材料严格注入，仍需提炼（不是大问题，但会影响流程一致性）。
6. **卡片检索评估偏弱**：Rev 有部分检索用例，但没有像 Web B1–C 那样的正例/confusable-negative 专项集与 Wave 级 eval；卡片覆盖存在交叉/重复（如 ghidra-core 入口卡与 ghidra-static/re-dynamic 的 crypto/unicorn 入口）。

## 4. 建议的逆向补齐路线（在你继续 Web 的同时/之后）

1. **盲测基准（2026 QWB 首轮已完成，2/3；继续扩样）**：
   - 用当前 `qwb2026-wp-repo` 的 3 道 Reverse 做严格盲测：隔离 WP/答案，只给题面+附件，单题 supervised 会话、低人工、计时；记录是否首解、卡点（判型/静态/动态/仿真/约束/flag 提取）、工具故障、人工介入次数。
   - 扩充到 QWB 2023–2025/往届强网杯、0CTF、Google CTF、DiceCTF、HITCON 的高难 Rev（合法公开题源），按题型分层；优先补与 2026 不同风格的题（VM/混淆/WASM/.NET/Android/Windows/Go-Rust/硬件）。
2. **Rev 缺口矩阵与卡片补齐**：
   - 建立 `ELF/PE/Mach-O/WASM/Android/固件/Windows/.NET/Go/Rust/VM/混淆/反调试/异常/自修改/加载器/符号约束/密码/补丁 diff/多阶段/硬件` 覆盖矩阵；
   - 先补薄弱项：WASM 逆向、Mach-O/macOS、Android native/JNI/加固、现代 OLLVM/VM 保护、Windows 驱动 RE、.NET 8/AOT、Go/Rust 大型二进制、符号/约束工程化、patch-analysis 注入卡；
   - 从真实失败/WP 蒸馏，而不是继续堆“可能有用”的卡；root ghidra-rpc 文档按需精简成工具卡（patch/Android/binary-audit）。
3. **工具/环境 preflight（本次发现 Ghidra RPC venv 缺模块并已修复，仍需真实 daemon 预检）**：
   - Ghidra RPC/headless/PyGhidra、z3/angr、Unicorn/Qiling、Frida、GDB、QEMU、dnSpyEx/de4dot/ILSpy、jadx、WASM 工具、固件解包工具；记录版本、离线可用性、Solver 沙箱权限与已知限制（如 KVM/TCG、网络）；像 Web 一样做工具预检清单。
4. **版本与证据管理**：
   - Rev 卡加 `版本与适用性`（Ghidra/PyGhidra/Android/Unity/.NET/工具链版本）、`recheck_when/review_after`；为 QWB 类卡建立 E2 证据（盲测/WP 对照/本地复现）；保留失败边界与反例。
5. **Rev/Pwn 联动**：
   - 你的主攻是 Rev/Pwn：Pwn 已有 66 卡 + P006 深度；Rev 以 63 卡为底，下一步应做“Rev 盲测 + 失败蒸馏”，与 Pwn/内核/Windows/Android/固件共享工具链与证据；这比再扩 Web 卡片更贴合你的个人比赛目标。

## 5. 直接回答

- **逆向能力卡片是否完全转化？** 技术方法卡基本是（63/63 injectable，root 10 是 ghidra-rpc vendor/工具文档，非技术卡）；但“完全转化”若包含 vendor 文档/工具 flow 全部注入，则尚未，需要时可提炼；更重要的是**验证转化**（E2 盲测）尚未完成。
- **对强网杯逆向难度能否游刃有余？** **现在不能说游刃有余**：2026 强网杯 3 道 Reverse 在卡面有专门覆盖、方法层面对口；但缺盲测/多届样本/部分高难分支/工具 preflight。若做一轮真实盲测并补掉暴露的缺口，有机会达到“强网杯高难题稳定可解”；当前准确评估是 **“有针对性储备，待实战验证与补强”**。

## 附：2026-12-24 游戏 RE/Pwn 深化 Phase A（计数/证据同步）

- `re-triage` NES/Unity 三卡已扩写并 canonical（E1；MAME headless iNES 探针只作环境，未做状态注入）；`pwn-exploit/game-pwn` 扩写并 canonical（E1）；Pwn × Game 交叉边界见 [GAME-RE-PWN-DEEPENING-PLAN-2026-12-24.md](GAME-RE-PWN-DEEPENING-PLAN-2026-12-24.md)。
- Pwn catalog **43/67**（8 张新增：heap-fsop、qemu-device、browser-pwn、blind-oracle、tls-callback-psk、leak-finding、two-stage-service、game-pwn）；5 张 >20KB 卡（format-string、heap-techniques、kernel、kernel-bypass、rop-advanced）延后拆分/清理；全库 catalog 124（canonical 67 / legacy 245）；manifest 514；eval 129/112；hash `cccdbc38c075602945986774e80fdb282102b7e791adabc75ba0ce237a0c57cb`。

## 附：2026-12-25 第三轮 UE5 native VM 复盘

- 新增 `re-triage/ue-native-vm-input-generator`（E1→E2：2026-12-25 学习性/重建本地验证，非 clean-room）：L1–L5 分层、完成门槛 vs 最终校验、块表/后继/seed/可逆变换输入生成器、20–30 分钟 L5 闸门；不写题名/WP/flag/key/地址/序列。
- 第三轮已打通 p.bin→WASM、host/VM、3941 完成门槛、32B→0x30B→34B→FNV；缺 493 块表/后继/seed/四轮变换 → 3941 输入；停止后产物保留；第四轮测试按用户要求暂缓。
- 当前 `314 methods / 340 md / 249 injectable / 65 root`；catalog 126（canonical 69 / legacy 245；E2 11 / E1 58）；manifest 517；eval 135/117；hash `cccdbc38c075602945986774e80fdb282102b7e791adabc75ba0ce237a0c57cb`。

## 附：2026-12-25 第四轮（学习性/重建）结果

- 第四轮（WP+同题第三轮产物允许；非 clean-room）约 15 分钟本地解出：Ghidra 反 493 块表/块解释器/四轮变换，恢复 3941 输入，native+WASM harness 完成，34B→FNV 目标匹配，独立 verifier 复现。
- `ue-native-vm-input-generator` 升 E2（verified-local/version-bound；学习性本地复现；非 clean-room、无平台）；私有明细 `ue-game-route-fourth-run.json`；公开不含 flag/key/地址/序列。
- 当前 `314/340/249/65`；catalog 126（canonical 69 / legacy 245；E2 11 / E1 58）；manifest 517；eval 135/117；hash `cccdbc38c075602945986774e80fdb282102b7e791adabc75ba0ce237a0c57cb`；clean-room 第五轮另记。

## 附：2026-12-25 Skill 优化（仅 skill 范围）

- 设计 [SKILL-OPTIMIZATION-DESIGN-2026-12-25.md](SKILL-OPTIMIZATION-DESIGN-2026-12-25.md)；`tools/cleanroom_audit.py` + `tests/cleanroom-audit.mjs`；`ctf-supervisor` 规则 25、`ctf-mode`、`ue-native-vm-input-generator` §9、`ue-game-route-decoy` §8；eval 135/117；manifest 517；E2 11/E1 58；hash `cccdbc38c075602945986774e80fdb282102b7e791adabc75ba0ce237a0c57cb`。
- 第五轮 clean-room 审计 0 违规；第三轮旧目录枚举命中；E3/L1 16B/泛化延期；不新增泛化卡、不改 E2/E3 边界。
