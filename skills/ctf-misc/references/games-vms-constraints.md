# 游戏、VM 与约束求解

用于游戏交互/状态机、WASM/字节码/模拟器、De Bruijn/Brainfuck、Z3/约束、组合/递推等杂项题：先建模规则/状态/可观测，再选搜索、约束或交互路径。编码/媒体见 [encodings-media.md](encodings-media.md)；pyjail/bashjail 见 [python-bash-jails.md](python-bash-jails.md)；二进制语义交 re-*。

> 说明：由仓库 legacy `ctf-misc/games-and-vms*.md` 等**原创浓缩**；未在单题会话中逐项复现；不含题名/WP/flag/地址。游戏/服务测试仅用授权题面与测试账号；不刷真实服务/不 DoS。

## 1. 游戏/交互/状态

- **先读规则/状态**：目标是到达状态/赢/拿 flag；哪些状态字段可观测/可控；服务端校验点（时间/坐标/分数/序列/签名/令牌/会话）；重放/刷新/重连/并发/多标签/时钟。
- **路径**：客户端状态（cookie/Flask session/JSON/localStorage/WebSocket）可读/可改；服务端只做部分校验（时间/距离/步数/顺序）→构造请求/等待/重放；协议/事件注入；多阶段状态保存/恢复；状态机 BFS/DP/博弈（Nim/GF(256)/Grundy）；搜索剪枝/记忆化/C++ 加速。
- **验证**：赢/得分/flag/目标接受；记录状态/请求/时序；负对照（服务端校验/随机/幂等/边界）。

## 2. WASM / 字节码 / VM / 游戏文件

- **WASM**：`wasm2wat`/`wat2wasm`、反编译/导出函数/内存；定位关键比较/`bestScore`/胜利条件；patch 常量/比较/函数或直接改线性内存；重编译/注入；注意导出表/内存布局/签名/完整性。
- **Python/字节码/打包**：PyInstaller 解包、`marshal`/pyc 版本、opcode 重映射、反编译；`exec`/自定义 VM 的 opcode/栈/状态；用 trace/插桩/约束恢复。
- **游戏文件/模拟器**：ROM/存档/资源/脚本（如 Roblox place/Unity/模拟器状态）；保存/切换 ROM 时状态保持/密钥；按格式与运行环境分析；只处理题面文件/授权环境。
- **虚拟机/DSL**：识别指令/寄存器/内存/状态；trace/符号/约束；XSLT/JavaScript/比较 DSL/字节码作为图灵完备 VM 时的二分/搜索 oracle。
- **验证**：达到目标状态/输出 flag；记录 VM/文件格式、补丁/输入、运行结果；负对照（原程序/未补丁/校验）。

## 3. 约束、组合与递推

- **Z3/SMT**：变量域/位宽/数组/字符串/溢出；先建模再解；优化/多解/超时；模型代回验证。
- **组合/序列**：De Bruijn（子串覆盖）、QR 重组/格式约束、替换/字谜、图/调度、Nim/GF、状态压缩+BFS/DP/记忆化；估算状态空间，Python 慢时换 C++/剪枝/双向搜索。
- **递推/矩阵/序列**：线性递推/矩阵快速幂、OEIS/模式识别（仅候选）、递推计数；验证初值/模数/边界；不要盲查 OEIS。
- **Oracle/交互**：布尔/时间/错误 oracle 二分/线性；比较 DSL/超时错误；控制请求预算，先证明 oracle 提供信息。
- **验证**：解满足约束/程序/目标接受；多解枚举；记录模型/搜索/时间/请求；负对照。

### 专项索引（补遗；完整模板保留在 root，按需展开）

- **游戏/文件**：Roblox place/凭据、PyInstaller 解包、marshal/opcode 重映射、字节码检查、Python 环境 RCE；Benford 分布、nonogram→QR、100 prisoners/cycle-following、15-puzzle 可解性编码、Levenshtein oracle、BFS 迷宫、Selenium+Tesseract 动态字体 CAPTCHA、bytebeat/Piet。
- **沙箱/系统**：K8s RBAC/提权清单、Docker privileged/socket/CAP_SYS_ADMIN 逃逸、BuildKit daemon secrets、memfd_create 打包二进制、seccomp 高位 fd 绕过、自定义汇编/Lua/Ruby/vim/C emoji 标识符逃逸/ROP；仅授权隔离环境。
- **约束/逻辑**：Z3/YARA/类型系统/SAT 布尔门网络、多阶段 HMAC 游戏、ROM 切换状态保持、XSLT/JS MAX_SAFE_INTEGER/比较 DSL 二分、盲 SQLi 超时 oracle、矩阵快速幂/Tribonacci、OEIS 查询自动化。
- **验证**：状态/请求/补丁/模型可复现；服务端权威/随机/校验与状态爆炸为边界。

## 4. 失败边界与检查

- 常见失败：规则/状态理解错；服务端校验/时间/重连/熵/幂等阻断；WASM 内存/导出/签名/编码错；字节码/VM 版本/opcode 误判；约束漏项/溢出/数组模型错；De Bruijn 阶数/旋转/边界；状态空间爆炸/记忆化/超时；递推模数/初值/矩阵维数错；oracle 响应混杂随机/限流。
- 边界：真正服务端权威/随机/强校验/大状态空间可能不可行；WASM/VM 题需完整语义/环境；仅授权题面/测试账号；不 DoS/不刷真实服务；不保留题名/flag/地址。
- 检查清单：
  - [ ] 已明确规则/状态/服务端校验/可观测与目标。
  - [ ] 已选状态/补丁/VM 插桩/约束/搜索/递推路径，并在小例验证。
  - [ ] 已证明目标状态/赢/flag，并记录模型/输入/时序/请求。
  - [ ] 已做服务端校验/原程序/版本等负对照；未超授权/未 DoS。
