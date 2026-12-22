# ECC 与同源/离散对数：曲线、nonce 与特殊结构

用于椭圆曲线/ECDSA/ECDH/同源题：先还原曲线/群阶/点验证，再按小阶、无效曲线、异常曲线、nonce/格、同源等路径求解。通用密码条件见 [core-contracts.md](core-contracts.md)、[crypto-attack-contracts.md](crypto-attack-contracts.md)；格/HNP 见 [lattice-lwe-pq.md](lattice-lwe-pq.md)。

> 说明：由仓库 legacy `ctf-crypto/ecc-attacks.md`、`advanced-math.md` 等**原创浓缩**；未在单题会话中逐项复现；不含题名/WP/flag/地址。

## 1. 先建立曲线与群模型

- 曲线 `y^2 = x^3 + a x + b (mod p)`、基域 `p`/扩域、`a,b`、基点 `G`、阶 `n`/余因子 `h`；点是否在曲线上/是否合法；`x-only` 协议（如 Montgomery）与符号/扭点。
- 目标是 **DLP/ECDH 共享密钥/ECDSA 签名/验证绕过/公钥恢复** 哪一类；可用泄漏：点阶、签名 nonce、部分 nonce、错误/无效点 oracle、曲线参数异常、同源映射、pairing/双线性结构。
- 先验证：`n*G=O`、`h*n=#E`、曲线判别式非零/非奇异、已知测试向量；记录坐标/字节序/压缩与编码；Sage/`py_ecc`/`ecdsa` 等工具以环境为准。

## 2. 攻击家族

- **小阶/平滑阶/无效曲线**：若 `n` 有小因子，用 Pohlig-Hellman/BSGS 求各因子；无效曲线需目标接受未校验点，构造不同曲线/小阶点并 CRT；异常曲线（`#E=p`）用 Smart/SSSA 提升；奇异曲线退化到加法/乘法群；`MOV`/配对攻击需 embedding degree 小。
- **离散对数**：BSGS、Pohlig-Hellman（`p-1` 平滑/DLP）、多子群 CRT；估算阶/因子/复杂度；`advanced-math` 中的通用 DLP/同源方法按条件使用。
- **ECDSA/签名**：
  - nonce 复用：同 `k` 两签名求 `k`→私钥；相关 nonce/已知部分位→HNP/格；偏置 nonce（MSB/LSB 泄露）→格。
  - nonce 可预测/时间种子/弱 PRNG；签名验证缺陷（`(r,s)` 范围、`s=0`、`r=0`、`z` 截断/哈希、曲线/公钥校验、malleability）。
  - 公钥恢复/伪造/多签/阈值/聚合签名的条件；不要假设普通 ECDSA 可伪造。
- **ECDH/密钥交换**：无效曲线/小阶点/扭点/点验证缺失、静态密钥+小群、twist/cofactor、低阶子群、状态泄漏；按目标协议/两端校验与 oracle 处理。
- **同源/SIDH/特殊结构**：识别 SIDH/SIKE 参数、公开 torsion images；`Castryck-Decru` 类攻击需特定参数/目标（不是所有同源题）；随机游走/高度估计/LCA 路径；Kani/Richelot 型链需条件；`/同源` 题也可能只是普通 DLP/耦合，先验证结构。
- **代换/配对/扩域**：低嵌入度 pairing、扭曲/超奇异曲线、子群攻击、代数关系；按实例验证。

## 3. 工具与计算策略

- SageMath（椭圆曲线/点阶/`discrete_log`/同源/多项式）、`py_ecc`/`ecdsa`/`tinyec`（纯 Python 基础）、`fpylll`/HNP 建模、sympy 因数分解；按可用性选择。
- 先小规模复现/验证公式；再处理大参数；记录因子、点阶、CRT 模数、nonce/格参数；同源攻击注意参数/版本/实现，避免套用不匹配的曲线族。
- 大规模 DLP/格可能超时；分阶段求部分密钥/验证候选；优先利用泄漏/oracle 降低搜索。

## 4. 验证与边界

- 验证：点/阶/密钥/签名/共享密钥满足定义；ECDSA 用恢复私钥签同一/新消息；ECDH 两端共享值一致；目标实际接受（会话/解密/flag）。
- 负对照：点校验开启/无效曲线被拒、nonce 真随机/无偏置、阶大且素、非异常曲线、无同源弱参数；记录条件解释适用性。
- 常见失败：点未校验/编码错、`x-only` 符号、阶/余因子未处理、`z` 截断或哈希不对、nonce 偏置单位（位/字节）错、HNP 格缩放/界错、无效曲线 CRT 未覆盖全部因子、把普通 ECC 当 SIDH/可同源攻破。
- 工具输出/候选不直接当结果；同源/SIDH 研究有版本/参数边界；不要拿旧攻击套新参数；仅授权目标测试。

## 5. 检查清单

- [ ] 已确认曲线/基域/阶/余因子/点验证/协议目标与泄漏。
- [ ] 已按条件选择小阶/无效曲线/异常/ECDSA nonce/ECDH/同源/DLP 路径。
- [ ] 已用 Sage/自实现独立验证（点、密钥、签名、共享值）；处理多解/编码。
- [ ] 已做负对照与边界记录；未把工具输出/旧研究套到不匹配参数。

### 专项索引（补遗；完整模板保留在 root，按需展开）

- **曲线/群异常**：奇异曲线退化、Smart/SSSA 异常曲线、MOV/配对（小 embedding degree）、twist/cofactor、无效曲线小阶、共享素数 GCD、`x-only`/压缩点符号、Ed25519 torsion side-channel。
- **nonce/签名**：ECDSA/DSA/Ed25519 nonce 复用、已知部分位/偏置（HNP/格）、DSA 有限 `k` 暴力、`k` 生成碰撞（如弱哈希）、签名可延展/公钥恢复边界；注意 `z` 截断/哈希/群阶。
- **同源/高级**：SIDH/SIKE torsion 图、Castryck-Decru 类攻击、随机游走高度/LCA、Kani/Richelot 链、GLV/CM 自同态泄漏、ECC 故障注入；先确认曲线族/参数/公开像，不把普通 ECC 当可同源攻破。
- **工具**：Sage（`discrete_log`/点阶/同源）、`py_ecc`/`ecdsa`/`tinyec`、fpylll/HNP 建模；大面积 DLP/格先估算。
