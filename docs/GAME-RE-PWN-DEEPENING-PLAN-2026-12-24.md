# 游戏 RE 与 Pwn 深化方案（2026-12-24，Phase A）

> 目标：把“游戏 RE”和“Pwn”从“有卡可查”推进到“有可复现实验台、有本地 E2 证据、有 clean-room 验证与失败边界”的能力；不以继续堆 WP 卡为目标。本文是 [COVERAGE-GAP-REMEDIATION-PLAN-2026-12-24.md](COVERAGE-GAP-REMEDIATION-PLAN-2026-12-24.md) Step 6 的专项方案与 Phase A 记录。

## 1. 为什么这两块“难”

- **游戏 RE**：同时叠加 平台/运行时/资源/状态/时序/编码。题面往往没有标准入口：目标可能在模拟器 RAM、PPU 画面、存档/资源、Unity 字段或场景坐标里；还存在**注入/补丁能到画面 ≠ 自然通关/原程序接受**、**单张截图/空搜索 ≠ 全局不存在**、**模拟器版本/ROM/PPU 差异**等验收陷阱。历史验证（Game Boy/SM83 + MAME、Asteroids 状态派生）已经证明：只靠静态 strings 或“改一个地址看到图”都会失真。
- **Pwn**：难度来自“环境 × 原语 × 收尾 × 验收”的乘法：同一漏洞在 glibc/libc/内核/分配器/沙箱/ABI/架构变化下路线不同；很多题需要多阶段泄漏/写/权限分离；本地成功不等于远端，crash 不等于可控；Fork/盲环境/TLS/GC/JIT/QEMU 等还各自带 oracle。既有 Pwn 卡覆盖面广（67 张/727.8 KB），但多数为 WP/复盘级 E1，且 8 张 >20 KB 大卡、24 张仍未进 catalog。
- **共同误区**：把“卡多”当“能力强”；把 WP 里的偏移/常量/步骤当通用方法；把一次注入截图/本地 crash 当目标接受；没有负对照与失败归因；遇到超难题无时间盒/停损。

## 2. 深化模型：三层 × 两类证据

```
L1 表示/工具层   emulator/ROM/存档/内存观察；QEMU/VM/内核/Windows 实验台；glibc/版本矩阵；Ghidra/Unicorn/符号
        ↓
L2 方法/知识层   family map + 精准卡（含前提/失败边界/负对照）；sidecar/evidence/scope；eval 覆盖与混淆负例
        ↓
L3 本地证据层    L0 读/标 → L1 受控 lab 原语 → L2 原题 clean-room（无 WP/历史脚本）→ L3 新题/远端
```

- **E2 口径**：本地真实 artifact/环境复现；**注入/模拟**单独标注，不能写成自然通关；**E3** 才谈远端/平台接受；无平台一律标注。
- **两类证据**：每张卡至少给“前提/触发”+“失败边界/负对照”；每次 run 至少给“基线/正例/负例/原始证据/版本/未决”。超难题优先交付**受控实验 + 失败归因 + 下一实验**，不编造 flag。
- **Rule of Three**：不在卡里囤一次性脚本；同一操作重复≥3 次/跨题再用才沉淀工具或脚本；否则只保留命令与产物哈希。
- **治理**：新增卡必须可被 eval 命中、有真实前置/边界；>20 KB 大卡拆/降级；新卡默认 E1，只有本地证据才升 E2；不让 WP/历史脚本进入 Solver 视野。

## 3. 游戏 RE 深化路线

### 3.1 家族地图

| 家族 | 已有证据/卡 | 缺口与下一步 |
|---|---|---|
| **8/16 位主机 + 模拟器** | Game Boy/SM83 + MAME 注入（E2）、Asteroids 状态派生（E2）；NES 卡已扩写（E1）；MAME 0.264 可 headless 载入 iNES（环境探针） | 做 **NES 本地状态注入/画面/负对照**（MAME/FCEUX/Mesen）；沉淀“状态写点→比较→渲染→原程序显示”证据模板；补 GB/NES 差异与模拟器边界 |
| **Unity/Mono/IL2CPP** | `unity-runtime-fields`/`unity-scene-exploration` 已扩写（E1）；运行态字段/场景探索原则 | 需要**真实 Unity 样本**（本地 APK/PC 游戏）做 End-to-End 本地 E2；补 IL2CPP metadata/AssetBundle/Addressables/热更新边界；无样本时明确 E1，不伪造 |
| **自定义 VM/谜题/WASM/脚本游戏** | 游戏/VM/约束卡（legacy，含大卡）；puzzlepuzzle 资产在本地但 `arcade` 缺失/GUI | `puzzlepuzzle` 先做无 GUI 静态/求解可行性；WASM/VM 走既有约束/虚拟机路线；以真实题证据再建卡 |
| **游戏状态/存档/加密 flag** | `state-derived-encrypted-flag`（E2）、`gameboy-sm83-mame`（E2）、`verification-decoy-triage` 等 | 把“状态→seed→解密→原程序显示”串成可复用模板；与 Pwn 的 game-pwn/状态篡改分开验收 |
| **游戏/模拟器 Pwn（交叉）** | `game-pwn` 已补交叉章节（E1）；`pwn-multiarch-2` 为自定义多架构模拟器（E1/defer） | 先做 `pwn-multiarch-2` clean-room 时间盒/环境；再评估“guest 状态注入 vs 宿主控制流”证据边界；不把改 guest 画面当宿主 RCE |

