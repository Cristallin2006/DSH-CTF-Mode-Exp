# 古典密码、DH 与异域代数结构

用于古典密码/OTP/XOR、经典 DH/DLP、辫子群/量子/Paillier/热带半环等异域结构题：先识别代数结构，再选可验证攻击。PRNG/流密码见 [prng-lfsr-stream.md](prng-lfsr-stream.md)；RSA/ECC 见 [rsa-attacks.md](rsa-attacks.md)、[ecc-and-isogeny.md](ecc-and-isogeny.md)；同源/PQ 见 [ecc-and-isogeny.md](ecc-and-isogeny.md)、[lattice-lwe-pq.md](lattice-lwe-pq.md)。

> 说明：由仓库 legacy `ctf-crypto/classic-ciphers.md`、`dh-attacks.md`、`exotic-crypto.md`、`exotic-crypto-2.md` 等**原创浓缩**；未在单题会话中逐项复现；不含题名/WP/flag/地址。

## 1. 古典密码/XOR/OTP

- **识别**：维吉尼亚/替换/Atbash/Polybius/转轮/仿射；频率/IC/Kasiski/已知明文；多表/周期；编码/大小写/字母表。
- **XOR/OTP**：单字节/多字节周期、频率/汉明距离；many-time pad/OTP 重用（crib-dragging、空格/填充、已知明文）；cascade/旋转/弱验证；确定性 OTP/后端负载均衡；长 key/流重用。
- **验证**：解出可读明文/flag 并用已知片段/target 校验；统计/多解时枚举；记录 key/周期/假设；古典密码自动识别工具只作候选，不盲信。

## 2. 经典 DH 与离散对数

- **条件**：`g,p,A,B`、群阶/`p-1` 平滑性、子群、静态/临时密钥、oracle/解密验证；`g` 是否退化（0/1/p-1）、参数是否合法。
- **路径**：
  - 小/退化子群、`p-1` 平滑→Pohlig-Hellman/BSGS；小型子群约束/Lim-Lee 静态密钥恢复（多小因子 CRT）；`g=0/1/p-1` 等退化值；
  - 静态 vs ephemeral、Logjam/降级/弱参数、共享密钥可区分 oracle；通用 DLP/BSGS/PH 见 [ecc-and-isogeny.md](ecc-and-isogeny.md)；
  - 非法参数/未校验公钥、平滑阶/小子群；结合目标 oracle 的请求预算。
- **验证**：恢复私钥/共享密钥后解密/通过验证；小因子 CRT 覆盖验证；记录阶/因子/请求；负对照（安全素数/大子群/校验开启）。

## 3. 异域代数结构

- **先识别**：元素是什么（矩阵/多项式/辫子/热带半环/环/域/量子态/同态密文）；运算与公开值；目标是 DLP/密钥恢复/求逆/判定/解密。
- **常见路径**：
  - 辫子群/Alexander 多项式/矩阵表示：找可计算不变量/同态；线性化/特征值/多项式矩阵；公钥/共享值可推；按实例验证。
  - 量子/QKD（BB84 类）：拦截/重发、基选择/测量、误差/验证阈值；攻击者控制两端/校验子集；按协议模拟验证。
  - ElGamal/Paillier/同态/格：退化参数（如公钥 `B=p-1`）、LSB/parity oracle、同态加倍/减法逐位恢复、噪声/差分隐私消除；oracle 请求预算与统计。
  - 单调函数/部分输出/热带半环/组合结构：逆问题、约束/搜索、拓扑不变量（如 winding/determinant）；先小例/穷举验证再建模。
  - 其他自定义/小众群/环：检查是否可嵌入已知群/线性化/同态；用 Sage/代数工具；不要假设“名字陌生=不可解”。
- **验证**：恢复值满足公开关系/解密/签名/目标接受；记录结构、同态、参数、多解；负对照（一般参数/安全实例失败）。

## 4. 工具、边界与检查

- 工具：Python/sympy/Sage/GF、z3、统计/频率、自定义代数实现；古典识别工具仅候选；按环境选择。
- 常见失败：古典语言/字母表/周期误判；XOR key 长度/空格假设错；DH 参数/阶/子群计算错、oracle 响应随机；异域结构识别错/运算定义错（矩阵乘法顺序、辫子约化、热带上界）；把同态 oracle 当普通算术；量子协议基/测量/验证阈值错。
- 边界：安全参数/大素数/良好群不可破；oracle 条件/预算/统计决定；异域结构题通常有隐藏同态/退化参数/实现弱点，需识别而非硬算；仅授权目标；不保留题名/flag/地址。
- 检查清单：
  - [ ] 已识别结构/运算/公开值与目标；古典/XOR 先做频率/重用/已知明文检验。
  - [ ] DH 已检查 `g`/阶/平滑/子群/oracle；异域已找不变量/同态/退化参数。
  - [ ] 已用独立关系/目标接受验证；记录参数、请求、多解与负对照。
  - [ ] 未把工具候选/未知结构当结论；边界/授权已核对。

### 专项索引（补遗；完整模板保留在 root，按需展开）

- **古典/XOR**：book/homophonic 替换、grid 置换、图像 Caesar、3D Vigenère 回文对称、Nihilist double-crib、旗语照片、两字节 nibble 重组、文件头已知明文 XOR、级联/旋转 XOR、确定性 OTP/负载均衡后端、弱 XOR 校验。
- **DH**：静态/临时密钥与 Logjam 降级、小/退化生成元、`p-1` 平滑、Lim-Lee CRT、非法公钥/未校验、共享密钥 oracle；通用 DLP/BSGS/P-H 与 [ecc-and-isogeny.md](ecc-and-isogeny.md) 交接。
- **异域结构**：ElGamal over matrices/Jordan、OSS Pollard 伪造、Cayley-Purser、BIP39 校验和枚举、Asmuth-Bloom CRT、Rabin 四根、Vandermonde 多项式系数、Hamming/螺旋交织、universal re-encryption、FPE Feistel、icosahedral 对称群、Goldwasser-Micali 复制 oracle、ForkAES 反射差分、ChaCha 故障 ARX、Paillier size bypass/同态 oracle、热带半环 residuation。
- **方法**：先找可计算不变量/同态/线性化/退化参数；小例穷举验证模型；不把陌生结构当不可解。
