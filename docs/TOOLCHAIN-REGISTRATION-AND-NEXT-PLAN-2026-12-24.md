# 工具层补齐、注册与下一步方案（2026-12-24）

依据用户要求：“补工具层并注册，还得注册到工具集里面；随后再设计下一步的方案。”本页记录本轮工具层补齐/注册结果、实测边界，以及下一阶段（UE5 Android / native VM 类题）的执行方案。原则：**先证明工具可用并注册到可发现路径，再设计运行；不把“注册/安装”当成解题能力。**

## 1. 工具层补齐与注册

### 1.1 本轮补齐/确认的工具

| 工具/能力 | 本机路径与版本 | 入口（PATH）/注册 | 实测与边界 |
|---|---|---|---|
| Ghidra | `/opt/ghidra`（**12.1.3**，JDK 21）；`/root/ghidra-rpc-venv`（pyghidra 3.1.0） | `/usr/local/bin/analyzeHeadless`、`/usr/local/bin/ghidraRun` 包装；`skills/ghidra-core/scripts/rpc_driver.py ensure` | `doctor.py --quick` Ghidra 核心全绿；`ensure /bin/true` 实测 daemon_started/binary_loaded/analysis_complete=true；host 重载后需重新 ensure；**Ghidra 原已安装，不是本轮新装** |
| UE Pak/IoStore/Oodle | `retoc` 0.1.5、`repak` 0.2.3、`liboo2corelinux64.so.9`（来自 OodleUE） | `/opt/ctf-tools/ue/{retoc,repak}`；`/usr/local/bin/retoc`、`/usr/local/bin/repak` wrapper（设 `LD_LIBRARY_PATH`） | `retoc --version`/`repak --version` 通过；第二 run 已用 retoc 解出目标 chunk/to-legacy；UAssetAPI/FModel/UnrealPak 未装，不宣称完整 UE 工具链 |
| Android SDK/运行时 | `/root/android-sdk`（platforms 33/36、build-tools、cmdline-tools、emulator **37.2.12.0**） | `/usr/local/bin/emulator`、`/usr/local/bin/avdmanager`、`/usr/local/bin/sdkmanager` wrapper；`adb` 已有 | `emulator -version`、`avdmanager list avd` 可用；**本机 AVD guest GLES 实测最高 3.0/3.1，目标应用硬要求 ES3.2 → 运行态仍 blocked**（需真机或其他镜像；不把启动/截图当验证） |
| WASM / 符号/仿真 | `wasm2wat`/`wasm-decompile`（wabt）、`wasmtime`；`~/re-tools-venv`（angr/capstone/unicorn/z3 等）、`~/re-pwn-venv`、`~/unpacker-venv`、`~/pyghidra-venv` | PATH 与 `venv_health.py` | 已检查 import/版本；WASM 工具已注册；不替代具体 VM/样本分析 |
| 二进制分析基础 | `objdump`、`readelf`、`gdb`、`capstone`、`unicorn`、`qemu-*`、`Xvfb`、`frida` 等 | doctor `TOOL_REGISTRY_LINUX` / venv | 以实际 probe 为准；部分 Tier A/B 已可用 |

### 1.2 注册位置（“工具集”）

1. **`skills/ghidra-core/scripts/doctor.py` → `TOOL_REGISTRY_LINUX`**（技能族工具可用性的单一事实源）新增：
   - `ghidra-install`、`ghidra-headless`、`ghidraRun`、`ghidra-rpc-venv`、`ghidra-rpc-driver`；
   - `retoc`、`repak`、`oodle-ue`；
   - `android-sdk`、`emulator`、`avdmanager`、`sdkmanager`；
   - 对 `refs` 标明所属 skill/用途，hint 写清路径、版本、边界/ES3.2 限制。
