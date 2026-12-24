# 跨源脚本错误 XSSI 与 file:// 本地文件泄漏

用于“admin bot 访问任意 URL + 跨源 script 包含 + 报错/控制台”类客户端题：通过污染 `Error.prototype` 在**控制台构造错误消息**时截获跨源脚本的错误文本；结合 `<script charset=... src="file://...">` 把本地文件字节编码进 JS 标识符/错误消息，从而实现 XSSI（Cross-Site Script Inclusion）式文件读取。常用于需要从 bot 的 `file://` 页面/本地文件读取 flag，或从跨源端点泄漏 JSON/文本。

> 边界：本卡由 GCTF 2025 Web 公开 WP 与源码梳理；浏览器版本/控制台实现/同源策略强相关，必须按目标浏览器实测。不写题名、WP、flag、固定外传地址或实例地址；只在授权/本地受控 bot 测试，不读取无关真实数据。**`window.onerror` 只给 "Script error." 不代表无法泄漏；控制台错误对象与页面共享 Error 原型才是关键；而浏览器/版本修复后可能失效。**

## 1. 信号与前置

- bot：可提交 URL、访问页面并携带/存储 flag；常见 flag 在 `file:///flag.txt`、localStorage、bot 的 IndexedDB/内存。
- 页面上可执行任意 JS（XSS、用户 HTML/JS、或被 bot 访问的 `file://` 页面）。
- 存在跨源 `<script src=...>` 或 `file://` 脚本包含；页面有 `Error`/`ReferenceError` 全局原型可控。
- 目标浏览器版本明确（例如某修复版本前后行为不同）；如果目标是现代已修复浏览器，需要寻找替代路径或结合同源策略缺陷。
- 观察控制台：跨源脚本抛错时 `window.onerror` 被清洗为 `Script error.`，但 Console 构造错误消息仍可能调用共享的 `Error.prototype` getter/setter，从而把错误细节交给页面。

## 2. 机制：Error 原型 getter 捕获错误文本

- 跨源 `<script>` 报错时，页面可以定义：

```js
ReferenceError.prototype.__defineGetter__('name', function () {
  // 在控制台/错误构造读取 name 时触发
  const variable = this.message.split(' is ')[0]; // 跨源错误中的未定义标识符
  // 解码/外传 variable
});
```

- 关键条件：
  - 错误消息形如 `ReferenceError: <identifier> is not defined`（或 `Uncaught ReferenceError: ...`）；
  - 控制台/报错格式化读取 `name`/`message` 属性，走页面共享的 `Error.prototype`；
  - 跨源脚本内容中的标识符会被拼进错误消息，于是页面可读到脚本内容的片段。
- 先做最小负对照：不污染原型时 `window.onerror` 只得到 `Script error.`；污染后在 console 错误路径收到完整消息；记录浏览器版本/控制台状态。
- Chrome/Firefox 都可能存在类似行为；版本/控制台 DevTools 打开与否可能影响。

## 3. 把文件字节变成可读错误：charset 与多字节

- 目标文件（flag）是文本/字节；直接当 JS 解析会产生语法错误或只暴露部分标识符。常用技巧：
  - 用 `<script charset="utf-16le" src="file:///flag.txt"></script>` 解码字节为 UTF-16 码元；非 ASCII 字节组成合法/近合法标识符，错误消息里的标识符字符再按 UTF-16 code unit 还原为原字节（如取 `charCodeAt%256` 与 `>>8`）。
  - 将原始字节编码到可出现在标识符/字符串中的字符范围；必要时用 `charset`/编码组合让文件内容被当作 JS 标识符。
  - 解码脚本按错误消息中的变量名逐码元还原，再 `navigator.sendBeacon`/`fetch` 外传。
- 验证：用已知可控本地文件测试解码器，核对还原字节；再对目标文件执行；记录错误消息、解码结果与外传请求。
- `file://` 页面能否包含其他 `file://` 资源、是否触发跨源错误，取决于浏览器/启动参数（见下）。

## 4. 把 exploit 页面放到可以访问 file:// 的位置

