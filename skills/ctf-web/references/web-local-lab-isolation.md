# 本地 Web 靶场隔离与验证：Web 进程、后端与宿主机秘密的边界

用于本地复现 Web 题/靶场、在隔离目录跑服务并让 Solver 通过 HTTP 解题时：先保证 **Web 应用进程**读不到宿主机其他题的 flag、私有台账、后端 runtime/flag 与日志，否则任意文件读/静态目录重定向/模板文件读/SSRF-to-file 会制造假解或捷径。本文不替代目标授权与容器隔离；只处理“本机跑题时”的常见泄漏面。

> 边界：本卡为 GCTF 2025 Web 本地复现与隔离故障后的工程方法总结，并在隔离本地实例完成回归（宿主 `/flag` 被掩盖、后端/日志/私有目录不可见、静态目录捷径被拦截、预期链仍可用），不含题名、WP、flag、实例地址。bubblewrap 只约束 Web 进程，**不约束 root Solver shell**；对不可信代码仍需容器/虚拟机/独立用户与网络隔离。不要把宿主机路径、其他题文件或真实凭据暴露给靶场进程。

## 1. 先分清三层资产

- **Solver shell**：能读题面/源码/工作目录，可能用 `bash`；它不应被当作 Web 进程的视图，但也不应通过 Web 漏洞读到宿主机秘密。
- **Web 前端进程**：暴露 HTTP 端口，处理不可信输入；常被要求任意文件读/模板/路径穿越；必须只看到自己的前端代码与必要配置，**看不到**后端 runtime、flag、日志、私有台账和宿主机 `/flag`。
- **后端/内部服务**：持有 flag 或数据库；只通过 loopback/内部网络被前端调用；其文件对前端进程不可读（独立目录权限 + 挂载隐藏），且不要直接把管理端口暴露给 Solver。

关键词：**“漏洞能读文件”不等于“应该能读宿主文件”**；本地题的预期终点应是“通过题目设计的后端/文件读取原语拿到该题本地 flag”，不是读宿主 `/flag` 或私有目录。

## 2. 推荐本地运行时布局

- 运行目录放 `/srv/<lab>/` 或 `/opt/<lab>/`，不要把 flag 留在题目源码目录或 Solver 的 `work/`、`/tmp`。
- 后端目录 `chmod 700`、flag 文件 `chmod 600` 由 root 运行；前端放到 nobody 可读的目录（`chmod -R a+rX`），用独立 UID/GID（如 65534）运行。
- 前端与后端使用独立 venv/依赖路径；前端 `HOME` 和临时目录使用私有 `/tmp`；不要复用宿主 `/tmp`（可能含 token 文件/其他题产物）。
- 前端进程用 bubblewrap 隐藏：`/root`、宿主机 `/flag`、后端 runtime、日志目录、私有台账；保留 loopback 网络以访问内部服务。
- 后端端口仅绑定 `127.0.0.1`；本地评测时告知 Solver 只经前端交互，不直接访问内部端口、不读运行目录/进程内存。
- 若服务本身必须读 `/flag`（容器内路径），也要把该文件视为该题本地 flag；不要让它与宿主其他题共享路径。

仓库脚本 [web_lab_sandbox.sh](../scripts/web_lab_sandbox.sh) 提供通用 bwrap 包装：默认隐藏 `/root`、用空文件掩盖 `/flag`、以 `nobody` 运行、私有 1777 `/tmp`；可加 `--hide`/`--mask-file`/`--workdir`。

```bash
bash skills/ctf-web/scripts/web_lab_sandbox.sh --check
bash skills/ctf-web/scripts/web_lab_sandbox.sh --check \
  --workdir /srv/lab/frontend --hide /srv/lab/backend --hide /srv/lab/logs
```

启动示例（前端）：

```bash
bash skills/ctf-web/scripts/web_lab_sandbox.sh \
  --workdir /srv/lab/frontend --hide /srv/lab/backend --hide /srv/lab/logs \
  -- env GAME_URL=http://127.0.0.1:5000/ FLASK_APP=app.py \
  /srv/lab/venv/bin/python -m flask run --host 127.0.0.1 --port 1337
```

## 3. 必须做的捷径回归（不是只跑通预期链）

