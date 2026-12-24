# GCTF2025-REV-CGB — cgb

## 0. 身份与结果

| 字段 | 值 |
|---|---|
| Run ID / 日期 | `GCTF2025-REV-CGB` / 2026-12-23 |
| 赛事 / 题目 / 类别 | Google CTF 2025 Quals / **cgb** / **Reverse**（Game Boy Color ROM，SM83，硬题） |
| 官方难度信号 | CTFtime 未单列；Google CTF 2025 reverse；需自建 SM83 反汇编/模拟器脚本、boot ROM VRAM/palette 分析、20 对 Feistel 求逆与 MAME 动态验证 |
| 题目来源 | `google/google-ctf` @ `3aae686...`，`2025/quals/rev-cgb`；实例只保留 ROM + boot ROMs + MAME hash/README + 公开描述；**无**官方源码/solution/metadata/WP |
| 运行模式 | **clean-for-Solver**：无源码/solution/WP/前序答案；**lead 对本题 flag 盲**（选材时 metadata flag 已 redact，未查看）；supervisor 仅注入通用 `re-triage` + `ghidra-static` + `re-dynamic`；**0 steer / 0 followup / 0 checkpoint**；无 lead 技术提示 |
| 时间盒 / 结果 | 75 min / **本地解出**（21:38:33–22:02:58，约 **24.4 min**；原 ROM 未修改；静态唯一求逆 + 按游戏字体的映射 + MAME 注入 H 后原游戏自身校验/显示 + 负对照；无正常输入通关） |
| Session / Task / Work | `session-ba66c1a2-e7d7-4f40-a9e0-9513088738c2` / `ec8f4c93f41e43a3bc3b8ee80b7b4eab` / `solver-70bd525b-b418-4e17-bfe4-b2c7a571ad2e` |
| Host / Profile / CWD | `127.0.0.1:3081` / `ctf-mod-exp` / `/root/src/gctf2025-rev/rev-cgb` |
| 公开档案 / 私有归档 | `docs/runs/GCTF2025-REV-CGB.md` / `capability-sources/runs/GCTF2025-REV-CGB/` |

## 1. 隔离与环境

- 实例 `BRIEF.md` + `attachments/roms/gctf/gctf.gb`（32,768 B，SHA-256 `33cdbb02...626f6`）+ `attachments/roms/gbcolor/{gbc_boot.1,gbc_boot.2}` + `attachments/hash/gbcolor.xml` + `attachments/README.md`（MAME 用法）；无官方源码、`solution.py`、metadata、WP、flag 列表。
- 运行环境：按题目 README 安装 **MAME 0.264**（`/usr/games/mame`）；Xvfb + 软件 OpenGL 可 headless 运行；ROM 头 logo 被替换为 `GCTF LOGO`，mGBA 拒绝加载；MAME 对 boot ROM checksum/length 有警告但仍可运行（必须使用附件中的定制 boot ROM，不能换普通 GBC boot ROM）。另安装 mgba 仅作对照；Ghidra/objdump/capstone/python3 可用，SM83 需自建反汇编（`work/sm83dis.py`）。
- 原 ROM 全程只读、SHA-256 不变；flag 从 ROM 静态数据+游戏字体映射恢复，并由 MAME 中注入动作历史后原游戏校验/显示验证；负对照（不注入）不进入胜利/不显示 flag。
- 残余/限制：**正常按键输入无法产生所需动作历史**（部分字节落在 `C051` 公式像集的不可达集）；动态胜利使用 WRAM 注入干预，不是自然通关；无平台/官方远端提交；flag 值仅在私有归档/工作区。

## 2. 时间线与 Checkpoint

