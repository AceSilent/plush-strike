# 毛绒反击 · Plush Strike（生化模式）

## 风车港 · 96 米新地图、18 把枪、软布偶动作

[广场](docs/quality/harbor/square.jpg) · [俯视](docs/quality/harbor/air.jpg) · [风车山](docs/quality/harbor/mill.jpg) · [货船](docs/quality/harbor/ship.jpg) · [实战](docs/quality/harbor/fight.jpg) · [人类角色](docs/quality/harbor/humans.jpg) · [生化角色](docs/quality/harbor/infected.jpg) · [新枪](docs/quality/harbor/guns.jpg)

**地图**　第五张实战图「风车港」边长 96 米，可行走面积约 6,400 平方米。原生版默认进入，在其他地图按 L 切换，网页版在大厅或房间选择。区域有喷泉广场、两层市场、风车山、咖啡馆屋顶、教堂平台、仓库、货船、码头、沙滩和灯塔，运河上有三座桥，河床可以走。布局在 [echo/harbor.ts](echo/harbor.ts)，外观在 [echo/harbor-scene.ts](echo/harbor-scene.ts)，原生和网页共用 [web/harbor-mesh.js](web/harbor-mesh.js) 生成网格与贴图。

据点按街区分为广场、风车和教堂三组，每组 4 个。AI 每回合守其中一组，每个据点 3 人，后撤也只在本组内。地图的 `district` 字段记录每组据点数，老地图没有这个字段，规则不变。

**枪械**　六个槽位各有 3 把枪，共 18 把。按 G 在当前槽位内换枪，弹药区右上角的短条显示是第几把。新增 12 把：山猫、沙丘、蜂巢、圆鼓、铁砧、双响、长鲸、游隼、风暴、旋风、金鹰、左轮，弹匣、射速、伤害和散布各不相同。参数在 [echo/equipment.ts](echo/equipment.ts)，网格在 [tools/arsenal.mjs](tools/arsenal.mjs)。所选型号和各自弹药计入存档与哈希。

**角色与动作**　12 套造型重新做了头发、布料、缝线和侧背面贴图，五套生化造型加了爪子。原来的六段硬连接换成 18 根骨骼的蒙皮，肘、膝、腰和裙摆会弯曲。骨骼与权重见 [tools/soft-cast.mjs](tools/soft-cast.mjs) 和 [echo/cast-rig.ts](echo/cast-rig.ts)。

**测试**　新增 [test-harbor](echo/test-harbor.ts)、[test-arsenal](echo/test-arsenal.ts)、[test-cast-rig](echo/test-cast-rig.ts)，已接入 `npm run echo:check`。网页测试默认用 Edge，设 `ECHO_BROWSER=chrome` 改用 Chrome。机器繁忙时可用 `ECHO_RUN_TIMEOUT`（毫秒）放宽单次原生回放的 90 秒上限。

**胜率**　种子 1 到 12、每个种子 9 局、12 席全由 AI 控制时，风车港人类胜 36 / 108。同样条件下日轮古庭 54、月岭庄园 55、雾铃街 57、寂静村 5。真人对局的胜率还没测。

## 云悠悠 · 立绘与实机

[立绘、上一版与新版对照](docs/yun-revision/index.html) · [12 秒实机回放](docs/yun-revision/yun.mp4) · [全身对照](docs/yun-revision/height.jpg)

新版缩小头部、压低偏分、调整领口。眼睛保留眨眼和转向，虹膜与笑嘴从招手立绘单独取样。人物总高、肩关节和握枪点沿用原设定。先运行 `npm run echo:models` 和 `npm run echo:assets`，用 `node tools/face-review.mjs --revision --motion` 和 `node tools/face-review.mjs --revision --hair` 分别生成动态片段和固定机位。原生截图运行 `node tools/gear-capture.mjs --revision gaze blink glance side pistol play`。

### 仓库内容

仓库包含源码、构建所需的模型与立绘、云悠悠新版和上一版的实机对照。部分历史截图与录像仅保留在原开发机，文中的对应链接在新检出目录中可能不可用。运行 `npm run echo:models` 可重建离线转台和模型压缩包，运行 `npm run echo:release -- --browser` 可生成并验证网页发布包。

## 上一版 · 眨眼、眼神与发丝

[12 秒实机录像、慢放及新旧对照](docs/yun-motion/index.html) · [1080p 原片](docs/yun-motion/yun.mp4)

`node tools/face-review.mjs --motion` 录制网页房间 720 步的固定输入回放，使用游戏渲染器和跟随角色的观察镜头。用 `--hair` 导出新版第 222 步的固定机位，`node tools/gear-capture.mjs gaze blink glance` 导出原生版三个表情。眼睑与虹膜共用 `echo/yun-gaze.ts` 计算的权重，随显示时间变化，视线参考 `echo/attention.ts` 中通过遮挡检查的角色。

## 历史版本 · 侧脸和衣料

[十个机位的新旧对照](docs/face-review/index.html) · [持枪和换弹](docs/quality/handling.mp4) · [原生版侧拍](docs/quality/gear-side.png)

网页对照用种子 101 的同一组输入，固定第 222 步。环绕镜头只移动相机。云悠悠的五官从上传的立绘中单独取样，发束和侧脸由三维网格生成。此处保留静态眼睛版本作为同机位对比基准。原生侧拍用另一组回放检查游戏内的材质和持枪动作。

