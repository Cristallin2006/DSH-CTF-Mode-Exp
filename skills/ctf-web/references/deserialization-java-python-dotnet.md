# 反序列化：Java、Python 与 .NET 路线

用于 Web 题的非可信反序列化/对象注入：从 cookie、session、RPC/消息、JSON/XML、缓存或上传数据识别序列化格式，判断可用 gadget/类型绑定链，并验证到文件/命令/权限/flag 的效果。PHP 生命周期/POP 与 SSRF-Session 链见 [php-unserialize-lifecycle.md](php-unserialize-lifecycle.md)、[php-ssrf-session-pop.md](php-ssrf-session-pop.md)；Node 原型链/VM 见 [node-prototype-pollution.md](node-prototype-pollution.md)；模板注入见 [ssti-template-injection.md](ssti-template-injection.md)；命令/代码执行见 [code-exec-language-specific.md](code-exec-language-specific.md)。

> 边界：本卡由旧版反序列化材料**精选重写**，尚未在单题会话中逐项复现；gadget 可用性高度依赖目标运行时/classpath/库版本/配置，必须实测。不写题名、WP、flag、固定 payload 或实例地址；不要对未授权目标使用 gadget/外连。**反序列化报错或能解出对象不等于 RCE**；需证明目标实际构造/执行了 gadget（命令输出、文件/回调/权限/flag）。

## 1. 识别序列化面与格式

- 输入位置：cookie/session（remember-me、RememberMe、ViewState 等）、POST body、RPC/消息队列、JSON/XML/表单字段、上传文件/元数据、缓存、WebSocket、内部服务响应。
- 识别格式：
  - Java 原生：魔数 `AC ED 00 05`、Base64 `rO0AB`；也可能 gzip/加密/自定义包装。
  - XMLDecoder：`<java ...><object class="java.beans.XMLDecoder">...`；Java XML 序列化/Jackson/Fastjson 等类型字段另查。
  - Python pickle：常见协议 `\x80\x02`–`\x80\x05`/ASCII `(dp0` 等、opcode 结构；可能 Base64/ROT13/gzip 包装。
  - .NET：JSON.NET `$type`/TypeNameHandling、ViewState、BinaryFormatter/DataSet 等；看 Content-Type/错误。
  - PHP：见现有 PHP 卡；不要与 Java/Python/.NET 混用。
- 确定是否真由不可信输入控制、是否验签/加密/受限解码、是否只读；先拿正常样本/错误栈/依赖信息；注意 WAF/编码/IP 限制。

## 2. Java 路线

- **原生反序列化**：`ObjectInputStream.readObject()` 等不可信流；先确认是否有类过滤/JEP 290/白名单；查看 classpath 中的库（响应头/错误/接口/构建文件/依赖泄漏）与已知 gadget 条件，不要盲打固定链。
- **XMLDecoder**：能执行表达式/方法调用；确认解析器是否处理不可信 XML、是否有类型/类白名单；构造调用链时以最小验证（回调/文件/命令）为主。
- **JSON/XML 类型绑定**：Jackson 默认类型、Fastjson、XStream 等可能由字段/类型名触发对象构造；需要库/版本/白名单条件，见 [web-cve-patterns.md](web-cve-patterns.md)。
- **JNDI/LDAP/RMI 类链**：若目标主动拉取远程类/对象，优先在授权范围内用受控服务验证；注意版本/网络限制，不使用公共基础设施。
- **验证**：在同 JDK/classpath 本地复现最小 gadget（命令/文件/回调），再打目标；负对照（禁用 gadget/换无害对象/补丁版本）；记录 JDK/库/过滤边界。

## 3. Python pickle 路线

- 基本：`pickle.loads` 不可信数据可由 `__reduce__`/`__setstate__` 等在反序列化时调用函数；确认是否使用 `pickle`/`pickle.loads`/`shelve`/`Session` 等。
- 包装：Base64/hex/gzip/ROT13、STOP opcode 拼接/多段数据、Werkzeug SecureCookie/Flask session（密钥泄露后重签）等；先还原编码再判断。
- 限制：受限 unpickler（白名单类）、`find_class` 重写、无可用类、沙箱；需要找目标实际加载的类/模块或替代链；无 gadget 时转其他分支。
- 验证：本地同 Python/库版本复现；用最小命令/文件/回调证明，负对照（禁用危险类/净化数据）；不把 pickle 解析错误当执行。