- 若 bot 只能访问 `https?://` 页面，HTTP(S) 页面通常**不能**包含 `file://` 脚本；需要让 bot 访问一个 `file://` 页面。
- 常见路径：
  - bot 下载/上传/缓存文件到磁盘（如 IndexedDB 在 user-data-dir 下的 blob 文件、下载目录、临时文件），然后用 `file://` URL 访问该文件；
  - `file://` 页面本身可包含其他 `file://` 脚本；exploit 页面存为 HTML blob/文件后访问 `file:///...`；
  - 需要知道/枚举 user-data-dir 与 IndexedDB 文件路径（profile 路径、数据库名与文件名可预测/可枚举；`userContextId` 等目录名可能递增，需尝试）；
  - 也可利用 bot 允许的 URL scheme/重定向、或 `data:`/`blob:` 限制绕过（视实现）。
- 本地复现时：准备可控 bot 的 user-data-dir，确认自动下载/只读文件系统/可写 `/tmp` 约束；把 exploit 文件放到可访问路径并让 bot 访问对应 `file://` URL。
- 注意：跨源脚本 include 在 `file://` 场景下是否被允许、是否会触发错误拦截，需要实测；`file://` 与 `https://` 的混合内容/同源规则不同。

## 5. 常见替代/未预期路径：浏览器安全选项

- 某些自动化浏览器配置会放宽同源策略/文件来源隔离（例如 Firefox under Puppeteer 关闭 strict file origin policy，使 `file://A` 与 `file://B` 可互读，`fetch('file:///flag.txt')` 可直接读）；这类行为是**环境/版本特有**，不应作为通用主路径，但应纳入实验：先测 `fetch(file://...)`/`XMLHttpRequest`，再决定是否走 XSSI。
- 若目标 Chrome/Firefox 已修复 Error 原型泄漏（如 CVE-2025-5263 的修复版本），优先评估浏览器版本是否仍受影响；否则转向其他同源/文件读取链。
- 版本/条件记录：浏览器产品与精确版本、启动参数、user-data-dir、是否 headless、是否禁用 web security、是否开启 remote debugging。

## 6. 验证与失败边界

- 验证：bot 实际访问 exploit 页面 → 控制台/错误路径触发 getter → 外传内容还原为 flag；保留请求日志/解码脚本/负对照。
- 负对照：未污染原型时无泄漏；错误页不加载时无泄漏；换一个不可读文件时不泄漏；修复版浏览器/禁用文件访问时不泄漏。
- 边界：CSP/`script-src` 可能限制跨源脚本；`file://` include 依赖浏览器版本；控制台错误格式化实现差异；bot 的 URL 白名单/协议限制/超时；`sendBeacon` 目标需可达；flag 包含不合法码元/过长。
- 反模式：只靠 `window.onerror` 读到 `Script error.` 就断言无解；HTTP 页面直接 include `file://`；把某个浏览器的宽松配置当通用；只看到错误消息片段未证明能还原目标文件。

相关：[client-side-xss-csp.md](client-side-xss-csp.md)、[xs-leaks-browser-side-channels.md](xs-leaks-browser-side-channels.md)、[web-cve-patterns.md](web-cve-patterns.md)、[web-local-lab-isolation.md](web-local-lab-isolation.md)

## 7. 版本边界、`file://` 自动化配置与补充资料（2026-12-23 资料整理）