### 3.2 具体实验台（按性价比）

1. **NES 状态注入 lab**：固定 ROM/mapper/模拟器版本；MAME/FCEUX 存档+RAM/PPU watchpoint+帧步进；找到状态比较/画面写点；做未改/目标值/相邻值三组对照与原游戏显示；记录注入 vs 自然可达。**验收**：可复现脚本/命令、截图/VRAM、RAM 差分、负对照。
2. **Unity 样本 lab**：优先真实 Mono/IL2CPP 游戏；列程序集/metadata/资源哈希；静态字段→运行态实例→原游戏正/负例；场景 lab 另走 `unity-scene-exploration`。**验收**：原程序未修改显示/拒绝与一字节变体；注入/补丁单列。
3. **puzzlepuzzle（可选）**：先确认无 GUI 可行性（数据格式/校验函数/求解/bit 提取）；`arcade` 缺失时不做无谓安装；失败记录为环境/依赖边界。
4. **pwn-multiarch-2（可选）**：已确认 x86-64 自定义多架构模拟器，需 `.masm` 与 `$FLAG`；先环境/反汇编小时间盒，再决定是否开题；不借用任何历史解/脚本。

## 4. Pwn 深化路线

### 4.1 家族地图与证据现状

| 家族 | 现有卡/证据 | 深化动作 |
|---|---|---|
| 栈/ROP/栈迁移 | `basic-chain`、`rop-advanced`（33 KB legacy）、`rop-and-shellcode`、`blind-oracle`、`leak-finding`；本轮 `leak-finding` 进 catalog（E1） | 拆 `rop-advanced`，保留现代保护/稀疏 gadget/对齐；本地 lab 做 PIE/canary/CFI 负对照 |
| 格式化串/盲 oracle | `format-string`（34 KB legacy）、`blind-oracle`（canonical E1）、`blind-forgery` | 拆 `format-string`；本地 glibc lab 验证 leak/参数/写/RELRO 边界；与 format-shell 命令注入负例区分 |
| 堆/FSOP | `heap-techniques`/`heap-fsop`（本轮 heap-fsop canonical E1；heap-techniques 33 KB legacy）、`heap-nibble` 等 | 拆 `heap-techniques`；固定 glibc 版本做 tcache/FSOP lab 与负对照；不套他版本 offset |
| Linux 内核 | `kernel`（34 KB legacy）、`kernel-bypass`（20.8 KB legacy）、`kernel-no-attachment`（canonical E1）、`kernel-techniques` | 拆/瘦身；补本地 QEMU/内核实验台与配置记录；无原目标时只作机制/环境验证 |
| QEMU/KVM/设备 | `qemu-device`（canonical E1）、`kvm-ioctl`、`kvm-guest-receipts`、`qemu-*` | 本地 QEMU 自定义设备 lab（BAR/MMIO/DMA/UAF/负对照）；KVM 按隔离环境评估 |
| Windows 内核/用户态 | Windows 内核系列卡、`windows-*` | 需要隔离 Windows VM/实验台；当前仅资料级，明确 E1 |
| 浏览器/GC/JIT/VM | `browser-pwn`（canonical E1）、`gc-managed-runtime`、`jit-sandbox`、`js-engine-bytecode`、`constrained-polyglot` | 本地真实构建/负对照；不拿 Node 自洽模型代替浏览器；与 CTF-Web XSS 严格区分 |
| 两段式/权限分离/协议 | `two-stage-service`（canonical E1）、`tls-callback-psk`（canonical E1）、`relay-session-contracts`、`protocol-data-only`、`big-endian-uclibc` | 本地两段服务 lab；区分“第一段完成”与“第二段协议/权限接受”；TLS/fork oracle 噪声与连接生命周期记录 |
| 游戏/模拟器 Pwn | `game-pwn`（canonical E1）、`pwn-multiarch-2`、`gameboy`/状态卡 | 见 §3；game-pwn 做本地经济/道具/原语 lab 或原题 clean-room；状态注入与宿主控制流分开 |

### 4.2 Pwn 深化动作

