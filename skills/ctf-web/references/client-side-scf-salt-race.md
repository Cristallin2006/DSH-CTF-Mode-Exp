# 共享安全源 iframe shim：salt/origin 绑定与客户端竞态

用于“文件预览/富文本/沙箱渲染器”类浏览器题：应用把用户内容交给共享安全源 shim iframe 渲染，shim 通过 `postMessage` 接收 `body/mimeType/salt` 并用 `location.replace(blobURL)` 执行；origin/hash 由产品、调用方 origin 与 salt 计算，salt 用来隔离同源 iframe。攻击面在 **salt 可预测/可重复 + iframe 复用 + onload/reload 竞态 + shadowRoot 访问**。

> 边界：本卡由 GCTF 2025 Web 公开 WP 与源码整理，未完整复现；浏览器调度/进程隔离/版本相关，必须按目标 Chrome/Firefox 实测。不写题名、WP、flag、固定 salt/hash 或实例地址；只在本地隔离靶场/bot 验证，不读取无关真实数据。**看到 salt 或算出 origin 不代表已读 flag**；需证明 iframe 同源、能执行脚本并读到目标文档。

## 1. 建模 shim 与信任边界

- 观察 shim iframe URL：通常形如 `https://<hash>-<suffix>.usercontent.goog/.../shim.html?origin=<appOrigin>`；`hash = H(product || salt || appOrigin)`（按实际源码核对拼接/哈希算法）。
- shim 行为：
  1. 校验 `evt.origin == originFromUrl` 且 `hashFromUrl = H(product, originFromUrl, evt.data.salt)`；
  2. 创建 `Blob([evt.data.body], {type: evt.data.mimeType})`；
  3. 向 `evt.ports[0]` 或父页面发 "Reloading iframe" 确认；
  4. `location.replace(URL.createObjectURL(blob))` 执行内容。
- `salt` 目的：即使两个 iframe 在同一安全源，也因 salt 不同而拥有不同 origin，避免互读；但若攻击者能预测/复用 salt，可让恶意内容与目标 flag 文档落在**同一个 origin**。
- 检查应用侧：
  - 是否只有**一个** iframe 复用；`onload` 监听如何注册/移除；
  - 文件 salt 生成：cached 模式（内容/文件名 hash）vs non-cached（`Math.random()` 派生，如 5 个随机数拼 base36）；
  - 是否暴露 `postMessage` 文件分享（自定义 body/mime/filename/cached）、`slow`/大数组等主线程阻塞入口；
  - shadowRoot / 跨域封装是否阻止父页面直接拿 iframe；是否有其他同源引用方式；
  - 目标（flag）以什么模式/内容存在：通常由 bot 以 non-cached 文件加入，因此 salt 随机。

## 2. 信息收集与目标

- 先正常分享 caches/non-cached 文件，观察：
  - 应用如何计算/提交 salt；`onmessage` 广播是否带 `msg.data.salt`；
  - 渲染后 inside iframe 的代码是否可读 `onmessage` 的后续消息（content 可执行 JS，可监听 salt 泄漏）。
- 目标：构造一个与 flag iframe 同 origin 的 XSS 文档，读取其 DOM/内容，再外传。
- 关键难点：flag 的 salt 是随机的且 iframe 只有一个；需要**在渲染 flag 前泄露/预测 salt**，并让恶意 cached 文件的 origin 与之相同。

## 3. 竞态：让应用把新 salt 再发给已渲染内容

- 应用注册 `onload` → 发 `{body,mimeType,salt}` → 等 "Reloading iframe" → 移除监听。若 iframe 被重定向/再次 onload，旧监听可能再次触发并重发内容/salt。
- 一个可尝试的竞态模式：
  1. 分享一个会自我重定向的文件（例如 `setTimeout(() => location = URL.createObjectURL(new Blob([document.documentElement.innerHTML], ...)), ...)`）；
  2. 分享带盐文件（如 cached 盐泄漏器或 non-cached 目标），或反过来；
  3. 在主线程用大循环/大 `postMessage` 传输/数组长度 gadget 阻塞应用，让 shim/iframe 在独立进程里完成渲染与事件调度；
  4. 解阻后应用收到旧 onload，把 salt 发给已经渲染的泄漏文件；随后 "Reloading iframe" 到达并移除监听。
