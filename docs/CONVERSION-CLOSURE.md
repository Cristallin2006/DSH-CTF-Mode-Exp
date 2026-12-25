# 转化收尾报告（2026-12-22）

目标：把 root 旧卡中仍有独立技术主题、但尚未有 injectable 方法卡的领域收尾——本轮补齐 **ctf-crypto** 与 **ctf-misc**；同时核查 **traffic-analysis**、ctf-attack-chain、android-re、re-*、analysis-* 等其它 skill 的转化状态。**转化后知识复核与补遗见 [CONVERSION-REVIEW.md](CONVERSION-REVIEW.md)**。

## 1. 全 skill 转化状态

| Skill | injectable | root | 状态 |
|---|---:|---:|---|
| `pwn-exploit` | 66 | 0 | 已全 injectable（17 原卡 + 49 新增/WP） |
| `ctf-web` | 54 | 22 | 经典 root 主题已由 B1–B4（16 张）+ Wave A/B/C（16 张）+ GCTF 2025 Web 复盘（7 张）覆盖；剩余 root 为 legacy 深度来源/工具索引（见 §3） |
| `ctf-crypto` | **16** | 19 | **本轮补齐 7 张**（RSA/ECC/格-PQ/PRNG-流/分组-哈希/古典-DH-异域/ZKP-求解）；root 保留为深度模板/quick-reference |
| `ctf-misc` | **11** | 14 | **本轮补齐 5 张**（编码媒体/语言沙箱/游戏 VM 约束/DNS-Linux/RF-工具）；root 保留为深度模板/quick-reference |
| `ghidra-static` | 20 | 0 | 已全 injectable |
| `re-dynamic` | 16 | 0 | 已全 injectable |
| `re-triage` | 13 | 0 | 已全 injectable |
| `ghidra-core` | 8 | 10 | injectable 为方法/接口；10 张 root 为 **ghidra-rpc 引擎/vendor 文档**（非技术卡，按需读） |
| `re-unpack` | 2 | 0 | 已全 injectable |
| `android-re` | 4 | 0 | 已全 injectable（4 张/15.8 KB，深度可后续扩） |
| `traffic-analysis` | 6 | 0 | **已全 injectable**（pcap-triage/protocol-reversing/tunnels/usb-hid/wifi-tls/tools）；无 root 待转化，深度偏薄见 §4 |
| `ctf-attack-chain` | 6 | 0 | 已全 injectable |
| `vuln-audit` | 3 | 0 | 已全 injectable |
| `analysis-orchestration` | 8 | 0 | 已全 injectable |
| `analysis-memory` | 4 | 0 | 已全 injectable |
| `analysis-session` | 4 | 0 | 已全 injectable |
| `ctf-supervisor` | 0 | 0 | 入口/路由类，无方法卡 |
| `ctf-mode` | 0 | 0 | 入口/路由类，无方法卡 |
| **合计** | **236** | **65** | 301 methods / 327 md（含后续 license 复盘 +2 卡） |

> `ctf-forensics` 不在本仓库内，是 profile/全局可用 skill；其磁盘/内存/时间线取证不在本轮 CTF skill 转化范围；本仓库的 pcap 取证由 `traffic-analysis` 承担。

## 2. 本轮新增卡片与 root 映射

### ctf-crypto（7 张，约 36.9 KB）

| 新 injectable 卡 | 覆盖 root 主题 | 关键方法 |
|---|---|---|
| `references/rsa-attacks.md` | `rsa-attacks.md`、`rsa-attacks-2.md` | 小指数/共模/Wiener/Boneh-Durfee/Coppersmith/部分信息/非互素/参数/同态/批量 GCD |
| `references/ecc-and-isogeny.md` | `ecc-attacks.md`、`advanced-math.md` 部分 | 小阶/无效曲线/异常曲线/Pohlig-Hellman/ECDSA nonce/ECDH 校验/同源识别 |
| `references/lattice-lwe-pq.md` | `lattice-and-lwe.md`、`post-quantum.md` | LLL/BKZ、HNP/截断 LCG、LWE embedding、Coppersmith、ML-KEM/Falcon/estimator |
| `references/prng-lfsr-stream.md` | `prng.md`、`prng-attacks.md`、`stream-ciphers.md` | MT19937/LCG/LFSR-BM/相关攻击/流密码/OTP 重用 |
| `references/block-modes-and-hash.md` | `modern-ciphers.md` ~ `modern-ciphers-4.md` | ECB/CBC/CTR/OFB/CFB、padding oracle/GCM/ChaCha nonce 重用、长度扩展/碰撞/CRC/SPN |
| `references/classic-dh-exotic.md` | `classic-ciphers.md`、`dh-attacks.md`、`exotic-crypto*.md` | 古典/OTP/XOR、DH 小群/p-1 平滑/Lim-Lee、辫子群/BB84/Paillier/热带半环等 |
| `references/zkp-and-solvers.md` | `zkp-and-advanced.md`、`advanced-math.md` Z3 部分 | ZKP/Shamir/混淆电路/3-coloring、Z3/SMT 约束工程 |