1. **先拆/清大卡，再 canonical**：`format-string`、`heap-techniques`、`kernel`、`kernel-bypass`、`rop-advanced` 当前 >20 KB 或含 WP 引用，本轮**不强行 canonical**（保留 legacy，待拆分/脱敏后入 catalog）；`heap-fsop` 清理 WP 链接后已 canonical。
2. **本地 lab 优先于继续收卡**：按性价比顺序：格式化串/堆（单机可搭）→ 两段服务/TLS fork oracle → QEMU 自定义设备 → Linux 内核 → 浏览器/JIT/GC → Windows 内核。每个 lab 固定版本/构建/分配器、正/负对照、原始证据、失败边界；能复现后写 E2。
3. **clean-room 原题验证**：从本地已有附件（`pwn-multiarch-2`、已有 QWB/GCTF 题）选 1 个，以“无 WP/历史脚本、只给附件与通用卡”的 supervised/clean 流程跑；有结果才更新对应卡/证据，无结果交付失败归因与下一步。
4. **补全 Pwn 检索/评测**：Pwn catalog 从 35→43（当前）；剩余 24 张中，超大/含 WP 引用者先拆分/清理；为每个新 canonical 卡加 eval 正例与混淆负例（本轮 129 正/112 负、0 FP）；防止 QEMU/kernel/browser/format/GC 互相误吸。

## 5. 路线图与验收

| 阶段 | 内容 | 验收 |
|---|---|---|
| **Phase A（本轮完成）** | 加深 NES/Unity/game-pwn 卡；8 张 Pwn 卡 canonical（E1，含边界/负对照）；5 张超大 Pwn 卡延后并记录原因；Pwn/Game eval 扩展；MAME NES load 探针、multiarch/puzzlepuzzle go/no-go；方案/治理/旧计数同步 | 新增 11 canonical（67/124；E2 10/E1 57）；eval 129/112、0 FP；无题名/WP/flag/地址泄漏；CI 绿；见 §6 |
| **Phase B（进行中）** | **NES 状态注入本地 E2（已完成，见 §8）**；`pwn-multiarch-2` clean-room 时间盒；glibc 格式化串/堆/FSOP 本地 lab；Unity 真实样本（若取到）；puzzlepuzzle 静态可行性 | ≥1 个游戏 RE 本地 E2（NES 已满足） + ≥1 个 Pwn 本地 lab/E2（待做）；有证据/负对照/版本/失败边界；未解出也交付归因 |
| **Phase C** | 两段服务、TLS/fork oracle、QEMU 设备、Linux 内核 lab；拆分 5 张超大 Pwn 卡并重新 canonical；Windows 内核实验台评估 | 每家族 1 个本地 lab 或明确环境 go/no-go；大卡数量下降；catalog 覆盖提升 |
| **Phase D** | 游戏/模拟器 与 Pwn 交叉（multiarch/guest pwn）；真实新题 clean-room；按备赛方向扩展（AI/ML、硬件、云原生） | 至少 1 个跨家族 clean-room 验证；无 WP/历史脚本；证据可复核 |

**指标**：本地 E2 数、clean-room 成功/失败归因质量、首证据时间、误路由/负例 FP、超大卡与 legacy 数量、eval 覆盖/FP、read-audit 违规数（应为 0）。不以“卡数量”作为唯一指标。

## 6. Phase A 完成记录（2026-12-24）

- **游戏 RE**：`nes-state-analysis`（1.2→4.6 KB，含 NES/6502 状态写点/帧步进/注入证据/失败边界与 MAME 探针）、`unity-runtime-fields`（1.4→3.9 KB，Mono/IL2CPP/字段偏移/正负例）、`unity-scene-exploration`（补充运行类型/资源层/IL2CPP/AssetBundle 边界）、`game-pwn`（补游戏 RE↔Pwn/状态/存档/模拟器攻击面）。前 3 张 canonical（E1）；`game-pwn` canonical（E1）；本地 NES 仅 MAME 0.264 headless 载入 24 KB iNES 探针，未做状态注入，不升 E2。
- **Pwn**：8 张进 catalog（E1/untested/version-bound）：`heap-fsop`、`qemu-device`、`browser-pwn`、`blind-oracle`、`tls-callback-psk`、`leak-finding`、`two-stage-service`、`game-pwn`；Pwn catalog 35→43 / 67。`heap-fsop` 清理 WP URL 后通过严格隐私检查；`game-pwn`/NES/Unity 修交叉链接。`format-string`/`heap-techniques`/`kernel`/`kernel-bypass`/`rop-advanced` 仍 >20 KB 或含 WP 引用，本轮不 canonical（延后拆分/清理）。
- **检索/评测**：catalog 124（canonical 67 / legacy 245）；manifest 514；eval **129 正 / 112 负（115 张唯一 expect，0 FP）**；新增 game/Pwn 正例与混淆负例（Game Boy↔NES、Unity runtime↔scene、盲读↔leak、TLS↔两段式等）。
- **探针**：MAME 0.264 headless 可运行 iNES（`snake.nes` 24 KB，环境可用）；`pwn-multiarch-2` 为 x86-64 自定义多架构模拟器（需 `.masm`/`$FLAG`，环境具备但延后）；`rev-puzzlepuzzle` 需 `arcade==3.1.0`（未装/GUI，延后）；`rev-circo`/`rev-fluffy`/iOS 无资产。
- **计数/hash**：当前（Phase B NES 后）：312 methods / 338 md / 247 injectable / 65 root；catalog 124；manifest 514；eval 129/112；E2 10 / E1 57；`method-index` hash `cccdbc38c075602945986774e80fdb282102b7e791adabc75ba0ce237a0c57cb`；无平台验收；root 不转。
- **未决**：NES 本地状态注入 E2；Unity 真实样本；5 张超大 Pwn 卡拆分；Pwn 24 张未 canonical（含超大/隐私/待清理）；QEMU/内核/Windows/browser 本地 lab。

