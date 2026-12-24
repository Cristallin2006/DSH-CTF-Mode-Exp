# 浏览器 JS Safe / DevTools 反调试与密码校验恢复

用于单页 HTML/JS 密码门、localStorage “保险箱”、手工混淆/反调试、DevTools 条件断点与原型 instrumentation 的 Web/客户端题：目标不是直接读文件里的秘密，而是恢复能通过页面 `check()/unlock()` 的 **owner 密码/flag**。核心是还原真实浏览器（带 DevTools/断点）的 step/时序语义，而不是在 Node 里造一个“自洽但不同”的校验器。

> 边界：本卡由 GCTF 2025 Web 会话（Chrome 153 CDP 实测）与源码分析整理，尚无公开 WP 对照；浏览器/DevTools/时序版本敏感，必须用当前 Chrome 实测。不写题名、WP、flag、固定密码或实例地址；只在本地题目/授权页面分析。**候选在断点停用/纯 Node 模型下 `success=true` 不代表官方/真实页面路径成功**；必须核对 canonical 流程与负对照。

## 1. 先分“静态还原”与“运行时语义”

- 静态：拆 HTML 的 `<script>` 块、CSP meta/hash（如 `script-src 'sha256-...' 'unsafe-eval'`）、混淆字符（全角/Unicode 空白、ROT13/ROT47、模板字符串、`Function` 构造器）。还原函数/常量/程序结构，记录 HTML/脚本 hash。
- 动态：单页题的校验可能依赖浏览器特有 API/DevTools 环境：`debug(fn, condition)` 是 DevTools Console 的调试辅助；`debugger` 语句、条件断点、函数调用时执行的条件表达式、CSP 下被打断的 `eval`/`Function`、`frameTime`/`Date`/`setInterval` 时序。**Node 环境没有这些，或语义不同**。
- 先找入口与判据：页面说明（如“在 DevTools 中调用 `anti(debug); unlock(password)`”）、`window.success`、阶段计数、`localStorage` 加解密函数、`alert`/secret 输出。区分“密码校验”与“secret 解密/显示”。

## 2. 通过 Chrome CDP 复现真实流程

- 启动 **全新页面**（带临时 user-data-dir），启用 `Page`/`Runtime`/`Debugger`/`Log`；监听 `Runtime.consoleAPICalled`、`Page.javascriptDialogOpening`、异常、`Debugger.paused`。
- 关键：**DevTools 模式**。Chrome 的 `debug(fn, condition)` 在页面全局并不存在，只有在 DevTools Console 的命令行 API 中可用；因此需要用 CDP 模拟“在 Console 中执行 `anti(debug); unlock(...)`”，或注入一个等价的 `debug` 辅助（但必须明确这是模拟，并验证与真实 Console 行为一致）。
- 观察点：
  - `anti(debug)` 调用前/后的 `window.step`、`check.toString().length`、`Function.prototype`/原型 getter/Proxy 是否被安装；
  - 条件断点字符串如何嵌入源函数、是否形成 tag 函数/提前执行副本；`Function.call\`...\`` 这类 tag 调用的 `thisArg` 与参数语义（可能让 `step *= 2` 变 no-op）；
  - 页面 `setInterval`/`requestAnimationFrame` 更新时序变量（如 `frameTime = Date.now() - last`）；首次执行时差可能是巨大的启动时间，导致计数爆炸/提前触发阈值；
  - 隐藏 `eval`/`Function` 影响：`window.f = eval`、替换 `r`/`k`、背景文本 ROT47 后作为 JS 执行；CSP hash 是否允许；
  - 输入校验循环：字符池 + 伪随机序列（LCG/种子），每次匹配移除池字符，使用 `window.step` 作为步进；错误 `step` 会得到不同候选。

## 3. 候选恢复与“多个可接受密码”陷阱

