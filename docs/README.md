# 项目目录与记录

[试玩小岛](../game/README.md) · [居民决策](ARCHITECTURE.md) · [路线图](../ROADMAP.md) · [交接状态](live2d/continuation.json)

## 游戏主线

源代码集中在 [game/](../game/)。新阶段先写计划，完成后在同一目录记录观察、反例与复验命令。截图和可重复生成的小型结果放在各阶段的 `review/`。

| 阶段 | 计划 | 记录 |
| --- | --- | --- |
| 八盏灯 · 首局 | [计划](game/first-light/PLAN.md) | [游玩说明](../game/README.md) · [进展和复验](game/first-light/PROGRESS.md) · [首局难度](game/first-light/PLAYTEST.md) |
| A2.5 这次真的做错了吗 | [计划](game/a25/PLAN.md) | [四组结果](game/a25/PROGRESS.md) · [逐岛统计](game/a25/study.json) · [复核](../experiments/resident_agents/attribution/README.md) |
| A2.4 岔路上的一份粮 | [计划](game/a24/PLAN.md) | [个人与同伴后果](game/a24/PROGRESS.md) · [回放](../experiments/resident_agents/consequences/README.md) · [逐岛统计](game/a24/study.json) |
| A2.3 一份粮，十个冬天 | [计划](game/a23/PLAN.md) | [经历与越冬](game/a23/PROGRESS.md) · [回放](../experiments/resident_agents/survival/README.md) · [逐岛统计](game/a23/study.json) |
| A2.2 第二年的第一餐 | [计划](game/a22/PLAN.md) | [持续学习与冻结](game/a22/PROGRESS.md) · [回放](../experiments/resident_agents/online/README.md) · [多岛结果](game/a22/study.json) · [性能](game/a22/benchmark.json) |
| A2.1 出发之前 | [计划](game/a2/calibration/PLAN.md) | [可行性与预测](game/a2/calibration/PROGRESS.md) · [回放](../experiments/resident_agents/calibration/README.md) · [统计](game/a2/calibration/study.json) |
| A2 昨夜随记 | [计划](game/a2/PLAN.md) | [复盘与山茶个案](game/a2/PROGRESS.md) · [回放](../experiments/resident_agents/reflection/README.md) · [统计](game/a2/study.json) |
| A1 八份记忆 | [计划](game/a1/PLAN.md) · [研究](game/a1/RESEARCH.md) | [性情与记忆对照](game/a1/PROGRESS.md) · [回放](../experiments/resident_agents/README.md) · [统计](game/a1/study.json) |
| G4 岛上五日 | [计划](game/g4/eight-intentions/PLAN.md) | [八人共享模型与结果](game/g4/eight-intentions/PROGRESS.md) · [试玩和复演](../experiments/eight_intentions/README.md) · [统计](game/g4/eight-intentions/study.json) |
| G4 一班船，谁来选 | [计划](game/g4/model-actions/PLAN.md) | [本机 4B 直接选择](game/g4/model-actions/PROGRESS.md) · [重建回放](../experiments/dock_choices/README.md) |
| G4 等一班船 | [计划](game/g4/ferry/PLAN.md) | [出发选择与分工](game/g4/ferry/PROGRESS.md) · [四组对照](game/g4/ferry/study.json) · [下一餐与共同年份](game/g4/ferry/audit.json) |
| G4 归舟 | [计划](game/g4/homecoming/PLAN.md) | [记忆与跨岛互助](game/g4/homecoming/PROGRESS.md) · [四组对照](game/g4/homecoming/study.json) · [互赠复核](game/g4/homecoming/returns.json) |
| G4 隔水相望 | [计划](game/g4/crossing/PLAN.md) | [双岛试玩与结果](game/g4/crossing/PROGRESS.md) · [五组对照](game/g4/crossing/study.json) · [紧急送粮](game/g4/crossing/urgent.json) |
| G4 下一代的机会 | [计划](game/g4/population/PLAN.md) | [人口研究](game/g4/population/PROGRESS.md) · [五组对照](game/g4/population/study.json) · [转折复核](game/g4/population/closure.json) |
| G4 第二个春天 | [计划](game/g4/PLAN.md) | [跨年与传承](game/g4/PROGRESS.md) · [模型接口](game/g4/PROVIDERS.md) · [独立样本](game/g4/study.json) |
| G3 生产、储藏与越冬 | [计划](game/g3/PLAN.md) | [试玩与结果](game/g3/PROGRESS.md) · [独立样本](game/g3/review/held-out.json) |
| G2 觅食、学习与互助 | [计划](game/g2/PLAN.md) | [试玩与结果](game/g2/PROGRESS.md) · [独立样本](game/g2/review/held-out.json) |
| G1 岛屿与季节 | [计划](game/g1/PLAN.md) | [试玩与结果](game/g1/PROGRESS.md) · [地图检查](game/g1/review/maps.json) |
| G0 游戏设计 | [计划](game/g0/PLAN.md) | [总览](game/g0/PROGRESS.md) · [玩法](game/g0/GAMEPLAY.md) · [世界](game/g0/WORLD.md) · [架构草案](game/g0/ARCHITECTURE.md) · [复用调研](game/g0/REUSE.md) |

