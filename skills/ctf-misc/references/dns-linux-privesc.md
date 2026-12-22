# DNS 利用与 Linux 提权

用于 DNS 协议/利用与 Linux 本地提权题：先确认环境/权限/可控面，再选协议或服务缺陷路径。pcap 流量（DNS 隧道/解密）交 traffic-analysis；Web/SSRF 见 [ctf-web](../../ctf-web/SKILL.md)；编码/媒体见 [encodings-media.md](encodings-media.md)。

> 说明：由仓库 legacy `ctf-misc/dns.md`、`linux-privesc.md` 等**原创浓缩**；未在单题会话中逐项复现；不含题名/WP/flag/地址。Linux 提权/DNS 攻击仅用于授权 CTF 环境/自有靶场；不攻击未授权系统/网络。

## 1. DNS 利用

- **识别/条件**：可控 DNS 查询/响应、递归/权威、缓存、ECS、DNSSEC/NSEC、AXFR/IXFR、round-robin、 tunneling、rebinding；目标是数据泄露/枚举/绕过/SSRF/内网访问。
- **路径**：
  - **ECS spoofing**：伪造/修改 EDNS Client Subnet，观察解析差异/缓存/地理策略；需解析器尊重 ECS。
  - **DNSSEC NSEC/NSEC3 walking**：枚举区域名（NSEC 区间/NSEC3 哈希）；需签名/允许查询。
  - **AXFR/IXFR**：区域传送限制；IXFR 从 serial 0/历史 diff 取旧记录（TXT/CNAME 等）；先确认服务器允许。
  - **DNS rebinding**：多次解析不同 IP、TTL/缓存/多 A/短 TTL；配合 SSRF/浏览器/过滤（见 [ctf-web cloud-ssrf](../../ctf-web/references/cloud-ssrf-internal-chains.md)）；注意解析器缓存/多 IP/固定 IP。
  - **Tunneling/exfil**：子域编码（hex/base32/base64url）、TXT/CNAME/查询长度/时序；从 pcap 提取→traffic-analysis；重建顺序/编码/校验；仅题面流量。
  - **Round-robin/maze/枚举**：多 A 记录枚举主机/端口/Host；迷宫/图遍历/DNS 记录拼 flag；按记录规则。
- **验证**：枚举/伪造/取回的数据/flag/目标接受；记录 resolver/授权链路/TTL/序列/请求；负对照（禁用 ECS/NSEC/IXFR/rebinding 防护/缓存固定）。

## 2. Linux 提权与服务利用

- **先枚举**：用户/组/`sudo -l`/SUID/CAP/内核/服务/定时任务/可写文件/环境/配置/日志/容器/挂载/进程命令行；版本/补丁；flag 所在与读取权限。
- **路径**：
  - **sudo/通配/参数注入**：`sudo` 允许命令+通配参数→选项注入（如 `-d`/`-E`/配置文件/输出路径）、程序插件/环境变量/相对路径；`fnmatch` 通配差异；构造配置/文件读。
  - **服务/计划任务**：root 运行脚本/二进制/日志/配置可写；monit 类 confcheck 的 `pgrep`/命令行匹配被伪造进程参数注入；cron/systemd/定时器/日志轮转/备份；重启/触发时机。
  - **配置/路径**：Apache `-d` 最后生效覆盖 `ServerRoot`、`-E` 错误日志读文件；环境变量/插件/库路径/临时目录/软链；只读任意文件→凭据→提权。
  - **经典项**：SUID/能力、sudo 版本、cron/PATH、Docker/组、内核漏洞、凭据/历史/配置文件、容器逃逸；先看证据，不盲跑内核 exploit。
  - **构造文件**：受限写入/格式约束（如仅能写特定文件/字节）；用协议/包/日志内容编码构造可执行配置；注意换行/二进制/校验。
- **验证**：实际读取 root/flag/执行根命令/目标接受；记录权限差、服务触发、文件/配置、时间线；负对照（补丁/权限收紧/校验）；清理测试文件/服务状态。

## 3. 边界与检查

- 常见失败：DNS 解析器/缓存/ECS 策略不支持、AXFR 被拒、NSEC 无签名/不可枚举、rebinding 被多 IP/固定解析击败；Linux 提权版本/补丁/配置/权限不匹配；服务触发时机/日志/路径/通配差异；伪造进程/命令行被检测/权限不足；写入内容换行/二进制损坏/不可解析。
- 边界：授权题面/隔离靶场；不要对真实网络/主机进行 DNS 攻击或提权；不读取无关数据；不持久化后门；DNS 隧道 pcap 分析注意隐私/范围；不保留题名/flag/地址。
- 检查清单：
  - [ ] 已确认目标 DNS/Linux 环境、授权、可控面与 flag 权限。
  - [ ] DNS 已核对 ECS/NSEC/IXFR/rebinding/隧道条件并按需转 traffic-analysis。
  - [ ] Linux 已枚举 sudo/服务/配置/SUID/定时/可写面，并选通配/参数/服务/配置路径。
  - [ ] 已证明读取/根执行/flag 与目标接受；做补丁/权限/策略负对照；清理/未持久化。

### 专项索引（补遗；完整模板保留在 root，按需展开）

- **DNS**：TCP Fast Open SYN-payload 命令注入；EC S/NSEC/IXFR/rebinding/tunnel/round-robin/maze 与 pcap 交接；注意 resolver/缓存/多 IP/TTL。
- **Linux 服务/配置提权**：PostgreSQL `COPY TO PROGRAM`/备份凭据、NFS 共享、SSH Unix socket/agent、Squid 代理、Zabbix MySQL 重置、PaperCut、WinSSHTerm 凭据、sudo `file -m` magic 目录穿越、polkit UID 溢出（CVE-2018-19788 类）、sudo glob+symlink confused deputy、文件检查 TOCTOU、cron/SUID/备份任务；按版本/补丁/配置核对，不盲打内核 exploit。
- **验证**：服务触发/权限差/flag/目标接受；记录版本/配置/时间线；做补丁/权限/服务负对照；仅在授权环境。