- 若 `check` 的 PRNG/步进依赖 `window.step`，而 `step` 由断点/条件/原型调用计数决定，则：
  - 不同 DevTools 状态（断点启用 vs `Debugger.setBreakpointsActive(false)`、是否装 probe、是否暂停、等待多久）可能产生不同候选；
  - 一个候选在“停用断点/Node 复刻”下 `success=true`，但在真实 canonical 流程（`anti(debug)` 后等待渲染稳定、活跃断点、真实 `unlock`）失败或挂起。
- 正确做法：
  1. 先按页面文档的 canonical 流程做**完整真实页面**验证：全新页面、真实 `anti(debug)`、不装 probe/自定义断点、等待页面时序稳定后再 `unlock` 候选；
  2. 同时用 probe/断点 oracle 提取活跃路径上的候选序列，并记录 `window.success`、`window.password`、真实 `alert` 文案；
  3. 对“断点停用/纯 Node/step-0”得到的候选做**负对照**：在 canonical 流程中应失败/挂起；
  4. 若 localStorage 无真实 secret，只能用合成 secret 测试真实 `store`/`unlock` 的 XOR/解密流程；最终提交的是密码/flag（题目规定的 flag 形格式：前缀 + 花括号），不是合成 secret。
- 输出候选时同时保存：`candidate`、调用方式、`anti` 前后状态、`success`、`password` 长度、alert 内容、拒绝原因；不要只留最后一行 flag。

## 4. 常见恢复技巧

- 用活跃断点/入口 probe 记录字符比较顺序与 `window.step`；若页面内部存在“check 的副本”（条件断点字符串把 `check` 源码当模板插入），副本可能先消费 `window.flag` 并设置 `success=true`，真实 `check` 随后跳过循环——要识别实际消费输入的是哪一份。
- `renderFrame`/背景文本/`multiline` 可能动态 `eval`；注意每次渲染对 step 的影响与 `frameTime` 的分母/阈值。
- 密码池解码：ROT47/ROT13 等只是表示层；最终密码是池字符在真实 PRNG 步进下的一种排列；长度、字符集与格式正则（前缀 + 花括号 + 允许字符集，如 `^<prefix>\{[...]+\}$`）可作约束。
- 用 `Debugger.setBreakpointByUrl`/`setBreakpointsActive` 做对照实验，但把“活跃断点 canonical”与“停用断点旁路”明确分开；停用断点得到的候选仅是旁路证据。
- devtools 下页面可能因 `debugger` 循环/断点而挂起；设置命令超时、保存 CDP 日志；headless 下真实 `unlock` 可能耗时数十秒（断点/条件求值），不要过早 kill。

## 5. 验证与失败边界

- 验证：在未修改 HTML 上以真实 Chrome/DevTools 流程调用 `anti(debug)` → 等待页面时序稳定 → `unlock(candidate)`；观察到 `window.success===true`、`window.password` 与候选一致、真实 `alert` 弹出并可按页面逻辑解密；重复运行一致。
- 负对照：停用断点/Node 候选在 canonical 流程中失败；错误密码失败；未等待 frameTime 时可能阈值阻断。
- 边界：`debug`/Console API 仅 DevTools；headless/版本差异；CSP hash 会拒绝改动后的脚本（不要改文件来“方便调试”；用 CDP/只读副本）；`localStorage` 为空时无法验证真实 owner secret；页面可能只接受特定 canonical 路径的密码；不要把“页面存在 bug 能接受另一密码”当成官方 flag（如果平台固定 flag）。
- 反模式：在 Node 里重写一个简化 `check` 就宣布解出；看到 localStorage 无内容就以为无解；用 `Function.prototype.toString` 重写/断点停用后得到的候选绕过真实验证；只保存 `recovered_flag.txt` 而无 canonical 证据。

相关：[client-side-signing-webauthn.md](client-side-signing-webauthn.md)、[client-side-xss-csp.md](client-side-xss-csp.md)、[web-local-lab-isolation.md](web-local-lab-isolation.md)；动态 JS 反调试与环境重建另见 `re-dynamic` 的 `js-antidebug`、`js-env-rebuild`。