## 寂静村 · 54 米实战版

[实机对照与试听](docs/quality/index.html) · [俯视和街巷实拍](docs/quality/village54.md) · [六把枪与切换动作](docs/quality/gear.md) · [立体声与音源](docs/quality/audio-sources.md) · [测量记录](docs/quality/evidence.md)

原生和网页新局均用 54 米版。未带 `match.villageWidth` 的寂静村旧存档继续使用 36 米地图。扩大街巷后保留关键跳距和 20 秒准备时间，72 条开局路线均可走通。原生启动时跳过引擎提示音。按 1–6 选枪、Q 切回上一把、R 换弹。

[品质待办与毛绒受击概念图](docs/quality/TODO.md)　涵盖鼠标、击退、音效、生化角色、装备和地图尺度。

历史资料 · [36 米版回放与截图](docs/quality/legacy-index.html) · [原实机与俯视对照](docs/silent-village/index.html) · [8 秒连跳](docs/silent-village/walk.mp4) · [参考图](docs/silent-village/reference.jpg) · [旧灰盒试走](docs/quality/scale-walk.html) · [旧灰盒守点对比](docs/quality/village-layout.html)

[西侧楼梯同路线对比](docs/stair-review/stairs.mp4)使用种子 2，左侧为调整前的网页回放，右侧为调整后。第 9 秒起可对比第三人称抬头下楼。五张地图的[楼梯测试](echo/test-stair-view.ts)分别检查实际落脚高度、画面位移和往返通行。房间的 `frame()` 返回显示位置，检查台阶或跳点落地时使用 `frame('collision')`。

第四张实战图从上传的斜俯视图改编。原生版启动 `PlayVillage.cmd` 或按 H，网页版在大厅或房间选「寂静村」。玩家可以沿中央折返梯登顶，从街面经矮台连续跳上半层，也能从临街高台跨巷切到中央楼。东边的长廊有一道可跳过的断口，后街分为桥面和下方通道。

[关卡几何](echo/silent-village.ts)规定了所有楼层、楼梯、围栏、出生点和守点。图中没有明确标注长度、通路背面和层高。项目以街道为零，矮台为 1.125，中央转角为 2.25，外廊为 2.5，中央和西侧屋顶分别为 4.25、4.5。这些数值来自本项目的跳跃测试。旧地图的编号和入口保持不变。

`node tools/village-capture.mjs` 在完成原生素材构建后导出截图。俯视相机独立于游戏镜头，其余画面用实战输入回放。运行 `node tools/art-replay.mjs --village` 可重新录制网页端视频。两个客户端使用种子 11 的[同一路线](tools/route-take.mjs)，回放以每秒 60 步运行。

## 角色模型与画面

[六张立绘与实机对照](docs/doll-study/index.html) · [离线 3D 转台](docs/doll-study/turntable.html) · [十二个 GLB](docs/doll-study/portrait-cast.zip) · [地图资料](docs/character-art/maps.md)

实战使用 [12 套造型](assets/portrait-cast/manifest.json)，含云悠悠、灵狐者两套阵营服、夜玫瑰、零、斯沃特、奥摩和五套生化外观。网页端在大厅或房间分别选择人类和生化造型，开局后固定。原生端的人类角色按座位分配，默认本机是云悠悠，准备期按 Y 循环预选五个免费生化外观。装扮不影响母体判定。感染后双臂跟随当前角色。旧试装保留在独立实验室与历史资料中。

建模脚本按立绘轮廓分段构建立体网格，正面保留原画的表情和服装细节，侧面与背面按正面补建。动作由运行时驱动头、躯干、四肢和部分发束。导出的 GLB 没有内嵌动画或独立的眼口表情控制器。

## Echo 3.0 原生客户端

从本目录执行 `npm run echo:dev`。单击游戏画面捕获鼠标，第一次点击仅用于进入。默认进入「风车港」，按 B 切到「日轮古庭」，按 N 进「月岭庄园」，按 M 进「雾铃街」，按 H 进「寂静村」，按 L 返回风车港。WASD 移动，鼠标转向，数字键换槽位，G 换同类枪，V 切换视角，准备期按 Y 切换生化外观。按 Esc 或切出窗口释放鼠标，单击重新进入，鼠标已释放时按 Esc 退出。当前原生包使用本地 12 人规则，联机测试另行运行。

**直接试玩**　复制整个 `.echo/native/PlushStrike-Win64/`，在 Windows 上双击 `Play.cmd`。运行使用内置 V8、Rapier 和 wgpu，无需安装 Node、UE、Three.js 或浏览器。运行 `Replay.cmd` 会重放固定输入，在包内写入 `demo.png`。这是开发包，尚未在第二台机器上验证。

**开发准备**　使用 Node 22，在游戏目录与 Echo 引擎检出目录安装各自的锁定依赖。设置 `ECHO_ENGINE_ROOT`（默认 `D:/AI/echo-engine`），在引擎目录执行 `npm run core:native`，或用 `ECHO_ENGINE_BIN` 指向匹配版本的 `engine-core.exe`。素材导出用本机 Edge 或 Chrome 离屏绘制画布，可用 `NATIVE_CHROMIUM` 指定浏览器路径。开发说明见 [AGENTS.md](AGENTS.md)。

