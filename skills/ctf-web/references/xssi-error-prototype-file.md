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
