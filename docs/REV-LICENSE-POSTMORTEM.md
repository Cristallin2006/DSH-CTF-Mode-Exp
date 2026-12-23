# QWB 2026 Reverse `license` 失败复盘与补卡（2026-12-23）

背景：在 [REV-VALIDATION-2026QWB.md](REV-VALIDATION-2026QWB.md) 的盲测中，`ELFStudy`（17.3 min）与 `firmware`（活跃约 18–20 min）均解出；`license`（1.75 MB 静态 ELF；anti-debug + SIGTRAP/TF 自修改 VM + Chow 白盒 AES + 全局状态门）在 95 分钟时间盒内**未解出**（solver 活跃约 96 min，无有效 flag，未编造）。本文件复盘“为什么没解出”，并把缺口转成可注入卡片与路由/监督规则。

## 1. 对照：Solver 实际路径 vs 参考解法路径

| 阶段 | Solver 实际做的 | 参考解法（事后复盘） | 差距 |
|---|---|---|---|
| 判型/白盒 | 识别 Chow 白盒 AES/T-box、`wb_tgt`、`g_acc`、完整性/会话门；构建 clean-room `chow_model.c` 并在 3 组输入上对齐 48B 输出与 `g_acc` | 先还原常量（浮点 `asin`/系数/舍入取低 8 位）与 S 盒；确认白盒层/目标与最终接受关系 | 白盒模型本身有效，但**没有把它转成约束/与 VM 层联立**，也没及时判定白盒层与最终化/keystream 的边 |
| 自修改 VM | 用 ptrace/LD_PRELOAD/procmem/动态 stub/gate 扫描、fake/fast 副本做观测；恢复 Gate 链与 gate 候选、尾段 42B 候选密文、`flag{` 前缀 keystream 线索 | **Unicorn 从隐藏初始化点提取明文轨**：按 PT_LOAD 装载；EFLAGS=0x202；模拟 SIGTRAP/TF handler（16B 代码解密→执行→恢复→调度）；hook syscall/环境；在明文指令前记录 | 未用 Unicorn 轨迹做主路径；大量时间花在侵入式动态与 gate 修复上；若干注入/fast 路径改变 `g_acc`/finalization，无法直接当真实输入 |
| 环境/syscall 语义 | 逐步试错；曾出现 oracle/注入与真实路径不一致、强制状态不足 | 明确初始 IF 位、`-1` fd 的 `-EBADF`、syscall 写 RCX/R11、**TF+syscall 后下一条用户指令先执行再 trap**、`TracerPid: 0`、CPU vendor 等；用最小原生测试校准 | 缺少系统化环境语义清单与 Unicorn trace 配方；错误语义导致后续指令/密钥整体偏离 |
| 输入相关解密门 | 恢复门/候选，但 Gate1 依赖注入；输入前 24B 与门/白盒/最终化耦合未闭合 | 对每字节门保存状态枚举 0..255，按**目标地址 + 连续指令 + 后续门**筛选；输入字节与内部状态字节分离；全程重放 | 门枚举思路有，但缺少“目标地址/连续指令/后续门”的完整筛选与门→数学层衔接 |
| 数学闭合 | 得到部分门与 42B 候选，未完成 Feistel/线性层求逆、8→4 降维、查表枚举、候选组合 | 从 XOR 依赖还原 Feistel/P/Q 矩阵与 S 盒；GF(2) 求逆 `M`；用 `t=U⊕V⊕W` 把 8B 未知降为 4B；16×256 预计算 + C/OpenMP 枚举；多候选（2×3×1=6）交原程序验证 | **未完成关键降维/枚举/候选组合**；在“全 48B/64 位搜索不可行”处停住 |
| 最终验证 | 有局部状态/候选，但没有可交原程序验证的完整 license | 只把 6 个候选交未修改原程序；只有 1 个输出 flag；其余 `Rejected` | 缺“原程序最终验证”这一步；无 flag 是诚实结果 |

## 2. 根因分类

