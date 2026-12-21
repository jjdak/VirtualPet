# 微光纪元 · 路线图

**现在关注一个问题。** 你给小岚的一次提醒，能不能沿着她的行动影响别人，直到第一场雪之后仍然看得见？

## 已经可以试玩

[G1](docs/game/g1/PROGRESS.md) 生成四季岛屿和可走的路线。[G2](docs/game/g2/PROGRESS.md) 让八个人凭各自的消息与经历觅食、互助。[G3](docs/game/g3/PROGRESS.md) 加入运木、建仓、存粮和越冬，能比较最近一次引光与等待。

G3 的 100 座独立样本岛上，开启新增经验后，主动存粮比例从 20.4% 升至 28.0%。有人运木、有人施工，长期分工还没有得到验证。999 次留果决定中，只有 22 颗果子留到次日。个体愿意留果，旁人仍可能采走它。

## 近期探索 · 能赶上下一餐吗？

[下一餐之前](docs/game/meal-deadline/PROGRESS.md)里，计入时间的居民预测带回食物更准，六岛漏餐由 382 次降到 346 次，年末存活却从 27 人降到 25 人。一次引光改变了小岚和小满的结局。[逐餐回放](experiments/meal_deadline/README.md)可查看同一存档的两个未来。下一项候选是预防连续第四次漏餐，同时观察同伴是否更饿。

## 此前探索 · 扑空是因为选错了吗？

[扑空之后](docs/game/local-evidence/PROGRESS.md)里，个人线索降低了五座岛的采集预测误差，但只有 17 / 36 次对选路的评价得到换路结果支持。存活人数从 18 增至 23，三餐学习组有 25 人存活。[回放与引光](experiments/local_evidence/README.md)。

## 此前探索 · 居民知道何时该相信自己的计划吗？

[岔路口的判断](docs/game/plan-review/PROGRESS.md)里，逐趟核验改变了选择，但没有降低预测误差。139 次分歧中，104 次两条路的收获相同。[回放与引光](experiments/plan_review/README.md)。

## 此前探索 · 模型会改变行动吗？

[三次回望](docs/game/hybrid-strategies/PROGRESS.md)接入本机 4B，等待世界中 24 人有 16 人实际执行过修订。三座岛年末合计存活 18 人，原机制为 21 人。仅换序也会改变提案，下一步优先验证执行可行性和稳定性。[本机干预入口](experiments/hybrid_strategies/README.md)。

## 此前探索 · 经历会改变分粮吗？

[分出去的那一份](docs/game/choice-outcomes/PROGRESS.md)让每个人从亲自选择后的三餐学习。986 名幸存者中有 3 人改变了面对陌生人的选择，三例均受单条记录影响。[看五个案例](experiments/choice_outcomes/index.html)。

[两段人生](docs/game/learned-preferences/PROGRESS.md)里，4,794 对居民中有 35 对在相同机会下改选。打乱经历后也能出现类似差异，稳定偏好仍缺证据。[回放小岚的选择](experiments/learned_preferences/index.html)。

## 此前探索 · 居民能否坚持自己的计划

[本地模型调研](docs/game/resident-goals/PROGRESS.md)已完成。八名居民可以共享一套间歇运行的模型，但两轮对照都暴露了目标选择偏差。[三世界对照](docs/game/cross-day-goals/PROGRESS.md)中，4B 组有 5 人跨日改变行动，其中 4 人在提案器看不到原经历时仍表现相同。[打开回放](experiments/cross_day_goals/replay.html)。正式游戏仍为 G3。

## 下一步候选 · G4 神明与年鉴

沿用 [G0 设计](docs/game/g0/PROGRESS.md)。先讨论怎样让玩家在年末追到一次行动的前因后果，再决定落雨、多次分岔和存档交换的范围。值得继续的标准是玩家能说出谁改变了选择，能回到同一刻检验自己的判断，也愿意再看一年。

G5 的跨年传承取决于前一阶段的体验。尚未启动 G4、G5。模型只在实验中启用。W19、旧版庭院与 Apple 应用继续暂停。

[启动游戏](game/README.md) · [历史路线图](docs/archive/PROTOTYPE_ROADMAP.md) · [阶段索引](docs/README.md)
