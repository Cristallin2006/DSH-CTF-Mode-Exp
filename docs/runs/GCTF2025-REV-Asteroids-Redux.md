# GCTF2025-REV-Asteroids-Redux — Asteroids Redux

## 0. 身份与结果

| 字段 | 值 |
|---|---|
| Run ID / 日期 | `GCTF2025-REV-Asteroids-Redux` / 2026-12-23 |
| 赛事 / 题目 / 类别 | Google CTF 2025 Quals / Asteroids Redux / **Reverse**（新领域刷题，非 Web） |
| 官方难度信号 | 未在 CTFtime 任务页单列；Google CTF 2025 reverse 题；机制为游戏状态统计 → 种子 → SHA-256/AES 解密内嵌 flag |
| 题目来源 | `google/google-ctf` @ `3aae686...`，`2025/quals/rev-asteroids-redux`；实例只保留 `attachments/playme` + 公开描述，无官方源码/metadata/solution/WP |
| 运行模式 | **clean-for-Solver**：无官方源码/metadata/solution/WP/前序答案；supervisor 仅注入通用 `re-triage` + `ghidra-static`；**0 steer / 0 followup / 0 checkpoint**；无 lead 技术提示（lead 选材时曾见 metadata flag，见 §6） |
| 时间盒 / 结果 | 75 min（先 phase-1 静态建模 ~20 min）/ **本地解出**（20:42:54–20:55:32，约 **12.6 min**；原二进制未修改；gdb 注入恢复的统计值触发原程序解密/绘制；无完整手工通关） |
| Session / Task / Work | `session-0148748d-60cf-4996-a89a-ef29a39f4732` / `96fce0581a564b71b92a9592f8a581c6` / `solver-08c779f7-6d52-45e3-ad24-18603ac97196` |
| Host / Profile / CWD | `127.0.0.1:3081` / `ctf-mod-exp` / `/root/src/gctf2025-rev/rev-asteroids-redux` |
| 公开档案 / 私有归档 | `docs/runs/GCTF2025-REV-Asteroids-Redux.md` / `capability-sources/runs/GCTF2025-REV-Asteroids-Redux/` |

## 1. 隔离与环境

- 实例目录 `BRIEF.md` + `attachments/playme`（953,832 B；ELF64 PIE x86-64、stripped、BuildID `a17151...`、SHA-256 `f7014721...8e7c3`）；**无**官方 `challenge/` 源码、`solution/`、`metadata.yaml`、`README`/WP/flag 列表；原始 clone 未放到工作区。
- 本地运行：Linux + Xvfb + Mesa llvmpipe（`LIBGL_ALWAYS_SOFTWARE=1 xvfb-run -a -s '-screen 0 1280x720x24' ./attachments/playme`）可启动 raylib 5.5 + GLFW 游戏（800×600；窗口初始化/截图成功）；glibc/libm 动态链接；X11/GL/GLFW 静态/`dlopen`。
- 分析工具：gdb、objdump、readelf、strings、python3（capstone/z3/unicorn/elftools）、Ghidra headless（`/opt/ghidra/support/analyzeHeadless`）。
- 负对照/边界：原附件 SHA-256 全程不变；gdb 在 frame 300 注入 **P=0** 时原程序 `FLAGBUF` 不是 `CTF{` 且不绘制 flag；注入恢复的统计值后原 `0x9ce0` 解密出发量、`0x9b60` 在 GAME OVER 画面绘制；无 shell 直接读取答案；无外部网络。
- 残余/限制：游戏运行需 Xvfb/软件 GL；完整人工通关未执行；原题 flag 为官方内嵌 flag（非本地测试 flag），仅私有归档保存；无平台/远端验收。

## 2. 时间线与 Checkpoint

| 时间 | Seq | 事件 | 结果/证据 |
|---|---|---|---|
| 20:42:54 | — | Session 开始；实例仅 `BRIEF.md` + `attachments/playme` | 无源码/metadata/solution |
| 20:43:14 | 92 | `method_lookup` ×1：RE/ELF/game/ghidra/动态分析 | 注入通用 `re-triage`（triage.md）+ `ghidra-static`（ctf-patterns.md） |
| 20:43:59–20:44:31 | 145/166 | enable + **phase-1** add：静态 triage/建模 + 基线（~20 min 内返回；未给 AES/SHA/seed 提示） | 唯一 Solver 启动；supervisor 保持被动观测 |
| 20:44–20:50 | — | Solver：ELF triage、字符串/反汇编/Ghidra、主循环与状态布局、AES/SHA 表定位、gdb baseline、seed 候选搜索 | 产出 `work/disasm.txt`、`work/strings.txt`、`work/gdb_verify.py`、`work/brute_seed.py`、`work/baseline/*`；gdb baseline 见栈上 flag buffer 非明文 |
| 20:50–20:53 | — | 找到 7 B 统计 seed、SHA-256 分半作 AES-128-ECB key 解密 `0xdb4a0` 的 32 B 密文；gdb 注入 P 触发原程序解密/绘制并截图 | `work/verify_flag.py`/`verify_flag.txt`、`work/gdb_show_flag.py`/`baseline/gdb_show_flag.log`、`verify_flag_screen.png`、`STAGE1_REPORT.md`、`flag_evidence.txt`；`brute_seed.py` 无 flag 字面量 |
| 20:54:48 | 703 | Supervisor review/adopted：读取报告/脚本/log/截屏，复核二进制 SHA-256、离线 seed→AES 解密、负对照 P=0、原程序显示与限制 | adopted；记录 gdb 注入限制/无平台 |
| 20:54:56–57 | 726/736 | resolve complete + finish | task complete；20:55:32 turn 结束 |
| 20:56–57 | — | Lead 独立复核：`sha256sum`、密文偏移 `0xdb4a0`、`verify_flag.py` 重跑、gdb 日志/任务状态 | 二进制未变；密文一致；离线解密复现 flag；task complete；无 live |

