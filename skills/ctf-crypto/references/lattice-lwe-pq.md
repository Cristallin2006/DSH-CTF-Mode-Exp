# 格、LWE 与后量子：建模、参数与验证

用于格/LWE/HNP/Coppersmith/后量子识别题：先确认问题是否能写成短向量/CVP/小根，再选基、界与求解器。RSA/ECC 专用路径见 [rsa-attacks.md](rsa-attacks.md)、[ecc-and-isogeny.md](ecc-and-isogeny.md)；通用条件见 [core-contracts.md](core-contracts.md)。

> 说明：由仓库 legacy `ctf-crypto/lattice-and-lwe.md`、`advanced-math.md`、`post-quantum.md` 等**原创浓缩**；未在单题会话中逐项复现；不含题名/WP/flag/地址。

## 1. 何时是格问题

- **症状**：已知线性/模关系 + 小未知量（小根/小系数/小噪声/偏置 nonce）；需要找短向量/最近向量/近似解；参数维度中等但直接枚举不可能。
- **常见入口**：
  - Coppersmith 小根（单变量/双变量；已知高位、部分因子、小 `e`/线性填充；界与多项式条件）。
  - HNP：ECDSA/DSA 偏置或部分 nonce、已知高位；截断 LCG/线性输出；带误差线性方程。
  - LWE/Module-LWE/RLWE：样本 `(a_i, b_i = <a_i,s> + e_i mod q)`；背包/NTRU/同态/后量子参数识别。
  - CVP/SVP/Babai：格上最近向量/有界距离解码；嵌入法（embedding）或 Kannan 技巧。
- 先验证：所有模数/维度/界是否匹配；是否已有足够样本；未知量界是否在格可解范围；先在小实例/已知向量上复现。

## 2. 建模步骤

1. **写方程/矩阵**：变量顺序、模数 `q`、误差分布/界、目标向量；统一行列约定。
2. **选格**：SVP（短向量）、CVP（目标向量/Babai/embedding）、HNP 格、Coppersmith 多项式格、LWE primal/dual/embedding；决定维度、缩放、中心化、`t`/`m`/`delta` 等参数。
3. **求解器**：LLL（低维/快速）、BKZ（高维/更强，注意 block size/time）、fpylll/Sage（`IntegerMatrix`/`Matrix`）、`flatter`（性能）；Babai nearest plane（需 LLL/约化基）；`LWE.estimate`（估算而非保证）。
4. **提取候选**：短向量/最近向量/多项式根/小误差；映射回原变量并验证原方程。
5. 记录：格基/参数、维度、运行时间、候选、约束；大维/大系数先估算可行性。

## 3. 后量子/特殊结构识别

- **ML-KEM/Kyber/Module-LWE**：识别 `n,q,eta` 等参数、模数/分布；可 flatten 成 LWE 后评估；不要默认 CTF 实例可被直接攻破（参数/样本数决定）。
- **ML-DSA/Dilithium/Falcon**：识别方案/参数/签名/噪声/格结构；Falcon 浮点/FFT/树结构一致性审计见 [falcon-tree-noisy-ls.md](falcon-tree-noisy-ls.md)；Dilithium 的 nonce/实现/故障/泄漏条件另建模型。
- **NTRU/RLWE/同态**：NTRU 格/子域/密钥恢复、RLWE 代数结构；按公开参数/实现条件判断，不套通用“LWE 可解”。
- **Estimator/判定树**：用 LWE estimator 估算 primal/dual/Arora-Ge/hybrid 代价；估算是决策辅助，不替代实际求解；区分理论可解与题目约束（时间/样本/oracle）。

## 4. 验证与失败边界

- **数学验证**：候选 `(s,e)` 满足全部样本/模方程；Coppersmith 根使多项式为 0 且满足界；HNP 恢复 nonce/sk 后用签名/会话验证；LWE 解在界内；记录多解。
- **目标验证**：恢复密钥/明文/签名后按题目接口验证；区分局部数学解/目标接受。
- 常见失败：方程/模符号写反；格基未缩放/中心化；Coppersmith 界超限或多项式不 monic/未处理因子；HNP 的位/字节偏置单位错；样本不足/噪声太大；BKZ 参数不足或超时；LLL 短向量不是目标；把估计器输出当可解证明；后量子参数/实现误判。
- **边界**：高维 LLL/BKZ 指数级；格参数需实验；后量子方案通常设计抗格攻破，CTF 常依赖实现/泄漏/参数异常；不要假设“格题必可 LLL 秒解”。
- 工具以 Sage/fpylll/sympy 可用为准；大计算分阶段；仅授权目标/oracle 预算；不保留题名/flag/地址。

## 5. 检查清单

- [ ] 已把条件写成方程/格模型，确认界/样本/参数与直接枚举不可行。
- [ ] 已在小实例/已知向量验证基、缩放与候选提取；选 LLL/BKZ/Babai/embedding/Coppersmith 等路径。
- [ ] 已独立验证原方程/密钥/目标接受；记录多解、参数、代价。
- [ ] 已做边界/负对照；未把 estimator/LLL 短向量/旧后量子攻击当结论。

### 专项索引（补遗；完整模板保留在 root，按需展开）

- **格应用**：Merkle-Hellman/背包/子集和、HSSP/AHSSP 正交格、近似 GCD、Coppersmith close keys/结构化素数、clock group DLP、四元数 RSA、GF(2)[x] 多项式 CRT/Hensel 提升；按 [ecc-and-isogeny.md](ecc-and-isogeny.md)、[rsa-attacks.md](rsa-attacks.md) 交接。
- **LWE/后量子**：Ring/Module-LWE flatten、Kannan embedding/Babai、hybrid/primal/dual/Arora-Ge 估算；NTRU/ML-KEM/ML-DSA/Falcon 识别；阈值签名（FROST 类）与后量子签名故障（如 MAYO 类）属实现/泄漏条件，先核对参数与故障模型。
- **工程**：小实例验证基/缩放/提取；LLL→BKZ 升级；记录界/维数/时间；不要把 estimator 输出当可解证明。