| 从本目录运行 | 用途 |
| --- | --- |
| `npm run echo:dev` 或 `npm run echo:native` | 重新生成素材和游戏脚本，启动原生窗口 |
| `npm run echo:models` | 从六张选定的 PNG 重建 12 套模型，校验几何与贴图，再生成离线转台 |
| `npm run echo:assets` | 生成实战角色、历史试装、5 个实战场景、2 个评审场景及哈希清单 |
| `npm run echo:models:shots` | 在原生客户端已配置后用同一批模型拍摄十二张独立棚拍图 |
| `node --test tools/test-native-assets.mjs` | 对照当前清单与离线历史模型，检查导出内容、哈希和形变 |
| `node --test tools/test-web-cast.mjs` | 测试角色映射、阵营切换和感染后的第一人称造型 |
| `npm run echo:shot` | 复用已生成素材，重打脚本，输出 `.echo/native/preview.png`。可追加 `-- --inputs 文件 --out 图片` |
| `npm run echo:check` | 检查类型、游戏、房间和存档，对照实验室金标及五张实战地图的 Node 和原生回放 |
| `npm run echo:verify` | 增加临时目录隔离、桌面窗口 30 帧、离屏回放和画面检查。证据见 `.echo/native/evidence/` |
| `npm run echo:package` | 完成验证并生成独立目录。已有包保留在带 `.previous-` 前缀的备份目录 |
| `npm run echo:package -- --offscreen` | 无窗口打包，执行独立目录回放、截图和一致性测试，跳过前台窗口测试 |

原生入口为 [echo/native.ts](echo/native.ts)，共享规则见 [echo/game.ts](echo/game.ts)。五张实战地图的几何由游戏的场景定义生成。花园和露台 GLB 用于评审。原始实验室回放单独验证种子 7 的 1,165 步与终态 `583c19e5`，不会进入原生发包地图列表。原生开发命令不要求旧 `.echo` 数据，UE 参考包和玩家存档保留原目录。

### 历史画面与路线

[35 秒三图实机](docs/online/three-maps.mp4)由网页端带界面回放剪辑而成。前 10 秒看日轮古庭和月岭庄园的高台路线，第 10 秒看队友变身，第 16 秒从雾铃街屋顶过街，第 24 秒切换到桥下，最后 8 秒看古庭的最后一人和回合结算。各段来自独立的固定输入。三张地图采用原创布局与角色，分别围绕阶梯高台、夜间庄园和屋顶街巷设计。

[实机画面对照](docs/online/index.html)包含原生端 16 组对照、网页端 93 组对照、五位新队员和三图实机路线。原生端通过[日夜全景与灯光](echo/native-light.ts)计算天空、间接光和阴影。构建时，[实战场景导出](tools/native-arena.mjs)将近景建筑合并到三份带纹理的 GLB，保留实时灯具、动态道具和地图碰撞。原生端母体视角使用种子 4，拾星和进化使用种子 16，屋顶回望使用种子 11，最后一人和合影使用种子 9，其余原生画面使用种子 7。

[队友变身对比](docs/online/reaction/compare.mp4)固定在夜鸦的第一人称视角。[三席回放](tools/reaction-take.mjs)用种子 18，第 1200 步山茶变成母体。紫罗兰先看向她，再转头、抬眉和后仰。第 1260 步才开始后退。对比录像隐藏界面，可单独看[带界面的同一段](docs/online/reaction-hud/web.mp4)。[视线与动作](echo/attention.ts)在各客户端使用可见数据和地图碰撞计算，遮挡、换局和读档时不会把旧动作带到新场景。两端都保留原有玩家输入和镜头控制。

[古庭最后一人](docs/online/last/web.mp4)用种子 9，第 2121 步到第 2438 步仅剩一名人类。提示仅对本队唯一存活且仍有对手的玩家显示。[回合合影](echo/finish-view.ts)只在回合结束后的第一人称近距离感染者之间触发。镜头检查地图边缘、墙体、桥面和其他角色，找不到安全位置时保留原视角。两位队员原地朝向镜头，下一局恢复原视角。所有变化都在显示层。三人回放 1378 步和古庭回放 2518 步的终态哈希分别为 `12eedf9d` 和 `da14d4bc`。

[月岭庄园的同机位录像](docs/online/routes/manor-compare.mp4)使用改动前后的相同输入，左侧为此前版本，右侧为当前版本。前 5 秒连跳上东侧露台，随后 6 秒在地窖侧的楼梯追逐，最后 4 秒观察紫罗兰转身和起跳。对照页默认展示变身反应，选择「月岭庄园 · 光影」后有 17 个机位可拖动分隔线，看[主楼](docs/online/routes/moon-approach.png)、[楼梯](docs/online/action/moon-chase.png)和[原生端入口](docs/online/native/manor.png)。

[建筑](echo/moon-facade.ts)、[花台与台阶](echo/moon-path.ts)、[远景和花园](echo/moon-garden.ts)共增加 3,874 个静态部件。西侧保留一座蓝铜天文台，南坡的旅馆和石拱桥沿地势错开。围栏外的地面延伸到远景，原有房间地图仍为 2,995 个部件。两端使用相同的九处新增补光，网页角色在骨骼变形后采样[场景光照](web/courtyard-light.js)中的暖光和遮蔽，光晕跟随灯具。第三人称回放分别在第 184、222 和 262 步落上两级花台和露台，检查镜头与装饰的距离。

