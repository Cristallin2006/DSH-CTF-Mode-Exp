# 非 Web 域级检索评测（2026-12-24 Step 3）

依据 [COVERAGE-GAP-REMEDIATION-PLAN-2026-12-24.md](COVERAGE-GAP-REMEDIATION-PLAN-2026-12-24.md) Step 3：为 Pwn / Rev / Crypto / Misc / Traffic / Android / Attack-chain 建域级正例与 confusable negative，把正式 eval 从“Web + 少量第一批卡”扩展为多域约束。评测文件为私有 `capability-sources/web/evals.yaml`，经 `cdistill eval` 执行；目标仓库 `tests/method-library.mjs` 同步加域级检索守卫，随 CI 运行。

## 1. 结果摘要

- 新增 **65 条正例 + 60 条负例**（按最终保留计：Pwn 12/10、Rev 12/10、Crypto 12/10、Misc 11/9、Traffic 6/7、Android 6/7、Attack-chain 6/7）。
- 正式 eval 总计：**125 正例 / 107 负例**；`positive_hits=125/125`（全部 top-1 命中）、`negative_false_positives=0`；`cdistill eval` 通过。
- 覆盖 **111 张不同卡**（Web 48；Pwn 14；Rev 12（Ghidra-static 1 + re-dynamic 5 + re-triage 6）；Crypto 12；Misc 10；Traffic 5；Android 4；Attack-chain 6）。新增域级集合覆盖 61 张卡（部分与第一批重叠）。
- 原有 60/47 eval 无回归；旧 Web 48 卡覆盖不变。
- 未修改卡片正文/计数；仅修正检索 aliases 并重建方法库（312 methods / 338 md / 247 injectable / 65 root；catalog 113；manifest 508）。

## 2. 域级设计与覆盖

| 域 | 新增正/负 | 覆盖卡（新增正例） | 负例重点（forbid） | 备注 |
|---|---:|---|---|---|
| Pwn | 12 / 10 | Windows WDM IOCTL、DF 页缓存、QEMU PCI、browser-pwn、GC 托管运行时、format-shell-quote、constrained-polyglot、blind-oracle、RISC-V Keystone、two-pass parser、TLS PSK、heap-FSOP | 泛 Linux KPTI ROP vs DF stack；Windows 用户态 vs kernel driver；tcache vs FSOP；kernel CVE vs QEMU；KVM ioctl vs guest receipts；format-string vs format-shell；Web XSS vs browser-pwn；Z3 游戏 vs constrained；Web URL parse vs two-pass；JIT vs GC | 覆盖 exploit/kernel/Windows/QEMU/VM/协议/堆/浏览器/特殊原语 |
| Rev | 12 / 10 | firmware OTA、trap-trace、unicorn-sigtrap、whitebox-VM、Game Boy/SM83、state-derived flag、NES、Unity、OLLVM、pyc、.NET IL、ELF loader slack | Android vs firmware；RSA 格 vs firmware；WPA/TLS vs state-derived；Windows 内核 vs firmware；Java readObject vs .NET IL；Android smali vs Game Boy；pcap vs trap-trace；VMProtect vs trap-trace；TLS PSK vs traffic wifi-TLS；ECDSA vs whitebox | 保留 UPX/unpack 作为边界（不占 Rev 正例名额；其检索由 aliases 修正） |
| Crypto | 12 / 10 | RSA、ECC/同源、格/LWE、PRNG/LFSR、块/哈希、古典/DH、ZKP、Falcon 含噪树、双阶段被控分组 MITM、环 LWE、RSA 部分因子故障、CRC oracle | Web JWT/RSA confusion；游戏 seed AES vs PRNG；白盒 VM vs block；编码/BCD vs classic；DNS 隧道 vs PRNG；Web3 vs ZKP；固件 vs block；DNS rebinding vs classic；JWT RSA vs rsa-attacks；format/shell vs CRC | 覆盖 16 张 crypto 卡中的 12 张 |
| Misc | 11 / 9 | Python/Bash jail、WASM 游戏/VM、编码/媒体、RF/SDR、多帧时序隐写、白盒模型、权重/PRNG 置换、kiosk TOTP、DNS/Linux 提权、RDP 凭据链 | RSA/格 vs misc；pcap USB vs games/encodings；Web localStorage XSS vs games；Java readObject vs jail；NES 状态 vs games；TLS PSK vs blackbox；pcap 隧道 vs time-correlation；固件 vs games | 覆盖 11 张 misc injectable 中的 10 张 |
| Traffic | 6 / 7 | pcap 分诊、未知协议+二进制互证、隧道/隐信道、USB HID/蓝牙、WPA/TLS/SMB3 解密 | TLS PSK vs wifi-TLS；RSA vs wifi-TLS；WebSocket vs tunnels；USB 固件逆向 vs usb-hid；DNS/Linux 提权 vs tunnels；Base64/编码 vs pcap；Java readObject vs tunnels | pcap-triage 以两条正面查询覆盖；隧道与隐信道对抗 |
| Android | 6 / 7 | APK 分诊、Dalvik/smali、DEX 静态索引、Android 工具入口 | iOS/Mach-O、Flutter/Dart AOT、Web readObject、Linux 内核 UAF、USB HID、Unity Mono、ARM64 .so | 仅 4 张 injectable，正例以多条查询覆盖同一卡；iOS/Flutter/ARM64 native 是无专卡边界 |
| Attack-chain | 6 / 7 | recon-target、credential-access、foothold-shells、lateral-movement、linux-privesc、flag-collection | Web SQLi/IDOR、内核 UAF、pcap 隧道、内存时间线、假旗/诱饵、浏览器 XSS | 负例验证不会把 Web/pwn/traffic/decoy 误吸到攻击链卡 |

