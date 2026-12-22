# Web3/智能合约：代理、ABI 与链上验证

用于 Web3/智能合约 CTF：先跑通题目基础设施（认证、实例工厂、检查接口），再分析代理/存储/ABI/代码哈希/调用上下文/链上状态，构造最小交易并证明 `isSolved`/flag。仅链上且与 Web 后端无关的题可按需使用；Web 入口/身份链见 [auth-access-control.md](auth-access-control.md)、[web-multistage-auth-chain.md](web-multistage-auth-chain.md)。

> 边界：本卡由旧版 Web3 材料**精选重写**，尚未在单题会话中逐项复现；链/合约/编译器/节点行为差异大，必须按目标验证。不写题名、WP、flag、私钥、真实 RPC/合约地址；只在题目授权链/测试网/本地 fork 操作，不使用真实资产/主网。**调用成功/交易打包/revert 不等于解题**；需证明目标状态/`isSolved`/flag 的实际变化。

## 1. 先跑通题目基础设施

- 入口：前端/bundle.js、API、链 ID、合约地址、工厂/实例地址、检查接口；题目通常给 auth nonce/签名登录、创建实例、与实例交互、check-solution/isSolved 返回 flag。
- 认证：nonce 签名/地址大小写/链 ID/域；先按前端/接口实际期望格式（checksum 或 lowercase）；不要伪造/复用无关私钥；使用题目提供的测试账号/新生成测试密钥。
- 工具：`cast`（call/send/storage/code）、`forge`（编译/测试/部署）、`anvil`/fork（本地复现）；RPC/水龙头/测试网 gas 以题目为准；记录链 ID/交易哈希/区块。
- 基线：读取合约源码/ABI/存储/`isSolved` 初值；确认实例与玩家映射（如 factory→instance）；先跑只读调用。
- 可先在本地 fork/测试网复现再发目标；注意合约源码是否已验证、构造函数参数、代理/实现关系。

## 2. 合约攻击面

- **代理/delegatecall**：EIP-1967 等实现的 implementation/admin 存储槽、升级函数权限、fallback/receive、delegatecall 的 `address(this)`/storage 上下文；检查未受保护的 upgrade/initialize、存储布局碰撞、admin 槽可写。
- **ABI/编码**：ABI coder v1 vs v2（地址高位脏字节校验、空 revert `0x`）、非标准/重叠 calldata（`msg.data.length` 约束与 `(address,bytes)` 参数）、`bytes32` 字符串左侧填充、类型转换/截断/数组/偏移；构造自定义 calldata 时逐字节核对。
- **代码/元数据校验**：CBOR metadata 长度/剥离、`codehash` 白名单、bytecode 校验、CREATE2/地址派生；用实际字节与 keccak 验证，不只看源码。
- **状态/资金**：重入（DAO 模式）、force-funding/selfdestruct、未解决市场/退款、余额记账、转账/回调顺序、unchecked/溢出/精度、访问控制；用状态差分证明。
- **瞬态存储/版本特性**：Solidity 版本/transient storage 清理、helper 碰撞、编译器 bug/ABI 变化；核对编译器版本与链支持。
- **证明/治理**：Groth16/zk 验证、proof 伪造/可信设置/公开输入、治理投票/快照、oracle/价格；需要理解电路/公共输入/合约校验，避免只改一个字段。
- **其他**：token 标准/授权/ permit、签名重放、nonce、CREATE/CREATE2、合约 nonce/子地址、RPC/前端逻辑、链下后端校验；按实际源码/接口选择。
- **Web↔链下**：认证/实例/检查接口的校验逻辑；链上 `isSolved` 是最终判据时，直接围绕它设计；不要把前端显示当链上状态。

## 3. 验证协议

1. 在只读阶段记录链 ID、合约/代理/实现地址、owner/admin、玩家、初始状态、isSolved/flag 条件与源码/编译器版本。
2. 对每条候选，在本地 fork/anvil 或测试网复现；确认状态变化（存储槽/余额/角色/事件/`isSolved`）而非仅交易成功。
3. 构造最小 calldata/交易；逐字段核对 ABI 编码/长度/签名/nonce/chainId；记录 tx hash、gas、revert 数据（`0x` 可能是 ABI 校验失败）。
4. 最终调用检查接口/读 `isSolved`，取得 flag/证据；本地 fork 成功与目标测试网结果分开；不伪造 flag/回执。
5. 负对照：未攻击/错误参数/未升级/补丁版本/不同地址；确认变化来自目标漏洞；注意状态是否持久、交易失败是否 rollback。
6. 记录编译器/链/节点/工具版本、初始/最终状态、交易/脚本、边界；不暴露私钥/敏感信息到公共卡。

## 4. 失败边界与反例

- 代理 admin/升级受保护、初始化已设置、ABI coder v2 校验严格、代码哈希匹配、重入保护、非预期调用上下文/存储布局会使攻击失败；编译器/链版本敏感。
- 交易成功不等于解题：可能只改了无关状态/只是 approve/只是事件；必须验证 `isSolved`/flag 条件。
- 空 revert `0x` 常见于 ABI 解码校验/缺函数，不一定是“缺权限”；需看 calldata/源码。
- 测试网/RPC/水龙头/gas/链重组/区块确认可能导致失败或不稳定；本地 fork 与目标链状态可能不同；记录链 ID/区块。
- 源码与链上 bytecode 可能不一致（代理/未验证/元数据）；以链上字节/存储为准。
- 证明/治理题需要完整电路/公共输入/可信设置理解；只改 proof 字段未必通过；不要伪造 flag。
- 不要使用主网/真实资产/他人私钥；不要把测试网占位/本地 fork 结果当真实远端成果；避免 DoS/大量交易。

## 5. 检查清单

- [ ] 已跑通认证/实例/检查接口，记录链 ID、合约/代理/实现、编译器版本与初始状态。
- [ ] 已分析代理存储/升级、ABI/calldata、codehash、状态/资金/证明等攻击面，选最小路径。
- [ ] 已在本地 fork/测试网复现，逐字节核对 calldata/交易与状态变化（存储/余额/事件/isSolved）。
- [ ] 已调用检查接口/验证 flag；做负对照并区分本地/目标链结果。
- [ ] 记录工具/版本/交易/状态/边界；未使用真实资产/私钥，未伪造回执。