[古庭连跳与庄园追逐](docs/online/routes/opening-compare.mp4)前 5 秒从古庭西侧连跳到东侧，后 6 秒在月岭庄园看两名母体追下台阶。左侧是调整前的版本，右侧是当前版本，使用相同的种子和输入。在对照页选择「古庭与庄园 · 连跳」，可看古庭的 12 张同机位对照图。

[古庭远景](echo/sun-horizon.ts)增加拱廊、绿洲和柱头装饰，[近景纹样](echo/sun-relief.ts)用绿、蓝、红三色区分跳柱。网页端和原生端加载时生成 2,500 个静态部件，不修改可行走范围、导航或房间快照。用第三人称跑完 698 步，复核西台到东台的五次落地。

[雾铃街同机位对照](docs/online/routes/street-compare.mp4)左侧为原画面，右侧为本次改动。前 8 秒从染坊跨巷到旅店，再用 9 秒从地面穿过木桥。第 490 步可以对比街区外缘的完整地面、树和阳台，第 134 步可辨认月牙旅店和面包房。两条路线各自从出生点开始，使用相同输入复跑新旧版本。

[街区布景](echo/street-district.ts)与[店面](echo/street-shops.ts)由原生端和网页端在加载时生成一次。只有雾铃街使用这套装饰，实例号 30005 到 36799 仅在这张图内复用。房间仍下发 2,964 个基础部件，不增加每帧传输量。网页端对相机附近的四盏灯按第五盏的距离淡出，[显示测试](tools/test-display.mjs)逐厘米跟踪西侧屋顶上每盏灯的亮度，并检查屋顶和桥下镜头到装饰的距离。

[三图连跳](docs/online/routes/web.mp4)的古庭、庄园使用种子 11，雾铃街使用种子 4，全程第三人称。日轮古庭从西台起跳，经过两个石墩、中央日轮和红色跳柱，到东侧高台。月岭庄园从庭院右转，经过两座花台，跳到侧楼露台。雾铃街从西阶登上 3.25 米的染坊，连跳到 3.75 米的面包房和 4 米的旅店，再过木桥到东街。[地面视角](docs/online/lanes/web.mp4)从同一座桥下穿过，回头看桥上的队友。自动检查会验证 10 次落地，并测量镜头与近处高墙、装饰面及挂帘的距离。

### 进化

[雾铃街实机回放](docs/online/stars/web.mp4)展示了普通感染者从同化队员到拾星进化的过程。每同化一名队员或拾一颗星加一格，两格时回复 1,000 生命，上限从 2,000 提高至 3,000，并出现发光小冠。母体、已进化的队员和人类不消耗星星。每局重新计数。

感染者出局后留下一颗星，落地半秒后可拾取，12 秒消失。要在同一层接近至 1.1 米内，中间不可隔墙。多人同一帧触碰时，距离最近的人获得，距离相同则按座位序号从小到大分配。雷达显示星星位置，围观和断线重连沿用房间中的进度。