1. **路线/卡选择失败（首要）**：`re-dynamic/trap-trace-instruction-decrypt` 对含 SIGTRAP/TF/自修改/VM 的观察检索排名第 1，但分诊后阶段二 query 未带 anti-debug 词，计划只纳入了 `triage`、`ctf-patterns`、`runtime-dependent-verifier`；Solver 从零搭建动态注入/门扫描。
2. **缺少“Unicorn 轨迹提取 → 门枚举 → 数学闭合”的端到端配方卡**：现有 `trap-trace` 讲通用分层/降维，但未把“从隐藏初始化点跑 Unicorn、复现 SIGTRAP/TF/syscall 语义、输入相关指令解密门、Feistel/线性求逆与 8→4 查表枚举、候选回原程序”串成可执行路线。
3. **缺少白盒 + 受保护 VM 混合层的建模卡**：Solver 建好了白盒 clean-room 模型却未把白盒/全局状态/VM/最终化连成依赖图，未判定“仅满足 `wb_tgt` 是否足够”，也未及时用白盒层缩小 VM 搜索或反向。
4. **动态插桩/等价模型的证据边界**：注入/fast 副本/强制状态改变了 `g_acc`/finalization；曾出现 buffer-consistent 与注入路径分叉；局部白盒等价不等于最终接受；这些需要成为显式规则而不是临场踩坑。
5. **工具/调度**：Ghidra RPC venv 缺 `ghidra_rpc` 模块（已修复，headless 回退可用）；host `maxParallel=1` 导致多题串行/暂停；95 分钟时间盒对最高组合难度不足。

## 3. 已补卡片/路由/规则

### 3.1 新增 2 张 injectable 卡（`re-dynamic/references/`）

| 新卡 | 作用 | 关键内容 |
|---|---|---|
| `unicorn-sigtrap-trace-gates.md`（10,745 B） | 异常驱动自修改 VM 的**trace-first 端到端路线** | PT_LOAD 装载/隐藏初始化起点；EFLAGS=0x202；TF/SIGTRAP handler 语义与 16B 代码解密/恢复；环境/syscall（`-EBADF`、RCX/R11、TracerPid、CPU vendor、TF+syscall trap 时序）；输入相关解密门枚举与目标地址/连续指令筛选；编码常量/Feistel/线性矩阵求逆/8→4 降维/查表预计算/候选回原程序 |
| `whitebox-cipher-vm-hybrid.md`（9,092 B） | 白盒/查表密码 + 受保护 VM + 全局状态门的**分层建模与验收边界** | 依赖图（输入→白盒→目标/fold→g_acc/session→VM/最终化）；Chow/T-box 提取与 clean-room 等价 oracle；判定白盒层必要/充分/装饰/共享状态；与 VM/输入门联立；注入/fast/强制状态不作最终证据；预算分配与多候选验证 |

### 3.2 既有卡补强

- `trap-trace-instruction-decrypt.md`：增加 §2.10 组合题扩展，指向两张新卡；明确“trace-first vs 长时间注入”的路线选择。
- `verification-decoy-triage.md`：新增 §2.7「动态插桩/等价模型与原始验收边界」：注入/fast 副本改变状态、finalization 分叉、等价模型≠最终求解、强制/改码只作定位、原始程序最终验证。

### 3.3 路由/监督规则

- `re-dynamic/SKILL.md`：新增两条路由：
  - 需要 Unicorn 轨迹/环境语义/输入门/Feistel 降维 → `unicorn-sigtrap-trace-gates`；
  - 白盒 T-box/大表 + `g_acc`/session/fold/完整性 + 受保护 VM → `whitebox-cipher-vm-hybrid`。
- `ctf-supervisor/SKILL.md`：在 SIGTRAP/TF/反调试/白盒场景规则中追加：同时考虑两张新卡；要求 Solver 首轮先给“分层依赖图 + 原生 oracle 校准 + 原始程序最终验证”，不要先鼓励长时间注入/强制状态。
- `tools/build_method_library.py`：把 `Reverse3_license` WP 映射更新为 `trap-trace` + 两张新卡；新增检索别名与正例/路由回归；`method-library/COMPLETENESS.md` 已重新生成。

### 3.4 环境修复

- `/root/ghidra-rpc-venv` 缺失 `ghidra_rpc` 模块（`ModuleNotFoundError`）：已从 `skills/ghidra-core/engine/ghidra-rpc` editable 安装修复；`venv_health.py` 通过、RPC CLI 可用；后续开题仍需做 daemon 预检。

## 3.5 R2 复测结果（2026-12-23）：已解出