## 3. 失败归因与修复（无 query 特判）

域级候选首轮测试中，以下正例未达 top-1；均为**检索元数据稀疏/近邻词重叠**，不是评测放宽。修复统一在 `tools/build_method_library.py` 的 `ALIASES` 增补/重建，未改评测查询来规避：

| 查询/期望卡 | 首轮 top-1（错卡） | 归因 | 修复 |
|---|---|---|---|
| OCaml 压缩式 GC 字节码 VM 类型混淆 → `gc-managed-runtime` | `jit-sandbox` | GC 卡 tags 有 ocaml/compressed gc，但缺中文“压缩式 GC / 托管运行时”；近邻卡有“类型混淆/字节码” | 增补 `压缩式 gc`、`托管运行时`、`ocaml gc`；重建后 top-1 |
| 堆 FSOP stdout vtable 泄露 → `heap-fsop` | `cpp-binary` | heap-FSOP 旧卡 tags 仅 `heap/file/structure`；缺 FSOP/stdout/vtable 检索词 | 增补 `fsop`、`_io_2_1_stdout_`、`stdout`、`vtable`、`house of apple`、`file structure`、`堆 fsop`；重建后 top-1 |
| OLLVM 控制流平坦化 手工 deflat → `ollvm-deobf` | `exception-control-flow` | 该卡 tags 只有 `ollvm/反混淆专项/工具选型与执行`，无“控制流平坦化/deflat/claripy” | 增补 `ollvm`、`控制流平坦化`、`deflat`、`反混淆`、`claripy`、`deobf`、`混淆`；重建后 top-1 |
| UPX 加壳 脱壳 内存镜像 → `unpack-playbook` | `gameboy-sm83-mame` | 解包卡 tags 只有 `unpack/playbook`；缺 UPX/脱壳/内存镜像/OEP 词 | 增补 `upx`、`加壳`、`脱壳`、`unpack`、`packer`、`内存镜像`、`dump`、`oep`、`解包`；重建后 top-1（最终 Rev 正例保留 12 条，UPX 未列正例） |
| Android Manifest 权限 组件 → `apk-triage` | `kiosk-totp-component-build` | APK 卡 tags 有 `axml/签名/dex`，缺 Manifest/权限/组件/activity 等；误配 kiosk 的“组件加载/权限” | 增补 `android`、`androidmanifest`、`manifest`、`权限`、`组件`、`activity/service/receiver/provider`、`apk/axml/签名/多 dex`；重建后 top-1 |
| 格式化串 GOT 覆写 `__free_hook`（边界改进） | `bigint-serializer-rop` | `format-string` 旧卡 tags 只有 `format/string/exploitation`；缺中文/`GOT`/`__free_hook` | 增补 `format string`、`格式化串`、`fmtstr`、`got 覆写`、`__free_hook`、`printf 漏洞`；重建后 top-1 |
| Linux 内核栈溢出 KPTI ROP commit_creds（边界改进） | `windows-kernel-mitigations` | `kernel/kernel-bypass` 旧卡缺 Linux/KPTI/commit_creds 词；Windows 缓解卡命中 KPTI/ROP | 增补 `linux kernel`、`内核栈溢出`、`commit_creds`、`kpti`、`内核提权`、`kernel rop` 等；重建后 top-1 为 `kernel`/`kernel-bypass` |

