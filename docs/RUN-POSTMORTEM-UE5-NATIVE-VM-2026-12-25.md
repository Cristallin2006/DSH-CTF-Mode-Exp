# UE5 移动游戏 native VM/WASM run 复盘与优化（2026-12-25）

> 对象：2026-12-24 23:19 – 2026-12-25 00:32 的第三轮 UE5 Android clean-room run（Solver 会话 `8fb6c863…` + lead；导出 00:05；用户 00:30 截止后于 00:32 取消 Solver）。**无 flag/候选**；产物保留 `/root/src/qqx_work_20261224_2319`。本页为公开/泛化复盘；敏感明细与原始证据在私有 `capability-sources/runs/step6b-postmortem/ue-game-route-third-run.json`。**按用户要求：本轮只补卡/规则/文档并落库，不进行第四轮测试或学习性续做。**

## 1. 这轮实际达成（比前两轮明显推进）

| 阶段 | 结果 |
|---|---|
| L1 载荷/密钥 | 从 native 的 XOR 混淆字符串恢复硬编码 key；识别改造 XTEA-CBC 变体；把 `p.bin` 解密为 **1406 B WASM**；合成密文验证解密器可复现 |
| L2 原生 host/VM | 映射 host `q` dispatch、VM 状态机、`SubmitCell`/揭旗链路；Unicorn + wasmtime harness；应用 Android APS2 相对重定位 |
| L3 最终校验 | 确认 **3941 次点击**完成门槛（任意测试序列到点都 complete）；`c(0..31)` 32B → SHA256/0x30B 表 → 34B → FNV-1a 期望；全 0/inc16/inc10/rev16/LCG/alt01/block4 全部完成任务但 FNV 失败 |
| L4 UI/语义 | 修正“10 tile”为 **16 Cell/Button/Image（4×4）**；`TileButtons` 长度 16、回调索引 identity、`tile_00..15` 对应；`3941=246×16+5`；S-box/lazy-init 固定且与输入无关 |
| L5 输入生成器 | **未完成**：未定位 493 块字节码表/8 步结构/加密后继/seed 枚举/四轮可逆变换；正确 3941 输入未知；最终 flag 文本未还原 |

## 2. 时间分配与关键决策点

| 时间 | 内容 | 评价 |
|---|---|---|
| 23:19–23:30（约 11m） | 分诊、工具检查、UE 解包、定位 p.bin | 必要 |
| 23:30–23:44（约 14m） | 恢复 XTEA key、解密 p.bin→WASM、定位 host/VM/SubmitCell | 关键突破 |
| 23:44–23:57（约 13m） | harness、3941 完成门槛、32B→0x30B→34B→FNV oracle；7 种序列失败 | 关键进展；**23:57 是路线分岔点** |
| 23:57–00:13（约 16m） | WBP 10→16 格、tile/background、UI 语义 | 部分有用（identity），但不是输入来源 |
| 00:13–00:25（约 12m） | 16 按钮/Cell 映射、native UI 回调 xref、MainMap/资源名 | 主要 L4，非 L5 |
| 00:25–00:30（约 5m） | S-box/lazy-init 复核、key 派生/候选序列、target 字符串 | 仍未触及块表/seed |
| 00:30–00:32 | 用户硬截止；lead 取消 Solver；产物保留 | 停损合理；共约 73 分钟、315 次调用 |

**关键问题**：23:57 已证明“完成门槛不校验序列、最终 FNV 依赖正确序列”；此时唯一缺口是 **输入生成器（L5）**。后续约 30 分钟却主要消耗在 UI 格数/回调/贴图/模拟器 GPU 上，**没有 L5 实质进展**；按 WP 对照，仅路线切换就估计可省 20–30 分钟。

## 3. 与公开 WP 的对照