### ctf-misc（5 张，约 23.3 KB）

| 新 injectable 卡 | 覆盖 root 主题 | 关键方法 |
|---|---|---|
| `references/encodings-media.md` | `encodings.md`、`encodings-advanced.md` | Base/IE754/UTF-16/BCD/Gray、HDL/RTF/SMS PDU/QR/媒体/多层 |
| `references/python-bash-jails.md` | `pyjails.md`、`bashjails.md` | pyjail 对象/字符串/Unicode/AST/audit/oracle；bash 受限字符/展开/HISTFILE |
| `references/games-vms-constraints.md` | `games-and-vms*.md` | 游戏状态/WASM patch/字节码/De Bruijn/Brainfuck/Z3/Nim/递推/VM/ROM |
| `references/dns-linux-privesc.md` | `dns.md`、`linux-privesc.md` | ECS/NSEC/IXFR/rebinding/tunnel（pcap 交 traffic-analysis）；sudo 通配/monit/Apache/服务/配置 |
| `references/rf-sdr-and-tooling.md` | `rf-sdr.md`、`cyberchef-cheatsheet.md`、`ctfd-navigation.md` | IQ/QAM/PLL/成帧；CyberChef CLI；CTFd API/token/CSRF |

- 新卡均为可注入 `references/*.md`；不保留题名/WP/flag/地址；本卡为 legacy 材料原创浓缩，未在单题会话中逐项复现（E1/legacy，非 E2）。
- `quick-reference.md`（crypto/misc 各 1 张）保留 root，作为速查/索引；与 Web 的 `quick-reference`/`pat-reference` 处理一致。
- root 深度模板继续可按需读；新卡提供注入层的条件/路径/验证/边界，不替代完整代码模板。

## 3. 剩余 root 的处置（65 张，均为有意保留）

| 来源 | 数量 | 处置 | 理由 |
|---|---:|---|---|
| `ctf-web` legacy | 22 | 保留 root（非注入），经典主题已由 16 张 B1–B4 + 16 张 Wave A/B/C 覆盖；`python-requests`/`quick-reference`/`pat-reference` 工具索引 | Web 转化 pass 已确认；root 作深度案例/来源/索引；不再重复注入同内容 |
| `ctf-crypto` legacy | 19 | 保留 root 深度模板；7 张新卡覆盖全部攻击类别；`quick-reference` 速查 | 详细代码/模式体量大（570 KB），注入层用浓缩卡；root 按需读 |
| `ctf-misc` legacy | 14 | 保留 root 深度模板；5 张新卡覆盖全部主题；`quick-reference` 速查 | 详细配方体量大（248 KB）；同上 |
| `ghidra-core` engine/vendor | 10 | 保留 root（ghidra-rpc README/docs/flows/install/internals/quickstart/troubleshooting/VENDOR） | 工具实现/运维文档，不是逆向方法卡；按需读；不进入 `skill_plan` |

**结论**：所有**技术方法主题**现在都有可注入方法卡（**236 injectable / 301 methods**，含 2 张 license 失败复盘卡）；剩余 65 root 是“legacy 深度来源/速查索引/vendor 引擎文档”，不是未转化的技术空白。若未来要求“method root 归零”，可把 Web legacy 迁为 case library、crypto/misc 模板移到 docs、ghidra vendor 文档移出 skill；当前不建议，以免丢失深度细节/破坏索引。

## 4. 关于流量分析等其它 skill

