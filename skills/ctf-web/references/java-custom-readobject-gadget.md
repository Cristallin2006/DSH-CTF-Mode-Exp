# Java 库自定义 readObject gadget：从补丁/字段到命令执行

用于 Java Web 服务的反序列化入口没有现成 ysoserial 链、但 classpath 中的库被改动/存在自定义 `readObject`/`readResolve` 等魔方法的题：找到一个可序列化类，其反序列化过程会调用带副作用的方法（执行命令、写文件、发起请求），用其可控字段构造对象并序列化提交。重点是**读补丁/源码找新增或改动的生命周期方法 + 精确构造对象**，而不是盲打通用 gadget。

> 边界：本卡由 GCTF 2025 Web 公开 WP 与补丁分析整理，未本地复现；gadget 依赖具体库版本、补丁、classpath、JDK 与过滤器，必须按目标实测。不写题名、WP、flag、固定命令或实例地址；只在授权/本地隔离靶场验证。**反序列化报错/能构造对象不等于 RCE**；需看到命令/文件/外带证据。

## 1. 识别反序列化入口

- 常见入口：HTTP body 原始流、Base64/hex 包装、Content-Type 特定格式、查询参数（如 `inputFormat=serialized`、`properties={"inputFormat":"serialized","inputSerializer":"..."}`）、RPC/RMI/JMS/缓存、上传文件。
- 观察错误/响应：类名、`ObjectInputStream` 栈、反序列化器名称、库版本；对照应用源码/依赖清单确认哪些类被允许、是否有 JEP 290 过滤器/白名单、是否先解压/解密。
- 先做基线：发送**无害**序列化对象（如 JDK 简单对象）看是否被解析/错误形态；确认入口消费的是原始序列化流还是外层封装（表单/JSON/base64）。

## 2. 从源码/补丁找 gadget 候选

- 获取依赖与版本（`pom.xml`/`build.gradle`/lockfile/错误栈/静态资源/镜像标签）；若题目提供补丁/源码，重点看：
  - 新增的 `private void readObject(ObjectInputStream ois)`、`readResolve`、`readExternal`、`writeReplace` 等；
  - 这些方法在 `defaultReadObject()` 后调用了什么：训练/加载/执行流程、`Runtime.exec`/`ProcessBuilder`、脚本/模板求值、文件读写、网络请求、反射调用；
  - 被调用方法使用了哪些**可序列化字段**（命令、路径、URL、classifier 参数、输出文件、模板、脚本）；是否用字段拼接命令行/参数；能否控制参数注入/前缀命令。
- 典型模式：某 ML/NLP/工具库的工厂类在 `readObject` 后调用 `trainClassifierBasic(null)`/加载外部工具/写临时文件/执行命令；构造器执行命令或写文件；字段名/构造器参数映射要按反编译源码确定。
- 其他可用面：`TemplatesImpl`、`PriorityQueue`/`HashMap` 触发 `compareTo`/`hashCode`、动态代理 `AnnotationInvocationHandler`、库内 `readObject` 链；但若目标有白名单/无常见 gadget，优先找题目特意改动的类。
- 构造器与字段：`ObjectOutputStream` 只序列化可序列化类；`readObject` 会按字段名/类型还原；某些字段 `transient` 不还原、`readObject` 可能自行重算/校验；必要时用反射设置字段/`serialVersionUID` 对齐。

## 3. 构造 payload 与侧效应

- 写一个本地 Java 程序，依赖与目标**完全相同的库版本/补丁**，构造目标类实例，设置可控字段（命令/文件路径/监听地址等），`ObjectOutputStream.writeObject` 输出 `.ser` 字节；记录生成脚本与类路径。
- 先选**可观测、低破坏**的副作用验证：让服务读取/回传已知文件、发起回连、写临时文件/标记；不要一上来执行破坏性命令。
- 命令注入/外带注意：
  - 若库把可控字符串拼进命令行，可能需要用 `;`/`&&`/引号/空格分隔注入点；记录应用追加的垃圾参数，构造能让 shell 解析为独立语句的命令（如前后分号、注释、`wget --post-file=...` 到监听端口）；
  - 有 egress 限制时用 HTTP 回连/写可读路径/DNS/时间盲注；目标端命令/工具（wget/curl/bash）可用性需确认；
  - 若目标以低权限运行，只能读该用户可读路径；若题目提供只读 flag/专用 reader，应设计能执行/读取的路径。
- 提交：把 `.ser` 按入口封装（原始 body/base64/JSON 属性）；监听回连/等待副作用；记录请求、响应、服务日志（若有）与回连数据。

## 4. 验证、失败边界与反模式

- 验证：使用未修改目标/服务；入口确实反序列化后触发副作用（回连/文件内容/执行输出）；命令/文件读取结果对应题目本地 flag（不读取宿主无关文件；见 [web-local-lab-isolation.md](web-local-lab-isolation.md)）；保存生成脚本、`.ser` hash、请求与回连日志。
- 失败边界：
  - JEP 290 过滤器/类白名单、JDK 版本、`serialVersionUID` 不匹配、字段被 `transient`/校验、构造器/readObject 抛异常；
  - 库版本/补丁差异（同一类上游没有 `readObject` 或行为不同）；classpath 缺少依赖；`readObject` 执行顺序/初始化依赖；
  - 命令/参数注入点受引号/转义/长度限制；egress/监听不可达；目标容器无 shell/wget；一次性/崩溃后服务不重启；
  - 反序列化入口需要认证/前置状态或特殊 Content-Type；外层编码（gzip/base64/自定义头）未正确封装。
- 反模式：只生成对象/看到异常就断言 RCE；把本地同版本构造的成功直接套到远端不同补丁；忽略入口封装/认证；使用破坏性/外连无关地址；把静态读到的宿主文件当 flag。

相关：[deserialization-java-python-dotnet.md](deserialization-java-python-dotnet.md)、[web-cve-patterns.md](web-cve-patterns.md)、[code-exec-language-specific.md](code-exec-language-specific.md)、[web-local-lab-isolation.md](web-local-lab-isolation.md)