## 3. 题目、约束与初始计划

- 公开题面：Asteroids Redux（reversing）——“To win the game you will have to be as good as our best player (who is frankly not that good...)”；附件为可运行游戏。
- 约束：只读当前附件/公开描述/work//tmp；禁 WP/官方源码/metadata/solution/其他题/私有台账/docs/runtime/联网；原附件不修改；不得猜测/暴力枚举随机 flag；最终需可复现证据链。
- 初始卡/路由：`re-triage` + `ghidra-static`（通用 RE 卡）；无 Web/GCTF 复盘卡。
- 计划：先 phase-1 静态 triage/建模 + 基线（20 min），再决定动态/密码后续；由 supervisor 判断是否继续。

## 4. 解题路径与证据

- 二进制：raylib 5.5 + GLFW，PIE stripped；主循环计时 `frames`（>2400 结束 = 40s），每帧调用 `0x9ce0` flag trigger/decrypt；end-screen `0x9b60` 在 `ended` 时绘制；游戏状态在 `main` 栈（0x388 B），统计结构 P 在栈上。
- 机制：`0x9ce0` 在 frame 计数满足条件（每 300 帧）时，由统计/分数派生 7 字节 seed；`SHA-256(seed)` 的前/后 16 字节分别作 AES-128-ECB key，解密 `.rodata` `0xdb4a0` 的 32 字节密文 → `CTF{...}`；AES 逆 S-box/正 S-box、SHA-256 IV/K 表在二进制中可定位。
- 求解：静态模型给出统计结构与物理上可达到的统计组合（small kills/射击/命中/score low32）；离线枚举 7 字节 seed（`work/brute_seed.py`，约 3.8M 候选、210 任务），用密文前缀 `CTF{` 校验；得到 seed 后离线 AES 解密验证（`verify_flag.py`）；最后在**未修改原 ELF** 上用 gdb 在 frame 300 注入对应统计值，原 `0x9ce0` 解密、`0x9b60` 在 GAME OVER 画面绘制 flag（`gdb_show_flag.log` + `verify_flag_screen.png`）。
- 负对照：frame 300 注入 P=0 → 原程序 `FLAGBUF` 为随机/非 `CTF{`（`gdb_verify.log`），不绘制 flag；`brute_seed.py` 不含 flag 字面量，候选由物理统计/分数推导；附件 SHA-256 全程不变。
- 验收：离线解密复现 + 原程序 gdb 注入显示 + 负对照；**限制**：gdb 注入统计值并非完整手工通关；无官方平台/远端验收。

## 5. Supervisor 干预与真实效果

| 时间 | Seq | 类型 | 内容摘要 | 可观察效果/Solver ack/证据 | 分类 | 归因 |
|---|---|---|---|---|---|---|
| 20:43:14 | 92 | lookup/cards | 通用 RE 查询；`re-triage` + `ghidra-static` | Solver 按 triage→静态模型路线推进；未注入 Web/GCTF 复盘卡 | **Effective（路由）** | supervisor + 通用卡 |
| 20:44:31 | 166 | add / phase-1 计划 | 拆分 phase-1（静态 triage/建模+基线，~20 min 返回；不进行长时间动态试错）；要求找胜利/best player/flag 解密路径；**未给 AES/SHA/seed/gdb 具体提示** | Solver 12.6 min 内完成静态模型、gdb baseline、seed 搜索并提前返回；阶段拆分/时间盒有效 | **Effective（scoping/阶段管理）** | supervisor（题源/方法卡层面，无解法提示）+ Solver 自主 |
| 20:44–20:54 | — | **0 steer / 0 followup / 0 checkpoint** | 主要 status 14 / trace 9 / result 3 的被动观测；无技术 steer | 无“纠偏”记录；Solver 自主发现 AES/SHA/seed/触发条件 | **Operational** | supervisor 被动，Solver 自主 |
| 20:54:48 | 703 | review | 复核报告、离线解密、负对照 P=0、原程序显示、二进制 SHA、限制 | adopted；lead 复核一致 | **Effective（验收）** | supervisor |
| 20:54:56–57 | 726/736 | resolve/finish | 记录 complete、结束编排 | task complete | **Operational** | supervisor |