- **`traffic-analysis` 已经转化完成**：6 张全部在 `skills/traffic-analysis/references/*.md`（injectable），root 0；接入了 `SKILL.md` 决策表并提供 9 个 pcap 脚本（`scripts/`）。
- 覆盖：pcap 分诊/修复/文件提取/凭据、协议重组与未知协议+二进制互证、隧道/隐信道（DNS/ICMP/TCP flags/时序）、USB HID/蓝牙、WPA/TLS/SMB3 解密、工具入口。
- **但深度确实偏薄**：6 张合计约 22 KB，相比 Web 47 张/336 KB、Pwn 66 张/716 KB，流量分析仅够常见 pcap 题；对高难流量题（TLS 1.3/QUIC、加密 C2/多阶段隧道、内存/磁盘取证联动、大流量统计/时序、工业协议等）仍需后续**扩展**（不是 root 转化问题）。
- `ctf-attack-chain`（6/0）、`android-re`（4/0）、`re-*`（0 root）、`analysis-*`（0 root）均已全 injectable；`ctf-web`/`ctf-crypto`/`ctf-misc` 的 root 见 §3。
- 下一步建议：① 对 `traffic-analysis` 做高难题/专项补卡（如 TLS1.3/QUIC、加密隧道、工业/工控协议、取证联动）；② Web/Rev 的盲测验证（E1→E2）；③ 不再做“为归零 root”的机械转化。

## 5. 验证与计数