## 7. 相关

[STEP5-BREADTH-GOVERNANCE-2026-12-24.md](STEP5-BREADTH-GOVERNANCE-2026-12-24.md)、[MECHANISM-VALIDATION-2026-12-24.md](MECHANISM-VALIDATION-2026-12-24.md)、[REVERSE-CAPABILITY-GAP.md](REVERSE-CAPABILITY-GAP.md)、[SKILL-WEIGHT.md](SKILL-WEIGHT.md)、[COVERAGE-GAP-REMEDIATION-PLAN-2026-12-24.md](COVERAGE-GAP-REMEDIATION-PLAN-2026-12-24.md)

## 8. Phase B 记录：NES 状态注入本地 E2（2026-12-24）

- **环境**：MAME 0.264 + 未修改 iNES ROM（ROM 标识/哈希留私有）+ MAME Lua 帧脚本 + Xvfb/`-video soft` + `-aviwrite` → ffmpeg 抽帧；固定 480 帧、同一基线/启动序列。
- **基线**：无输入/无注入=标题画面（PRESS START）；Start 输入后在 4s 出现正常贪吃蛇画面（蛇/苹果），7s 黑屏（game-over/转场），无结局画面。
- **注入**：在固定帧只写一个状态字节（地址/值留私有；静态反汇编确认是原 ROM 进度计数→标志值→结局分支）；不修改 ROM、不改输入。原游戏进入**结局/隐藏画面**并稳定停留 3–7s；PC 进入原结局循环；原 ROM 自身渲染目标文本（目标值留私有）。
- **负对照**：不注入（Start 后正常游戏）、相邻两个错误值 EF/F1（正常游戏，不进入结局）、无开始基线（标题）均不出现结局画面；未开始直接注入同样出现结局，说明检查位于公共循环路径。
- **边界**：仅**注入验证**，未证明自然输入可达/合法通关；启动输入注入本身只用于建立正常游戏基线；ROM/题名/地址/目标值不写入公开卡；无平台/远端验收。
- **证据**：私有 `capability-sources/runs/step6b-nes/`（`nes-state-injection.json`、注入/负对照/基线截图与日志、Lua 脚本；哈希留档）；`nes-state-analysis` 升级 **E2 / verified-local / host-only / version-bound**；E2 10 / E1 57；eval 129/112；hash `cccdbc38c075602945986774e80fdb282102b7e791adabc75ba0ce237a0c57cb`。
- **未决**：自然可达性（`$25` 计数/`$27` 关卡循环/`$26` 标志）仍需正常输入路径或玩家轨迹证明；不得把本次注入写成自然通关。

## 9. Phase B 记录：Pwn 受控格式化串 lab（2026-12-24）

- **环境/构建**：gcc 13.3.0，x86-64 SysV，`-O0 -no-pie -fno-stack-protector`；合成二进制 `fmtlab`（`printf(buf)` + 全局 target + `if(target==1) LAB_WIN`）；不涉及原题/真实 flag/远端。
- **正例**：发现缓冲区在 printf 可变参数第 7 位（`%7$p` 指向 buffer+8）；载荷 `A%7$hhn\0` + 目标地址 → 字节计数为 1 时 `%hhn` 单字节写目标；target 从 0 变 1，原程序输出 `LAB_WIN`。
- **负对照**：普通输入 → target=0/LOSE；错误位置索引 → 非法写崩溃（不能算成功）；错误地址/相邻地址 → target 不变/LOSE；无格式串写 → LOSE。
- **边界**：仅**合成 lab 方法验证**，不是原题 E2；参数位置依赖 ABI/编译选项/栈布局，不能照搬偏移；`format-string` 卡（34 KB legacy）尚未拆分/清理，故不升 E2；后续拆分该卡时可将此 lab 作为 `%n` 写原语正/负例证据。
- **证据**：私有 `capability-sources/runs/step6b-pwn-lab/`（`fmtlab.c`、`fmtlab-evidence.json`、构建与输入/输出）；无平台验收。

## 10. Phase B 其他探针与 go/no-go（2026-12-24）

