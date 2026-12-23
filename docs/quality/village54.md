# 寂静村实战版 · 54 米

原生按 H 或网页房间选择「寂静村」即进入扩大版。尺寸来自所给俯视图和项目已有碰撞的估算。两条街区之间拉开距离，楼梯保持原来的踏面和升高，中央货台的两段连跳、压缩机到屋顶、北桥木箱到屋顶和东廊断口均可按原来的速度起跳。东廊中心线从 x=15.5 移到 22.5 米。

![54 米实战场景俯视](village54-overview.jpg)

[东街回看钟楼](village54-lane.jpg)和[西巷霓虹](village54-west.jpg)均为 12 人房间的网页 3D 画布实拍。俯视使用独立勘景相机，街面使用第一人称固定点，均未叠加界面。

| 同一套 0.5 米导航网格 | 原版 | 实战版 |
| --- | ---: | ---: |
| 外轮廓边长 | 36 米 | 54 米 |
| 连通可走区水平投影 | 683.50 平方米 | 1562.75 平方米 |
| 计入上下层的可走面积 | 838.00 平方米 | 1946.25 平方米 |
| 地面层可走面积 | 410.75 平方米 | 1278.25 平方米 |
| 出生到守点步行中位时间 | 7.09 秒 | 7.69 秒 |
| 出生到守点步行最长时间 | 12.90 秒 | 15.70 秒 |

步行样本从 12 个出生位置出发，按每秒 5 米逐步通过碰撞和导航路径到达 6 个守点。保留 0 号位的原连跳起跑位置，并把五个开局绕路较远的出生位调近入口。20 秒准备时间和战斗速度保持不变。

7 个种子各跑 9 局，每局 12 个 AI。756 次开局全部在变异前到位，未检出感染者连续 3 秒停留在同一米内的样本。战斗时长中位 32.07 秒，生化方胜 60 局，人类方胜 3 局。该样本只反映 AI 对战。

## 回放兼容与复测

地图编号仍为 3。新局记录 `match.villageWidth=54`，首帧起出生位置、地图标记和导航索引均可能与旧版不同。未带此字段的旧存档继续使用 36 米碰撞、守点和导航图，跨局也保持旧版。种子 11 旧房间的第 0、5、127、1199、1260 帧哈希已逐一校验。新版原生包加载旧存档时使用旧版场景几何体，不叠加新版烘焙模型。

从 Echo 引擎目录运行以下 PowerShell 命令，按实际检出位置调整项目路径。

```powershell
$project = 'D:/Engineering Project/plush_strike'
node --import tsx "$project/echo/test-village-state.ts"
node --import tsx "$project/echo/test-routes.ts"
node --import tsx "$project/echo/test-stair-view.ts"
node --import tsx "$project/echo/test-contact.ts"
node --import tsx "$project/tools/test-village-layout.mjs" 36 --geometry
node --import tsx "$project/tools/test-village-layout.mjs" 54 --live
```

最后一条的 `--live` 选择实战出生点。不传该参数时保留原灰盒对照实验。
