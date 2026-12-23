# 转化知识复核报告（2026-12-22）

目标：在 Rev 盲测前，先对刚完成的 **crypto/misc 转化卡**与 root 深度材料逐项复核，确认是否有知识遗漏、链接错误或覆盖缺口，并修复发现的问题。复核对象：`ctf-crypto` 18 个 root 技术文件 + `ctf-misc` 13 个 root 技术文件（不含 `quick-reference`/`historical`）与 12 张新 injectable 卡（7 crypto + 5 misc），以及相关 SKILL 路由。

## 1. 复核方法

1. **文件映射**：逐个 root 文件确认已有新卡/既有 injectable 卡覆盖（RSA、ECC、格/PQ、PRNG/流、分组/哈希、古典/DH/异域、ZKP；编码、jail、游戏/VM、DNS/Linux、RF/工具）。
2. **目录级 diff**：提取 root 文件的 Table of Contents/小节标题，与 12 张新卡正文逐项对照；重点找“root 有、注入卡完全没有提到”的攻击家族/条件。
3. **链接检查**：检查新卡、SKILL、docs 内部相对链接与目标存在性。
4. **检索回归**：对 12 个主题查询与既有 crypto/misc/traffic lookalike 做 top-1 验证；重跑 cdistill eval（36 正例/34 负例）与完整测试。
5. **边界分类**：区分“真正遗漏应补卡”“有意保留在 root 的完整代码模板/速查索引”“其他 skill 的 root（Web legacy/ghidra vendor）”。

## 2. 发现的问题与修复

### 2.1 链接错误（1 处）

- `ctf-crypto/references/zkp-and-solvers.md` 指向 misc 卡的相对链接写成 `../ctf-misc/...`；从 `ctf-crypto/references/` 应为 `../../ctf-misc/references/games-vms-constraints.md`。**已修复**，复查新卡/SKILL 链接 0 broken。

### 2.2 知识遗漏（核心家族都在，但专项配方缺失）

初步卡片覆盖了每个领域的主干方法，但 root 中包含大量**高价值专项配方**，新卡只有总论，未列出这些分支；若只看注入卡会漏掉“该往哪个方向展开”。复核后给 12 张卡都追加了**「专项索引（补遗）」**，明确列出仍保留在 root 的专项与触发条件（不复制代码/WP/题名）：

| 卡片 | 复核发现的主要遗漏（已补索引） |
|---|---|
| `rsa-attacks` | Bleichenbacher/Manger/OAEP timing、RSA-CRT 故障、`dp/dq/qinv`、Pollard p-1/Fermat/多素数/结构化素数、Håstad 线性 padding、Franklin-Reiter、共享素数批量 GCD、`p=q` 校验绕过、`gcd(e,φ)` CRT、基表示弱密钥、同态 oracle/签名伪造 |
| `ecc-and-isogeny` | Smart/MOV/配对、twist/cofactor、GLV/CM、ECC fault、Ed25519 torsion、DSA/ECDSA/Ed25519 nonce/有限 k/MD5-k、共享素数 GCD、奇异曲线、clock group DLP、SIDH/Castryck-Decru/高度-LCA |
| `lattice-lwe-pq` | Merkle-Hellman/背包/子集和、HSSP/AHSSP、近似 GCD、Coppersmith close keys/结构化素数、clock group、四元数 RSA、GF(2)[x] CRT/Hensel；Ring/Module-LWE flatten、NTRU/Falcon/ML-DSA、FROST/MAYO 类故障 |
| `prng-lfsr-stream` | PCG/xoroshiro/xoshiro/V8 xorshift128+、GF(2) 矩阵、middle-square、BBS、logistic/混沌、Rule 86 CA；MT 种子子集和/约束传播/浮点；Java LCG MITM/向后；LFSR 自相关/零化子/bit-fold；RC4 偏差/RC4A/VMPC/Spritz；Trivium/Grain/Mickey/cube；时间种子/NTP/UUID/randcrack DSA |
| `block-modes-and-hash` | Bleichenbacher/Manger/Rabin LSB、ECB byte-at-a-time/cut-and-paste/图像、CBC IV 伪造/截断/已知明文/Unicode oracle、CBC-MAC vs OFB-MAC、HMAC-CRC 线性、SHA-256 XOR basis、SHA-1 chosen-prefix/PDF、MD5 多碰撞、GHASH、Blum-Goldwasser、哈希时间反转/周期、OFB 可逆 RNG、弱 KDF hash-XOR、PBKDF2 预哈希、SPN/S 盒/square/零化 oracle、ChaCha ARX 故障、partitioning oracle、Trivium/Grain cube |
| `classic-dh-exotic` | book/homophonic/grid/图像 Caesar/3D Vigenère/Nihilist/旗语/nibble、文件头 XOR 已知明文、确定性 OTP；DH static/ephemeral/Logjam；ElGamal matrices/Jordan、OSS、Cayley-Purser、BIP39、Asmuth-Bloom、Rabin 四根、Vandermonde、Hamming/交织、universal re-encryption、FPE Feistel、icosahedral、Goldwasser-Micali、ForkAES、故障 ChaCha、热带半环 residuation、Paillier size bypass |
| `zkp-and-solvers` | Groth16 `delta==gamma`、proof replay/nullifier、DV-SNARG verifier oracle、KZG pairing oracle、FROST 阈值、MAYO 故障、garbled AES metadata、Shamir reused coefficients、密码端点竞态 |
| `encodings-media` | URL/ROT/Caesar、多阶段 URL、UTF-9/TOPKEK/base65536、QR 结构/finder/纠错/分块重组/hex sudoku/nonogram、DTMF/音符/像素/二进制网格/MaxiCode、Whitespace/自定义 Brainfuck/esolang、Ruby unpack 旧 CVE |
| `python-bash-jails` | pyjail quine/上下文、name mangling、decorator escape、`__loader__`、walrus/octal/magic comment、`dir()` 绕过、Mastermind oracle、magic file ReDoS、环境变量 RCE、多阶段类属性持久化；bash `$'\...'`、rbash 变量 `LD_PRELOAD`、`/dev/tcp`、echo-only、closed stdout `\r`、受限 vim/rvim |
| `games-vms-constraints` | Roblox place、PyInstaller/marshal/opcode、Z3/YARA/类型系统/SAT、K8s RBAC、Docker/BuildKit 逃逸、memfd_create、seccomp 高位 fd、自定义汇编/Lua/Ruby/vim/C emoji+ROP、100 prisoners/nonogram/15-puzzle/Levenshtein/BFS 迷宫/CAPTCHA、多阶段 HMAC、ROM 切换、XSLT/JS 比较 DSL、盲 SQLi timeout、矩阵/Tribonacci/OEIS、bytebeat/Piet |
| `dns-linux-privesc` | DNS TCP Fast Open SYN-payload 注入；Linux 服务专项：PostgreSQL `COPY TO PROGRAM`/备份凭据、NFS、SSH socket/agent、Squid、Zabbix、PaperCut、WinSSHTerm、sudo `file -m`、polkit（CVE-2018-19788 类）、sudo glob+symlink、TOCTOU、cron/SUID |
| `rf-sdr-and-tooling` | RF 格式/符号率（cyclostationary）、PLL/Gardner、QAM 旋转、成帧/CRC/解扰；CyberChef recipe/XOR toggleString；CTFd 全流程（计分板/hints/通知/用户团队/Python 客户端/故障排查） |

