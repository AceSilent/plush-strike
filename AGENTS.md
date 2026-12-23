# 毛绒反击 · Echo 游戏开发

本目录是游戏项目。2026-12-15 起桌面开发默认使用 Echo 3.0 原生 V8、Rapier 和 wgpu。规则在 `echo/game.ts` 及其模块，呈现在 `echo/native.ts`。优先在 `echo/` 中扩展并添加测试。UE 5.9 保留作可选美术对照。移动端和正式发行暂缓。

## 开工

- 本机 Echo 源码在 `D:\AI\echo-engine`，可用环境变量 `ECHO_ENGINE_ROOT` 指定其他检出目录。先读该目录的 AGENTS.md、docs/plush-art.md 和 games/plush-biohazard/game.ts。引擎仓库的 docs/tasks.md 记录集成状态。
- 从本项目根目录运行 `npm run echo:check`，会生成本机 SDK、角色与评审素材，检查类型、游戏和房间规则并与实验室基准逐步对照。运行 `npm run echo:dev` 启动原生游戏窗口。重建引擎时在引擎目录执行 `npm run core:native`。已有匹配的程序可设置 `ECHO_ENGINE_BIN`。
- `echo/game.ts` 从 `../.echo/sdk.ts` 引入当前实验室的基础游戏。可以扩展 step、describe 和其他游戏接口。新增影响玩法的数据必须进入 Echo 的状态、存档与哈希，并覆盖回放测试。规则层禁止依赖系统时间、DOM、非种子随机数或帧率。
- `src/` 是旧 Three.js 原型，保留作参考及美术输入。只有原型维护或角色源素材变更才改这里。角色改动后运行 `npm run echo:assets`。原有 `npm run dev` 仅预览旧原型。
- 原生游戏使用项目生成的 GLB、游戏场景定义和 Echo API。不得依赖 UE 缓存、开发包或 UE 专属资源。仅在维护 UE 对照时查阅引擎目录的 `tools/ue-runtime/README.md`，使用 `echo:ue:dev` 和 `echo:ue:verify`。必要的引擎改动单独说明并在引擎侧验证。不要把具体游戏逻辑塞进 `src/engine` 或 `core`，也不要修改冻结的回归游戏。
- `.echo/` 是可再生成的本地目录，包含编译结果、运行时、测试证据和本地存档。不要在其中写源代码、手动修包或提交内容。不要覆盖 Echo 的原始开发包。

## 验收

- 改动后运行 `npm run echo:check` 和 `npm run echo:verify`。后者在独立临时目录验证启动窗口、回放与真实画面，证据在 `.echo/native/evidence/`。画面改动还需检查实际截图和游戏视距。使用 `npm run echo:package` 生成 `.echo/native/PlushStrike-Win64/`，用户运行整个目录内的 `Play.cmd`。
- 现有回放基准是实验室种子 7 的 1165 步。玩法有意变化时解释第一处分歧，新增对应测试，保留原回归场景和金标。不要为了让测试变绿而直接改写预期值。
- 优先保证操作响应和对局可读性。分别检查第一、第三人称与两张实战地图。视频只用来对照美术质量。