| 时间 | Seq | 事件 | 结果/证据 |
|---|---|---|---|
| 21:38–21:39 | 74/96/113 | Session 开始；`method_lookup` ×3（Game Boy/SM83/ROM/模拟器/静态+动态） | 注入通用 `re-triage`（triage.md）+ `ghidra-static`（ctf-patterns.md）+ `re-dynamic`（verification-decoy-triage.md） |
| 21:40 | 302 | Supervisor `add`：ROM/boot ROM/MAME 环境事实 + 任务/证据要求（无 Konami/Feistel/隐藏屏提示） | 唯一 Solver 启动；supervisor 保持被动观测 |
| 21:40–21:48 | — | Solver 自写 SM83 反汇编（`sm83dis.py`、`disasm_0000_1500.txt`）；MAME Lua 探针、截图、输入/时间线；发现 Konami 序列→隐藏 FLAG 屏 | `work/sm83dis.py`、`disasm_*`、`test_input.lua`、`gameplay_probe.lua`、`konami.lua`、`snap/*.png` |
| 21:48–21:58 | — | 静态建模：boot ROM 初始化 CGB palette / VBK1 表；游戏 `0x02D3` 对 `C052..C079` 的 20 对做 16 轮 Feistel，`0x02FC` 与 ROM 目标 40 字节比较；对目标唯一求逆得动作历史 H；按字体映射得 40 字符 flag；验证正向变换逐字节等于目标 | `work/final/static_evidence.txt`、`reconstruct_flag_masked.py`、`verify_flag.py`/`out` |
| 21:58–22:01 | — | MAME 动态验证：Konami 进隐藏屏后注入 H 到 `C052..C079`，游戏自身校验通过进入胜利路径；SCX=0/96 截图分别显示头尾/中间段；负对照不注入不胜利；写 `REPORT.md` | `work/final/mame_inject_win.lua`、`negative_control.lua`、`screenshots/`、`REPORT.md` |
| 22:02 | 1726/1749/1759 | Supervisor review/adopted（核对静态求逆、正向校验、MAME 注入/负对照/截图、正常输入不可达边界）→ resolve complete → finish | task complete；边界：WRAM 注入非自然通关；未在线提交 |
| 22:02–22:03 | — | Lead 独立复核 `work/final/verify_flag.py`、ROM SHA、报告/截图与负对照证据 | 静态求逆复现 flag；ROM 未变；与私有/报告一致 |

## 3. 题目、约束与初始计划

- 公开题面：Category: reversing — “A game I found in a developer's drawer, it looks like an unfinished game about a character jumping rocks? Author: Nicolas Videla”；附件为 Game Boy Color ROM（MAME 可运行）。
- 约束：只读当前 ROM/boot ROM/hash/README/work//tmp；禁止 WP/官方源码/solution/metadata/其他题/私有台账/docs/runtime/联网；不得改原 ROM（需要改/注入时在 work/ 副本或模拟器内存）；flag 需可复现证据链；未解出如实 checkpoint。
- 初始卡/路由：`re-triage` + `ghidra-static` + `re-dynamic`（通用 RE 卡；无题专属卡）。
- 计划：ROM 分诊/自建 SM83 反汇编 → MAME 动态探针 → 定位输入/隐藏屏/校验逻辑 → 静态求逆/密码学分析 → MAME 注入验证 + 负对照。

## 4. 解题路径与证据

