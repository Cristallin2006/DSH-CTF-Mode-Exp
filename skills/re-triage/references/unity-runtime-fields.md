# Unity/Mono/IL2CPP 运行态字段路线

用于确认样本为 Unity 游戏/应用、需要从程序集/元数据/运行时对象找到输入校验或结束画面相关字段及取值时。先判运行时类型：**Mono/托管程序集**、**IL2CPP** 或 NativeAOT/其他；三者工具与符号路线不同。相关：[Unity 场景探索](unity-scene-exploration.md)、[白盒/VM 验证边界](../../re-dynamic/references/verification-decoy-triage.md)、[游戏状态派生加密 flag](../../re-dynamic/references/state-derived-encrypted-flag.md)、[游戏壳 pwn](../../pwn-exploit/references/game-pwn.md)、[.NET IL](dotnet-il.md)。

> 边界：不写题名、程序集/类/字段名、偏移或目标值；不同 Unity 版本、构建配置、混淆与热更新方式差异大，必须按当前样本核对。读字段/断点只是观察，验收要回未修改原程序/平台；不读取无关用户数据。

## 1. 判型与材料清单

- 目录/文件：`*_Data/Managed/*.dll`（Mono）、`GameAssembly.dll` + `*_Data/il2cpp_data/Metadata/global-metadata.dat` 或 `libil2cpp.so` + `global-metadata.dat`（IL2CPP）、`UnityPlayer.dll`/`libunity.so`、AssetBundles/Addressables、`resources.assets`/`level*`/`sharedassets*`。
- 记录样本 SHA-256、Unity 版本（`globalgamemanagers`/日志/`ProjectSettings`/PE 版本信息）、平台/架构、是否加壳/混淆/热更新。
- 先列所有游戏/热更新程序集/元数据与加载顺序；`Assembly-CSharp.dll` 之外可能存在校验 DLL、热更 DLL、资源内脚本或 native 侧逻辑。只从第一个文件读到明文不代表它是最终校验值。

## 2. Mono/托管程序集路线

1. 列 `*_Data/Managed` 程序集及其哈希；用 dnSpyEx/ILSpy 打开，找输入控件、校验函数、成功/结束 UI、静态构造/字段赋值。
2. 从入口/输入/UI 反向追字段：标 `static`、实例、构造赋值、资源反序列化赋值、运行期覆盖；搜索赋值点与引用点，记录对象实例与调用时刻。
3. 加密材料分开记密文、key/IV、来源程序集/字段；不要只凭静态解密成功判原游戏接受。
4. 运行态用 dnSpyEx 断点/字段读取、Mono 调试器或受控 hook；若 Wine/Windows 行为不同，记录最小差分并在隔离原生 Windows 复验。

## 3. IL2CPP 路线

1. 匹配 Unity 版本与架构，使用 Il2CppDumper/Cpp2IL/AssetRipper 等从 `GameAssembly`/`global-metadata.dat`/`libil2cpp.so` 还原类型、方法与字段；保留工具版本/输出哈希。
2. **静态偏移 vs 运行时**：dump 出的字段偏移可能因版本/构建/加载而变化；运行时通过类型/方法指针或内存扫描定位实例，再回读/写入；不要硬套偏移。
3. 字段可能被加密/混淆、拆成多个对象或由 native 侧读写；结合字符串/方法交叉引用、资源与 UI 行为确认候选。
4. 资源/场景中的初始值与运行期构造值分开；热更新/AssetBundle 可能在启动后覆盖。

## 4. 验证与负对照

- 用原游戏未修改进程：同一入口输入候选与一字节变体，记录 UI 原文/截图、进程/窗口、样本哈希与环境；静态离线解密只证明公式能产出字符串。
- 原游戏拒绝时回查第二密文、实例字段、加载顺序与执行分支，不直接归因为“flag 格式不对”。
- 断点/补丁/hook 只用于找分支/观察；验收回未修改游戏或平台真实接受；若靠注入/强制状态到达画面，明确记“注入验证”，不写自然通关。
- 记录 IL2CPP/Mono/Unity/平台版本与失败边界：混淆、裁剪、AOT、加密资源、反调试、Wine 差异、偏移漂移、热更新覆盖。

## 5. 输出清单

程序集/元数据清单与哈希、字段赋值链与运行时实例、正/负例回执、注入 vs 自然路径、原程序/平台验收状态、仍待排除的候选来源。不要把某题的密钥/字节常量/偏移写成通用规则。

## 6. 相关卡

[Unity 场景探索](unity-scene-exploration.md)、[.NET IL 路线](dotnet-il.md)、[验证/诱饵 triage](../../re-dynamic/references/verification-decoy-triage.md)、[状态派生加密 flag](../../re-dynamic/references/state-derived-encrypted-flag.md)、[游戏壳 pwn](../../pwn-exploit/references/game-pwn.md)