经典生化的进化概念参考[早期第二季报道](https://news.17173.com/content/2009-09-05/20090905062406798.shtml)，掉落物、阈值、时长和数值由项目自行设计。存档中首次增加进化字段的时间是新对局第 1 步，初始站位和随机序列不变。旧存档省略这些字段，读档后继续使用旧规则。

### 开局节奏

[开局规则](echo/opening.ts)让 AI 按座位和回合错开反应。感染开始时，古庭守方的感知距离从 13 至 15 米起步，庄园和雾铃街从 14 至 16 米起步，650 步后恢复原有范围。在这段时间内，感染方 AI 反应延时由固定 13 步变为 18 至 36 步。两名母体走同一路线时，后方的 AI 会减速让出空间。这些调整不改变玩家输入时机。

[当前版本](docs/online/tempo.jsonl)和[进化版](docs/online/tempo-before.jsonl)各使用种子 1 至 100，每个种子在每张图打 9 局。12 席全部由 AI 控制，时长从感染开始算。下表每个版本每张图各 900 局，箭头左侧为进化版。后续随机序列受局内事件影响。

| 地图 | 人类胜场 | 平均战斗时长 | 10 秒内结束 | 首次同化时多人同帧变身 |
| --- | ---: | ---: | ---: | ---: |
| 日轮古庭 | 381 → 461 | 19.73 → 20.48 秒 | 154 → 149 | 268 → 2 |
| 月岭庄园 | 428 → 435 | 19.57 → 20.80 秒 | 192 → 123 | 362 → 0 |
| 雾铃街 | 370 → 424 | 19.41 → 19.98 秒 | 125 → 78 | 349 → 3 |

合计 2,700 局，人类胜场从 1,179 升到 1,320。短局从 471 降到 350，但古庭仍有 16.6% 的对局在 10 秒内结束。当前版 350 场短局均由人类获胜。数据仅来自 AI，真人房间的节奏还需要实际试玩。

在 Echo 引擎目录执行 `node --import tsx "D:/Engineering Project/plush_strike/tools/test-arena-sweep.mjs" 100 1`。追加 `--evolution` 复跑进化版。新存档在第 1 步新增 `opening` 字段，旧存档按原规则继续，首个成员状态差异见下方种子 7 表格。

### 历史进化版试跑

[无人房间测试](tools/test-arena-sweep.mjs)用种子 1 到 12，每个种子跑完 9 局。12 个位置全部交给 AI，战斗时长从感染开始计，不含准备和结算。可在 Echo 引擎目录运行 `node --import tsx "D:/Engineering Project/plush_strike/tools/test-arena-sweep.mjs" 12 1 --evolution`。

| 地图 | 人类胜 | 感染方胜 | 平均战斗时长 | 最长 | 10 秒内结束 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 日轮古庭 | 56 | 52 | 18.52 秒 | 44.58 秒 | 21 局 |
| 月岭庄园 | 52 | 56 | 19.34 秒 | 43.18 秒 | 27 局 |
| 雾铃街 | 43 | 65 | 20.57 秒 | 45.47 秒 | 10 局 |

[进化版样本](docs/online/balance.jsonl)有 233 局出现进化，合计 481 人次。与[此前版本](docs/online/balance-before.jsonl)相比，人类获胜从 157 局变为 151 局，10 秒内结束从 56 局变为 58 局。早结束问题仍然存在。将 `--evolution` 换为 `--patrol` 可通过旧存档格式复跑此前版本。两组起始种子相同，局中事件会影响后续随机序列。

新版 324 局没有超时。准备结束前一帧，全部 3,888 人次都停在指定守点 0.2 米内。该检查无法排除途中短暂受阻。雾铃街的 AI 对战更偏向感染方，尚需真人房间检验。

将上述参数改为 `24 13 --evolution` 可跑种子 13 到 36 的[进化版复测](docs/online/holdout.jsonl)，改用 `24 13 --patrol` 可复跑[旧版复测](docs/online/holdout-before.jsonl)。合并两批后，每版各 972 局。新版有 725 局出现进化，共 1,536 人次。人类获胜从 488 局降至 438 局，10 秒内结束从 172 局变为 174 局，其中 159 局是人类获胜。按日轮古庭、月岭庄园、雾铃街的顺序，新版人类胜场分别为 146、161、131，各图共 324 局。这些结果仅描述 AI 对战。

[开局分组实测](docs/online/openings.jsonl)可用同一命令配合参数 `36 1 --evolution` 重跑。统计以感染开始时两名母体实际离哪个平台最近为准，包含高度差。同一平台的 176 局中有 74 局在 10 秒内结束（42.0%），不同平台的 796 局中有 100 局（12.6%）。共 939 局在交战阶段出现了首次同化，828 局恰好在第 52 步，346 局在首次同化时同时有多人转变。各图的胜场、短局、进化及站位检查与两批旧记录逐项相符。数据来自空房 AI，分组差异不能直接解释真人房间的体验。

### 计分和全场排名

[2010 年生化来袭 FAQ](https://cf.17173.com/content/2010-09-07/1283827320.shtml)给出了合并两方评选 MVP 的思路。本项目采用累计积分排序，同分并列。击退和同化各得 1 分，人类赢下回合奖励 2 分，感染方赢下回合奖励 1 分。奖励按当局结束时的阵营发放。9 局结束时，最高分大于零的所有第一名获得 MVP。网页按住 Tab 和[两端终局](docs/online/native/match.png)使用[相同排序](echo/standings.ts)。结算始终显示本人的成绩，观战对象不影响个人排名。

[结算回归](tools/test-standings.mjs)逐局核算 27 局的奖励，验证联网快照编解码、观战切换与终局前读档，不改变规则、协议或回放哈希。网页端截取两个种子 1 的完整 AI 对局，展示时给座位配上姓名和外观。[雾铃街房主视角](docs/online/standings/street-tie.png)两人同为 21 分，[客席视角](docs/online/standings/street-guest.png)两人同为 20 分并列第三。[庄园](docs/online/standings/moon-end.png)有一名 MVP，两人并列第二。

### 联机开发

从项目根目录运行 `npm run echo:online`，在桌面浏览器访问 [本机大厅](http://localhost:4396/)。创建房间或输入六位房间码，开局后 V 切换视角，按住 Tab 看记分板，Esc 释放鼠标。单房 12 个位置，空位由 AI 接管。房主可选日轮古庭、月岭庄园、雾铃街和寂静村。网络对局运行在 [Echo 房间规则](echo/room.ts)，服务器每秒推进 60 步，每 3 步发送一次世界快照。相机与 UI 在网页上单独绘制。

历史试装在网页和原生客户端共用当时的平滑模型、20 根骨骼和六个表情形变。[历史双人回放](docs/online/duet/web.mp4)用种子 11 展示转身、移步、腾空和落地。两端共用[表情](echo/expression.ts)和[动作](echo/doll-motion.ts)，这些变化只影响画面。网页使用[多层短绒](web/atelier.js)、[独立手部动画](web/motion.js)、[庭院材质](web/courtyard-light.js)和[环境动画](web/breeze.js)。原生版用[独立骨骼姿态](echo/native-violet.ts)、GLB 布料材质和简化的道具外观。

经典生化的 AI 按座位分配守点位置，同向追逐时后队让速。最后一名感染者原地停留超过 12 秒时，最近的守方 AI 会离开据点巡查。服务器不会接管在线玩家。首箱在爆发后 10 秒落地，后续每逢第 25、50、75 秒等整段落地。雷达提前 3.5 秒预告。装满的背包不消耗箱子，物资不足的队员接触后自动补满。这些时间按本项目的对局节奏设定。

12 席对局采用两名初始感染者，参考[早期模式说明](https://cf.17173.com/content/shms/yxjs.shtml)。空投参考[第二季玩法报道](https://news.17173.com/content/2009-09-05/20090905062406798.shtml)。三张地图、外观和空投节奏均为本项目设计。

| 种子 7 的回放 | 步数 | 终态哈希 | 首次变化 |
| --- | ---: | --- | --- |
| 实验室 | 1,165 | `583c19e5` | 与引擎基准逐步一致 |
| 经典初版 | 22,243 | `f2b90889` | 保留原金标 |
| 三角站位 | 42,345 | `258e556c` | 第 1 步，11 名 AI 规划各自的驻守位置 |
| 雾铃街初版 | 26,665 | `2076499f` | 独立选图，守方 2 比 7，最后一局检查读档延续 |
| 巡查与空投 | 32,479 | `721e168c` | 第 1800 步首次落箱，终局 7 比 2 |
| 进化 · 古庭 | 29,933 | `889370a4` | 第 1 步新增本局进化状态，终局 6 比 3 |
| 进化 · 庄园 | 25,687 | `e105d0d1` | 终局 4 比 5 |
| 进化 · 雾铃街 | 26,158 | `f596037c` | 终局 2 比 7 |
| 错开反应 · 古庭 | 27,332 | `8f9a49f8` | 第 1239 步成员发生变化，终局 3 比 6 |
| 错开反应 · 庄园 | 24,855 | `fde9f6a7` | 第 1239 步成员发生变化，终局 6 比 3 |
| 错开反应 · 雾铃街 | 26,833 | `9f9facdf` | 第 1203 步成员发生变化，终局 3 比 6 |

[经典模式回归](echo/test-classic.ts)保留此前各版的回放基准，另测楼梯夹缝和静止巡查。[外观与补给回归](tools/test-display.mjs)覆盖六套动作、空投时序、拾取和中途存档。月岭庄园的追逐片段会检查爆发前后镜头一致、母体下楼间距和玩家的阵营转换，进化版在第 1378 步，当前版本在第 1399 步。

| 命令 | 可复现的结果 |
| --- | --- |
| `npm run echo:art` | 将种子 7 的 Echo 对局回放送入网页，离屏拍摄第一、第三人称与爆发画面，保存在 `.echo/Online/current/` |
| `node tools/art-replay.mjs --film` | 使用上次网页构建录制静音片段，需要 FFmpeg。展示帧按 30 fps 编码，未测量游戏实时帧率 |
| `node tools/art-replay.mjs --reaction --film` | 录制月岭庄园三人反应及 14 个定格，加 `--hud` 保留界面 |
| `node tools/art-replay.mjs --last --film` | 验证最后一人、同化提示与回合结束后的构图，生成 10 个定格与 8 秒录像 |
| `node tools/three-map-reel.mjs` | 在 routes、reaction（带界面）、lanes、last 四段录像完成后合成 `.echo/Online/three-maps.mp4`，需 ffmpeg 和 ffprobe |
| `node tools/art-replay.mjs --standings` | 复跑雾铃街和庄园终局，检查房主、客席、并列排名、MVP 和三种视口宽度 |
| `node tools/art-replay.mjs --stars --film` | 种子 288，雾铃街同化、跨层移动、拾星和进化，含两次视角切换。对应的中途存档由 `tools/test-display.mjs` 验证 |
| `node tools/art-replay.mjs --action --film` | 录制庄园倒计时、爆发、追逐和同化。使用固定回放替代网络传输，不调用鼠标、键盘或剪贴板 |
| `node tools/art-replay.mjs --wardrobe` | 在临时离屏上下文内拍摄大厅试装预览 |
| `node tools/art-replay.mjs --motion --film` | 录制古庭第一人称手部动画、六套切换、聚焦和冲刺 |
| `node tools/art-replay.mjs --parcel --film` | 录制种子 30 的月岭空投、降落和拾取。第 1800 步落地，第 1849 步拾取 |
| `node tools/art-replay.mjs --routes --film` | 录制古庭五连跳、庄园三连跳和雾铃街跨巷，含 540 帧与 38 张分解图 |
| `node tools/art-replay.mjs --lanes --film` | 雾铃街地面路线，穿过天桥后抬头查看队友，270 帧 |
| `node tools/art-replay.mjs --duet --film` | 使用两名玩家输入录制角色近景和动作，240 帧 |
| `node tools/art-replay.mjs --bridges --film` | 检查古庭天桥下、庄园门廊下的两条降落路径。查看[实机片段](docs/online/bridges/web.mp4) |
| `npm run echo:online-test` | 12 席、房主权限、两个房间隔离、断线重连和回收 |
| `node ../../tools/test-online.mjs --outbreak` | 网页构建完成后从 `.echo/Online/` 运行。在独立本地服务中，每图接入两个独立的 WebSocket 客户端，比较 800 组逐帧快照，覆盖开局和爆发。具体出现几次进化取决于服务器选取的种子 |
| `npm run echo:bio-test` | 三图分别在 UE 的模拟进程中运行到第 3601 步，检查星星几何、跨进程存档和后续 20 步的场景差量 |
| `npm run echo:web-test` | 两个独立 Edge 上下文进行建房、邀请、同步和回放检查，鼠标锁定与剪贴板均在测试页面内模拟 |
| `npm run echo:release` | 生成 `releases/plush-strike-online.zip`，检查清单，在临时目录解压启动并验证同域访问 |
| `npm run echo:verify -- --offscreen` | 验证原生回放和独立目录的截图，跳过打开桌面窗口。未带此参数的标准验收保留窗口测试 |

可直接查看[同机位画面对照](docs/online/index.html)、[庄园空投](docs/online/parcel/web.mp4)、[手部动作](docs/online/motion/web.mp4)、[庄园追逐](docs/online/action/web.mp4)和[日夜场景](docs/online/current/web.mp4)。自行发布见[域名与部署说明](deploy/README.md)。部署包只需 Node 22，已有网关可转发网页与同域 WSS。仅向玩家分享房间链接，不分享本机地址、重连令牌或服务器目录。

## UE 5.9 可选参考工作流

以下命令仅用于旧版 UE 对照。保留的 `echo:bio` 和 `echo:manor` 分别启动日轮古庭、月岭庄园的 UE 版。`echo:bio-test` 检查旧版存档，`echo:bio-capture` 和 `echo:bio-film` 生成旧版实机截图和录像。开发原生客户端可跳过本节。

从 [echo/game.ts](echo/game.ts) 开始。开发说明见 [AGENTS.md](AGENTS.md)。本机使用 Node 22、PowerShell 7 和 D:/AI/echo-engine 中的 Echo 工具。可用 ECHO_ENGINE_ROOT 指向其他同版检出。首次搭建或修改 UE 材质后在本项目执行 `npm run echo:studio` 完整烘焙，包含 M_Doll 和 M_Gear 材质。它在引擎的 evidence/ue-runtime-studio/Saved/StagedBuilds/Windows 构建独立副本，保留原 Echo 开发包。装有本项目依赖和 Edge 后，首次启动会自动导出角色。

| 命令 | 用途 |
| --- | --- |
| `npm run echo:studio` | 单独构建和验证带角色材质的 UE 宿主 |
| `npm run echo:ue:check` | 核对原有 UE 桌面协议和回放 |
| `npm run echo:ue:dev` | 启动 UE 参考窗口 |
| `npm run echo:ue:verify` | 使用 UE 离屏验证并生成截图 |
| `npm run echo:ue:assets` | 重新导出 UE 参考角色 |
| `npm run echo:portraits` | 运行独立 UE 摄影场景，在 `.echo/stills/` 输出八张 1920 × 1080 实机静帧 |
| `npm run echo:study` | 生成云悠悠的网格与材质对照 |
| `npm run echo:sun` | 对同一平滑模型拍摄原棚拍、重新布光与暖阳庭院，输出到 `.echo/sun-stills/` |
| `npm run echo:sun -- --rim` | 在同一庭院追加侧逆光近景、全身和游戏视距 |
| `npm run echo:studio -- -Lumen` | 构建单独的 SM6 自然光评审宿主，并验证两个项目 |
| `npm run echo:day` | 在上述宿主中拍摄灰白参考与庭院对照，输出到 `.echo/day-stills/` |
| `npm run echo:loft` | 以同一组机位拍摄卷发细丝、布料针脚和弧面植物，输出到 `.echo/loft-stills/` |
| `npm run echo:expression` | 以相同光照检查眉眼、视线和嘴形，输出到 `.echo/expression-stills/` |
| `npm run echo:reel` | 使用独立 SM6 宿主录制 90 帧表情小样，调用本机 FFmpeg 编码为 `.echo/expression-stills/reel.mp4` |
| `npm run echo:motion-stills` | 录制原庭院换光、露台侧光、露台斜阳的近景、全身和游戏视距截图 |
| `npm run echo:motion` | 使用新版 Lumen 宿主录制 5 秒骨骼和发束动画，调用本机 FFmpeg 编码为 `.echo/motion-stills/motion.mp4` |

### 材质与光照

[自然光对照页](docs/model-study/day/index.html)使用同一平滑模型，比较灰白场景、上版两个布光方案和采用 Lumen、虚拟阴影贴图与受光绒面的新庭院。

[绒毛与衣料对照页](docs/model-study/loft/index.html)比较自然光庭院和细化版，按 D 拖动对照，按 G 切换灰白参考。

[骨骼、发束与露台对照页](docs/model-study/motion/index.html)可播放两版 UE 实录，拖动比较同机位光照与场景。两条 motion 命令共用私有评审宿主，请依次运行。

[眼神与表情对照页](docs/model-study/expression/index.html)可循环播放 UE 实录，切换移开视线、闭眼和笑容三张定格图，或与绒毛版同机位对照。

[云悠悠光照与庭院对照](docs/model-study/sun/index.html)提供四版、三个机位的 UE 原始静帧。拍摄与引擎侧变更见[模型评审说明](docs/model-study/README.md)。本轮使用独立评审副本，正常对局沿用原来的照明。

打开[实机对照页](docs/render-study/index.html)，拖动白线或用方向键比较同一机位。选择「旧版 → 仅改渲染」查看相同网格下的变化。精修版增加了弧形眼片，调整了发色、镜片和棚灯。近景、全身和双人照来自评审入口，实际对局来自常规验证，均为 UE 原始截图。

材质响应和全局光照在两种 UE 入口共用。评审入口通过 `portraitFocus` 以米指定焦距平面，启用三盏矩形灯和浅景深。返回正常镜头后关闭这些效果。更改角色源文件后依次运行 `npm run echo:ue:assets`、`npm run echo:ue:check`、`npm run echo:ue:verify` 和 `npm run echo:portraits`。新截图写入 .echo，不会覆盖对照页存档。

### UE 参考包试玩

默认进入第一人称的「双塔沙庭」。按 M 会重开并切换到实验室，再按一次回到沙庭。两个场地沿用两波五名幽灵的单人规则。桌面开发包的完整感染转换、多人阵营对战和山庄关卡仍未实现。

| 按键 | 操作 |
|---|---|
| WASD、鼠标、空格、Shift | 移动、转向、跳跃、冲刺 |
| 左键或 J | 使用当前装备。前两槽支持长按，第五槽每次触发三连发 |
| 1–6、滚轮、Q | 直接选槽、顺序切换、切回上一把 |
| R | 换弹，空仓有备弹时自动开始。换枪会取消未完成的换弹，已补入的数量保留 |
| V、M | 切换视角、换图并重开 |
| Tab | 依次查看机动小队、幽灵、夜巡、沙隼，再返回对局。小队页按 1–4，夜巡或沙隼页按 5–7 换装 |
| P、F2、F5、F8 | 暂停、重开、保存、恢复。输入存档上限仍为 3600 步 |
| F9、H、Esc | 播放经典实验室演示、调试信息、退出 |

**跑图**　西塔走北阶，东塔走南阶。塔顶之间可以连续跳过两个矮台。北侧门前的高台由后方阶梯进入。五个高点均有连续步行路线，幽灵可以跟上。绿色地面提高感染值。

**角色评审**　在夜巡、沙隼页分别按 5 选择「隼」的两种外观，回到对局后按 V 查看背面。绿色重型变异体沿用幽灵页中央的外观槽。角色源文件为 [隼](src/kestrel.js)、[重型变异体](src/bramble.js)、[裁片和面料](src/atelier.js)、[面部贴图](src/portraits.js)。[评审场景](echo/review.ts) 用单独的 .echo/Portraits 开发包，依赖引擎 tools/ue-runtime/sim/desktop-scene.ts 支持可选的 figures 字段。它复用原有的关节姿态协议，按实机截图时间切换机位。正式对局和回放使用原入口，外观不参与状态哈希。

**项目结构**　echo/game.ts 管理游戏入口和存档，echo/kit.ts 实现操作，echo/courtyard.ts 共用地形、物理和寻路数据，echo/presentation.ts 输出 UE 模型姿态和 HUD。其余外观保留在 src/characters.js 和 src/operators.js，工具离线导出。六个模型来自 [Quaternius 的 CC0 素材包](https://opengameart.org/content/low-poly-guns-pack)，详见 [来源](assets/quaternius/README.md)。

**回归**　手动 UE 输入从第 1 步开始启用项目库存及镜头，沙庭还会建立专用碰撞和导航。经典录像没有 live 标记，种子 7 的 1165 步、1166 个状态保持一致。echo/test.ts 包含 805 步的沙庭通关、三次连续跳跃、实际追逐和存读档测试。独立 V8 路径仍用于基础实验室对照。离屏截图保存在 .echo/Windows/EchoRuntime/Saved/Echo/plush-biohazard/。外观只保存在当前 UE 会话中。

## Three.js + Vite 历史原型

### 原型启动方式

```bash
npm install
npm run dev
```

默认访问地址：`http://127.0.0.1:5178/`

## 核心特色

- **4 位棉花娃娃战术角色**：飞虎队（军用铁锹）、SWAT（轻型军用手斧）、萌系女警官（尼泊尔军刀）、络腮胡老哥（战地轮椅 + 火焰马来剑）
- **经典「毛绒生化酒店」地图**：阳光泳池喷泉、大滑梯守点、二楼酒店露台 + 空中木桥、叠箱凉亭、南岸吧台
- **完整生化模式机制**：12 秒抢点倒计时、母体爆发、枪械强力击退、爆头/刀杀永久终结、空投蓝色补给箱、残局按 `E` 变身毛绒幽灵猎手、被感染后扮演毛绒幽灵按 `F` 狂暴冲刺
- **毛绒渲染管线**：Shell Fur 多层壳绒毛 Shader、程序化阳光庭院 HDRI 环境光、硬件 DepthTexture 单通道微距景深与暖阳 Bloom
- **`.glb` 3D 模型热替换**：支持大厅直接拖拽 / 点击导入 `.glb`，或在 `public/models/manifest.json` 中配置模型文件自动加载并套上绒毛 Shader