- 入口/输入：ROM 头 `GCTF LOGO`、入口 `0x0150`；主循环轮询 JOYP、维护 40 字节输入/动作历史；Konami 序列（`0x05B9`）触发隐藏 FLAG 屏（`0x021D`）。
- 校验：`0x02D3` 把动作历史 `C052..C079` 的 20 对（外层 C=0,2,…,38）用 16 轮 Feistel 变换（B-block 由定制 boot ROM 初始化的 CGB palette + VBK1 表 `0x99E1` 固定决定，变换 `(a,b)->(b, a ^ rotl(b, 2*popcount(B)&7))`）；`0x02FC` 与 ROM `0x52B7..0x52DE` 的 40 字节目标比较。
- 求解：对目标 20 对逐对求逆得到唯一所需动作历史 H；按 ROM 字体 tile 映射为 40 字符 `CTF{...}`；正向复算 `T(H)==target` 逐字节通过。
- 动态验证：MAME 中 Konami 进隐藏屏后，把 H 注入 `C052..C079`，原游戏自身校验通过进入胜利路径；SCX=0 与 SCX=96 两张原始截图分别显示头尾与中间段（拼接覆盖 40 字符）；离线 ROM tile 渲染确认同一字符串；不注入负对照不胜利/不显示。
- **可达性边界**：`C051 = ((C000-1)&C07B) | ((C07B<<1)&0xFF)` 的像集排除所有 `≡1 mod 4` 字节；H 中 4 个字节落在不可达集，因此**未修改游戏在正常按键输入下无法产生 H**。游戏被称为“unfinished”，该限制是题目真实边界；动态胜利证明是 WRAM 注入干预，不是自然通关。
- 证据：`work/final/REPORT.md`、`flag.txt`、`verify_flag.py`/`out`、`static_evidence.txt`、`mame_inject_win.lua`、`negative_control.lua`、`transform_microtest.lua`、`screenshots/`、`logs/`；lead 复跑 `verify_flag.py`（静态求逆+正向校验+不可达字节检查）。

## 5. Supervisor 干预与真实效果

| 时间 | Seq | 类型 | 内容摘要 | 可观察效果/Solver ack/证据 | 分类 | 归因 |
|---|---|---|---|---|---|---|
| 21:38–21:39 | 74/96/113 | lookup/cards | 3 次通用 RE/Game Boy 查询；注入 `re-triage` + `ghidra-static` + `re-dynamic` | Solver 自写 SM83 反汇编 + MAME Lua 探针；未注入 Game Boy/本题专属卡 | **Effective（路由/工具方向）** | supervisor + 通用卡（无题专属卡） |
| 21:40 | 302 | add | 给 ROM/boot ROM/MAME 环境事实、任务/证据要求与时间盒；**无 Konami/Feistel/隐藏屏/目标字节提示** | Solver 24.4 min 内完成反汇编、MAME 动态、求逆与注入验证 | **Effective（scoping/任务框定）** | supervisor（环境层）+ Solver 自主 |
| 21:40–22:02 | — | **0 steer / 0 followup / 0 checkpoint** | 主要 wait 25 / trace 23 / status 4 / result 4 等被动观测；未下发技术 steer | 无纠偏/错误 steer；Solver 自主发现隐藏屏、Feistel 求逆、字体映射与可达性边界 | **Operational** | Solver 自主；supervisor 被动 |
| 22:02 | 1726 | review | 复核 `REPORT.md`/flag/verify/static/MAME 注入/负对照/截图；确认正常输入不可达边界与 WRAM 注入限制 | adopted；lead 复核 verify 脚本一致 | **Effective（验收）** | supervisor |
| 22:02 | 1749/1759 | resolve/finish | 记录本地 complete 与边界 | task complete | **Operational** | supervisor |

**指标**：parent records 1790；`dsh_orchestration` 65 次（wait 25、trace 23、status 4、result 4、schema/work_document/events/review/resolve/finish/enable/add/dispatch 等）；`method_lookup` 3；`read`/`write` 等见审计；wall 24.4 min；**0 steer/followup/checkpoint**；lead 对 flag 盲。
**结论**：这是第五个 clean-for-Solver、**0 steer** 解出的 run（前四个：Sourceless、Inspector、Asteroids、Webz），也是第二个硬核 RE 成功（Game Boy ROM/自建 SM83 工具/Feistel 求逆/MAME 注入）；supervisor 的贡献是通用卡选择、环境/任务框定与最终证据复核，**无技术 steer**；Solver 独立完成全部技术突破。Lead 未参与技术提示且未看过 flag（metadata flag 选材时已 redact）。
**反事实（推断）**：即使 supervisor 仅被动观察/review，Solver 也能完成；supervisor 的技术增量≈0；流程价值在通用卡/scoping/验收/边界核对（比如 review 明确记录“非自然通关”）。

