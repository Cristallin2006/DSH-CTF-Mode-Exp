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
 
## 7. 离线构建、工具链与版本边界（2026-12-23 资料整理）

- **目标库离线构建**：以 CoreNLP 4.5.8 类题为例，整仓 GitHub zip 可能很大/下载慢，但 Maven Central 提供 `stanford-corenlp-4.5.8.jar`（约 9.3 MB）、POM 与可选的 `-models.jar`（约 474 MB）；POM 依赖含 jollyday、lucene 7.7.3、ejml、protobuf-java 3.25.5、joda-time、xalan/xom、jakarta.servlet/json、slf4j 等。Docker 不可用时，可下载 Maven 依赖 + 仅编译补丁修改的源文件/类，替换 classpath 后启动服务器；先用无害 serialized 输入探测入口，再判断是否需要 models jar。**CoreNLP 为 GPLv3**：仅本地运行/参考，不复制其代码进 MIT 仓库；题源/补丁本身 Apache-2.0。
- **版本边界**：CoreNLP 4.5.9 的 changelog 明确提到“security patch recommended for deserialization”，说明 4.5.8 是版本敏感边界；先确认目标 classpath 中的库版本、补丁内容与 JDK/JEP 290 过滤器，再设计 gadget；不要把 4.5.8 的补丁行为套到 4.5.9+。
- **gadget 发现工具链**：静态分析可用 GadgetInspector（MIT，字节码级 magic-method/调用链发现）；已知链/格式可用 ysoserial、marshalsec（均 MIT）；JEP 290 与 OWASP 反序列化 cheat sheet 用于过滤器/白名单/出口边界核对；`readObject`/`readResolve`/`readObjectNoData` 与 `hashCode`/`compareTo`/`equals` 等触发点是系统化检查表。若目标库被专门打补丁，优先从补丁新增/修改的 magic method 入手，再验证字段可控性与副作用（文件读/命令/回连）。
- **本地验证流程**：用与目标相同版本依赖编译 payload → 生成 `.ser` → 通过目标入口（原始流/base64/属性指定 serializer 等）提交 → 观察本地 listener/文件/服务响应；负对照：未补丁/不同版本/过滤器开启/无字段控制时不触发；注意一次性的全局副作用、服务崩溃与重启；最终用未修改服务行为验证，不使用宿主无关文件或真实 flag。
- **许可提示**：官方题源/解法 Apache-2.0；CoreNLP GPLv3；GadgetInspector/ysoserial/marshalsec 为 MIT（保留声明）；ACM 论文与 OWASP 文档仅参考。方法卡只保留通用流程与版本边界，不复制题解 exploit/命令。

## 8. 2026-12-24 本地验证记录（E2，本地/版本绑定）

- 本地真实 Java 服务 + 原始回调验证：按补丁反推库类 `readObject` 入口、字段与命令 sink；用最小序列化载荷触发 `readObject → 命令执行`，listener 收到本地测试目标的回传；含普通文本/错误 SUID/缺字段/关闭端口等负对照，lead 独立复跑一致。
- **限制**：本 run 为 clean-for-Solver（未注入本题专属卡），实际运行 JDK 为 15+ 而原容器为 JDK 8，异常格式/模块行为可能不同；HTTP 500 但回调已成功，不能以 HTTP 状态码判失败；无官方/远端平台验收；其他库/JDK/gadget 需重测。