修复后所有域级正例 top-1；负例 0 误报；原有 `tests/method-library.mjs` 与新域级守卫全部通过。

## 4. 覆盖边界与未决

- **无仓库级 forensics/DFIR 卡**：如“内存镜像时间线”只能命中 `unpack-playbook`/`traffic-console-credential-chain` 等近邻；这是已知方向缺口（Step 5 评估）。
- **无 iOS/Mach-O/Flutter/Dart/ARM64 native 专卡**：相应负例不会误吸 Android 卡，但 top-1 是通用 `cpp-binary`/`go-binary`/`rust-binary`/`native-jobs`；不代表具备这些领域方法。
- **Android 仅 4 张 injectable**；正例复用多查询，不能据此声称广泛覆盖。
- **Crypto/Misc/Traffic/Android/Attack-chain 多数卡仍 legacy**：评测依赖 method-index 的 inferred tags/summary；仅少数 canonical（第一批）带 sidecar。评测通过只说明当前词法检索在这些样本上未误路由；不等于领域能力/本地解题验证。
- **负例口径**：只断言 forbid 卡不进 top-1（`top_k: 1`），不要求 top-1 是某一特定正卡；部分负例的 top-1 是另一张相关卡（如 kernel ROP 命中 `kernel`/`kernel-bypass`、USB 固件命中 `firmware-keymat-ota`），属合理近邻而非误报。
- **非语义评测**：cdistill 为词法检索；同义改写、新术语、版本化描述可能失效；需要后续真实 run 反馈与 Step 4 机制验证补充。
- 尚未跑本地题验证 Crypto/Misc/Traffic/Android/Attack-chain；不把检索 eval 结果当 E2/平台证据。

## 5. 复现

```sh
cd /root/src/DSH-CTF-Mode-Exp
node --test tests/method-library.mjs tests/knowledge-library.mjs
python3 tests/run.py
cd /root/src/capability-distillation
python3 scripts/cdistill.py lint --config /root/src/capability-sources/web/adapter.yaml --json
python3 scripts/cdistill.py eval --config /root/src/capability-sources/web/adapter.yaml --json
```

当前结果：`lint ok=True`（仅 256 legacy 跳过警告），eval `positive_total=125, positive_hits=125, negative_total=107, negative_false_positives=0, passed=True`；`method-index` hash 见 `README`/`SKILL-WEIGHT`/adapter。

## 6. 下一步

按方案 **Step 4**：机制验证与 E2——Sourceless 预期 CVE/XSSI（Firefox 138 Error prototype + Firefox 139 负对照）、Postviewer/SCF mock 可行性；再 Step 5 做 Traffic/Forensics/Android/Attack-chain 深度、Pwn/Rev 缺口、卡片治理与文档同步。不将本次检索 eval 通过表述为领域能力已具备。
