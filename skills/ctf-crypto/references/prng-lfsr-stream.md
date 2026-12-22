# PRNG、LFSR 与流密码：状态恢复与预测

用于 PRNG/流密码/OTP 题：先识别算法与可观测输出，再按状态恢复/种子/线性关系/重用求预测或密钥。通用密码条件见 [core-contracts.md](core-contracts.md)；XOR/古典编码见 [classic-dh-exotic.md](classic-dh-exotic.md)；格/HNP 见 [lattice-lwe-pq.md](lattice-lwe-pq.md)。

> 说明：由仓库 legacy `ctf-crypto/prng.md`、`prng-attacks.md`、`stream-ciphers.md` 等**原创浓缩**；未在单题会话中逐项复现；不含题名/WP/flag/地址。

## 1. 识别与观测

- **算法指纹**：MT19937、LCG（模数/乘数/增量/截断）、xorshift、Java `Random`/Python `random`/C `rand`、时间种子、LFSR/RC4/Trivium/自研流密码、XOR/OTP；看输出宽度/周期/线性关系/种子来源。
- **可观测**：连续输出、截断/高位/低位、浮点/取模映射、奇偶/比较 oracle、已知明文/密文、nonce/签名、多会话同种子。
- **目标**：恢复状态/种子→预测未来/过去输出、恢复密钥/明文、绕过 token/OTP、flag；先收集足够样本并记录索引/字节序/生成次数。

## 2. 攻击路径

- **MT19937**：624 个 32-bit 输出→untemper/状态恢复；`random.random()` 浮点/部分输出→GF(2) 线性系统/约束（需足够输出）；种子小/时间种子→枚举/时间窗；约束传播/部分观测→SMT/线性代数。
- **LCG**：已知完整输出求参数（差值/gcd/逆元）或直接预测；截断/取模部分输出→格/枚举/Meet-in-the-Middle；向后步进用乘数逆元；Java `nextInt(bound)` 的拒绝/取模细节与状态位；时间/小种子枚举。
- **LFSR/线性流密码**：已知 keystream→Berlekamp-Massey 求最短线性递推/初态；不连续/噪声/多路→相关攻击/格/穷举；已知明文 XOR 得 keystream；注意反馈抽头方向/初态/位序。
- **流密码/自研**：RC4 KSA/PRGA 弱点、Trivium/自研状态机、密钥/nonce 重用；自研先做代数/线性和差分分析，不盲套；二进制实现交逆向。
- **XOR/OTP**：many-time pad（`c1⊕c2=p1⊕p2`，已知/可猜明文、空格/填充、crib-dragging）；重复 key/周期 key；cascade XOR/旋转/弱验证；OTP 重用/确定性 OTP 后端；按 [classic-dh-exotic.md](classic-dh-exotic.md)。
- **签名/nonce 关联**：ECDSA/DSA nonce 复用/偏置→[ecc-and-isogeny.md](ecc-and-isogeny.md)、[lattice-lwe-pq.md](lattice-lwe-pq.md)。

## 3. 工具与验证

- 工具：Python（`untemper`/自写）、z3/SMT、GF(2) 线性代数/sympy、Sage、fpylll、`randcrack`/自写 MT、RC4/LFSR 脚本；按题面环境。
- 验证：用恢复状态预测**未用于拟合**的输出/下一 nonce/后续密文；恢复密钥后解密/签名/目标接受；记录拟合样本数、状态/种子、预测范围、命中/失败。
- 常见失败：输出位数/字节序/生成次数错；MT 浮点映射/缓存取整细节；LCG 截断/拒绝/溢出；LFSR 抽头/初态/位序；把“周期短”当可预测而未恢复状态；样本不足/噪声使 BM/格失败；OTP crib 假设错。
- 边界：真正随机/安全 PRNG/未泄漏状态不可预测；种子/输出/实现细节决定；仅授权目标/oracle 预算；不保留题名/flag/地址。

## 4. 检查清单

- [ ] 已识别 PRNG/流密码/种子/输出映射与样本；记录索引/字节序/调用次数。
- [ ] 已选状态恢复/参数求解/BM/相关/格/重用/XOR 路径并在小例验证。
- [ ] 已用未拟合输出/目标接受验证预测或密钥；记录样本、参数、边界。
- [ ] 未把短周期/弱假设当已恢复状态；工具/实现边界已核对。

### 专项索引（补遗；完整模板保留在 root，按需展开）

- **PRNG 家族**：MT19937（种子子集和/约束传播/浮点 GF(2) 矩阵/时间种子）、LCG（参数恢复、截断、Java `nextInt` 部分模 MITM、向后步进）、GF(2) 矩阵 PRNG、middle-square、PCG、xoroshiro/xoshiro、V8 xorshift128+、BBS、logistic/混沌映射、CA（如 Rule 86）。
- **LFSR/流密码**：Berlekamp-Massey、相关/过滤函数/线性零化子、Galois/Fibonacci 抽头恢复与自相关、bit-fold/ASCII parity；RC4（第二字节偏差、RC4A/VMPC/Spritz）、Trivium/Grain/Mickey 的 reduced-round Z3/cube、Fibonacci 位置 oracle、run-length 碰撞、hostname XOR。
- **工程/关联**：时间种子/时区/NTP/格式串偏移、UUID XOR 状态泄漏、`randcrack` 预测 DSA/ECDSA nonce、Z3 求解时间 oracle；先证明状态/种子/输出映射，再预测未拟合样本。
