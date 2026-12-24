# 本 skill 工具入口

按当前问题选择工具，用 --help 查参数；工具是否可用以发现/功能探针为准。

| 脚本 | 用途线索 |
|---|---|
| `scripts/_android_tools.py` | _android_tools.py - android-re scripts 共享的 Android SDK 工具探测与调用层. |
| `scripts/apk_oracle.py` | apk_oracle.py - 一键真机 oracle：模拟器内逐候选验证 flag，正负对照成对出报告. |
| `scripts/apk_triage.py` | apk_triage.py - APK 一条命令分诊（签名 / Manifest / 逐 dex 自有类统计 / 可疑 API / flag 全扫）. |
| `scripts/axml_decompile.py` | axml_decompile.py - 二进制 AndroidManifest.xml（AXML）→ 文本 XML. |
| `scripts/dex_disasm.py` | dex_disasm.py - Dalvik 反汇编（包官方 apkanalyzer，内置自检）. |
| `scripts/dex_index.py` | 被动发现、可重建 DEX 方法/使用点索引、精确分页、显式 JADX 类导出；见 dex-static-index.md。 |
| `scripts/dex_triage.py` | dex_triage.py - 多 dex 枚举与扫描（类/方法/字符串 + 包前缀过滤 + 关键词扫描）. |

## Android SDK / 模拟器入口（本机已注册，2026-12-24）

| 项 | 路径/命令 | 说明 |
|---|---|---|
| SDK | `/root/android-sdk`（platforms 33/36、build-tools、cmdline-tools、emulator 37.2.12.0） | `ANDROID_HOME=/root/android-sdk` |
| emulator | `/usr/local/bin/emulator` → `/root/android-sdk/emulator/emulator` | 本机 AVD guest GLES 实测最高 3.0/3.1；需 ES3.2 的应用不能用该 AVD 正常启动（需真机/其他镜像）；隔离 AVD 放工作区 AVD_HOME，不读旧 AVD 用户数据 |
| avdmanager/sdkmanager | `/usr/local/bin/avdmanager`、`/usr/local/bin/sdkmanager` | 创建/管理隔离 AVD；下载组件前核对许可/磁盘/网络 |
| adb | `/usr/bin/adb` | 安装/驱动/日志/截图；不把模拟器/仿真结果当目标平台接受 |

`apk_oracle.py` 与 devcie 驱动仍以实际设备/模拟器能力为准；ES3.2 检查失败属于环境边界，不证明应用无解。
