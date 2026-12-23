# Node 原型链污染与 VM/模板逃逸

用于 Web/Node 题的原型链污染：从 JSON/查询/合并/库解析找到污染源，观察 `Object.prototype` 被写入的属性，再寻找依赖 options/配置/模板/VM 的 gadget，最终到权限/文件/命令/flag。反序列化链见 [deserialization-java-python-dotnet.md](deserialization-java-python-dotnet.md)；模板注入见 [ssti-template-injection.md](ssti-template-injection.md)；命令/语言执行见 [code-exec-language-specific.md](code-exec-language-specific.md)；客户端污染见 [client-side-xss-csp.md](client-side-xss-csp.md)。

> 边界：本卡由旧版 Node 原型链材料**精选重写**，尚未在单题会话中逐项复现；库/Node/框架版本与对象合并路径决定可利用性，必须实测。不写题名、WP、flag、固定 payload 或实例地址；避免持久污染/DoS/破坏服务，使用可控属性与隔离实例。**请求中带 `__proto__` 或对象能解析不等于污染成功**；需证明服务端对象属性被写入并影响 gadget/行为。

## 1. 找污染源与写入点

- 输入面：JSON body、查询参数、表单、配置/设置接口、merge/deep-merge/assign/clone、库的路径解析（`a.__proto__.x`、`constructor.prototype`、`__proto__`）、YAML/模板选项、缓存/会话序列化。
- 常见库：lodash.merge（旧版）、merge、deep-extend、qs（旧版）、flatnest 等；版本决定是否已修复；`JSON.parse` 自身产生的 `__proto__` 是 own property，需要后续 merge/assign 才可能污染。
- 观察是否污染：让服务端写出一个受控属性（如标记/角色/选项）并在响应/行为中体现；或让某对象缺少自有属性时落到原型值；没有可观察差异时不要只靠单次请求猜。
- 对象图/合并语义：递归 merge 是否遍历 `__proto__`/`constructor.prototype`；是否阻止但存在 `seek`/路径解析/循环引用绕过；数组/对象/字符串转换。
- 先确认服务端/客户端：Node 服务端污染影响后续请求/全局对象；浏览器端污染影响 DOM XSS gadget；两者后果不同。

## 2. 从污染到 gadget

- **选项/配置 fallthrough**：库读取 `options?.x`、`settings.y` 等可选属性；调用方未提供时从原型继承；污染后改变行为（启用求值/关闭校验/打开路径/设置回调）。
- **模板引擎**：Pug AST/选项、EJS options、Handlebars helper 等；污染 `block`/`escapeFunction`/`client`/`compileDebug` 等可导致代码执行或 XSS；必须匹配模板引擎/版本与渲染路径。
- **子进程/命令**：`child_process` 的 options（`shell`、`env`、`argv0`、`NODE_OPTIONS` 等）若从污染对象继承，可影响命令执行；需要能触发子进程的 gadget。
- **权限/业务**：`isAdmin`、`role`、`verified`、`balance`、`template`、`path`、`redirect` 等属性被继承，导致权限/逻辑绕过；需要服务端实际采用该属性并证明数据/动作/flag。
- **文件/网络**：路径/URL/回调/代理选项被污染；按文件/SSRF 消费者验证。
- **Node VM/sandbox**：`vm` 不是安全边界；若应用把用户代码/模板放进 `vm`，检查 `this.constructor.constructor`、`process`、`require`/`mainModule`、ESM/CommonJS 差异、`document.write`/Happy-DOM 等宿主对象泄漏；污染可作为启用求值/绕过选项的前置。
- **客户端 gadget**：DOM XSS 中 `Object.prototype` 注入（如 `srcdoc`/`src`/`textContent` 选项），浏览器端污染 + 危险 sink；不要与服务器端混淆。
- **链式**：污染 → 选项/模板/VM → 文件/命令/权限 → flag；分步验证每环，不用“能污染”跳过中间证据。

## 3. 验证协议

1. 先找可控合并/解析入口与版本；用无害属性/标志验证是否真的写入服务端原型，做负对照（patched 库、普通属性、阻止 `__proto__` 的输入）。
2. 找到依赖默认属性的 gadget；先证明属性改变对行为有影响（渲染/权限/命令/文件），再证明最终数据/动作/flag。
3. 本地同 Node/库/框架版本复现；记录对象路径、属性、版本、是否污染全局、请求边界。
4. 若为 VM/模板逃逸，证明宿主函数/进程访问与最终输出；区分“执行了 JS”与“能拿 flag/命令”。
5. 记录污染是否持久、其他请求是否受影响、清理/重置方式；避免把测试污染残留；远端/本地、占位/真实 flag 分开。
6. 负对照：删除污染字段、换不继承的对象、补丁库、不同版本；检查是否 WAF/JSON parser 拦截。

## 4. 失败边界与反例

- `Object.create(null)`/`Object.freeze`/`Map`、库已修补、`JSON.parse` 后未合并、WAF 过滤 `__proto__`/`constructor` 等会阻断；版本敏感。
- 污染成功但无 gadget/调用方不接受原型属性 → 无实际影响；仅有 `isAdmin` 被继承不等于服务端授权通过。
- VM 逃逸依赖宿主对象跨越/上下文版本；ESM 与 CommonJS、Node 版本差异大；不能把 `vm` 当沙箱。
- 模板/子进程/文件 gadget 依赖具体库与调用；原型属性可能被自有属性覆盖或被后续校验清除。
- 客户端污染与服务器端污染不可混用；浏览器版本/DOM 行为不同。
- 污染可能破坏服务稳定性/触发 DoS；不要盲目写入危险属性（如全局选项、数组方法）。
- 只响应差异/报错不证明污染；需可观察属性/行为与负对照。

## 5. 检查清单

- [ ] 已定位服务端/浏览器端污染源、合并语义、库/版本与可控属性，并验证确实污染（负对照）。
- [ ] 已枚举 options/模板/子进程/权限/文件/VM 等 gadget，逐步验证影响。
- [ ] 若为 VM/模板逃逸，已证明宿主访问/输出/flag；区分 JS 执行与命令/数据成功。
- [ ] 记录版本、对象路径、持久性/影响范围、失败边界与清理；本地/远端分开。
- [ ] 未使用破坏性/持久污染或 DoS；只取解题必需证据。

## 相关高难专题

- Python 类污染/Flask 配置 + Perl 符号表污染（跨语言类比）：[class-pollution-flask-perl.md](class-pollution-flask-perl.md)
