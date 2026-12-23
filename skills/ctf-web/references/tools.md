# 本 skill 工具入口

按当前问题选择工具，用 --help 查参数；工具是否可用以发现/功能探针为准。

| 脚本 | 用途线索 |
|---|---|
| `scripts/async_fuzz.py` | 按文件名与 --help 确认当前能力 |
| `scripts/web_lab_sandbox.sh` | 本地 Web 靶场隔离：bwrap + 非特权用户，隐藏 `/root`/后端目录、掩盖 `/flag`、私有 `/tmp`；`--check` 自检，开跑前配合“捷径回归”（见 [web-local-lab-isolation.md](web-local-lab-isolation.md)） |