> 修复方式：卡片保持“注入层可读的条件/路径/验证”定位，在每张卡增加简短“专项索引”，指向 root 完整模板（按需读）；不把 root 的长代码/题名/WP 全量搬入卡。**没有删除或删减 root 内容**，是“增量补遗”。

### 2.3 仍有意保留在 root 的内容（非遗漏）

- `ctf-crypto/quick-reference.md`、`ctf-misc/quick-reference.md`：速查/索引，保留 root（与 Web 的 `quick-reference` 一致）。
- root 深度模板（RSA/ECC/格/PRNG/分组/古典/异域/ZKP；编码/jail/games/DNS/Linux/RF 等）：含完整代码、命令与推导；新卡只保留方法条件/路径与专项索引，细节按需读。
- `ctf-crypto/historical.md` 是 case library，不在 method 转化范围。
- `ctf-web` 22 张 legacy：此前 B1–B4/Wave A–C 已覆盖经典主题；保留 deep source/tools/index。
- `ghidra-core` 10 张 engine/vendor 文档：工具实现/运维，保留 root 按需读。

### 2.4 其它 skill 复核

- `traffic-analysis`：6/6 injectable、0 root；覆盖 pcap 分诊/重组/隧道/USB/WiFi-TLS；**无转化遗漏**，深度偏薄属后续扩展。
- `ctf-attack-chain` 6/0、`android-re` 4/0、`re-*`、`ghidra-static`、`pwn-exploit`、`vuln-audit`、`analysis-*` 均 0 root；无待转化技术卡。
- `ctf-forensics` 为外部/profile skill，不在本仓库；pcap 由 `traffic-analysis` 负责。

## 3. 复核后结果与验证

- 新增补遗后：12 张新卡 **61,569 B（约 60.1 KB）**；全库 **301 methods / 327 md / 236 injectable / 65 root**（含转化后 Rev 盲测新增的 2 张 license 复盘卡）；`ctf-crypto` 16 injectable（79.4 KB）+19 root（570.4 KB）；`ctf-misc` 11 injectable（49.5 KB）+14 root（248.1 KB）；canonical 32 / legacy 269；catalog 89；manifest 484。
- 链接：新卡与 crypto/misc SKILL 0 broken；docs 相对链接检查通过。
- 检索：12 个主题查询 top-1 全部命中；既有 `rsa-known-bits-fault`、`traffic tunnels`、Web lookalikes 等未误路由。
- `tests/method-library.mjs`、`tests/knowledge-library.mjs`、`tests/run.py`（24 组）、`ctf-preset.py`（5 项）通过；cdistill lint 0 errors；build plan 空；Web eval 36/36 正例、0/34 负例误报。
- 最终 `catalog_hash`：`5287e9d10b1824bbcd59198d19e7e12ea56bcc07ab560f58e795a3403e9ed456`。

## 4. 结论

- **结论**：转化后的知识主干完整，但复核确实发现**专项配方只留在 root、注入卡未提示**的风险；已通过 12 张卡的“专项索引”补齐，并修复 1 处相对链接错误。所有技术主题都有可注入入口；需要完整代码/推导时按索引回 root 深度材料。未发现整类攻击完全缺失；剩余 root 均为有意保留的深度模板/速查/vendor 文档。
- **下一步**：进入 Rev 实测（2026 强网杯 3 道 Reverse，可见解题会话，不使用 WP/flags）。