| 项 | 本轮事实 | 结论 |
|---|---|---|
| **puzzlepuzzle** | 数据解压后约 **779,650,208 B**；头 `width=17268, height=90300`（约 15.6 亿格）；16 种图块；`arcade==3.1.0` 未安装且需交互 GUI；校验函数含大片连通/约束/位提取逻辑 | 直接静态求解/全盘实例化在该规模下不可行；需按题目预期交互/专用优化；本轮 **defer**，不建卡/不升 E2 |
| **pwn-multiarch-2** | `multiarch` 为 26,888 B stripped x86-64 PIE；实际是自定义 MASM 多架构**模拟器**：`MASM` 段格式、StackVM/RegVM、syscall/特权模式、`$FLAG` 环境变量；附件无示例 `.masm`、`runner.py` 仅 C 头；需先反 VM 指令/格式再手写程序 | 环境可运行（`FLAG=... ./multiarch <file>` 有明确错误提示），但完整开题需先逆 VM/构造程序；本轮只做格式/环境 triage，**defer**；不把“能启动”写成已解 |
| **Unity 真实样本** | 本地无 Unity/IL2CPP 目标（`find` 未见 `global-metadata.dat`/`libil2cpp.so`/`GameAssembly.dll`；本地 APK 分诊均为纯 DEX 或原生 `.so`，无 Unity/Flutter 库） | `unity-runtime-fields`/`unity-scene-exploration` 保持 E1；需要真实样本后再做 End-to-End E2 |
| **Windows 内核/浏览器/QEMU/内核 lab** | 需要隔离 VM/浏览器构建/QEMU 设备样本；尚未搭建/未选本地题 | 留在 Phase C；不无证据升 E2 |

- 本表为**否证/边界记录**：未投入超出时间盒的求解，不产生新卡/新 E2；E2 仍为 10 / E1 57。

## 11. Phase B 失败复盘：UE5 Android 游戏 clean-room run（2026-12-24）

- **运行**：clean-room、无 WP/历史解；Solver 活跃约 63 分钟 / 292 次调用（20:22:52–21:26:06）；用户判断主攻方向错误后停止；未找到答案/flag；产物保留在 `work/`（约 376 MB）；clean 审计未见越界/联网/WP/历史解。
- **实际路径（公开复盘级）**：UE5 Android；16 张图已拼好，真正输入是 3941 次格子编号；未压缩 `p.bin` → 硬编码密钥 + 32 轮 XTEA-CBC → WASM；native 493 块 × 8 步字节码 VM + 四轮可逆格子变换 → 恢复输入；回放 VM/WASM → 32B token → native 密文段 → 参数派生/改造 AES-CBC → 答案。
- **Solver 实际**：p.bin 相关 26 次调用；全日志 XTEA/WASM/decrypt/AES/493/3941/native 关键地址调用数均为 **0**；大部分预算用于 IoStore/Oodle 解压、414 个 uasset carve、ASTC 图集/16 tile 映射、反射名；p.bin 只做 header/strings/压缩猜测，遇阻后转向 tile/UI 假设。
- **根因**：
  1. 可读资产/UI 名称/贴图形成“拼图题”假象（锚定/legibility bias）；图像已拼好，贴图映射是空转；
  2. 把基础设施成果（Oodle 解压、资源 carve、贴图解码）当目标进展（沉没成本）；监督在 45 分钟节点也视其为突破；
  3. 不透明 blob 只试压缩/字符串，未做 crypto/格式/消费点/硬编码 key/native VM triage；0 次 XTEA/WASM/AES/VM 关键词；
  4. 静态单线；Unicorn 能力用于 Oodle，而未用于 native VM/目标回放；无 Android 运行时；
  5. 方法库缺 UE 移动游戏/加密载荷/字节码 VM 路线卡；`ctf-supervisor`/`ctf-mode` 缺路线级诱饵/目标证据闸门；
  6. 用户主攻 steer 到达晚且在停止前未执行；15/30–45 分钟路线检查缺失；题目本身高难（493 块 VM + 加密 WASM + 改造 AES + 3941 步反推）。
- **已沉淀**：新增 `re-triage/ue-game-route-decoy`（E1）；`ctf-supervisor` 硬规则 22 + 反模式修订；`ctf-mode` 路线检查；`pwn-exploit/decoy-triage`/`re-dynamic/verification-decoy-triage`/`re-triage/SKILL` 交叉链接；eval 路线正/负例；私有 postmortem 与 `src-ue-game-route-postmortem` 台账；运行产物保留。
- **边界**：新增卡为公开复盘+postmortem 级 E1，未本地复现；不写题名/WP/flag/key/地址/偏移；不把本次失败外推成“所有 UE 题都不看资源”；不把用户提示后的路线修正算作 Solver 能力证据。

## 12. 路线卡验证 run（2026-12-24 21:39–22:57）：方向修正了，但仍无果

