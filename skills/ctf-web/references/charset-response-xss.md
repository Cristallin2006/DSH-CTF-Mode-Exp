# 响应 charset 与编码错位：多字节字节序列变成 JS 语法

用于服务端“按请求 charset 编码响应”、“反射到 `<script>`/JS 字符串”、但过滤按 Unicode 字符而非最终字节的 Web 题：应用用冷门/非 ASCII 兼容编码输出字节，浏览器对不支持/不匹配的 charset 回退到单字节编码（如 windows-1252），使多字节序列中的尾字节变成 `'`、`<`、`` ` ``、`:` 等 ASCII 控制字符，从而逃出字符串并构造 JS。核心是**字符层校验 vs 字节层响应解码**的差异。

> 边界：本卡由 GCTF 2025 Web 公开 WP 与源码整理，并已在隔离本地实例复现（.NET CodePagesEncodingProvider 接受 x-Chinese-CNS、Chrome 回退 windows-1252、多字节尾字节组成 JS/payload、bot 本地回传）；.NET/浏览器/编码实现版本相关，仍必须用目标运行时与浏览器实测。不写题名、WP、flag、固定 payload 或实例地址；只测授权/本地靶场。**响应里出现某个字符不等于浏览器会按你预期的 charset 解码**；需看到实际 Content-Type/字节与浏览器执行/flag 证据。

## 1. 发现与前置

- 端点允许用户控制响应 `Content-Type`/`charset`（如 `ct=text/html;charset=...`、`charset=` 参数、模板/下载/JS 生成端点）；响应正文反射用户输入到 JS 字符串/注释/标签上下文。
- 服务端启用了扩展编码（.NET 常见 `Encoding.RegisterProvider(CodePagesEncodingProvider.Instance)`；Python/Java/Node 的编码库类似）；过滤基于 Unicode 类别/白名单字符（如只允许 letter/whitespace，把 `'`、`<`、`)`、`;` 转义成 `\uXXXX`）。
- 响应可以被加载为脚本或 HTML（`ct=text/html` 覆盖 JS 类型）；目标浏览器对未知/不支持的 charset 的回退行为已知（Chromium 常回退到 windows-1252）。
- 目标通常是反射型 XSS/窃取 localStorage/flag；bot 可能访问带 payload 的 URL。

## 2. 机制：字符安全 ≠ 字节安全

- 服务端把字符串按请求 charset 编码；一个 Unicode 字符可能编码为多字节。如果该多字节序列包含 ASCII `0x27`（`'`）、`0x3c`（`<`）、`0x60`（`` ` ``）、`0x3a`（`:`）等，而浏览器把响应按**单字节/回退编码**解码，这些字节就变成字面 ASCII 语法字符。
- 过滤器在编码前检查 Unicode 字符：`'`/`<` 等被转义，但用于生成这些字节的 **Unicode 字符** 本身是 letter/其他类别，被 `IsSafeChar` 放行。
- 例：某编码中某字母字符编码为 `A1 27`；浏览器回退到单字节编码后 `A1` 是扩展字符、`27` 是 `'`，于是字符串闭合。具体编码/码点需按目标运行时枚举，不要照搬示例。
- 若浏览器**支持**该 charset，会按多字节解码，`27` 不单独成为 `'`；因此要选浏览器不支持的 charset（或让浏览器回退）。同时服务端必须接受该 charset 并实际按其编码。

## 3. 枚举与映射（fuzz）

