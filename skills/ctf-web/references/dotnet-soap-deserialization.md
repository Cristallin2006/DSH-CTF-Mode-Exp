# .NET/SOAP/WSDL 与反序列化 binder 绕过

用于高难度 .NET Web 题：SOAP/WSDL 客户端代理的任意文件写与 WSDL 动态导入 RCE（SOAPwn 2025），以及 Json.NET `TypeNameHandling`/BinaryFormatter/ViewState/binder 黑名单绕过与第三库 gadget 链。基础反序列化见 [deserialization-java-python-dotnet.md](deserialization-java-python-dotnet.md)；Web CVE/版本模式见 [web-cve-patterns.md](web-cve-patterns.md)；文件/SSRF 链见 [file-inclusion-path-traversal.md](file-inclusion-path-traversal.md)、[url-parse-ssrf.md](url-parse-ssrf.md)。

> 边界：本卡综合 2023–2025 公开研究/课程（watchtowr SOAPwn 2025、Piotr Bazydlo .NET binder 研究、Armour Infosec CC BY 4.0、NoorQureshi/security-skills MIT、PortSwigger Top 10 2025）并**原创改写**；未在单题会话中逐项复现。SOAPwn/.NET gadget 链可导致任意文件写/RCE，**只可在本地 .NET 环境或明确授权目标最小验证**；不写题名/WP/flag/实例地址；不覆盖真实系统文件、不加载远程恶意 DLL、不攻击第三方服务；仅取题面所需。

## 1. 版本与适用性（先核对）

- **SOAPwn（2025，watchtowr/Piotr Bazydlo；PortSwigger Top 10 2025）**：
  - 面：**.NET Framework 的 `System.Web.Services.Protocols` SOAP 客户端**（`SoapHttpClientProtocol`/`HttpPostClientProtocol` 等），由 `HttpWebClientProtocol.GetWebRequest(Uri)` 的 `as HttpWebRequest` 无效转换导致：若代理 URL 指向 `file://`（或非 HTTP scheme），返回的 `FileWebRequest` 被当 HTTP 配置但最终原样返回，SOAP 客户端可**覆盖本地文件**（任意文件写）。
  - 升级：**.NET Framework 的 `ServiceDescriptionImporter` 动态 WSDL 导入**——若攻击者控制整个 WSDL（不仅是目标 URL），可把 SOAP service `name` 声明为任意 CLR 类型表达式（泛型+`ExpandedWrapper`/`XamlReader`/`ObjectDataProvider` 等反射 gadget），生成并调用代理方法，形成 **WSDL 驱动的反序列化 gadget 链/预认证 RCE**；不依赖传统序列化 blob。
  - 版本/修复：研究发布时**微软拒绝修补**底层 `GetWebRequest` 无效转换（.NET Framework 仍存在）；受影响产品包括使用 .NET Framework SOAP/WSDL 的应用（如旧 Umbraco 8、PowerShell、SSIS、`wsdl.exe` 生成客户端等场景）；**.NET (Core)/5+ 不含 `System.Web.Services` 的该实现**，但 .NET 5+ 仍有其它反序列化 gadget（见下）；`BinaryFormatter` 在 .NET 5+ 移除不等于安全。**以目标 .NET Framework 版本、产品补丁、是否使用可控 WSDL/代理 URL 为准**；不要把 SOAPwn 套到所有 SOAP/.NET Core 应用。
- **.NET 反序列化/binder**：`BinaryFormatter`/`LosFormatter`/`ObjectStateFormatter`（ViewState）/`NetDataContractSerializer`/`SoapFormatter`；`Json.NET` `TypeNameHandling`（All/Auto）；自定义 `SerializationBinder`/allow-list 防护可被**第三方库/应用特定 gadget** 绕过（Bazydlo 对 SolarWinds Orion 的多轮 CVE：CVE-2022-38108、2022-38111、2022-47503/47504/47507、2023-23836 等，具体以 advisory/版本为准）。.NET 5+ 移除 `BinaryFormatter` 后仍有 `ObjectDataProvider`→`BaseActivationFactory`→`CompilerResults` 等链（依赖库/运行时）。
- **不适用/修复**：.NET Core/5+ 无 `System.Web.Services` SOAP 客户端；WSDL/代理 URL 不可控/仅 HTTPS 固定；.NET Framework 上产品自行限制/禁用动态 WSDL、代理/或应用层修复；Json.NET `TypeNameHandling.None`/严格 binder/allow-list 且无第三方 gadget；ViewState MAC 校验开启；`BinaryFormatter` 禁用；无相关第三方库/反射 gadget。复核触发：.NET Framework/Json.NET/第三方库版本、产品补丁、WSDL/代理配置、binder/allow-list 更新、新 gadget 研究。

## 2. SOAPwn 路径

- **面识别**：目标为 .NET Framework SOAP/WSDL 客户端（企业集成/ERP/旧 CMS/数据工具/SSIS/PowerShell 等）；存在可控的代理 URL/端口/主机、WSDL URL、SOAP 端点、导入/连接配置；响应/错误/代理行为暴露 .NET Framework/SoapHttpClientProtocol。
- **任意文件写**：控制 SOAP 客户端 proxy URL → `file://`/本地路径（或 UNC/路径）→ 触发请求 → `HttpWebClientProtocol.GetWebRequest` 无效转换→`FileWebRequest` 被使用；`SoapHttpClientProtocol`/`HttpPostClientProtocol` **覆盖**目标文件；需要目标可写路径/内容可控/可触发；验证文件内容变化（受控临时文件/目标可回读位置）；不要覆盖系统/无关文件。
- **WSDL 动态导入→RCE**：控制 WSDL 文档（而非仅 URL）→ `ServiceDescriptionImporter` 生成代理；service `name`/类型表达式植入反射 gadget（例如包装 `XamlReader`/`ObjectDataProvider` 之类）；客户端编译/调用时触发 gadget；验证最小回调/命令/受控输出；需要目标允许动态 WSDL 导入/不受信任 WSDL；具体 gadget 依 .NET Framework/程序集/防护；与 [deserialization-java-python-dotnet.md](deserialization-java-python-dotnet.md) 的 .NET gadget 思路互补但投递面不同。
- **其他 SOAP/.NET 面**：WSDL 解析 XML 的 XXE/SSRF、NTLM relay/认证回调、代理凭据泄露、`wsdl.exe` 生成代码；按读者与版本核对；不要默认所有 SOAP 都可 SOAPwn。