2. **`/root/.dsh/runtime/environment.json`**：新增 `tools` 字段（`ghidra`/`ue`/`android`/`wasm`/`native_python`/`registered_in` + `updated_at`），保留 `candidate_only: true`；记录 daemon/ensure、ES3.2 限制、实际版本与验证日期。
3. **`/usr/local/bin` PATH 包装**：`analyzeHeadless`、`ghidraRun`、`retoc`、`repak`、`emulator`、`avdmanager`、`sdkmanager`；`command -v`/`analysis-session discover` 可直接发现。
4. **技能工具文档**：`skills/re-unpack/references/tools.md`（UE/Ghidra 入口与边界）、`skills/android-re/references/tools.md`（Android SDK/ES3.2 边界）、`skills/ghidra-static/references/tools.md`（Ghidra/RPC 入口）。
5. **监管规则**：`ctf-supervisor` 规则 23（工具预检、已知安装、不得只凭 `command -v` 判缺失、native RE 必须交付 `ghidra-core`+`ghidra-static`、ES3.2 运行时实测）；`ctf-mode` 预检职责；`ghidra-core` 安装/ensure 说明。
6. **测试**：`tests/toolchain-registration.mjs`（registry 名称、tool 文档、install manifest 检查）已加入 `tests/run.py`；`node tests/toolchain-registration.mjs` 通过。
7. **install manifest**：`tools/install-manifest.json` 已含 doctor 与工具参考文件；如新增文件需同步。

### 1.3 明确未解决/不注册为“已可用”的能力

- **真实 ES3.2 Android 运行时**：当前 AVD 栈无法满足；不重复 GPU 矩阵，需真机/可用镜像。
- **UAssetAPI/FModel/UnrealPak**：未安装；`retoc`/`repak` 足够本轮 UE 提取，但不等于全功能 UE 工具链。
- **完整 native VM/WASM/AES 实验台**：需要基于 Ghidra/Unicorn/WASM 工具另行搭建；工具注册不等于配方/已验证。

## 2. 下一步方案（设计）

### 2.1 目标与原则

- 目标：把“Ghidra 可用 + UE 工具可用”转化为 **loader/key/VM 的目标证据**；每条实验都要有可区分结果与停损点。
- **先预检、后开跑**；**禁止无依据 key 枚举**；**不把基础设施/工具注册当解题进展**；**不再用加通用卡替代执行能力**。
- 评测 clean-room 与学习性复现分开；WP/公开解法只允许在明确标注的学习 run 中使用。

### 2.2 Phase 0：工具/环境预检（≤10 分钟，失败即停）

必须真实执行并记录：
1. `python3 skills/ghidra-core/scripts/doctor.py --quick`（核心/Ghidra 全绿；若 Ghidra daemon 无，运行 `rpc_driver.py ensure <sample>`）；
2. 对目标 `libUnreal.so` 做一次 `ensure`（确认导入/分析/daemon 可用，不要求全量分析完成）；
3. `retoc`/`repak` 自检（版本/权限/Oodle 动态库）；
4. Android：`emulator`/`avdmanager` 可用性与 **ES3.2 实测结论**（无真机/兼容镜像则明确 blocked，不再反复试 GPU）；
5. `wasm2wat`/`wasmtime`/capstone/unicorn/pyghidra 的 import 冒烟。
- 预检未通过 → 报告缺少项/获取方式/预计成本，不开始 60+ 分钟 run。
- 预检结果写入工作区 `PREFLIGHT.md` 与 `analysis-session`；supervisor 核对后才 dispatch。

### 2.3 Phase 1：native loader/key/VM（主攻，45–60 分钟）

