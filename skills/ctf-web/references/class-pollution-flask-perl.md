# Python 类污染与 Perl 符号表污染：跨服务属性复制链

用于“用户 JSON 被递归复制/合并进服务端对象”的 Web 题：Python 端通过 `setattr`/`getattr` 走到类、函数 `__globals__`、Flask `app.config`/`secret_key`，进而伪造签名 cookie；下游 Perl/Dancer2 或类似 OO 服务把用户数据写进对象/符号表（如 `*{"Pkg::sym"} = ...`），覆盖 `UNIVERSAL::can` 等方法分派，把对象方法调用变成文件读取或命令执行。核心是**属性图遍历 + 签名/会话伪造 + 跨语言第二跳**，不是普通 mass assignment。

> 边界：本卡由 GCTF 2025 Web 会话与公开 WP 对照整理，并已在隔离本地实例完成全链验证（Python 类污染→Flask 签名伪造→Perl 符号表/文件读；旧/新 cookie 负正对照、静态目录捷径回归）；具体复制函数、框架配置键、cookie 签名格式、Perl 版本/包名与后端起止条件仍需按目标实测。不写题名、WP、flag、固定 payload 或实例地址；只在授权/本地隔离靶场操作，不读取无关数据。**HTTP 200、旧 cookie 失效或能改一个属性都不等于拿到 flag**；需看到伪造会话被接受、后端原始能力被触发和目标数据。

## 1. 识别“递归属性复制”入口

- 输入位置：`/score`、`/profile`、`/settings`、导入/合并 JSON、批量更新、GraphQL/JSON body；观察是否有 `copy(src, dst)`、`deep_merge`、`setattr`、`mass assignment`、`for k,v in src.items()`。
- 典型 Python 模式：

```python
def copy(src, dst):
    for k, v in src.items():
        if hasattr(dst, "__getitem__"):
            if dst.get(k) and type(v) == dict:
                copy(v, dst.get(k))
            else:
                dst[k] = v
        elif hasattr(dst, k) and type(v) == dict:
            copy(v, getattr(dst, k))
        else:
            setattr(dst, k, v)
```

- 关键点：只要 `dst` 的某个属性不是 dict，而是**类/函数/模块/配置对象**，递归就能继续深入；`hasattr` 会允许 `__class__`、`__init__`、`__globals__`、`__dict__`、`__getattribute__` 等属性名。只有 dict 值会递归，标量/列表值直接覆盖。
- 先画对象图：`instance -> __class__ -> __init__ -> __globals__ -> app/config/OtherClass`，或 `instance -> __class__ -> __dict__`（类属性影响所有实例）。确认目标属性是否被后续路由读取。

## 2. Python 端：从对象到全局配置/签名密钥

- 常见落点：
  - `app.secret_key` / `app.config["SECRET_KEY"]`：Flask 客户端 session 使用 `itsdangerous` 签名；如果 key 是启动时随机生成但可通过污染覆盖，就能自签任意 session。
  - `app.config` 其他键（`SESSION_COOKIE_*`、调试/回调地址、静态目录）；注意覆盖的是 `app` 属性还是 `config` 字典键，写完用行为验证（旧 cookie 是否失效/新 cookie 是否被接受）。
  - 其它类属性/模块全局：模板环境、`requests` 代理、`game_url` 等；只有被目标路由实际使用才有意义。
- 本机先做最小实验：
  1. 发一个只改无害属性的 payload（如改 `ScoreSubmission.foo`），观察是否生效/回显；
  2. 尝试 `{"__class__":{"__init__":{"__globals__":{"app":{"secret_key":"known"}}}}}` 或官方 WP 常见形式 `{"__init__":{"__globals__":{"app":{"config":{"SECRET_KEY":"known"}}}}}`；
  3. **负对照**：改 key 后，旧 cookie 请求受保护路由应失败（如 302/401）；用 known key 重签的 cookie 应成功。
- 签名 cookie 解码/重签：
  - 识别 Flask session 格式：`.<base64url(zlib(payload))>.<timestamp>.<hmac>`（压缩可省略）；payload 是 JSON，含 `_ b` base64 字节标记等 TaggedJSON 结构。
  - 用 `itsdangerous` 或标准库复现 `salt="cookie-session"`、HMAC-SHA1 key derivation；确认过期时间/压缩算法/序列化器；不要只改 payload 不重签。
  - 若目标读取服务端 session 状态，伪造的对象键值要匹配原路由预期（如 `game`/`items`），并保持类型正确。

## 3. 下游 Perl/符号表第二跳