## 进行中的研究

[下一餐之前](game/meal-deadline/PROGRESS.md) · [运行与复验](../experiments/meal_deadline/README.md)。查看小岚能否及时采到、带回并吃上下一餐。

[扑空之后](game/local-evidence/PROGRESS.md) · [运行与复验](../experiments/local_evidence/README.md)。比较个人线索、保留意见、换路结果与越冬表现。

[岔路口的判断](game/plan-review/PROGRESS.md) · [运行与复验](../experiments/plan_review/README.md)。看个人预测、实际收获和另一条路的结果。

[三次回望](game/hybrid-strategies/PROGRESS.md) · [本机混合策略与复验](../experiments/hybrid_strategies/README.md)。查看 4B 生成的个人计划、真实改选和四种机制的全年结果。

[分出去的那一份](game/choice-outcomes/PROGRESS.md) · [五个案例](../experiments/choice_outcomes/index.html) · [本机干预与复验](../experiments/choice_outcomes/README.md)。观察亲自选择之后的三餐、偏好保持与陌生人的出现。

[两段人生的分粮实验](game/learned-preferences/PROGRESS.md) · [交互回放](../experiments/learned_preferences/index.html) · [运行与复验](../experiments/learned_preferences/README.md)。在同一现场更换经历，比较等待与一次引光。

[跨日三世界实验](game/cross-day-goals/PROGRESS.md) · [三天的心意回放](../experiments/cross_day_goals/replay.html) · [复验入口](../experiments/cross_day_goals/README.md)。查看 100 座岛的目标、分粮与修正。

[居民的三日目标](game/resident-goals/PROGRESS.md) · [本机接入建议](game/resident-goals/DESIGN.md) · [离线实验](../experiments/resident_goals/README.md)。调研以 G3 为基线，日常游戏不加载模型。

## 保留的项目

历史实验仍可单独运行。下列路径保留原启动脚本、校验记录和素材引用。

| 方向 | 项目 | 查阅记录 |
| --- | --- | --- |
| W1–W18 实时小世界 | [living_world/](../living_world/README.md) | [首次分岔](sim/living-world/w3/PROGRESS.md) · [到达预测](sim/living-world/w18/PROGRESS.md) |
| E1–E6 行为实验 | [experiments/](../experiments/README.md) | [实验索引](sim/experiments/README.md) · [0.6B 与 1.7B](sim/TWO_AGENT_EXPERIMENT_RESULTS.md) |
| Godot 庭院控制 | [sim/](../sim/README.md) | [阶段计划](SIM_STAGE_PLAN.md) · [S2](sim/S2_PROGRESS.md) |
| Blender 美术源 | [blender/](../blender/README.md) | [美术归档与私有边界](archive/B2_CLOSEOUT.md) |
| 浏览器庭院 | [courtyard/](../courtyard/README.md) | [原型](COURTYARD_PROTOTYPE.md) · [画面记录](courtyard/PROGRESS.md) |
| Apple 应用与原生库 | [legacy/apple/](../legacy/apple/README.md) | [原型架构](archive/PROTOTYPE_ARCHITECTURE.md) · [旧路线](archive/PROTOTYPE_ROADMAP.md) · [Live2D 管线](LIVE2D_PIPELINE.md) |

## 维护与本地数据

- 根目录保留 `VirtualPet.xcodeproj`、`SharedAssets/` 和 [scripts/](../scripts/)，兼容 Xcode、资源暂存和公开树检查。旧源码迁移路径见[本次整理](archive/layout-2026-12-20/PROGRESS.md)。
- 私有工程、模型和工具留在本机 `PrivateAssets/`，实验运行数据留在 `.runtime/`。另有各原型自己的忽略项，见 [.gitignore](../.gitignore)。小岛存档在浏览器里。不要把私有文件复制到静态服务目录。
- [Git 流程](GIT_WORKFLOW.md) · [依赖清单](DEPENDENCIES.md) · [早期整合记录](archive/integration-2026-11-12/PROGRESS.md)。项目首页和路线图只链接到阶段记录，历史原型说明不再逐轮追加游戏进展。