按上述流程用**全新隔离目录** `/root/src/rev-eval-qwb2026-r2/Reverse3_license` 做第二轮 route-fixed 复测（可见会话 `Rev评测2-license-20261223`；仅题目+附件；禁止 WP/R1 旧产物/网络；120 分钟时间盒）：

- **结果**：约 **43.6 分钟**解出（会话墙钟 45.2 分钟）；20–30 分钟 checkpoint 已拿到稳定 Unicorn 轨迹、输入门清单与分层假设；无注入/gate 修补 rabbit hole。
- **计划/卡**：`unicorn-sigtrap-trace-gates`（lookup 第 1）、`whitebox-cipher-vm-hybrid`、`trap-trace-instruction-decrypt`、`runtime-dependent-verifier`；supervisor 首轮即要求分层依赖图 + trace-first，20–30 分钟检查点，90 分钟阶段评估。
- **求解路径**：校准 Unicorn SIGTRAP/TF 轨迹 → 逐字节输入相关解密门枚举（唯一后缀）→ Feistel/线性求逆 + 8→4 降维/OpenMP 2^32 搜索（6 个前半候选）→ 6 候选交未修改原程序，只有 1 个通过并输出 flag；Unicorn 交叉确认返回点/ctx；原程序正常 stdin、无调试器、exit 0、stderr 空；lead 从原 ZIP 重新解出二进制独立复验，哈希与输出一致。
- **隔离/诚实性**：未读 WP/solve.py/R1 旧产物/其他目录、未联网；无人工解题提示；supervisor guidance 活跃；未编造 flag。
- **证据等级**：route-fixed supervised 验证（非纯净单发 E2）；验证了新卡/路由对 `license` 有效；严格单发/多届基准仍待补。详见 [REV-VALIDATION-2026QWB.md](REV-VALIDATION-2026QWB.md) §2.1。

## 4. 下次重跑 `license` 的建议流程

1. 用更新后的路由/监督：阶段二/重跑时注入 `unicorn-sigtrap-trace-gates` + `whitebox-cipher-vm-hybrid`（必要时 + `trap-trace-instruction-decrypt` + `runtime-dependent-verifier`）。
2. 首轮任务明确要求：先画层次/依赖图；先用 Unicorn 从隐藏初始化点提取**明文指令轨迹**并校准环境语义；先把输入相关门/编码常量/最终目标恢复；再恢复 Feistel/线性结构、8→4 降维与查表枚举；最后候选必须交**未修改原程序**验证。
3. 设定阶段检查点：能否在 20–30 分钟内拿到稳定 Unicorn 轨迹与门清单？若仍停留在注入器/门修复/白盒逐表，按 checkpoint 纠偏回 trace-first。
4. 给合理时间盒（如 90–120 分钟）与独占 host 槽；记录“是否使用新卡/是否用 Unicorn/门闭合数/数学降维是否完成/候选是否回原程序”。
5. 无论是否解出，记录 card selection、steer 次数、是否纯单发；未解出时保留未决与证据，不编造 flag。
6. **R2 已按 1–4 完成并解出；下一步是去掉显式卡/路由提示做更干净的盲测，并扩到多届/其他高难赛事。**

## 5. 验证与当前状态

- 计数（补卡后）：**301 methods / 327 md / 236 injectable / 65 root**；Rev 技术方法卡 **65 张**（全部 injectable；另有 10 张 ghidra-rpc vendor root 文档）；catalog 89；manifest 484；canonical 32 / legacy 269；`method-library` hash `5287e9d10b1824bbcd59198d19e7e12ea56bcc07ab560f58e795a3403e9ed456`。
- 测试：node 检索/知识测试、`tests/run.py`（24 组）、`ctf-preset.py`（5 项）通过；cdistill lint 0 errors/build plan empty；Web eval 36 正例 / 34 负例、0 误报。
- 新卡均为可注入 `references/*.md`；为失败复盘/公开解法共性原创综合，**E1**；下一次 `license` 重跑才是其 E2 验证。
- 盲测事实与时间见 [REV-VALIDATION-2026QWB.md](REV-VALIDATION-2026QWB.md)；Rev 总盘点见 [REVERSE-CAPABILITY-GAP.md](REVERSE-CAPABILITY-GAP.md)。