## 4. .NET 路线

- JSON.NET `TypeNameHandling`/`$type`、XmlSerializer/DataContract、ViewState、BinaryFormatter 等；先确认是否启用类型绑定/有无 binder/白名单。
- gadget：`ObjectDataProvider`、`TypeConfuseDelegate` 等依赖框架版本/程序集/绑定器；目标环境（.NET Framework/Core、IIS、权限）决定可用性。
- 验证：在同版本环境本地复现/受控回调；确认目标实际加载并调用；负对照（关闭 TypeNameHandling/换无类型数据/补丁环境）。

## 5. 其他相关面

- **PHP**：长度字段/过滤器、`phar://`/SoapClient/`__wakeup`/`__destruct` 链见 [php-unserialize-lifecycle.md](php-unserialize-lifecycle.md)、[php-ssrf-session-pop.md](php-ssrf-session-pop.md)；不要把 PHP 链套 Java/Python。
- **竞态/TOCTOU**：检查-使用分离（文件/上传/权限/余额）可与反序列化或文件读取组合；需可重复时序证据，不把随机成功当稳定利用。
- **SSTI/命令执行**：反序列化 gadget 最终调用模板/命令时，按消费者验证；不要把“能反序列化”说成“已 RCE”。

## 6. 验证协议

1. 先证明不可信输入控制序列化对象：正常对象/篡改对象/签名/编码对照；识别格式与防线。
2. 枚举可用库/版本/类（错误栈、依赖、接口、构建信息）；选择最小可用 gadget；本地同环境复现。
3. 目标验证用可控效果：命令输出/写入可读文件/受控 OOB 回调/权限变化/flag；记录请求与响应/回调。
4. 负对照：无害对象、移除 gadget/禁用类、补丁/过滤版本、去掉序列化输入；确认差异来自反序列化。
5. 记录 JDK/Python/.NET 版本、库/classpath、过滤器/白名单、网络/权限边界、编码包装；本地/远端、占位/真实 flag 分开。
6. 避免持久化破坏/大量外连；不读取无关文件/凭据；使用授权范围内受控回调。

## 7. 失败边界与反例

- 类过滤/JEP 290/白名单、JDK 版本/模块限制、gadget 缺失或库版本不匹配、网络/反序列化入口禁用会阻断；同 payload 不能跨环境通用。
- pickle 受限 unpickler/无可用类、.NET binder/类型限制、ViewState MAC 校验会改变可利用性。
- XMLDecoder/Fastjson/Jackson 等需要具体配置；仅能解析对象或报错不证明代码执行。
- 反序列化成功但进程在容器/低权限，命令/文件/回调可能被限制；RCE 不代表可读 flag。
- 包装编码/压缩/加密错误会导致解析失败；不要把格式错误当目标拒绝；WAF 拦截不等于无漏洞。
- 竞态/TOCTOU 可能偶发成功；需要重复时序与对照，避免把单次成功宣称为稳定链。
- 不要为了“验证”执行破坏性命令/外传数据；本地占位/模拟结果与远端真实结果分开。

## 8. 检查清单

- [ ] 已识别序列化入口/格式/编码/包装与防线（签名/加密/白名单/过滤）。
- [ ] 已枚举目标运行时/库/版本与可用 gadget 条件，并在本地同环境复现。
- [ ] 已在目标证明最小执行/文件/回调/权限/flag 效果，并做负对照。
- [ ] 已区分 PHP/Java/Python/.NET/Node 链与 SSTI/命令/文件消费者。
- [ ] 记录版本、classpath、限制、编码与本地/远端边界；未破坏数据/外连公共设施。

## 相关高难专题

- Python 类污染 + Perl 符号表跨服务链：[class-pollution-flask-perl.md](class-pollution-flask-perl.md)
- Java 库自定义 `readObject` gadget：[java-custom-readobject-gadget.md](java-custom-readobject-gadget.md)
