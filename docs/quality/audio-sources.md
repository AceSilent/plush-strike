# 对局录音来源

## 同局试听

[新版](match-audio.wav)与[旧版](match-audio-before.wav)使用同一组寂静村输入。种子 101，席位 0，共 1380 步。两份 WAV 都按每秒 60 步的 RoomGame 帧离线混音，48 kHz 双声道。旧版保留了当时网页混音器的合成声和 Web Audio 倒数、爆发、感染提示。音轨不包含操作系统输出、原生引擎片头或网络抖动。

开场有上肩和跑动声，约 3 秒开始换枪，5 秒和 14 秒装填，15 秒起倒数，20 秒出现母体，20.92 秒近距离重击。六个槽位都有实际开火。

在项目根目录生成本机 SDK 后，可用 Node.js 22.22 运行以下命令。

- `node tools/review-match-audio.mjs --demo` 检查动作与发声时序，生成新版音轨 `docs/quality/match-audio.wav`。去掉 `--demo` 只验证时序。固定输入见 `tools/audio-take.mjs`。旧版对照使用保留的旧混音代码生成，命令不会覆盖它。
- `node --experimental-transform-types tools/test-match-audio.mjs --demo` 验证去重、换轮、方向、遮挡和并发峰值，并生成[六种装备分段试听](six-voices.wav)。每段 2 秒，最后 3.7 秒对照软重命中、左右方向和隔墙声音。该文件为独立编排，动作间隔经过压缩。

## 素材清单

以下录音均按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 发布，允许商用、修改和再分发。