1. 列出服务端可用编码（.NET `Encoding.GetEncodings()`；其他运行时列 aliases）；对每个编码遍历可编码 Unicode 码点，找出编码字节中出现目标 ASCII 字符（`'`、`<`、`` ` ``、`:`、`=`、`(`、`)`、`;`、`/`、换行等）的字符。
2. 用浏览器实测该 charset 的识别/回退：响应头 `Content-Type: text/html;charset=...` 或 `<script charset=...>`；记录浏览器版本与最终解码字节。
3. 建立“Unicode 字符 → 浏览器看到的 ASCII 序列”映射；注意前导字节会变成扩展字符（可能是合法 JS 标识符字符，如 `É`/汉字），不能直接丢弃；需要在语法中利用或包裹它们。
4. 验证最小 payload：反射点闭合字符串 + 语法有效 + 浏览器执行（alert/DOM 变化）；再构造最终 payload。

## 4. 语法构造技巧（当 `'`/`<`/`(`/`)`/`;` 只能作为多字节尾字节出现）

- 注入点如 `window.q = 'INPUT';`：要让尾字节 `'` 闭合字符串，前导扩展字节会成为字符串后的标识符/表达式的一部分；用 `in`、赋值、三元表达式等让语法合法。
- 不能用 `)`/`;`：改用 **tagged template** 执行代码，例如 `` É=setTimeout; É`...` ``；需要让 `(` 不存在。模板反引号 `` ` `` 也可由多字节尾字节产生，前导扩展字节若是合法 JS 标识符即可作为 tag 函数变量名。
- 行结束用换行 + ASI 代替 `;`；注意后续原代码中的标识符/标签（如注释里的 `<script> tag?`）会造成语法错误：用 `var tag` 提升（hoisting）和模板/比较表达式缝合剩余代码，必要时在模板内执行代码（模板字面量会 unescape `\uXXXX` 等，可绕过前面的转义）。
- 处理 `:`：用 `in` 运算符/三元表达式连接被前导字节污染的标识符；构造 `condition ? ... : ...` 时要确保每个分支语法有效。
- 关键不是背 payload，而是**按映射表逐个语法位置找可用码点**；写脚本生成 payload 并在目标浏览器验证。

## 5. 验证与失败边界

- 验证：响应原始字节 + 实际 Content-Type/charset；浏览器实际解码结果（如 CDP/Playwright 读取 `document.characterSet`/执行结果）；payload 触发 XSS/读 flag。
- 负对照：换浏览器支持的 charset 不触发；未闭合/错误语法不执行；过滤掉前导字符/响应重编码时失效；纯字符串反射不等于 XSS。
- 边界：浏览器支持该编码（不回退）、`X-Content-Type-Options: nosniff`、CSP、字符集嗅探/`<meta charset>`、HTML 解析器与 JS 解析器差异、服务端只允许 `text/*` 与支持的 charset、可用码点表有限、某些编码的字节序列含 NUL/控制字符；.NET/运行时版本与 Windows code page 可用性。
- 反模式：只凭 Unicode 过滤通过就断言 XSS；不看响应字节/浏览器 `characterSet`；把 `text/javascript` 与 `text/html` 当作等价（响应体中的 `<script>` 标签/上下文不同）；在 Chrome 与 bot 版本不一致时下结论。

相关：[parser-differentials-unicode.md](parser-differentials-unicode.md)、[client-side-xss-csp.md](client-side-xss-csp.md)、[waf-allowlist-differentials.md](waf-allowlist-differentials.md)、[web-cve-patterns.md](web-cve-patterns.md)

## 8. 2026-12-24 本地验证记录（E2，本地/版本绑定）

- 本地 .NET 8 + 真实 Chrome bot 靶场（Chrome 153）验证：服务端使用浏览器不认识/回退的编码组合（.NET `CodePagesEncodingProvider` 接受、Chrome 回退 `windows-1252`），可控多字节序列在 JS 上下文中构成语法/模板/标识符；通过真实 bot 回调读取本地测试 flag，含无 localStorage/编码不支持等负对照；lead 独立复跑一致。
- **限制**：本 run 为 card-aided（使用本题来源卡 + 通用客户端卡），非干净盲测；Chrome 153 与原题 Chromium 136 环境存在版本差异；无官方/远端平台验收；其他 .NET/浏览器组合需重测。
- 证据：本地测试 flag 回调、负对照与独立复跑；不记录真实 flag/实例地址。