- 用 Ghidra RPC/`analyzeHeadless` 对 `libUnreal.so`：
  1. 从 `global.ucas` 的 `/Script/CTFGame` UClass/UFunction 元数据（`FlagPanelWidget`、`PuzzleScriptHost`、`IsComplete/SubmitCell` 等）出发，定位 **UClass/UFunction 注册表/函数指针/初始化路径**，不依赖名称字面量；
  2. 找 `p.bin` 读取者、key/IV 来源与加密/VM 调用点（重点：自定义字节码 VM、加密 WASM、`p.bin` 头/长度/密钥派生；静态 xref/数据流 + 必要时 Unicorn 局部仿真）；
  3. 产出：函数地址/调用链/数据结构/字符串/交叉引用、正/负对照；证明或排除“p.bin 由 native loader/VM 消费”。
- 禁止：从可见元数据/拼图状态盲枚举 16B key（除非有明确派生证据）；不再把解压/贴图/AVD 当主攻；每个阶段记录目标证据/反证。
- 45 分钟检查：若没有 loader/key/VM 的**可定位证据**，做 checkpoint/停损，不继续盲试。
- 交付：至少一个“loader/key/VM 候选 + 证据/反证”，或明确的 blocked 结论；工具调用含真实 `rpc_driver`/Ghidra 结果。

### 2.4 Phase 2：运行时（可选、并行）

- 若取得 **真实 ES3.2 设备/镜像**：隔离安装 APK/OBB，观察 p.bin/Data 读取、`PuzzleScriptHost` 行为、成功条件；记录设备/镜像/交互/注入边界。
- 没有设备：只做一次环境判别并记录 blocked；不再重复 swiftshader/angle/lavapipe/GPU 模式矩阵。

### 2.5 Phase 3：VM/WASM/AES 执行实验台（拿到 Phase 1 证据后）

- 依据 Phase 1 发现的 VM/VM 字节码/WASM/AES 入口，搭建可重复回放/求逆 harness（Ghidra + Unicorn/capstone + wasmtime/wabt）；
- 先小输入/已知状态验证，再扩展到 3941 输入/状态/seed 反推与 AES 参数派生；
- 验收：原程序/原始密文/独立复算 + 负对照；注入/仿真/原程序接受分开；无平台验收不称 E3。

### 2.6 Phase 4：clean-room 复测与指标

- 只有 Phase 0 预检通过、Phase 1 有可定位证据、Phase 3 有可重复实验室后，才做 clean-room 复测（不含 WP/历史解）；60–90 分钟预算，15 分钟路线/工具闸门、30 分钟 native 证据闸门、45 分钟停损。
- 指标：预检通过率、首条 target-bearing 证据时间、Ghidra/RPC 实际调用与反编译证据、无依据 key 枚举次数（目标 0）、pivot 延迟、是否解出/E2 边界；不以“卡数/工具注册数”替代。
- 若决定学习性复现：先明确标注 **learning run（可看公开 WP/解法）**，把 loader/key/VM/AES 配方与实验台做出来，再进行 clean-room 对照；不混为一次。

### 2.7 本轮不做/止损

- 不在本页承诺“注册好工具后就能解出”；native VM 493 块 + 加密 WASM + 3941 步反推 + 改造 AES 仍是高难执行问题。
- 不再为这道题无准备重跑；若 Phase 0 缺 ES3.2 运行时且 Phase 1 45 分钟无 loader/key 证据，按阻塞收尾。
- 不把 `ue-game-route-decoy` 的 E1 当 E2；不把工具可用/资源提取/模拟器启动当目标接受。

## 3. 复现/验收命令清单

```bash
python3 /root/src/DSH-CTF-Mode-Exp/skills/ghidra-core/scripts/doctor.py --quick
python3 /root/src/DSH-CTF-Mode-Exp/skills/ghidra-core/scripts/rpc_driver.py ensure <sample>
command -v ghidraRun analyzeHeadless retoc repak emulator avdmanager sdkmanager wasm2wat wasmtime
retoc --version && repak --version
emulator -version
node /root/src/DSH-CTF-Mode-Exp/tests/toolchain-registration.mjs
```