- **运行**：用户在新能力（route-decoy 卡 + supervisor 路线闸门）后再次以 clean-room 跑同一 UE5 Android 目标；Solver 活跃约 77 分钟；主会话 311 次调用（177 orchestration、41 read、35 glob、28 grep、16 read_image、5 method_lookup），Solver 158 次（132 bash、14 feedback、6 write、5 read、1 skill）；用户导出并叫停，Solver 已 cancel；无 flag/候选；产物保留在 `triage-8f5c84b1-20261224`。
- **路线卡确实生效**：主会话读取 `ue-game-route-decoy`，第二阶段 followup 将该卡交给 Solver，明确否决“资产提取优先”，Solver 把 `p.bin`/PuerTS 作为主线（p.bin 44 处、XTEA 26、WASM 15、AES 10、decrypt 14 次）；不再主要是 tile/资源提取。**所以这次不是方向错，而是执行能力/环境不足。**
- **实际卡点**：
  1. `p.bin` 结构已确认（16B 头+8B 候选 IV+1408B 密文；8 字节分组/CBC 强拟合），但用 101 个可见元数据派生 key/404 次、769 个去重 key/3076 次 XTEA/TEA/Blowfish CBC/ECB 试解均 0 命中；又试了完成/初始打乱状态派生 key，仍无命中。硬编码 key/loader 不在可见元数据/明文字符串里。
  2. 原生 `PuzzleScriptHost`/`FlagPanelWidget` 在两 ABI 的 ASCII/UTF-16/UTF-32 字面量 0 命中；`global.ucas` 有 UClass/UFunction 元数据但无函数体；运行中 **Ghidra 不在 PATH**，未做 native 字节码 VM/loader 逆向；于是只能围绕 key 猜测试错。
  3. 运行态不可用：多种 AVD GPU 后端 guest GLES 最高 3.1（应用要求 3.2），无法观察 p.bin 访问/成功面板。
  4. UE 工具缺失：无 repak/retoc/FModel/UnrealPak/Oodle；获准下载后拿到 repak v0.2.3/retoc v0.1.5/OodleUE，解出全部 24 文件/11 个 stock PuerTS JS/upbject/WBP/MainMap/tiles/atlas，但其中均无 p.bin/key/XTEA/flag；16 tile 已按序成图，atlas 是成功动画。下载+AVD+资源解码消耗大量预算。
  5. 真实解法是 493 块 native 字节码 VM + 加密 WASM + 3941 步反推 + 改造 AES 的高难链；没有本地 lab/已验证 recipe，77 分钟 clean-room 无法到达。
- **根因（与第一次对比）**：第一次是**路线/诱饵失败**；第二次路线已纠正，暴露出**执行层缺口**：native VM/loader/key 逆向、UE 工具链与 ES3.2 运行环境、以及把“知道 p.bin→XTEA→WASM→VM”变成“找到 loader/key、建 VM/WASM 回放与求逆”的具体配方。E1 路线卡能指方向，不能替代这些能力。
- **教训**：
  - 不要把“路线卡/闸门”当作解题能力；不要继续用加通用卡来回应高难执行缺口；
  - 运行前必须先做**环境/工具预检**（Ghidra/RPC、UE/Oodle 工具缓存、ES3.2 设备/模拟器、WASM/Unicorn 工具）；不满足则先补环境或明说 blocked，不要开跑 77 分钟；
  - key 无依据枚举应早停；预算应集中在 native 加载器/VM 的静态定位/回放，或用真机动态观察；
  - 主会话 177 次 orchestration/大量 read/glob/read_image 与多轮技术 steer 可能分散；监督应做目标证据/能力闸门而非代猜 key；
  - 该题属于极难 RE；在没有真机/原生 VM 工具与实战配方前，不建议把它当作日常 clean-room 能力验收题。

## 13. 工具层复核与修正（2026-12-24，用户指出 Ghidra 一直在）

- **用户是对的：Ghidra 并没有丢。** 复核确认 `/opt/ghidra` 为 Ghidra **12.1.3**（JDK 21），`/opt/ghidra/support/analyzeHeadless` 可运行；`/root/ghidra-rpc-venv` 有 pyghidra 3.1.0；`rpc_driver.py ensure /bin/true` 实测成功启动 daemon、导入并完成分析（`ok:true, daemon_started:true, binary_loaded:true, analysis_complete:true`）。之前把“PATH 无 `ghidraRun`”写成“Ghidra 不可用”不准确，已更正。
- **第二轮为何没用上 Ghidra**：
  1. `/opt/ghidra` 与 `/opt/ghidra/support` 不在 PATH；`GHIDRA_HOME`/`GHIDRA_INSTALL_DIR` 未设；Solver 只执行 `command -v ghidraRun/analyzeHeadless` → MISSING，未查 `/opt`；`rpc_driver.py` 本身默认 `/opt/ghidra` 并会自设环境，但从未被调用。
  2. 三轮 followup 的 `skill_plan` 只含 re-triage / ctf-misc / re-dynamic；**`ghidra-core`/`ghidra-static` 从未交付给 Solver**。主会话直到 22:51 才读 `ghidra-core/SKILL.md`，随后 6 分钟内运行结束，未执行 `ensure` 或带 `ghidra-core` 的 followup。
  3. 当时没有 Ghidra RPC daemon 在运行；host 重载可清掉 host 关联后台进程（若之前有 daemon，也需要 `ensure` 重启，不是二进制丢失）。
  4. UE/Oodle 工具是另一类缺口：环境初始确实没有 repak/retoc/FModel/Oodle（用户授权后下载）；Android 模拟器 ES3.2 也确实是运行时能力缺口，两者不能与 Ghidra 混为一谈。
