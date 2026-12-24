# 本 skill 工具入口

按当前问题选择工具，用 --help 查参数；工具是否可用以发现/功能探针为准。

| 脚本 | 用途线索 |
|---|---|
| `scripts/pyinstaller_extract.py` | pyinstaller_extract.py - PyInstaller 解包一条龙（五题复盘 B3）。 |
| `scripts/upx_repair.py` | upx_repair.py - repair tampered UPX headers so `upx -d` accepts the file. |

## 外部 UE/Ghidra 工具（本机已注册，2026-12-24）

| 工具 | 路径/入口 | 用途与边界 |
|---|---|---|
| `repak` | `/usr/local/bin/repak`（0.2.3） | UE `.pak` 列表/解包；Oodle 库在 `/opt/ctf-tools/ue/repak/`；版本/哈希留档 |
| `retoc` | `/usr/local/bin/retoc`（0.1.5） | UE5 IoStore `.utoc/.ucas` 提取、`to-legacy` UAsset/Map 转换；Oodle 库在 `/opt/ctf-tools/ue/retoc/`；转换后仍可能缺字段，不宣称完整还原 |
| `analyzeHeadless` / Ghidra RPC | `/usr/local/bin/analyzeHeadless`；`skills/ghidra-core/scripts/rpc_driver.py ensure` | native/VM/loader 分析；不要只凭 `command -v` 判缺失；host 重载后 ensure 重启 daemon |
| Android SDK/emulator | `/usr/local/bin/emulator`、`avdmanager`、`adb` | APK 运行/观察；本机 AVD guest GLES 最高 3.1，ES3.2 应用需真机/其他镜像；不把模拟器启动当原程序验证 |

工具可用性以 `skills/ghidra-core/scripts/doctor.py --quick` 与 `analysis-session discover` 实测为准；`/opt/ctf-tools/ue` 是本次第二 run 下载固化，不含题目数据。