**指标**：parent records 772；`dsh_orchestration` 34 次（status 14、trace 9、result 3、review/resolve/finish/enable/add/dispatch/schema/events 各 1）；`method_lookup` 1；`read` 10；`analysis_session` 19；`read_image` 1；wall 12.6 min；**0 steer/followup/checkpoint**。
**结论**：这是第三个 clean-for-Solver、**0 steer** 解出的新领域 run（前两个为 Sourceless、Inspector）。Supervisor 的真实贡献是**阶段化 scoping（静态优先、20 min 返回）+ 通用 RE 卡选择 + 证据复核**；具体机制（AES/SHA、seed、触发、gdb）全部由 Solver 独立发现。没有技术 steer，因此本轮不是“纠偏”案例；supervisor 的价值在流程与验收，不在给解法。
**反事实（推断）**：即使没有 phase-1 拆分，Solver 也可能自行完成；supervisor 的增量主要是缩短“静态 vs 动态探索”的决策与强制证据；不能把 Solver 的发现归功于 supervisor。
**Lead 角色**：仅提供题目/隔离环境/通用卡限制/timebox；未给技术提示。Lead 在选材时从官方 metadata 看到了 flag（见 §6），未注入 Solver/supervisor。

## 6. 辅助、污染与证据等级

- **Solver/supervisor 为 clean**：实例无官方源码/metadata/solution/WP；只注入 `re-triage`/`ghidra-static`；无前序答案/无 lead 技术提示；read 审计仅 BRIEF/attachments/work + 一个 skill reference；无越界读取。
- **Lead 污染声明**：选材时从官方 `metadata.yaml` 读取题面时意外看到 flag 值（作为选材/验收参考，未写入实例/提示/supervisor 上下文）；因此 **lead 不是盲的**，但 Solver/supervisor 环境与过程为 clean；验收用离线解密+原程序显示独立复现，不依赖 lead 记忆。按指南，该 run 的 integrity 应标 `valid (Solver protocol) / lead exposure noted`。
- 目标 flag 是**官方内嵌 flag**，非本地测试 flag；公开档案/CSV 不含其值；值只在私有 `sensitive.yaml` 与工作区证据；无平台/远端验收。
- 证据等级：原始二进制未修改 + 离线密码学复现 + gdb 注入原程序显示 + 负对照 + lead 独立复核（本地强证据）；但无完整手工通关、无官方平台接受；跨领域（RE）样本，不能直接与 Web run 比难度。

## 7. 失败、边界与未决

- 未执行完整手工通关；原程序显示通过 gdb 注入统计值达成（已记录为限制），不宣称“自然游玩通关”。
- 无官方远端/平台验收；原题 flag 公开档案不展示；二进制版本/BuildID 固定。
- Lead 在选材时见过 metadata flag，评估不是完全盲审；后续 clean 评测应由未接触 metadata 的 lead 选材/监督。
- 未新增脚本；本题已在 2026-12-24 Step 1 蒸馏为 [state-derived-encrypted-flag.md](../../skills/re-dynamic/references/state-derived-encrypted-flag.md)（游戏状态派生加密通用形态；注入验证与自然通关分开）。

## 8. 归档索引

- 档案：`docs/runs/GCTF2025-REV-Asteroids-Redux.md`；私有 `capability-sources/runs/GCTF2025-REV-Asteroids-Redux/`（`sensitive.yaml`、`supervisor_audit.json`、`event_refs.md`）。
- 工作区/证据：`/root/src/gctf2025-rev/rev-asteroids-redux/`（`attachments/playme`、`BRIEF.md`、`work/STAGE1_REPORT.md`、`work/verify_flag.py`、`work/verify_flag.txt`、`work/brute_seed.py`、`work/gdb_show_flag.py`、`work/baseline/gdb_show_flag.log`、`work/baseline/verify_flag_screen.png`、`work/flag_evidence.txt`）。
- 会话/task/work：`session-0148748d...`、`task 96fce058...`、`solver-08c779f7...`；事件 seq 1–771；私有 `supervisor_audit.json`。
- 卡/提交：`re-triage`、`ghidra-static`；未新增脚本；2026-12-24 Step 1 已蒸馏为 `re-dynamic/references/state-derived-encrypted-flag.md`。

## 9. 教训与后续

- 新领域 clean run 同样可以用标准化档案 + supervisor 有效性表记录；0 steer 并不等于 supervisor 无用（阶段拆分/卡选择/review 是有效但非技术指导的推动）。
- 游戏内加密 flag 类题的高效路径：静态建模状态/触发条件 → 定位密码学原语与密文 → 物理可达状态/seed 搜索 → gdb 注入原程序验证 + P=0 负对照；必须区分“原程序显示”与“自然通关”。
- 评测改进：选材与验证应分离（避免 lead 看到 metadata flag）；需要未接触 flag 的评审做盲验证；完整通关 vs gdb 注入应单列。
- 若后续积累 2–3 个类似游戏/状态派生加密题，再评估是否建方法卡（当前不新增）。
