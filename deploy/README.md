# 毛绒反击 · 网页房间

桌面浏览器打开网址就能玩。解压后保留 `rooms.cjs`、`Gear/`、`www/` 的相对位置。房间由一个 Node 进程维护，网页和实时连接共用一个域名。只上传静态文件无法开房。

## 在服务器启动游戏

以下用 `play.example.com` 代表你的游戏子域名。请在解压目录执行，任选一种方式。

**直接用 Node.js 22**　不需要 npm、Echo 源码、UE 或显卡。

```sh
node rooms.cjs --origin https://play.example.com
```

也可以设置环境变量 `PLUSH_ORIGIN=https://play.example.com` 后运行 `node rooms.cjs`。默认只监听本机 4396 端口。省略域名仅供本机测试，可在同一台电脑访问 `http://localhost:4396/`。

**用 Docker Compose**　复制 `.env.example` 为 `.env`，将 `GAME_DOMAIN` 改为自己的域名，不含协议、端口或路径，再执行 `docker compose up -d`。这里也只向宿主机本地映射 4396。

## 接入自己的网址

1. 希望源站地址对玩家不可见时，优先用提供域名代理的网关或 [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/)。在同机运行隧道客户端，按[官方向导](https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/get-started/create-remote-tunnel/)给游戏域名添加应用路由，服务选 HTTP，目标填 `localhost:4396`，路径留空。无需对公网开放游戏端口。不要把密钥、隧道令牌放进网页或邀请链接。
2. 网关须保留原始 `Host` 和浏览器 `Origin`，转发整站路径，支持 [WebSocket](https://developers.cloudflare.com/network/websockets/)。请使用域名根路径，保留 `/r/房间码` 与 `/play`，避免缓存入口 HTML 和升级请求。房间服务拒绝其他主机名和非同源的实时连接。
3. 若已有 HTTPS 网关，可直接转发到同机的 `http://localhost:4396`。附带的 [Caddy 配置](https://caddyserver.com/docs/caddyfile/directives/reverse_proxy)供这种方式选用。设置 Caddy 进程的 `GAME_DOMAIN` 或替换配置第一行的域名占位符。单用域名直连源站，或仅启用 HTTPS，DNS 仍可能公开服务器地址。需要隐藏时使用代理或隧道，并关闭源站绕过代理的公网入口。[DNS 代理说明](https://developers.cloudflare.com/dns/proxy-status/)

## 开房与验收

用桌面版 Edge 或 Chrome 打开 `https://play.example.com/`，看到“已连接”后输入昵称、选地图、创建房间。点“复制邀请链接”，用另一台设备打开类似 `https://play.example.com/r/ABCD23` 的实际链接。房间码会自动填好，朋友填昵称后点“加入房间”。房主可随时开始，朋友也可中途加入。刷新当前标签页可恢复座位。房间码允许持有者进入，请只发给想邀请的人。

每房 12 个位置，空位由 AI 补齐。每场 9 回合，20 秒准备，随后出现两名母体。按 Esc 打开操作说明，联机比赛继续计时。断线保留位置约一分钟。房间和分数只在内存里，进程重启后重新建房。使用单实例运行，避免把同一间房分流到不同进程。

若页面可见但持续显示连接中，先检查域名与启动参数是否一致，再检查网关是否放行同域 `wss://play.example.com/play`。看到 403 时检查代理是否重写了 Host。公网试用前可在网关限制创建连接的速率。此包面向朋友联机，未提供账号、封禁后台或跨服匹配。