- 成功判据：泄漏文件收到本应给另一个文档的 salt；记录事件顺序、耗时与重试次数。
- 浏览器差异：
  - Chrome 进程隔离 + 多 iframe 调度使竞态极难；需精确控制延迟与阻塞；
  - Firefox 对“慢主线程 + reload 事件”的调度不同，可能只需大 buffer 阻塞即可让 onload 先到；
  - 同一策略未必跨浏览器通用；分别记录 Chrome/Firefox 版本与结果。
- 阻塞 gadget 来源：分享接口的 `files.length` 大循环/宽松比较、`slow` 计数、`postMessage` 大 ArrayBuffer 传输、主线程重计算；不要依赖单一 gadget，先测量阻塞时长与事件时序。

## 4. 预测随机 salt 与匹配 origin

- 若 non-cached salt 由 `Math.random()` 生成：
  - 从泄漏的 salt 得到若干连续随机数（如 5 个 base36 编码数）；需要 PRNG 状态恢复/预测模型；
  - V8 与 SpiderMonkey 算法不同；V8 存在缓存块刷新（如 64 个数一批），公开预测器可能只支持少量输出，需要能生成大量后续随机数/恢复初始状态；
  - 生成数千个预测候选，寻找满足长度/字符集约束的 salt（如拼起来 < 51 字符，使后续 hash/cached 文件名逻辑可对齐）；
  - 用长 salt（超过阈值）的 non-cached 文件“烧掉”不合适的随机序列，直到目标 iframe 的 salt 落入可预测/可构造范围；
  - 在预测 salt 对应的安全源上，用 cached 模式（salt = H(内容/文件名)）分享恶意 XSS 文件，使应用/浏览器把该 iframe 与 flag 文档放到同一 origin；需要理解 cached salt 如何从文件名/内容 hash 得出，并让文件名/内容满足短 hash 条件。
- 注意时间窗：预测/烧盐/渲染之间 bot 超时（通常数分钟）与事件循环延迟。

## 5. 读取与验证

- 取得同源 iframe 引用：若 iframe 在 shadowRoot 内，需要先通过构造的 origin/引用/句柄拿到窗口对象（例如分享一个会定位/持有 iframe 的页面，或利用同源缓存/URL）；记录实际可访问的 `contentWindow`/`contentDocument`。
- XSS 文件读取目标 iframe 内容或 `postMessage` 拿 flag；可靠外传（`fetch`/`sendBeacon`/父页面 postMessage），确认内容为目标 flag。
- 证据：泄漏的 salt/随机数、PRNG 预测输出、cached hash/origin 匹配、竞态事件日志、同源读取与 flag 外传；再做未预测/不匹配 salt 的负对照（读不到）。
- 边界：shim 的 origin/hash 构造版本、产品字符串、salt 长度阈值、PRNG 实现/缓存刷新、浏览器进程调度、iframe 数量、shadowRoot/同源策略、bot 超时、cached/non-cached 逻辑变化；公开 predictor 可能不适用当前 V8。
- 反模式：只泄漏 salt 就断言解出；忽略 salt 隔离直接 postMessage 到 shim；把 Chrome 的时序结论套 Firefox；不记录浏览器版本/PRNG；不验证同源实际读到 flag。

相关：[client-side-xss-csp.md](client-side-xss-csp.md)、[xs-leaks-browser-side-channels.md](xs-leaks-browser-side-channels.md)、[race-conditions-single-packet.md](race-conditions-single-packet.md)、[web-local-lab-isolation.md](web-local-lab-isolation.md)

