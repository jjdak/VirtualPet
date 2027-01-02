# 实验目录索引

| 目录 | 阶段 | 内容与边界 |
| --- | --- | --- |
| [resident_agents/attribution/](resident_agents/attribution/README.md) | A2.5 选择与后果 | 实际仓位与个人经验基线的四组实验。[结果](../docs/game/a25/PROGRESS.md) |
| [resident_agents/consequences/](resident_agents/consequences/README.md) | A2.4 岔路上的一份粮 | 同档单次改选、逐人长期后果、学习方向与玩家提醒。[结果](../docs/game/a24/PROGRESS.md) |
| [resident_agents/survival/](resident_agents/survival/README.md) | A2.3 一份粮，十个冬天 | 个人存粮、跨餐反馈、冻结对照和一次提醒。[结果](../docs/game/a23/PROGRESS.md) |
| [resident_agents/online/](resident_agents/online/README.md) | A2.2 第二年的第一餐 | 个人网络、情境老虎机与随机选路，存档续学、冻结和分级计时。[结果](../docs/game/a22/PROGRESS.md) |
| [resident_agents/calibration/](resident_agents/calibration/README.md) | A2.1 出发之前 | 可执行组合、个人预测和同一现场的复问。[结果](../docs/game/a2/calibration/PROGRESS.md) |
| [resident_agents/reflection/](resident_agents/reflection/README.md) | A2 昨夜随记 | 分开上次打算与亲历，检验复盘及间接影响。[结果](../docs/game/a2/PROGRESS.md) |
| [resident_agents/](resident_agents/README.md) | A1 八份记忆 | 独立性情、个人记忆、衰减与同一餐的逐人复问。[结果](../docs/game/a1/PROGRESS.md) |
| [eight_intentions/](eight_intentions/README.md) | G4 岛上五日 | 共享 4B、个人打算、连续行动和两种玩家干预。[结果](../docs/game/g4/eight-intentions/PROGRESS.md) |
| [dock_choices/](dock_choices/README.md) | G4 一班船，谁来选 | 本机 4B 从合法行动中直接选择，比较菜单顺序和个人经历。[试验结果](../docs/game/g4/model-actions/PROGRESS.md) |
| [meal_deadline/](meal_deadline/README.md) | 下一餐之前 | 六岛、限时选路与无模型对照，[看结果](../docs/game/meal-deadline/PROGRESS.md)。 |
| [local_evidence/](local_evidence/README.md) | 扑空之后 | 五岛、个人线索与保留意见，[看结果](../docs/game/local-evidence/PROGRESS.md)。 |
| [plan_review/](plan_review/README.md) | 岔路口的判断 | 四岛、个人判断与逐趟对照，[看结果](../docs/game/plan-review/PROGRESS.md)。 |
| [hybrid_strategies/](hybrid_strategies/README.md) | 三次回望 | 本机 4B 反思与选路、分粮和四种机制的对照，[看结果](../docs/game/hybrid-strategies/PROGRESS.md)。 |
| [choice_outcomes/](choice_outcomes/README.md) | 分出去的那一份 | 200 座岛、三餐反馈、反向复演和陌生人测试，[看结果](../docs/game/choice-outcomes/PROGRESS.md)。 |
| [learned_preferences/](learned_preferences/README.md) | 两段人生 | 600 组岛屿、同场分粮与引光对照，[看结果](../docs/game/learned-preferences/PROGRESS.md)。 |
| [cross_day_goals/](cross_day_goals/README.md) | 三日意图 | 100 岛、G3 / 规则 / 4B、引光和等待，[查看回放](cross_day_goals/replay.html)。 |
| [resident_goals/](resident_goals/README.md) | G3 后的独立调研 | 两套本地模型、目标选择、开放回答与时间互换。结果解读见[游戏调研](../docs/game/resident-goals/PROGRESS.md)。 |
| `two_agents/` | E1，冻结 | 0.6B/1.7B 与经验价值表的受控经验利用对照；保留历史路径和指纹。 |
| `adaptive_agents/` | E2，冻结 | 连续经验修正与来源信任；结果与源码保持。 |
| `reinspection_agents/` | E3，冻结 | 意外触发复查与随机探索比较；包括噪声成本和隐蔽改善反例。 |
| `budgeted_agents/` | E4，冻结 | 同预算上限下的随机、日常、意外和混合复查；不同变化时刻与非同步变化。 |
| `frequency_agents/` | E5，冻结 | 依据亲历复查收益调整间隔，对照固定 12/18/30，保留旧情景并增加新变化时刻。 |
| `unresolved_agents/` | E6 | 保留未解决异常，与同触发短期事项、E5 原策略和固定 30 对照。 |

E2 起每阶段统一分为 `src/`、`tests/`、`protocols/`、`results/<run>/`；原始摘要和采样轨迹在 `raw/`，浏览器/验证证据在 `review/`。计划与人工解读统一放在 `docs/sim/experiments/`，E1 历史文档保留原路径。

新增实验单独开目录，不重写旧实验；结果目录拒绝覆盖。协议、源码散列和实际运行时间随结果保存。权重、虚拟环境与下载缓存只放在忽略的 `PrivateAssets/`；Python 缓存忽略，临时排查文件放 `/tmp`。不为整洁迁移旧证据，不清理用户无关文件。