**当前状态**：工具层已补齐并注册、Ghidra 实测可用、UE/Android 工具已进 PATH 且写入 doctor/runtime environment/skill docs/supervisor 规则；下一步按 Phase 0→1→（2）→3→4 执行，不再盲跑。`E2 11 / E1 58`、`314 methods / 340 md / 249 injectable / 65 root`、catalog 126、manifest 517、eval 135/117（skill 优化/审计自动化后；工具注册本身未改方法数）。

## 4. 第三轮工具使用与下一步更新（2026-12-25）

- 工具注册/补齐已实际生效：第三轮使用 `retoc`/`repak` 解包、`emulator`/`adb`/`aapt2` 启动/验证、native 分析（objdump/capstone/Unicorn）；未再为 UE/Android 工具下载停滞。Ghidra wrapper/`rpc_driver` 可用但该轮未用于关键反编译（见 [RUN-POSTMORTEM-UE5-NATIVE-VM-2026-12-25.md](RUN-POSTMORTEM-UE5-NATIVE-VM-2026-12-25.md)）。
- 下一步方案按第三轮结果更新：**L5 输入生成器（493 块表/后继/seed/四轮变换 → 3941 输入）是唯一主攻**；L1–L4 已有产物复用；ES3.2 运行时仍 blocked；Ghidra 反 `q(22720)`/`0x481b904`/`0x481c092` 优先；20–30 分钟 L5 闸门；禁止 UI/回调/贴图/模拟器 GPU 无限投入与盲序列/密钥枚举。
- 第四轮测试/学习性续做按用户要求**暂缓**；本轮只落库卡/规则/文档/评测。新卡 `ue-native-vm-input-generator`、规则 24 与 postmortem 已加入。

## 5. Skill 优化（2026-12-25）

- 按用户“只做关于 skill 的”要求，新增 [SKILL-OPTIMIZATION-DESIGN-2026-12-25.md](SKILL-OPTIMIZATION-DESIGN-2026-12-25.md)；实现 `tools/cleanroom_audit.py`（self-test 10、第五轮 0 违规、第三轮旧目录枚举命中）、`tests/cleanroom-audit.mjs`、`ctf-supervisor` 规则 25、`ctf-mode`、`ue-native-vm-input-generator` §9、`ue-game-route-decoy` §8；eval 135/117；manifest 517；hash `cccdbc38c075602945986774e80fdb282102b7e791adabc75ba0ce237a0c57cb`。E3/L1/泛化/微信投递不在本轮，保留边界。

## 6. 工具缺口审计：Wine / 虚拟机 / Windows 宿主（2026-12-25）

- 详见 [TOOL-GAP-AUDIT-2026-12-25.md](TOOL-GAP-AUDIT-2026-12-25.md)。结论：Wine 9.0 本已安装且在 doctor 注册（本轮补 runtime env/skill 工具文档/规则 23，并实测 `wine cmd /c echo wine-ok`）；QEMU/KVM/OVMF/qemu-user/qemu-img/windows_vm_ctl/windows_lab_assets 已在；本轮补装 `winetricks`、`swtpm`、`qemu-system-arm/aarch64`，新增 `/usr/local/bin/vmrun`→Windows VMware（`vmrun list` 0 running；已有 5 个用户 VM，未启动/未改配置）；doctor/runtime/`re-dynamic` 工具文档/规则 23/测试同步。
- 真实缺口：Windows kernel lab Win11 ISO 不完整（7.75/8.23GB）+ 损坏/部分镜像隔离，装 VM 前重下校验；Android ES3.2 仍无真机/兼容镜像；`libvirt/virt-install/virtiofsd` 等可选未装。未下载 8GB ISO、未启动任何用户 VM、未操作微信。
- 当前：314 methods / 340 md / 249 injectable / 65 root；catalog 126（canonical 69 / legacy 245；E2 11 / E1 58）；manifest 517；eval 135/117；hash `cccdbc38c075602945986774e80fdb282102b7e791adabc75ba0ce237a0c57cb`。
