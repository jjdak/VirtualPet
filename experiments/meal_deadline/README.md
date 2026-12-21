# 下一餐之前

[实验计划](../../docs/game/meal-deadline/PLAN.md) · [观察与局限](../../docs/game/meal-deadline/PROGRESS.md) · [六岛和无模型对照](results/v1/summary.json)

从仓库根目录运行 `./experiments/meal_deadline/run.command`，打开[本机回放](http://127.0.0.1:4222/)。只监听本机。使用 Node 24，默认从归档重建，启动需数秒。不会改动正式游戏或旧回放存档。

## 怎么看

1. [小岚第 53 趟](http://127.0.0.1:4222/#3301-0-53)在第 1975 步出发。竖线是饭点，金色表示去程与采集，绿色表示回程。两条路线按相同比例展示。她换了目的地，刚好在第 2000 步带回一份食物。
2. 展开「如果仍去……呢？」。该对照从相同的早晨重演，仅在这一次出发时撤销她的时间分，其他人仍会响应世界变化。居民无法读取复演。对照[阿禾](http://127.0.0.1:4222/#3301-1-70)和[阿栗](http://127.0.0.1:4222/#3301-3-12)，看两条路都扑空时，为什么仍可能影响晚饭。
3. 取消「只看改道」可查看任一趟。切换「一直等待」与「提醒小岚」，比较同一存档的两个未来。链接片段按岛号、居民编号（从 0 开始）、实际出发序号（从 1 开始）排列，追加 `-cue` 可看提醒世界。点击「查看首次分歧」定位两条线第一次出现不同的出发时间或地点。分岔后同序号未必对应同一时刻。
4. 「亲自引光」可选第 6、12 或 18 天日暮的共同可达地点。第 18 天无需新增模型调用。更早干预可能改变复盘输入，第 6、12 天分别最多需要 32、16 份新提案，沿用[本机 MLX 配置](../hybrid_strategies/README.md)。完成后只更新当前页面，切岛或恢复原档会丢弃临时结果。

## 复验

```sh
e=experiments/meal_deadline
out=$(mktemp -d)
node --test "$e"/tests/*.test.mjs
node "$e/src/report.mjs" "$e/results/v1/proposals.jsonl" "$out" "$out/worlds.json"
cmp "$e/results/v1/summary.json" "$out/summary.json"
node "$e/src/diagnostic.mjs"
node "$e/src/ordered.mjs"
```

真实重新推理使用 `node "$e/src/trial.mjs" "$out/new.jsonl"`，输出文件必须尚不存在。可将其作为上面报告命令的输入，另选临时目录。模型输出及耗时可能因环境而异。浏览器沿用 G1 的 Playwright 和 Chromium。启动服务后运行 `node "$e/tests/browser.cjs" "$out"`。追加 `--live` 会在 3301 岛第 12 天提醒去蜜果并现场推理。

## 文件说明

- [trial.mjs](src/trial.mjs) 与 [clock.mjs](src/clock.mjs) 复用旧版世界、个人记忆和本机复盘。A 为三餐学习，B 为上轮个人线索，C 为增加时间分。B 只旁记限时预估，不影响行动。复用 [#46](../hybrid_strategies/)、[#47](../plan_review/)、[#48](../local_evidence/) 和[本轮输入](results/v1/proposals.jsonl)。B、C 的模型调用共用旧引擎的 C 路径，按完整输入指纹查找，调用路径不能单独作为归档键。
- [report.mjs](src/report.mjs) 的 people 按居民与实际出发次序排列。prior 是不加时间分的首选，choice 是实际选择。两者的 pick、home 保存采到和带回的预测与历史样本。行程顶层同名字段为实际完成时步，缺失表示截至饭点没有完成。fed 表示吃到，via 区分公粮和随身食物，无法追踪具体吃掉哪颗果子。end 依次为采到、漏餐、赠粮、存活。
- [audit.mjs](src/audit.mjs) 只在整条世界运行完后补充改道的 other。多趟可能对应同一餐，不能把每次收益相加当成年末效果。
- [control.mjs](src/control.mjs) 比较原定的 40 座无模型新岛。[diagnostic.mjs](src/diagnostic.mjs) 另查这些岛上改道与公粮的关系。[ordered.mjs](src/ordered.mjs) 在另一批 40 座岛上检查概率顺序修正。两项追加分析独立运行，不改写六岛归档。