## 7. 补充资料与本地复现要点（2026-12-23 资料整理）

- **官方设计资料**：Google Bug Hunters 的共享安全源 shim 设计文章（Beyond Sandbox Domains）可作为威胁模型/架构背景；官方公开 WP/题源给出 salt/origin hash、cached/non-cached、one-iframe、onload/reload 竞态与进程阻塞细节；HackTricks 的 postMessage 主线程阻塞页可作 race 参考（CC BY-NC，仅参考）。方法卡只保留机制，不复制其 payload/代码。
- **PRNG 细节（V8）**：`Math.random()` 为 xorshift128+（128-bit 状态、53-bit 输出），V8 有 64 项输出缓存；连续 4 个输出可用 z3 恢复状态（现代 V8 13.6 的 PoC），但旧公开预测器常只适用于 <64 个输出；黑盒工具可处理乘数取整后样本。预测需**匹配目标浏览器/V8 版本**：原 Dockerfile 可能未 pin Chrome，而本地 Chrome 153 与赛事时 Chrome 137/138 的 V8/cache 行为可能不同；应使用 Chrome for Testing 固定版本并在记录中写明。Firefox 侧有独立 SpiderMonkey predictor（MIT 参考），算法不同，不可混用。
- **本地复现前置**：此类共享 shim 预览应用通常监听独立端口（如 1338），bot 访问固定页面并要求页面含特定标题文本；`safe-frame.js` 把 iframe 指向 `https://<hash>-<suffix>.scf.usercontent.goog/.../shim.html?origin=...`，即依赖真实 SCF 主机或可控通配 HTTPS 的本地 mock。没有 SCF 主机时，先判断能否安全地搭本地 mock（自签/Wildcard 证书、hash/origin 语义、shim 校验逻辑），否则不要宣称完成本地端到端复现；可先做离线 salt/PRNG/origin 计算与协议级验证。
- **版本/验证补充**：记录 Chrome/Firefox 精确版本、V8/SpiderMonkey 版本、Puppeteer/Playwright 版本、SCF shim 来源；正对照“预测 salt → cached 文件同源 → 读目标文档”，负对照“错 salt/停用伪造/未烧盐/不同 V8 预测失败”。真实条件无法同时满足时，明确标注为离线/部分复现，不把 WP 或第三方 公开复盘 的结果当本地结果。
- **许可提示**：官方题源/WP 为 Apache-2.0；V8/SpiderMonkey/UDP 预测工具多为无 license 或 MIT，前者仅参考/独立实现；不要把 WP/第三方 exploit 原文或代码复制进方法卡。

## 8. 2026-12-24 本地可行性探针（仍为 E1，未本地解出）

- 真实 SCF 主机在本地环境 DNS 可解析（IPv4），但 HTTPS 连接失败/超时，无法直接使用真实 shim。
- **最小 mock 传输可行性**：Chrome 153 下用 `--host-resolver-rules` 把 `*.scf.usercontent.goog` 映射到本地、`--ignore-certificate-errors` + 自签通配证书 + 本地 HTTPS 服务，可成功加载 mock shim 页面（HTTP 200）。说明“通配 host + 本地 TLS/mock”这一层可搭。
- **未验证/阻塞**：完整 shim 的 origin/hash 校验、`postMessage`/MessageChannel/`Reloading iframe` 协议与 blob 重载尚未按真实实现联调；Chrome 版本未固定（本机 153），SCF salt 使用 `Math.random`，PRNG 预测与 V8 构建强绑定，需匹配的 Chrome for Testing/V8 版本与预测器；本地 app/bot/端口冲突与完整竞态验证成本高。
- **结论**：传输 mock 可行性为 GO；完整 Postviewer 类本地复现暂缓（no-go for now）。本卡仍为资料/公开复盘级 E1，不声称本地复现；后续需固定 V8/Chrome 与实现完整 shim 后再评估。