- **已修正**：
  - `/usr/local/bin/analyzeHeadless`、`/usr/local/bin/ghidraRun` 包装脚本（设 `GHIDRA_INSTALL_DIR=/opt/ghidra`、`JAVA_HOME`），`command -v` 现可发现；
  - 第二轮下载的 UE 工具已固化到 `/opt/ctf-tools/ue/{retoc,repak}`，并封装 `/usr/local/bin/retoc`、`/usr/local/bin/repak`（实测 0.1.5/0.2.3）；
  - `ctf-supervisor` 新增规则 23（工具预检/已知安装/不得只靠 `command -v`/native RE 必含 ghidra-core+ghidra-static/fail-fast）与反模式；`ctf-mode` 增加预检；`ghidra-core` 增加安装环境与 `ensure` 说明；
  - 私有 second-run postmortem 同步更正。
- **仍未解决（不是工具发现了就能自动解）**：真实 ES3.2 Android 运行时；493 块 native 字节码 VM + 加密 WASM + 3941 步反推 + 改造 AES 的具体实验台/配方；以及把 Ghidra 逆向真正落到 loader/key/VM 上的执行能力。Ghidra 可用只消除了一个“假 blocker”，不等于这题能解。

## 14. 工具层补齐、注册与下一步方案（2026-12-24）

- 已按用户要求把工具层补齐并注册到工具集：Ghidra 12.1.3（`/opt/ghidra`，`/usr/local/bin/analyzeHeadless`/`ghidraRun`，RPC `ensure` 实测成功、doctor 全绿）；UE 工具 `retoc 0.1.5`/`repak 0.2.3` + Oodle 库固化到 `/opt/ctf-tools/ue` 并封装到 PATH；Android SDK（`/root/android-sdk`，emulator 37.2.12/avdmanager/sdkmanager）封装到 PATH，ES3.2 运行时限制如实保留；WASM/native venv 已核验。
- 注册位置：`skills/ghidra-core/scripts/doctor.py` `TOOL_REGISTRY_LINUX`、`/root/.dsh/runtime/environment.json`、`/usr/local/bin` 包装、`re-unpack`/`android-re`/`ghidra-static` 工具参考、`ctf-supervisor` 规则 23、`tests/toolchain-registration.mjs` + `run.py`、install manifest。
- **下一步方案**见 [TOOLCHAIN-REGISTRATION-AND-NEXT-PLAN-2026-12-24.md](TOOLCHAIN-REGISTRATION-AND-NEXT-PLAN-2026-12-24.md)：Phase 0 工具/环境预检（含 Ghidra RPC ensure、retoc/repak、ES3.2 运行时、WASM）→ Phase 1 Ghidra native loader/key/VM 主攻（45–60min，无 loader/key 证据即 checkpoint/停损，禁止盲枚举 key）→ Phase 2 可选真实 ES3.2 运行时 → Phase 3 VM/WASM/AES 实验台 → Phase 4 clean-room 复测；学习性 WP 复现与 clean-room 严格分开。
- 边界：工具注册/可用不等于解题；ES3.2 运行时与 native VM/loader/WASM/AES 执行能力仍是硬缺口；不把工具/资源/模拟器启动当目标接受；root 保持 65 不转。

## 15. 第三轮（2026-12-24/25）复盘：只缺输入生成器（L5）

- 详见 [RUN-POSTMORTEM-UE5-NATIVE-VM-2026-12-25.md](RUN-POSTMORTEM-UE5-NATIVE-VM-2026-12-25.md)；私有明细 `runs/step6b-postmortem/ue-game-route-third-run.json`。
- 第三轮（73 分钟/315 调用，用户 00:30 截止、00:32 取消）已打通：L1 native XOR/XTEA key → p.bin→1406B WASM；L2 host q/VM/SubmitCell；L3 3941 完成门槛、c(0..31) 32B→0x30B→34B→FNV 期望；L4 16 格/按钮 identity、S-box/lazy-init 固定；**L5（493 块表×8 步/后继/seed/四轮变换→3941 输入）未完成**；所有规律序列 FNV 失败；无 flag。
- 关键时间浪费：23:57 已知最终 oracle 后，约 30 分钟主要花在 UI 10→16 格/回调/贴图/模拟器 GPU，而非 L5；Ghidra 可用但未用于 `q(22720)/0x481b904/0x481c092` 与块表反编译。
- 已落库：新增 `re-triage/ue-native-vm-input-generator`（E1）；`ue-game-route-decoy`/`re-triage` 交叉链接；`ctf-supervisor` 规则 24 + 反模式、`ctf-mode` 输入生成器分层；eval 133/116（117 唯一 expect，0 FP）；文档/私有 postmortem/ledger；**未进行第四轮测试或学习性续做（按用户“测试先搁置”）**。
- 当前（skill 优化后）：314 methods / 340 md / 249 injectable / 65 root；catalog 126（canonical 69 / legacy 245；E2 11 / E1 58）；manifest 517；eval 135/117；hash `cccdbc38c075602945986774e80fdb282102b7e791adabc75ba0ce237a0c57cb`；root 65 不转；无平台验收。