- 2026-12-25 KDF 复盘 + 并发优化后：**315 methods / 341 md / 250 injectable / 65 root**；catalog **127**（canonical 70 / legacy 245；E2 12 / E1 58）；manifest **518**；eval **136 正 / 118 负（118 唯一 expect，0 FP）**；新增 `ctf-web/references/signed-cookie-kdf-recovery.md`（9,813 B；E2/本地离线/version-bound；无题名/WP/flag/key/地址）与 [复盘](SIGNED-COOKIE-KDF-POSTMORTEM-2026-12-25.md)；`ctf-web/SKILL`、`ctf-supervisor` 规则 26/27 + 反模式、4 张既有 Web 卡边界、`tests/signed-cookie-kdf.mjs` + `tests/run.py`（27 组）；移除全局跨任务 Solver 并发上限（保留每 run `max_parallel` 与 supervised 单主约束）；hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；E2 仅离线复算，完整远程链/平台未验证；root 不转、无平台验收。
- 全库（GCTF 2025 Web 复盘后，2026-12-23）：**308 methods / 334 md / 243 injectable / 65 root**；canonical 32 / legacy 276；catalog 89；manifest 492；`method-index` hash `48a0bdaf09f87a4e6d2dd7c4df8d0a46cea22b4e629e1da1399117d4188ac459`。此前转化收尾时点为 301/327/236/65、manifest 484、hash `5287e9d...`。
- 新卡：12 张、61,569 B（约 60.1 KB）；`ctf-crypto` 16 injectable（79.4 KB）+ 19 root（570.4 KB）；`ctf-misc` 11 injectable（49.5 KB）+ 14 root（248.1 KB）。
- Skill 优化设计/clean-room 审计自动化后（2026-12-25）：**314 methods / 340 md / 249 injectable / 65 root**；catalog **126**（canonical 69 / legacy 245；E2 11 / E1 58）；manifest **517**（+ `tools/cleanroom_audit.py`）；eval **135 正 / 117 负（117 唯一 expect，0 FP）**；新增 `tools/cleanroom_audit.py`（self-test 10 fixtures；第五轮 Solver 275/lead 305（131 policy 跳过）0 违规、815 文件/0 symlink、附件 hash 未变；第三轮命中 197 条旧路径含 1 条旧 triage 目录枚举）、`tests/cleanroom-audit.mjs` + `tests/run.py`（26 组）；`ctf-supervisor` 规则 25 + 反模式、`ctf-mode`、`ue-native-vm-input-generator` §9、`ue-game-route-decoy` §8；设计文档 [SKILL-OPTIMIZATION-DESIGN-2026-12-25.md](SKILL-OPTIMIZATION-DESIGN-2026-12-25.md)；E2/E3/L1/泛化边界不变；hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`。
- 第五轮 clean-room 独立复测后（2026-12-25）：**314 methods / 340 md / 249 injectable / 65 root**；catalog **126**（canonical 69 / legacy 245；E2 11 / E1 58）；manifest 516；eval **133 正 / 116 负（117 唯一 expect，0 FP）**；`ue-native-vm-input-generator` 增加 clean-room 验证（仍 E2 本地/版本绑定；无平台）；第五轮约 53 分钟无 WP/旧产物独立解出（L1–L5、3941 输入、native+WASM FNV/flag；全 0/全 1 负对照）；审计 0 禁止访问、附件未改；hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；详见 [RUN-POSTMORTEM-UE5-NATIVE-VM-2026-12-25.md](RUN-POSTMORTEM-UE5-NATIVE-VM-2026-12-25.md) §8。
- 第四轮学习性/重建本地验证后（2026-12-25）：**314 methods / 340 md / 249 injectable / 65 root**；catalog **126**（canonical 69 / legacy 245；E2 11 / E1 58）；manifest 516；eval **133 正 / 116 负（117 唯一 expect，0 FP）**；`ue-native-vm-input-generator` E1→**E2**（verified-local/version-bound，学习性/重建本地验证；非 clean-room）；约 15 分钟解出（p.bin→WASM→493 块表/3941 输入→FNV→flag）；公开/私有 postmortem 已补；clean-room 第五轮另记；hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`。
- 第三轮 UE native VM 复盘/输入生成器卡后（2026-12-25）：**314 methods / 340 md / 249 injectable / 65 root**；catalog **126**（canonical 69 / legacy 245；E2 10 / E1 59）；manifest 516；eval **133 正 / 116 负（117 唯一 expect，0 FP）**；新增 `re-triage/ue-native-vm-input-generator`（E1/公开复盘+postmortem，L1–L5/完成门槛≠最终校验/块表-后继-seed-可逆变换/20–30 分钟 L5 闸门）；`ctf-supervisor` 规则 24、`ctf-mode` 输入生成器分层；`method-index` hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；第三轮无 flag、按用户截止停损；第四轮测试暂缓；详见 [RUN-POSTMORTEM-UE5-NATIVE-VM-2026-12-25.md](RUN-POSTMORTEM-UE5-NATIVE-VM-2026-12-25.md)。
- 路线诱饵/UE 路线卡后（2026-12-24）：**313 methods / 339 md / 248 injectable / 65 root**；catalog **125**（canonical 68 / legacy 245；E2 10 / E1 58）；manifest 515；eval **131 正 / 114 负（116 唯一 expect，0 FP）**；新增 `re-triage/ue-game-route-decoy`（E1/公开复盘+postmortem）；`ctf-supervisor`/`ctf-mode` 增加路线级诱饵与基础设施成果闸门；`method-index` hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；详见 [GAME-RE-PWN-DEEPENING-PLAN-2026-12-24.md](GAME-RE-PWN-DEEPENING-PLAN-2026-12-24.md) §11。
- 游戏 RE/Pwn 深化 Phase A 后（2026-12-24）：方法/root 数不变（312/338/247/65）；catalog 124（canonical 67 / legacy 245；E2 10 / E1 57）；manifest 514；eval **129 正 / 112 负（115 唯一 expect，0 FP）**；NES/Unity runtime/Unity scene/game-pwn 扩写并 canonical（E1）；8 张 Pwn 卡 canonical（heap-fsop/qemu-device/browser-pwn/blind-oracle/tls-callback-psk/leak-finding/two-stage-service/game-pwn）；5 张超大 Pwn 卡延后拆分；`method-index` hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；详见 [GAME-RE-PWN-DEEPENING-PLAN-2026-12-24.md](GAME-RE-PWN-DEEPENING-PLAN-2026-12-24.md)。
- 领域广度/卡片治理 Step 5 后（2026-12-24）：方法/root 数不变（312/338/247/65）；catalog 113（E2 9 / E1 47）、manifest 508、eval 125/107 不变；2 张 125B 入口卡扩写（ghidra-core）；5 张卡补边界；8 张 >20KB 大卡入白名单+CI 守卫；Forensics/Traffic/Android 验证记录与 Pwn multiarch/Rev puzzlepuzzle go/no-go；`method-index` hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；详见 [STEP5-BREADTH-GOVERNANCE-2026-12-24.md](STEP5-BREADTH-GOVERNANCE-2026-12-24.md)。
- 机制验证 Step 4 后（2026-12-24）：方法/root 数不变（312/338/247/65）；catalog 113（canonical 56 / legacy 256；带证据字段 56：**E2 9 / E1 47**）；manifest 508；eval 125/107 不变；`xssi-error-prototype-file`、`charset-response-xss`、`java-custom-readobject-gadget` E1→E2；`client-side-scf-salt-race` 仍 E1（SCF 真实不可达、Chrome 153 mock 传输可行、完整复现暂缓）；`method-index` hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；详见 [MECHANISM-VALIDATION-2026-12-24.md](MECHANISM-VALIDATION-2026-12-24.md)。
- 非 Web 域级评测 Step 3 后（2026-12-24）：方法/root 数不变（**312 methods / 338 md / 247 injectable / 65 root**）；catalog 113、canonical 56 / legacy 256、manifest 508 不变；正式 eval 60/47→**125 正例 / 107 负例**（0 FP；覆盖 111 张卡：Web 48 + 非 Web 63；新增 Pwn/Rev/Crypto/Misc/Traffic/Android/Attack-chain 域级正负例 65/60）；新增 aliases 修正 GC/FSOP/OLLVM/UPX/Android Manifest/format-string/kernel 的检索稀疏；`method-index` hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；详见 [NONWEB-EVAL-2026-12-24.md](NONWEB-EVAL-2026-12-24.md)。
- 知识库/评测对齐 Step 2 后（2026-12-24）：方法/root 数不变（**312 methods / 338 md / 247 injectable / 65 root**）；canonical 32→**56**、legacy 280→**256**、catalog 89→**113**（56 条带 evidence/scope/verification/review/status）；manifest 496→**508**（补齐 12 张 QWB/迁移卡路径）；eval 36/34→**60 正例 / 47 负例**（覆盖 56 张卡，Web 48 张）；`method-index` hash `c31a267a83f463a2fdbb419a5a52dc430afdd11e4fc5e10a2aa0ab4616914cc6`；cdistill adapter 增加证据字段投影（commit `2d93db5`）。详见 [COVERAGE-GAP-REMEDIATION-PLAN-2026-12-24.md](COVERAGE-GAP-REMEDIATION-PLAN-2026-12-24.md)。
- 高难会话蒸馏 Step 1 后（2026-12-24）：**312 methods / 338 md / 247 injectable / 65 root**；canonical 32 / legacy 280；catalog 89；manifest 496；`method-index` hash `d62ae3133cbf70ae84d2b81686daf3510359b132fd279b6ae958476418f95d5c`；新增 Pwn/Rev 3 卡（webz/cgb/Asteroids 本地 run 蒸馏，26,318 B）；详见 [COVERAGE-GAP-REMEDIATION-PLAN-2026-12-24.md](COVERAGE-GAP-REMEDIATION-PLAN-2026-12-24.md)。
- QWB 2026 Web WP 二次审计后（2026-12-24）：**309 methods / 335 md / 244 injectable / 65 root**；canonical 32 / legacy 277；catalog 89；manifest 493；`method-index` hash `310e577fff6048831d33858bda5e0c1c5428cf9dc421cc9691951c01788f2ff2`；新增跨题诱饵/真值卡 1 张（15,423 B），既有 10 张 Web 卡补 QWB 绕过/诱饵具体形态；详见 [WEB-QWB2026-WP-ANALYSIS.md](WEB-QWB2026-WP-ANALYSIS.md)。
- GCTF 2025 Web 复盘新增 7 张（48,436 B）+ 隔离脚本：`ctf-web` 54 injectable（385.4 KB）+ 22 root（440.3 KB）；JS Safe 6 解出并有 Chrome canonical 验证；MYTHOS 暂停待隔离重跑；详见 [WEB-VALIDATION-GCTF2025.md](WEB-VALIDATION-GCTF2025.md)。
- 私有 eval：36 positive / 34 negative，0 误报（Web 评测集未被 crypto/misc 新卡干扰）。
- `tests/method-library.mjs`、`tests/knowledge-library.mjs`、`tests/run.py`（24 组）、`tests/ctf-preset.py`（5 项）、`tests/web-lab-sandbox.py`（2 项）通过；`cdistill lint` 0 errors；build plan 为空；Web eval 36 正例/34 负例、0 误报。
- 证据等级：新卡为 legacy 材料浓缩（E1）；GCTF 2025 复盘中 JS Safe 有真实 Chrome canonical 验证、MYTHOS 链与 WP 对照但暂停未取本地 flag；E2 仍是后续主线。
