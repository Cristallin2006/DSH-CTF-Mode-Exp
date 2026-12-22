# ZKP、约束求解与高级组合

用于 ZKP/证明协议、Shamir/秘密共享、混淆电路、Z3/SMT 约束、替换/序列约束等题：先明确协议/验证器/可观测，再建模求解。密码通用条件见 [core-contracts.md](core-contracts.md)、[crypto-attack-contracts.md](crypto-attack-contracts.md)；格/小根见 [lattice-lwe-pq.md](lattice-lwe-pq.md)；游戏/VM 约束见 [ctf-misc games-vms-constraints](../../ctf-misc/references/games-vms-constraints.md)。

> 说明：由仓库 legacy `ctf-crypto/zkp-and-advanced.md`、`advanced-math.md` 等**原创浓缩**；未在单题会话中逐项复现；不含题名/WP/flag/地址。

## 1. ZKP/证明协议

- **识别**：交互式/非交互式（Fiat-Shamir）、Sigma 协议、Schnorr/Chaum-Pedersen/图 3-着色、范围证明、Groth16/PLONK 等 SNARK、验证器/承诺/挑战生成；目标是伪造证明、提取 witness、破坏 soundness/零知识或绕过验证。
- **检查**：挑战是否可预测/复用、Fiat-Shamir 哈希输入是否覆盖全部承诺/公共参数、验证方程/群运算/配对、重复/重放/并行会话、弱随机/nonce、验证器未检查的字段、恶意证明者/验证者、可信设置/后门、小域/小阶/低熵 witness。
- **路径**：
  - 提取 witness：从两次相同承诺/不同挑战的响应解线性方程；nonce 复用；承诺可开/可预测。
  - 伪造：挑战可预测/固定、验证方程缺项、群参数异常、范围/边界未验证、重放旧证明/跨域/跨实例。
  - 图 3-着色等：从证明/承诺提取信息、重放/并行；或约束求解；不要盲套经典协议。
  - SNARK/可信设置：结构/公开参数/验证器缺陷；按实现与验证方程验证。
- **验证**：伪造证明被目标验证器接受/提取 witness/拿到 flag；记录协议、验证方程、挑战生成、会话；负对照（正确验证器/随机挑战/无效证明被拒）。

## 2. Shamir/秘密共享/混淆电路/编码约束

- **Shamir**：份额/阈值/系数生成（确定性/低熵/重用）、域/素数与多项式、`gcd`/插值、越权份额、泄露/错误份额；恢复秘密需验证多项式/份额。
- **混淆电路（garbled circuits）**：free-XOR/标签/加密行/输出映射；重复使用/标签关系/可达输出；恢复密钥/输出；按协议构造验证，不假设通用破。
- **替换/序列/约束**：bigram/trigram/替换、已知片段/字典、约束求解；序列/图/组合；先建模再 z3/回溯/动态规划；记录约束/搜索/多解。

## 3. Z3/SMT 与求解工程

- **建模**：明确变量域（Bool/BitVec/Int/Array/String/Real）、位宽/符号/溢出、数组/内存模型、约束（可打印字符/范围/已知校验）、目标（找 model/最小/多解）；先小实例验证模型。
- **常见模式**：bit-level 约束/BPF/seccomp dump 重建；符号执行/路径约束；密码/算术关系；图着色/调度/组合；字符串/替换约束。
- **工程**：分块/增量、solve/优化、超时/随机种子、多解枚举；Z3 不可用/超时时换领域求解（CP-SAT/回溯/DFS/代数）；记录模型/约束/时间/结果；不把 unsat/timeout 当结论。
- **验证**：model 代回原约束/程序/目标；独立校验；flag/密钥/证明按题目接口验证；负对照/边界。

### 专项索引（补遗；完整模板保留在 root，按需展开）

- **SNARK/证明系统**：Groth16 可信设置缺陷（如 `delta==gamma`）、证明重放/无约束 nullifier、DV-SNARG verifier oracle、KZG pairing oracle/置换恢复、Fiat-Shamir 域分离/挑战预测、验证器缺项；按验证方程与实例验证。
- **Shamir/混淆电路**：确定性/复用多项式系数、阈值/低熵/越权份额；free-XOR delta、标签/输出映射、metadata 泄漏（如 AES 混淆电路）、重放/并行会话。
- **其他**：FROST 类阈值签名的格攻击、后量子签名故障（如 MAYO 类）、密码保护端点的竞态（与 [race-conditions-single-packet](../../ctf-web/references/race-conditions-single-packet.md) 衔接）；Z3 模型漏约束/unsat/timeout 边界。

## 4. 失败边界与检查

- 常见失败：协议/验证方程理解错；Fiat-Shamir 输入/域分离漏；challenge 采样范围/哈希编码错；承诺/群/配对运算错；witness/符号位/字节序错；Shamir 域/阈值/份额索引错；z3 模型漏约束导致假解；unsat/timeout 误判；混淆电路标签/输出映射错。
- 边界：安全协议/正确验证器/随机挑战/足够熵通常不可破；CTF 常依赖实现/参数/挑战生成缺陷；SNARK/混淆电路需按具体构造验证；仅授权目标；不保留题名/flag/地址。
- 检查清单：
  - [ ] 已明确协议/验证器/挑战/承诺/目标与可观测；检查 nonce/挑战/验证方程/参数。
  - [ ] 已选 witness 提取/伪造/约束求解/Shamir/混淆电路路径并在小例验证。
  - [ ] 已独立验证模型/证明/秘密/flag；记录参数、约束、多解与负对照。
  - [ ] 未把 unsat/timeout/工具输出当结论；安全参数/实现边界已核对。