[hamsunqiu 武器音效包](https://hamsunqiu.itch.io/modern-military-weapons-sound-pack-38-wav-cc0) v0.4 包含 66 份 WAV。包内 `SOURCES_CC0.txt` 明确允许再分发，选用的 22 个片段均在 `manifest.csv` 标记为 CC0。以下逐条保留原始来源。下载包 SHA-256 为 `82c41b2fa7b64a1820d425cd2b4163a12099105a57b4942c5b6dabf198fc9413`。

[Kenney Impact Sounds](https://kenney.nl/assets/impact-sounds) 和 [RPG Audio](https://kenney.nl/assets/rpg-audio) 的 16 个片段取自[镜像](https://github.com/GeorgeQLe/assets-sfx-combat)，两个发行包的原始许可分别见 [Impact Sounds 许可](https://github.com/GeorgeQLe/assets-sfx-combat/blob/main/LICENSES/kenney-impact-sounds-license.txt)和 [RPG Audio 许可](https://github.com/GeorgeQLe/assets-sfx-combat/blob/main/LICENSES/kenney-rpg-audio-license.txt)。

原声截取时间以毫秒计，经过混单声道、低切、重采样至 24 kHz 和峰值归一化后按 16 位小端 PCM 嵌入 echo/sound-recordings.ts。Web 与原生端共享，不需要联网下载。分层、时间位置与尾音见 echo/sound-bank.ts 和 echo/sound-mix.ts。

|采样名|素材|起止（ms）|来源和许可|
|---|---|---|---|
|rifle|ar_single_near_02.wav|0–630|[CC0](https://freesound.org/people/ser%C3%B8ut%C5%8Dnin--depriv%C9%99d/sounds/855842/)|
|sub|mg_single_near_06.wav|0–380|[CC0](https://freesound.org/people/pgi/sounds/212601/)|
|buck|sg_single_near_04.wav|0–1000|[CC0](https://freesound.org/people/LilMati/sounds/405504/)|
|scope|pi_hand_single_near_05.wav|185–1230|[CC0](https://opengameart.org/content/gunshot-sounds)|
|burst|pi_hand_single_near_03.wav|0–480|[CC0](https://freesound.org/people/Clutvh/sounds/627087/)|
|pistol|pi_hand_single_near_04.wav|0–600|[CC0](https://freesound.org/people/synth2/sounds/844540/)|
|tail|fx_exp_single_near_04.wav|0–830|[CC0](https://freesound.org/people/unfa/sounds/609587/)|
|far|ar_single_far_01.wav|20–810|[CC0](https://freesound.org/people/Resaural/sounds/541164/)|
|metal|sr_single_near_03.wav|0–380|[CC0](https://freesound.org/people/qubodup/sounds/855606/)|
|thud|fx_exp_single_far_01.wav|0–300|[CC0](https://freesound.org/people/qubodup/sounds/162363/)|
|buckle|ar_magout_near_01.wav|20–435|[CC0](https://freesound.org/people/ser%C3%B8ut%C5%8Dnin--depriv%C9%99d/sounds/674742/)|
|catch|ar_reload_near_03.wav|0–142|[CC0](https://freesound.org/people/Kodack/sounds/256912/)|
|seat|ar_reload_near_03.wav|309–631|[CC0](https://freesound.org/people/Kodack/sounds/256912/)|
|release|ar_reload_near_02.wav|23–297|[CC0](https://freesound.org/people/qubodup/sounds/815879/)|
|rack|sg_bolt_near_01.wav|0–365|[CC0](https://freesound.org/people/ricexzeeb/sounds/262598/)|
|pump|sg_bolt_near_02.wav|0–386|[CC0](https://opengameart.org/content/gun-reload-sounds)|
|lock|pi_hand_reload_near_02.wav|529–732|[CC0](https://freesound.org/people/Legand569/sounds/659954/)|
|brass|sg_reload_near_02.wav|0–488|[CC0](https://freesound.org/people/ser%C3%B8ut%C5%8Dnin--depriv%C9%99d/sounds/882671/)|
|cylinder|pi_rev_empty_near_01.wav|8–106|[CC0](https://freesound.org/people/ser%C3%B8ut%C5%8Dnin--depriv%C9%99d/sounds/674568/)|
|breech|sr_bolt_near_02.wav|0–295|[CC0](https://freesound.org/people/rammbostein/sounds/267895/)|
|bolt|sr_bolt_near_01.wav|530–976|[CC0](https://freesound.org/people/rammbostein/sounds/263459/)|
|round|pi_hand_reload_near_04.wav|0–270|[CC0](https://opengameart.org/content/gun-reload-sounds)|
|suit|cloth1.ogg|68–648|[CC0](https://kenney.nl/assets/rpg-audio)|
|cloth|cloth3.ogg|16–477|[CC0](https://kenney.nl/assets/rpg-audio)|
|belt|clothBelt.ogg|30–610|[CC0](https://kenney.nl/assets/rpg-audio)|
|felt|dropLeather.ogg|0–415|[CC0](https://kenney.nl/assets/rpg-audio)|
|soft|impactSoft_heavy_000.ogg|0–527|[CC0](https://kenney.nl/assets/impact-sounds)|
|tap|impactSoft_medium_001.ogg|0–180|[CC0](https://kenney.nl/assets/impact-sounds)|
|step|footstep_concrete_001.ogg|0–105|[CC0](https://kenney.nl/assets/impact-sounds)|
|step2|footstep_concrete_003.ogg|0–108|[CC0](https://kenney.nl/assets/impact-sounds)|
|zip|clothBelt2.ogg|54–634|[CC0](https://kenney.nl/assets/rpg-audio)|
|fibre|footstep_carpet_003.ogg|0–142|[CC0](https://kenney.nl/assets/impact-sounds)|
|scuff|footstep_snow_000.ogg|0–371|[CC0](https://kenney.nl/assets/impact-sounds)|
|scuff2|footstep_snow_004.ogg|0–371|[CC0](https://kenney.nl/assets/impact-sounds)|
|sole|footstep03.ogg|9–269|[CC0](https://kenney.nl/assets/rpg-audio)|
|sole2|footstep05.ogg|7–276|[CC0](https://kenney.nl/assets/rpg-audio)|
|sole3|footstep06.ogg|0–242|[CC0](https://kenney.nl/assets/rpg-audio)|
|sole4|footstep07.ogg|17–256|[CC0](https://kenney.nl/assets/rpg-audio)|