参考：[羊城杯2026 WP（cacheline）](https://xz.aliyun.com/news/93035)、[CN-SEC 摘要](https://cn-sec.com/archives/5656633.html)。

- 公开路线：16 张图已拼好；真实输入为 4×4 格子 3941 次；`p.bin` → 硬编码 key/32 轮 XTEA-CBC → WASM；SO 字节码表 **493 块 × 8 步**，块元数据给加密后继关系；按合法后继范围枚举 seed、逆转四轮格子变换（`0x481C092`）→ 恢复 3941 输入；回放 VM/WASM → 32B token；`0x869020` 的 0x30B 密文 → 派生参数/改造 AES → flag。
- 本轮已拿：p.bin/XTEA/WASM、host/VM、3941 完成门槛、32B、0x30B/34B/FNV 目标、16 格 identity。
- 本轮缺：**493 块表/8 步结构/后继关系/seed 枚举/四轮变换 → 3941 输入**、最终 flag 文本/展示。
- 结论：**缺的是 L5 输入生成器，不是 L4 UI 语义，也不是 L1–L3 基础设施。**

## 4. 失败根因与可优化点

1. **分层缺失**：没有把“输入生成器”单列；完成画面/完成计数被误当输入来源；UI 16 格被误当序列生成器。
2. **路线闸门晚**：23:57 后未在 20–30 分钟内强制 L5；lead 的“10 tile→16 tile→UI 回调→key 派生序列”假设把 Solver 留在 L4/猜测层；用户 00:30 截止才停。
3. **输入生成器假设未被显式提出**：没有把“块表 N 块 × 每块多步 + 加密后继 + 合法后继范围 + seed 枚举 + 可逆四轮变换”作为候选；即使 `q(22720)/0x481b904`、`call 0x481c092` 已出现在视野，也未追 493 块表/seed。
4. **盲枚举替代结构分析**：全 0/规律/LCG/key 派生序列、target 字符串 xref、S-box 复核占用预算；最终 oracle 只用来验证序列，而不是驱动“找生成器”。
5. **模拟器分支成本高**：AVD ES3.2 不可用是环境边界；在已有静态链路时不应继续 GPU/模拟器；需要真机才做动态。
6. **Ghidra 可用但未用于关键结构**：Ghidra 已安装/可 ensure，但本轮 native 分析主要是 objdump/capstone/Unicorn；反编译 `q(22720)/0x481b904/0x481c092` 与 493 表/后继关系本应优先用 Ghidra + xref/循环打点。
7. **Lead 微 steer 过多**：大量具体假设（10/16 格、按钮绑定、key 派生序列）虽部分有信息，但把 Solver 从 L5 拉开；应改为假设/层/反证/停损闸门。
8. **Clean-room 边界**：一次 `find /root/src` 泛扫看到旧 workspace 文件名（未读内容、未复用）；需路径白名单/禁止泛扫旧目录。
9. **复用未建立**：停止后应保留并复用 `p.bin.wasm`/`vm_wasm_harness.py`/常量/排除项；下一轮不应重做 L1–L3。

## 5. 已落地优化（本页提交）

- 新增 canonical 卡 **`re-triage/ue-native-vm-input-generator`**（E1/公开复盘+postmortem，未本地解出）：
  - L1–L5 分层；完成门槛 ≠ 最终校验；UI/16 格/回调/贴图 ≠ 输入生成器；
  - 输入生成器逆向路线：块表/每块多步/加密后继/合法后继范围/seed 枚举/可逆变换 → 恢复全部输入 → 最终 oracle（FNV/密文表）验证 → flag 展示；
  - 20–30 分钟 L5 闸门、禁止盲枚举、复用产物、Ghidra/Unicorn 证据、失败边界与检查清单；
  - 不写题名/WP/flag/key/地址/偏移/序列。
- 更新 `ue-game-route-decoy`：新增“输入生成器是独立层”并链接新卡。
- 更新 `ctf-supervisor` 规则 24 + 反模式；`ctf-mode` 增加“输入生成器分层”；`re-triage/SKILL` 增新卡入口。
- 评测：新增 L5 路线正例 + UI/Web/NES 混淆负例；当前 **133 正 / 116 负（117 唯一 expect，0 FP）**。
- 私有 postmortem/`src-ue-game-route-third-run` 记录本轮时间线、WP 差距、clean 审计与优化项。
- 计数：`314 methods / 340 md / 249 injectable / 65 root`；catalog 126（canonical 69 / legacy 245；E2 10 / E1 59）；manifest 516；hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；root 不转；无平台验收。

## 6. 下一轮（等测试解禁后）的建议方案

1. **学习性复现（WP 允许，单独标注）**：复用现有产物，用 Ghidra 反 `q(22720)/0x481b904/0x481c092` 与 493 块表/后继/seed/四轮变换；恢复 3941 输入；过 FNV 目标；逆转改造 AES 得 flag 文本；沉淀可复现脚本/卡/证据。**不计 clean-room 解出**。
2. **clean-room 复测（WP 禁止）**：给 `ue-native-vm-input-generator` + `ue-game-route-decoy` + Ghidra/UE 工具，从附件独立跑；看是否能按 L1–L5/时间盒到达恢复输入与最终 oracle；60–90 分钟，30 分钟无 L5 表/seed 证据即 checkpoint/停损。
3. **指标**：层覆盖（L1–L5）、首条 target-bearing 证据时间、L5 开始时间、无依据枚举次数（目标 0）、pivot 延迟、复用率、clean 违规数（0）；不以卡数/工具注册数替代。
4. **运行协议**：预检（Ghidra/UE/运行时/产物复用）→ 分层清单 → 15 分钟路线 → 30 分钟目标证据 → 45 分钟 L5 闸门；lead 只做层/假设/停损，少微 steer；clean-room 只允许当前 workdir，禁止泛扫旧目录。
5. **不再做**：继续 UI 10/16 格/按钮/贴图/模拟器 GPU 的无限投入；无依据 key/序列枚举；重做 p.bin/WASM/VM；把完成画面/资源解出当目标接受。

**当前状态**：本轮只落库卡/规则/文档/评测，**未运行第四轮测试或学习性续做**（按用户“测试先搁置”）；Solver 已停止，产物保留；输入生成器（493 块表/后继/seed/四轮变换）是下一阶段唯一主攻。

## 7. 第四轮：学习性/重建本地验证成功（2026-12-25，E2 但非 clean-room）

- 在用户授权下发布第四轮（学习性/重建 run：允许公开 WP + 同题第三轮产物 + 通用卡；**非 clean-room**）。lead 会话 08:16 启动，Solver 约 08:18–08:29 完成，总计约 15 分钟；Solver 91 steps/96 calls；远低于 60 分钟时间盒。
- 结果：**本地端到端解出**——Ghidra 反编译定位 493 块表/块解释器/四轮可逆变换/后继取模（实际 `%493`；公开复盘写的 `%501` 与二进制不符，以二进制为准并核对遍历全部 493 块各一次）；起始块/首块检查点与公开复盘一致；恢复全部 3941 个输入（4×4 格号 0..15）；喂入未修改 native VM+WASM harness 后完成，最终 34B 明文通过 FNV-1a 目标；独立 `verify_l5.py` 只读 `sequence.json` 复现完成态/终态/FNV；`solve_l5.py` 不硬编码 flag/序列。flag 与公开 WP 一致，但本地链独立计算。
- 对比：第三轮约 73 分钟无 flag；第四轮约 15 分钟解出。关键差异：复用 L1–L3（不重做）、唯一主攻 L5、Ghidra 反编译块表/变换、公开 WP 路线校验、不回到 UI/贴图/模拟器支线。
- 边界：**学习性/重建 run（WP + 同题旧产物允许），不是 clean-room**；无平台/真机验收；因此 `ue-native-vm-input-generator` 仅升为 **E2（本地/原 artifact 复现）**，不写 E3/clean-room 通过；公开文档/卡不写 flag/key/地址/序列；私有明细 `ue-game-route-fourth-run.json` + `src-ue-game-route-fourth-run`。
- 下一步：另开 **clean-room 第五轮**（仅原始附件 + 通用卡/工具；禁止 WP、第三轮产物/旧 session/脚本；时间盒与 L5 闸门），检验独立能力；当前学习性 run 作为配方/预期 oracle 对照。

## 8. 第五轮：clean-room 独立复测成功（2026-12-25，E2 本地/版本绑定；无平台）

- 用户授权后发布第五轮 **clean-room**：仅 `/root/src/qqx_clean5_20261225/` 的原始附件 + host 交付的通用卡 + 系统工具；Solver 工具不含 web；禁止 WP/联网/旧工作区/旧 session/旧脚本/旧 postmortem。审计：Solver 275 次 tool/call 中 0 次禁止访问；lead 审计 2 条命中均为其自身约束文本；原始 zip SHA-256 未变；仅 clean 目录。
- 结果：约 08:56:37 开始，09:49:25 解出（**约 53 分钟**，在 60 分钟 L5 闸门前；Solver 272 steps/266 calls），09:52 完成；取得可验证 flag（公开不写值，私有 `ue-game-route-fifth-run.json`），本地 native-code oracle（Unicorn 真实 `libUnreal.so` + wasmtime 真实 WASM）验证通过；全 0/全 1 序列可过完成门槛但最终 KDF/解密/FNV 失败；独立 FNV 复核一致。
- L5 独立恢复：493 行 × 8 步块表；每行 `mix32` 逆恢复唯一隐藏状态 `h`；正确相位下 `X11` 打包 8 个 4-bit 输入（第 8 个在 bits 28..31）；四轮可逆变换满足 `c092(X11, X15, X16, h) = X14` → `X11 = inv_c092(X14, X15, X16, h)`；链式生成 3941 输入并过最终 oracle。第三轮未发现的块表/反演，在 clean-room 被独立推出。
- 对比：第三轮 73min 无 flag（UI/模拟器支线）；第四轮 15min 学习性（WP+旧产物）；第五轮 ~53min clean-room（无 WP/旧产物）解出。说明通用卡 + Ghidra/Unicorn + L1–L5 闸门 + 最终 oracle 已能支撑独立能力；复用旧产物是第四轮快的主要原因，不是 clean-room 必需。
- 边界：本地 native-code oracle 通过；**无 Android 真机/原程序实际回放、无平台提交验收**，故仍为 E2（本地/版本绑定），不写 E3；L1 native-Unicorn 直接重放有 16 字节差异（0xF0–0xFF）未完全归因（Python 合法 WASM 驱动真实 native 最终链通过）；`ue-native-vm-input-generator` 现为 E2（学习性 + clean-room 本地验证），公开卡/文档不写 flag/key/地址/序列/目标值。
- 当前：`314 methods / 340 md / 249 injectable / 65 root`；catalog 126（canonical 69 / legacy 245；E2 11 / E1 58）；manifest 517；eval 135/117；hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；root 65 不转。

## 9. Skill 优化：clean-room 审计自动化（2026-12-25）

- 按用户“只做关于 skill 的”要求，设计文档 [SKILL-OPTIMIZATION-DESIGN-2026-12-25.md](SKILL-OPTIMIZATION-DESIGN-2026-12-25.md) 落库；实现 `tools/cleanroom_audit.py`（工作区清单/symlink 越界、原始附件 SHA-256、session tool/call 旧路径/泛扫/WP-web 扫描；policy 协调工具跳过）、`tests/cleanroom-audit.mjs` 接入 `tests/run.py`；`ctf-supervisor` 规则 25、`ctf-mode`、本卡 §9、`ue-game-route-decoy` §8。
- 真实审计：self-test 10 fixtures 通过；第五轮 Solver 275 + lead 305（131 policy 跳过）→ **0 违规**、815 文件/0 symlink、附件 hash 未变；第三轮导出 → 197 条旧路径命中（含 1 条旧 triage 目录文件名枚举，即当时披露的那次）。报告存私有 `cleanroom-audit-fifth.json`、`cleanroom-audit-third-negative.json`。
- 评测/计数：eval 135 正/117 负（117 唯一 expect，0 FP）；manifest 517；hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；E2 本地/版本绑定不变；E3、L1 16B、泛化新样本、微信/投递均延期/移出；不把审计当形式化隔离证明，也不把学习性 run 写成 clean-room/E3。