- **CVE 版本边界**：Firefox 的 `Error` 控制台错误处理隔离问题对应 **CVE-2025-5263**（Bugzilla 1960745：“Intercepting console errors might lead to XSSI”），Mozilla 公告 MFSA 2025-42 将其修复于 **Firefox 139**（ESR 修复 115.24 / 128.11；impact moderate，报告者 terjanq）；Firefox 138 及更早受影响（138 标记 wontfix）。修复方向是“生成 muted error report / console preview 时不做有副作用的操作”。因此测试必须区分：**漏洞版本（如 Firefox 138.0.4）** vs **修复版本（Firefox 139+ / ESR 修复版）**；不同浏览器产品/版本对 console 错误与 `Error.prototype` 的处理不同，不能拿 Chrome 153 的结论替代 Firefox 138，也不能把已修复版本的无回显当无解。
- **XSSI 基础**：MBSD XSSI 白皮书描述经典的跨源脚本错误/信息泄漏；现代 `window.onerror` 的 “Script error.” 清洗与 Console 错误对象走共享 Error 原型的差异是本题型核心；需实测控制台是否在 bot/无 DevTools 场景触发错误格式化。
- **`file://` 与自动化配置**：在 Puppeteer Firefox 等自动化配置中，`security.fileuri.strict_origin_policy` 可能被关闭，导致 `file://A` 与 `file://B` 被当同源，此时 `fetch('file:///flag.txt')`/XHR 可直接读本地文件，而不必走 Error 原型的 XSSI。这是**自动化环境特有路径**，应作为独立实验与负对照（严格 origin policy 开启时失败）；不要把它当通用浏览器行为。原题 Dockerfile 固定 `firefox@stable_138.0.4`；本地可用 Mozilla 138.0.4 Linux 归档或 Puppeteer 同版本 Firefox 搭建，但 stock Firefox 与 Puppeteer Firefox 的配置/行为可能不同，需记录实际二进制/启动参数。
- **IndexedDB 持久化与两阶段访问**：当 bot 只允许访问 URL、不能直接给 `file://` 页面下载文件时，可让受控 HTTPS 页把 HTML Blob 写入 IndexedDB；Firefox profile 会把 blob 内容持久化到类似 `.../storage/default/https+++<host>^userContextId=<N>/idb/<db>.files/1` 的磁盘路径，再让 bot 打开对应 `file://` 路径作为本地 HTML 执行。需要验证：数据库/文件名、`userContextId`（容器 ID，可能递增，需小范围枚举）、host 一致性、外层 HTML 中 `</script>` 转义、IndexedDB 事务完成回执；失败边界要用 callback 区分“导航成功/写入成功/读取失败”。参考第三方复现与官方公开 WP（版权参考，不复制）。
- **验证与负对照**：unpatched Firefox 138 上 XSSI 触发；Firefox 139/修复版不触发；严格 `security.fileuri.strict_origin_policy` 下直接 `fetch(file://)` 失败；无 IndexedDB 持久化/错误 userContextId 不回调；HTTP(S) 页面不能直接 `file://` include（除非环境异常宽松）。所有回调走本地 listener，不依赖外网/真实 flag 外传。
- **许可提示**：官方题源/WP 为 Apache-2.0；Mozilla 公告/Bugzilla/testcase、MBSD 白皮书、CTFtime 第三方 公开复盘 仅作参考；不要把 testcase/WP payload 原文复制进方法卡。

## 8. 2026-12-24 本地机制验证（E2，本地/版本绑定）

- **环境**：Firefox 138.0.4（Puppeteer 构建）与 Firefox 139.0（Mozilla 归档，SHA256 校验）；隔离本地文件 fixture；另在本地 Web bot 靶场（Puppeteer Firefox 138.0.4、`userDataDir` 固定、`/tmp` 可写、`/flag.txt` 本地目标）中验证完整链。无官方/远端平台验收。
- **CVE 隔离实验（`security.fileuri.strict_origin_policy=true`）**：138.0.4 上 `window.onerror` 仍为 `Script error.`，但 `ReferenceError.prototype` 的 getter 收到跨源错误消息并还原出 fixture 字节；不定义 getter 的负对照无还原；139.0 同样输入下 getter 不再触发、无还原（修复版对照）。
- **完整链**：HTTP 页把 exploit HTML 写入 IndexedDB → `userDataDir/storage/default/http+++<host>+<port>^userContextId=<N>/idb/<db>.files/1`（blob 落盘可读）→ 让 bot 访问对应 `file://` 路径 → 页面 `<script charset="utf-16le" src="file:///flag.txt">` 触发跨源错误 → getter 解码错误消息标识符 → 本地 listener 收到目标文本。目标文本用临时 UTF-16LE 兼容合成值测试，测试后恢复原值。
- **关键失败边界**：目标字节按 UTF-16LE 解码后必须能构成合法 JS 标识符；若含非法码元（本机原合成测试值出现 U+3234 类非法字符），只会得到 `SyntaxError`，不会走 `ReferenceError` getter，不能据此判 CVE 不存在。目标格式/内容不保证“flag 前缀+花括号”；没有合适标识符时需换编码/目标字节或改走其他原语。
- **环境混淆边界**：Puppeteer Firefox 默认可能把 `security.fileuri.strict_origin_policy` 设为 false，使 file 页面 `onerror` 直接得到完整消息、并可直接 `fetch(file://)`；这是自动化配置的未预期宽松路径，**不等于** CVE-2025-5263 机制。CVE 结论必须用 strict=true 或等效跨源隔离条件证明。
- **证据边界**：本地真实浏览器 + 真实 bot + 负对照 + 修复版对照；无平台/远端验收；目标内容为临时兼容合成值；139 修复为版本相关；不把本地 E2 外推到所有浏览器/文件来源。

