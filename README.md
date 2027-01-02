# 微光纪元 · VirtualPet

从八名居民开始，观察一座四季小岛的出生、成长与离别。给一个人一束光，看看几十年后，谁还记得前人的经验。

## 现在可以玩 · 八盏灯

[去远岛](http://127.0.0.1:4214/play.html?isles) · [玩法、截图和实测](docs/game/slow-days/PROGRESS.md)

四座小岛通过栈桥相连。默认一天六分钟，可以暂停、加速、提醒一人或替选一次。点右上菜单开启声音，跟着小岚走过桥，听听脚步和水声。

![午后过桥](docs/game/slow-days/review/pier.png)

每季只有一粒微光。指一条路、给一片果林落雨，或等一等。小岚可以忽略你的提示，其他人也可能因为这次选择活下来。让八个人一起等到第二个春天。

在访达中双击 [game/run.command](game/run.command)，打开 [本机游戏](http://127.0.0.1:4214/play.html)。[玩法与离线版](game/README.md) · [实测记录](docs/game/first-light/PROGRESS.md) · [A2.5 四组对照](docs/game/a25/PROGRESS.md)

[进入长居](http://127.0.0.1:4214/play.html?village) · [G4.1～G6 试玩记录与多岛结果](docs/game/long-stay/PROGRESS.md)

跟着小岚看她把粮分给谁、愿意和谁同行。走过几个冬天，再看看新屋里住着谁，孩子有没有记住父母常去的果林。长居与经典八人局分别存档。

![长居的夏天](docs/game/long-stay/review/summer.png)

## 决策实验 · 岔路上的一份粮

如果只改变一个人的一次选择，十年后岛上还会是同一群人吗？逐人看两条线的进食、离世时机和学习方向，也可以只提醒小岚一次。[重建离线回放](experiments/resident_agents/consequences/README.md) · [分叉结果](docs/game/a24/PROGRESS.md)

## 一份粮，十个冬天

小岚收到一次存粮提醒，最后活下来的可能是另一个人。选一座岛、一个时刻，对照两条线每年的名单与粮食收支。[重建离线回放](experiments/resident_agents/survival/README.md) · [16 岛十年观察](docs/game/a23/PROGRESS.md)

## 第二年的第一餐 · 每人一张小网络

八人靠自己的收获更新参数。把同一份年末存档分成两边，一边继续学习，一边停在年末的判断。试试把清晨的食物推迟到午后。[重建离线回放](experiments/resident_agents/online/README.md) · [16 座岛的结果](docs/game/a22/PROGRESS.md)

## 出发之前 · 怎样判断这趟会不会扑空

同一座岛上，比较先写打算、直接选行动和回看自己的预测。看看只提醒小岚一次，谁会在下一顿饭前空手回来。[重建回放](experiments/resident_agents/calibration/README.md) · [实测结果](docs/game/a2/calibration/PROGRESS.md)

## 昨夜随记 · 一次提醒怎样影响另一个人

只提醒小岚，山茶两天后也换了果地。试着切换她的上次打算、亲历、随记和公粮数，看看什么改变了她的选择。[重建交互回放](experiments/resident_agents/reflection/README.md) · [实测与反例](docs/game/a2/PROGRESS.md)

## 八份记忆 · 居民的性情与经历

同一餐，阿栗带回一份朱樱。若他记得冬青经历过的事，带着她上次的打算，他还会出门吗？[打开离线回放说明](experiments/resident_agents/README.md) · [查看同场对照](docs/game/a1/PROGRESS.md)

## 岛上五日 · 八个人的打算

八位居民共用本机 4B 模型。选择等待，或只给小岚、阿禾其中一位一条线索，看看接下来六趟采集会怎样变化。[重建离线回放](experiments/eight_intentions/README.md) · [计划、经历与结果](docs/game/g4/eight-intentions/PROGRESS.md)

## 等一班船 · 今天该谁出发

运行 `./game/run.command`，打开 [509 号岛](http://127.0.0.1:4214/crossing.html?seed=509&mode=practice)，在船班手记点「留船后送达」。看暖岭为什么推迟探访，若她当时就走，秋夏的下一餐会怎样。[船班、习惯与运输分工](docs/game/g4/ferry/PROGRESS.md)

## 归舟 · 看谁还记得故乡

运行 `./game/run.command`，打开 [3 号岛](http://127.0.0.1:4214/crossing.html?seed=3&mode=ties)，点「下次回乡送粮」查看秋雨为何去找江白。另开 [404 号岛](http://127.0.0.1:4214/crossing.html?seed=404&mode=ties)点「同两人互赠」，观察松风是否因为以前收过粮才出发。[回访与持续互助实验](docs/game/g4/homecoming/PROGRESS.md)

## 隔水相望 · 双岛试玩

运行 `./game/run.command`，打开 [3 号岛](http://127.0.0.1:4214/crossing.html?seed=3)。依次点「下次迁入」「下次送达」，再走两次「一年」，看看秋雨为谁送粮、谁成了她的孩子。[302 号岛](http://127.0.0.1:4214/crossing.html?seed=302&mode=relay)可比较如果那一餐没送到会怎样。[80 条双岛轨迹与复验](docs/game/g4/crossing/PROGRESS.md)

## 先看第二个春天

运行 `./game/run.command`，打开 [G4 · 14 号岛](http://127.0.0.1:4214/g4.html?seed=14)。默认只使用本机规则，无需模型。

- **下一代的机会。** 引光后点「观察到断代」，切到「一直等待」再点一次。看看两边各剩多少粮、哪些人还在。[人口与抚育研究](docs/game/g4/population/PROGRESS.md)
- **一次提醒。** 给小岚引光去绯果，点「下一次传承」，查看安澄从谁那里学到选路。切到等待世界比较不同的后代。
- **几十年后。** 重新开始，不引光，点三次「十年」，再点「下一次传承」。展开禾禾的传授记录，点阿栗的名字。

[试玩与存档](game/README.md) · [G4 结果](docs/game/g4/PROGRESS.md) · [接入模型](docs/game/g4/PROVIDERS.md) · [G4～G7 演化路线](ROADMAP.md)

![第 36 年，禾禾用上上一代的经验](docs/game/g4/review/legacy.png)

[旧版 G3 · 第一场雪之前](http://127.0.0.1:4214/g3.html?seed=13)保留原有的单年越冬与账本。[G3 记录](docs/game/g3/PROGRESS.md)

## 项目入口

| 想做什么 | 从这里开始 |
| --- | --- |
| 继续做岛屿游戏 | [game/](game/README.md) · [G0–G4 设计与证据](docs/README.md) |
| 看一条线索如何改变选择 | [W1–W18 实时小世界](living_world/README.md) |
| 复现实验或查找小模型对照 | [E1–E6 行为实验](experiments/README.md) |
| 回看庭院、美术和旧应用 | [Godot](sim/README.md) · [Blender](blender/README.md) · [浏览器庭院](courtyard/README.md) · [Apple 原型](legacy/apple/README.md) |

[全项目目录与维护约定](docs/README.md) · [依赖](docs/DEPENDENCIES.md) · [Git 流程](docs/GIT_WORKFLOW.md)。公开仓库不包含私有模型、素材和本机存档。