- 典型模式：前端把 session 中的 `items` base64 后发到内部游戏/计算服务；Perl 反序列化 JSON 后把用户键写入对象/包：

```perl
sub setAttribute {
    my ($dst, $key_name, $value_ref) = @_;
    no strict 'refs';
    *{"$dst" . "::$key_name"} = $value_ref;   # $dst/$key_name 可控
}
```

- 当用户 JSON 出现“未定义的对象键 + 嵌套 dict”时，代码可能遍历内层 key，并用 `setAttribute($outer_key, $inner_key, $game_artifacts->{$index})` 安装符号；可控制包名/符号名。典型目标：
  - `UNIVERSAL::can`：覆盖全局方法分派；随后 `$obj->can("x")` 或 `$obj->x(...)` 触发被安装的 coderef。
  - 目标包已有方法的覆盖：`Mythos::...`、`Inventory::hasAllItems`、`read_file`/delegate 等；取决于代码可用 coderef/值集合。
  - 把 `item_delegate` 一类会 `read_file($obj->{desc_filename})` 的 coderef 装到 `UNIVERSAL::can`，再让 `$obj->can("hasAllItems")` 以对象自身为参数调用；对象里的 `desc_filename` 即可控 → 读任意文件并把内容回显到 `desc`/响应。
- 关键实验：
  1. 构造 item 对象，使嵌套 dict 触发符号安装：`{"UNIVERSAL":{"can":"item_delegate"},"desc_filename":"./flag.txt"}`；外层/内层键名与 available coderef 名要按源码核对。
  2. 走完前置状态（事件/关卡/物品）到反序列化分支；先确认 `desc` 被写入响应/session；再换目标文件路径。
  3. 目标文件路径从部署假设（cwd/相对路径、容器内绝对路径），**不要假设 `/flag`**；用无害文件（如 `./data/events.json`）验证读能力，再读 flag。
  4. 步骤与负对照：未污染的请求不读文件；污染后只读目标文件；后端进程一次性/全局污染，可能需重启（记录状态与一次性副作用）。
- 常见失败：`strict refs`/`no strict 'refs'` 范围、导入/包名错误、symbol 已存在被拒绝、coderef 不是该作用域可用、嵌套层数不对、object 是 hashref 而不是 blessed 对象；`can` 被覆盖后其它正常请求可能全坏（一次性）。
- 只通过前端 HTTP 链验证；直接访问内部后端端口、读 runtime、读源码目录里的 flag 都不算目标链。

## 4. 验证层级与证据

1. **属性污染**：无害属性/配置被写、类型/响应变化；记录前后请求。
2. **密钥/会话覆盖**：旧 cookie 失效负对照 + 自签 cookie 被接受；签名/解码脚本可复现。
3. **下游触发**：前端把伪造 session 送进后端；事件/反序列化分支被执行；响应包含可辨识文件内容。
4. **目标数据**：读本地隔离实例的测试 flag；不来自宿主 `/flag`、静态目录或其他题（见 [web-local-lab-isolation.md](web-local-lab-isolation.md)）。
5. **原始验收**：未修改目标源码/服务；记录请求序列、cookie、payload、响应与边界；本地伪 flag 与真实 flag 的替换关系仅留私有台账。

## 5. 失败边界与反模式

- 只改自身字段（`is_admin`/`role`）成功就断言链完成；没有走到类/函数全局/其他对象。
- 只验证新 cookie 被接受，不做旧 cookie 失效负对照；可能只是原路由不校验签名。
- Python 侧与 Perl 侧各自有效但没接上：前端不把 `items` 原样送出、base64/JSON 编码层改变、字段名不匹配。
- 假设 flag 在 `/flag`：部署 cwd 可能是 `/home/<app>`、`./flag.txt`、环境变量或数据库；本地 fake flag 路径要与代码读取方式一致。
- 把静态目录重定向/路径穿越读到的宿主文件当解；须先修隔离并排除捷径（本卡附带教训）。
- 忘记 `UNIVERSAL::can` 全局/一次性副作用，导致后续请求 500 后误判；应记录并重启。
- 将 `__class__`/`__init__` 路径写死；不同 `copy` 实现（`hasattr` vs `getattr`）可能只接受 `__init__` 或 `__class__`，需按源码实验。

相关：[web-multistage-auth-chain.md](web-multistage-auth-chain.md)、[node-prototype-pollution.md](node-prototype-pollution.md)、[auth-access-control.md](auth-access-control.md)、[file-inclusion-path-traversal.md](file-inclusion-path-traversal.md)、[deserialization-java-python-dotnet.md](deserialization-java-python-dotnet.md)、[web-local-lab-isolation.md](web-local-lab-isolation.md)