## 3. .NET 反序列化与 binder 绕过

- **输入/格式**：BinaryFormatter/ViewState/NetDataContract/SoapFormatter；Json.NET `$type`（`TypeNameHandling != None`）；cookie/session/HTTP body/文件/消息；先确认类型绑定/格式化器/入口和是否验签/MAC。
- **利用**：公开 gadget（`ObjectDataProvider`、`TypeConfuseDelegate` 等）仅在目标运行时/程序集/binder 允许时可用；`ysoserial.net` 可生成候选但需同环境/Binder 适配；ViewState 需 machineKey/关闭 MAC；JSON.NET 需 TypeNameHandling + 可用的 gadget/程序集。
- **binder 黑名单绕过**：目标自定义 `SerializationBinder`/allow-list 只挡公开 gadget 时，枚举实际引用的**第三方库**（如消息/云/文件/配置库）与应用类型中的 `IDeserializationCallback`/`ISerializable`/属性 setter/反射 gadget；第三库 gadget 往往不在黑名单、也未审计；同 `ObjectDataProvider` 家族可换类型/包装；需按目标程序集版本/可用类型验证，不能盲打。
- **.NET 5+**：无 BinaryFormatter 也可能借 `ObjectDataProvider`/XAML/反射/第三方库链；确认运行时/库/启用面；不要假定新版本安全。
- **验证**：本地同 .NET/JDK?（.NET Framework/Core、程序集）复现；证明文件/命令/回调/权限/flag；负对照（TypeNameHandling None、严格 binder、禁用格式化器、补丁/版本、移除第三库）；记录运行时/库/程序集/版本、binder 规则、投递面。
- **边界**：无相关程序集/类型、严格 binder、WSDL/代理不可控、MAC/签名、出站/代理限制、权限/沙箱、.NET Core 无 System.Web.Services、微软不修但产品可自行缓解；不把 SOAPwn 与 Json.NET/BinaryFormatter 混为同一 CVE。

## 4. 验证协议

1. 识别 .NET 类型/版本/框架（Framework vs Core/5+）、SOAP/WSDL/代理配置、序列化入口/格式化器/binder；记录产品/补丁。
2. 本地搭同版本最小项目/服务，复现 SOAPwn 文件写/WSDL gadget 或 .NET 反序列化链；再在授权目标最小验证。
3. 证明实际影响：受控文件写入/读取、命令/回调、权限/flag；不要只靠 500/错误/一次回调；使用隔离文件/测试账号。
4. 负对照：固定代理/WSDL、仅 HTTP/HTTPS、禁用动态导入、TypeNameHandling None、严格 binder、补丁/移除 gadget 库、MAC/签名；确认影响消失。
5. 记录 .NET/库/程序集/补丁、WSDL/代理/序列化配置、请求/回调/文件、边界与本地/远端；不泄露真实凭据；不覆盖系统文件/不加载未授权远程代码。
6. 最小化文件写/执行；测试后清理/恢复；本地占位/模拟结果与远端真实结果分开。

## 5. 失败边界与反例

- .NET Core/5+ 无 System.Web.Services SOAP 实现；SOAPwn 需 .NET Framework + 可控代理/WSDL + 相应产品未缓解；微软不修不等于所有部署都可控输入。
- WSDL 动态导入可能被产品禁用/固定来源/校验；WSDL gadget 依赖程序集/运行时/类型解析；不一定能 RCE。
- Json.NET 需 `TypeNameHandling` 非 None + binder 允许 + 可用 gadget/程序集；严格 binder/白名单/无第三库 gadget 时不成立；旧公开 gadget 可能被拦。
- BinaryFormatter/ViewState 需启用/无 MAC/密钥泄露；.NET 5+ 已移除 BinaryFormatter；ViewState MAC 正确时不成立。
- 文件写需要路径可写/触发/可读；覆盖系统文件会破坏目标；WSDL/代理可控但出站/网络/权限受限可能只能文件写/SSRF。
- 单次错误/500/回调/文件内容相似不证明完整链；需可重复证据与负对照。
- 不要把 SOAPwn 当所有 SOAP 服务漏洞；不要把旧 SolarWinds CVE 套其他产品/版本；不要用真实系统文件/未授权远程 DLL。
- 研究无许可/公开论文/课程：不复制 payload/白皮书/代码；仅原创方法综合与引用。

## 6. 检查清单

- [ ] 已确认 .NET 框架/版本/补丁、SOAP/WSDL/代理配置、序列化入口/TypeNameHandling/binder。
- [ ] 已评估 SOAPwn 文件写/WSDL 动态导入链与 .NET 反序列化/第三方 gadget 候选。
- [ ] 已本地同环境复现，再在授权目标最小验证文件/命令/回调/flag；做负对照。
- [ ] 记录版本/程序集/binder/配置/请求/影响/边界；未覆盖系统文件/未加载未授权远程代码。
- [ ] 未复制研究 payload/代码；本地/远端、占位/真实 flag 分开。