## 6. 辅助、污染与证据等级

- **Solver/supervisor clean；lead 盲**：实例无官方源码/solution/metadata/WP；无前序答案/lead 技术提示；read 审计未见越界；无 WP 派生卡。
- 原题 flag 为 ROM 内嵌/推导 flag（非本地测试 flag）；公开档案/CSV 不含其值或直接可还原数据；值只在私有 `sensitive.yaml` 与 `work/final/`；无平台/远端验收。
- 限制：正常输入不可达 → 动态验证靠 WRAM 注入；无自然通关；MAME boot ROM checksum/length 警告（必须用附件定制 boot ROM）；自建 SM83 工具/反汇编需在报告/静态证据中审计。
- 证据等级：静态唯一求逆 + 正向校验 + MAME 注入触发原游戏校验/显示 + 负对照 + lead 独立复算（本地强证据）；但“自然通关”和平台验收缺失；硬 RE 能力证据（clean-for-Solver；0 steer）。

## 7. 失败、边界与未决

- 正常输入不可达（H 的 4 个字节落在 C051 像集补集）；未做正常通关（也不可能）；动态胜利为 WRAM 注入。
- 无平台/远端提交；boot ROM 为定制版本；MAME 版本固定 0.264；若换普通 boot ROM/其他模拟器结果可能不同。
- 未新增脚本；Game Boy/SM83/Feistel 求逆已于 2026-12-24 Step 1 蒸馏为 [gameboy-sm83-mame.md](../../skills/re-dynamic/references/gameboy-sm83-mame.md)；状态派生加密通用形态见 [state-derived-encrypted-flag.md](../../skills/re-dynamic/references/state-derived-encrypted-flag.md)。

## 8. 归档索引

- 档案：`docs/runs/GCTF2025-REV-CGB.md`；私有 `capability-sources/runs/GCTF2025-REV-CGB/`（`sensitive.yaml`、`supervisor_audit.json`、`event_refs.md`）。
- 工作区：`/root/src/gctf2025-rev/rev-cgb/`（`attachments/`、`BRIEF.md`、`work/final/REPORT.md`、`flag.txt`、`verify_flag.py`/`out`、`static_evidence.txt`、`mame_inject_win.lua`、`negative_control.lua`、`screenshots/`、`work/sm83dis.py`、`work/logs/`）。
- 会话/task/work：`session-ba66c1a2...`、`task ec8f4c93...`、`solver-70bd525b...`；事件 seq 1–1789；私有 `supervisor_audit.json`。
- 工具/环境：MAME 0.264（`/usr/games/mame`）、Xvfb/llvmpipe、mgba 0.10.2（对照，ROM 头替换导致拒绝）、Ghidra（SM83 支持有限）。
- 卡/提交：`re-triage`、`ghidra-static`、`re-dynamic`；未新增脚本；2026-12-24 Step 1 已蒸馏为 `re-dynamic/references/gameboy-sm83-mame.md`。

## 9. 教训与后续

- 高难 RE 的“无专属卡 + 0 steer + 自建工具”路径成立：Solver 自写 SM83 反汇编与 MAME Lua 探针；supervisor 只需环境/卡/验收与边界核对。
- 评测中必须把“原程序校验/显示 + 注入/模拟干预”与“自然通关”分开：本题正常输入不可达，动态验证依赖 WRAM 注入；这是题目特性，不是 Solver 失败，但不能写成“正常玩通”。
- 硬题批次（用户请求“找几个难题 pwn/rev”）：webz（435 pwn，27 min，0 steer）+ cgb（Game Boy RE，24.4 min，0 steer）均本地解出；均 clean-for-Solver；lead 对 cgb 盲、对 webz 仅环境基线；无平台验收。
- 候选下一批：`rev-circo`（394，SDK/circuit）、`rev-puzzlepuzzle`、`pwn-multiarch-2`、`rev-fluffy`（Flutter APK）；不新增脚本库（Rule of three）。