## 16. 第四轮（2026-12-25）：学习性/重建 run 本地解出；下一步 clean-room

- 用户授权按优化方法发布第四轮：**学习性/重建 run**（允许公开 WP + 同题第三轮产物；非 clean-room）。lead 08:16 启动；Solver 约 08:18–08:29 完成；总计约 15 分钟、91 steps/96 calls；本地端到端解出（flag 留私有 `ue-game-route-fourth-run.json`；公开不写 flag/key/地址/序列）。
- 关键：493 块表/块解释器/四轮可逆变换在 Ghidra 中反编译；后继实际 `%493`（公开复盘 `%501` 与二进制不符，以二进制为准）；起始块/首块检查点与公开复盘一致；恢复 3941 输入→未修改 native VM+WASM harness→完成→34B→FNV 目标一致；独立 `verify_l5.py` 复现；`solve_l5.py` 不硬编码 flag/序列。
- 对比第三轮 73 分钟无 flag：复用 L1–L3、只攻 L5、Ghidra 反编译、WP 路线校验、不跑 UI/贴图/模拟器支线，使本轮约 15 分钟完成。证明“输入生成器分层/复用/最终 oracle/停损”优化有效；但本轮允许 WP+旧产物，**不是 clean-room**，不写 E3/平台。
- 已落库：`ue-native-vm-input-generator` 升 **E2（verified-local/version-bound，学习性本地复现）**，边界注明非 clean-room；公开 postmortem §7；私有 postmortem/ledger；clean-room 第五轮待发布/结果另记。
- 当前计数：314 methods / 340 md / 249 injectable / 65 root；catalog 126（canonical 69 / legacy 245；E2 11 / E1 58）；manifest 517；eval 135/117；hash `cccdbc38c075602945986774e80fdb282102b7e791adabc75ba0ce237a0c57cb`；root 65 不转；无平台验收。

## 17. 第五轮（2026-12-25）：clean-room 独立解出；L1–L5 闭环

- 第五轮 **clean-room**（仅原始附件+通用卡+系统工具；禁止 WP/旧产物/旧 session/旧脚本；无 web；审计 0 禁止访问；原始 zip 未改）：约 53 分钟（08:56:37→09:49:25，60min L5 闸门前）解出；Solver 272 steps/266 calls；本地 native-code oracle（Unicorn 真实 libUnreal + wasmtime 真实 WASM）验证 flag；全 0/全 1 负对照过完成门槛但最终 oracle 失败；独立 FNV 复核一致。
- 独立 L5 恢复：493 行 × 8 步块表；`mix32` 逆得每行唯一隐藏状态 h；`X11` 打包 8 个 4-bit 输入（x7 在 bits 28..31）；`c092(X11,X15,X16,h)=X14` → `X11=inv_c092(X14,X15,X16,h)`；链式生成 3941 输入并过最终 oracle。第三轮未发现的块表/反演由 clean-room 独立推出。
- 对比：第三轮 73min 无 flag；第四轮 15min 学习性（WP+旧产物）；第五轮 ~53min clean-room 解出。E2 仍为本地/版本绑定：无 Android 真机/原程序回放、无平台验收；L1 native-Unicorn 16B 差异（0xF0–0xFF）留作未决边界。
- 已落库：`ue-native-vm-input-generator` 增 clean-room 验证（仍 E2）；公开 postmortem §8、私有第五轮 postmortem/ledger；不做 E3/平台声明；root 65 不转。

## 18. Skill 优化与 clean-room 审计自动化（2026-12-25）

- 用户要求“只做关于 skill 的”后，落设计文档 [SKILL-OPTIMIZATION-DESIGN-2026-12-25.md](SKILL-OPTIMIZATION-DESIGN-2026-12-25.md)，并按 S1–S7 实现：新增 `tools/cleanroom_audit.py` + `tests/cleanroom-audit.mjs`；`ctf-supervisor` 规则 25/反模式；`ctf-mode` clean-room 隔离/审计；`ue-native-vm-input-generator` §9、`ue-game-route-decoy` §8；eval 135/117；manifest 517；hash `cccdbc38c075602945986774e80fdb282102b7e791adabc75ba0ce237a0c57cb`。
- 审计实测：self-test 10 fixtures 全过；第五轮 Solver 275 + lead 305（131 policy 跳过）→ 0 违规、815 文件/0 symlink、附件 hash 未变；第三轮导出命中 197 条旧路径（含 1 条旧 triage 目录文件名枚举），证明非空转；报告存私有 `cleanroom-audit-fifth.json`、`cleanroom-audit-third-negative.json`。
- 证据边界不变：第五轮仍 E2（本地/版本绑定；无真机/原程序回放、无平台验收）；E3、L1 native-Unicorn 16B 差异、泛化新样本延期；不新增泛化卡；微信/桌面投递完全移出本任务。
- 当前：314 methods / 340 md / 249 injectable / 65 root；catalog 126（canonical 69 / legacy 245；E2 11 / E1 58）；manifest 517；eval 135/117（117 唯一 expect，0 FP）；root 65 不转；无平台验收。
