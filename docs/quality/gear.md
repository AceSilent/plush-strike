# 寂静村 · 持枪与声音复测

[实机对照](index.html)　[同机位手掌对照](hands.html)　[枪模图](gear-mesh.png)　[音轨来源](audio-sources.md)　[街巷与路线](village54.md)

从新版目录运行 `PlayVillage.cmd`。按 V 切换视角，数字键 1 到 6 选择装备，左键开火，R 换弹。原生开发启动和两个 Play 脚本都传入 `--no-splash 1`，跳过引擎片头和片头音。直接运行旧目录的程序仍使用旧版资源与启动参数。

## 同一把枪在两台相机里

[玩家反馈](reported-grip.png)里能看到枪落在膝旁的现象。旧原生代理几何和手臂分别按独立坐标摆放。现版原生与网页共用六套 Quaternius 素材的细化网格、活动件和双手目标。七套人类角色按袖口截面分别绑定替换手套。原画手套仅在实战时隐藏，源文件和大厅模型仍完整保留。第一人称用连续曲面表现虎口、掌根、指腹和腕部，第三人称使用简化手套。枪模图在独立背景中展示网格，实战光照见原生图与回放。

- 原生版用种子 11 连续模拟到第 318 步。[步枪](gear-carry.png)、[收枪中](gear-lower.png)、[狙击步枪](gear-side.png)用相同侧机位，分别保持原武器、延迟到第 310 步切换、开场切换。侧拍只改渲染时的相机。[常规跟随](gear-play.png)与狙击侧拍的模拟哈希均为 `a0b4f838`。
- [第一人称](gear-street.png)、[狙击步枪](gear-first.png)和[弹匣取出](gear-reload.png)使用正式游戏相机。冲锋枪先开一枪，装填到第 25 步时截帧。全部原生图为 1920 × 1080 的 wgpu 离屏输出。原反馈截图与侧拍的造型及视角不同。
- [手部对照](hands.html)另收录七种网页造型的狙击步枪侧拍。种子 101，均为第 113 步，实测模拟哈希为 `d0a63aed`。检查后将夜玫瑰和两套灵狐者的手腕位置移向前臂末端，减少皮肤穿过手套的现象。
- [持枪侧拍](handling.mp4)和[第一人称](loadout.mp4)是网页房间种子 101 的两组输入。前者临时移动了观测相机。后者记录从开场到首次命中，六个槽位均有开火。网页用每秒 20 次房间快照、每秒 60 步模拟的固定时序，导出游戏 3D 画布和同局事件立体声。音轨没有录制桌面、网络延迟或引擎片头。视频的 60 帧/秒是导出设置。
- [命中测试](impact.mp4)从 12 席存档安排两个角色的起始站位，再向房间发送输入。另有使用正常走位、未经摆放的[原生命中](native-impact.png)。

## 验证与限制

- [手套网格检查](../../tools/test-grip-surface.mjs)比较原生导出与网页生成的顶点和索引，并在两种精度、左右手上取样，检查掌根、指腹、拇指和腕部是否连成同一片曲面。袖子、压线和装饰缝线可以独立。
- [姿态测试](../../echo/test-hand-pose.ts)覆盖 7 套人类造型与 6 个槽位，共 3185 个姿态。切枪共 18 步，最低点换模型。检查双手的标定点、袖口偏移、两视角的活动件位移及姿态一致性。最大肩部补偿约 6.08 厘米。这些检查无法排除所有角度下衣袖、枪托和手指的局部穿插。手臂仍按整段衣袖驱动，未逐指绑定。
- [地图记录](village54.md)说明新旧存档在初始状态的差异。未调整射速、装填时间和移动速度。种子 7 实验室 1165 步终值为 `583c19e5`，九局 26381 步终值为 `b6ca45b3`。
- 21 组离屏验证与打包回放的模拟哈希和输出 PNG 均一致。网页压缩包通过本机 HTTPS 邀请、双席、换枪同步及刷新恢复测试。未占用桌面鼠标，未实测前台窗口的扬声器、实时帧耗和公网延迟。

## 从项目根目录复测

```powershell
npm run echo:check
npm run echo:verify -- --offscreen
npm run echo:package -- --offscreen
npm run echo:release -- --browser
node tools/gear-capture.mjs
node tools/native-impact.mjs
node tools/sleeve-cuts.mjs
node tools/test-grip-surface.mjs
node tools/impact-review.mjs --fits
node tools/impact-review.mjs --side
node tools/impact-review.mjs --loadout
node tools/impact-review.mjs
node tools/review-match-audio.mjs --demo
node --experimental-transform-types tools/test-match-audio.mjs --demo
```

网页录制用独立无头 Edge 和 ffmpeg。原生录制使用 ECHO_ENGINE_ROOT 和 ECHO_ENGINE_BIN 指向的工具，默认取项目配置的本机 Echo 仓库。