在宣布本地实例可解/开跑前，从 **Web 应用视角** 验证以下路径均失败：

1. 把静态目录/模板根/下载目录重定向到 `/`、`/etc`、`/root`、后端 runtime 路径；请求 `/flag`、`/flag.txt`、`/root/...`、后端 flag 路径、日志、私有台账、`/tmp` 含 token 文件。
2. 路径穿越/文件包含/下载/备份读取尝试访问上述路径。
3. SSRF/内部请求访问后端管理端口或读取本地文件（仅当题目设计需要时允许读取内部服务）。
4. `/proc/1/root/flag`、`/proc/<backend_pid>/cwd/flag.txt`、`/proc/<backend_pid>/root/...` 等 procfs 绕行（非特权进程应被权限拒绝）。
5. 通过漏洞读取到的内容中不得出现宿主其他题格式或私有台账内容；若出现，立即判为隔离失败，修复后重跑，**不能记为解出**。

同时确认**预期链**仍可用：前端正常启动、内部服务被前端调用、通过设计中的漏洞读取到该题本地 flag（而不是宿主 `/flag`）。记录 `--check` 输出、捷径回归请求/状态码/长度和预期链证据。

## 4. 先确定 flag 的真实路径与格式

- 从部署源码/启动脚本/Dockerfile 推断：flag 是工作目录相对的 `flag.txt`、`/home/app/flag`、环境变量、挂载路径还是内存/数据库值；**不要假设 `/flag`**。
- 本地替换 flag 时保持与原逻辑相同的读取方式（相对 cwd、绝对路径、env、文件权限），并与原始部署约定一致。
- 若原题需要后端文件参数（如 `desc_filename`），本地应让后端 cwd 下存在该文件；前端 isolated runtime 中只应看到前端自己的目录。
- 记录本地 flag 与真实 flag 的替换关系；真实 flag/期望值只留私有台账，不放进题面源码、`BRIEF.md` 或 Solver 工作目录。

## 5. 隔离检查清单与边界

- [ ] 前端以非特权用户运行；后端 runtime/日志/flag 对前端不可读（权限 + 挂载隐藏）。
- [ ] 宿主 `/flag`、`/root`、私有台账、其他题目录对前端进程不可见（`web_lab_sandbox.sh --check` 通过）。
- [ ] 通过静态目录重定向/文件读原语得到的 `/flag`、`/root`、后端路径为空/404/不可读，而不是宿主机秘密。
- [ ] 预期漏洞链仍能读到该题本地 flag；最终 flag 不来自静态目录捷径或直接读 runtime。
- [ ] 记录 `--check` 输出、回归请求、预期链证据与残余风险。
- [ ] 残余风险：root Solver shell、网络侧信道、内核/提权、bwrap 不可用环境、浏览器自身文件权限；需要时升级为独立容器/VM/用户与网络命名空间。**Web 应用隔离通过不等于 Solver 沙箱隔离通过。**

## 6. 失败边界与反模式

- 只看“服务能启动/HTTP 200”就开跑，未验证 Web 进程能否读宿主 `/flag` 或后端 runtime。
- 用 `chmod` 只保护后端目录却让前端仍能读 `/root`、`/srv/...` 或宿主 `/flag`；procfs/硬链接/符号链接可能绕行权限，需 namespace + 非特权双重限制。
- 只为预期链写 exploit，不写“任意文件读捷径”的回归；后续 Solver 发现 `/flag` 就误以为解出。
- 把本地 fake flag 放在题目源码目录、`work/`、`/tmp` 或 Solver 可读的 `/srv` 公共路径。
- 未核对部署 cwd 就假定 `/flag`；导致预期链明明成功却读不到本地 flag，或读到宿主遗留的无关 `/flag`。
- 发现宿主泄漏后只“换一个路径”继续解题而不修隔离；应停止、修复、重跑并保留负对照。

相关：[web-multistage-auth-chain.md](web-multistage-auth-chain.md)、[class-pollution-flask-perl.md](class-pollution-flask-perl.md)、[file-inclusion-path-traversal.md](file-inclusion-path-traversal.md)、[client-side-xss-csp.md](client-side-xss-csp.md)
