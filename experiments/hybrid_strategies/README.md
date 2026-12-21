# 三次回望 · 本机混合策略

[计划和接口记录](../../docs/game/hybrid-strategies/PLAN.md) · [结果与反例](../../docs/game/hybrid-strategies/PROGRESS.md) · [统计](results/v1/summary.json)

从项目根目录启动 `./experiments/hybrid_strategies/run.command`，访问[本机页面](http://127.0.0.1:4218/)。仅监听本机。查看存档只需要 Node 24，不用加载权重。服务启动时按原文和输入指纹重算每个世界并验证摘要。正式 G3 没有启用这个提案器。

## 怎么看

- 先看 [3302 岛小满](http://127.0.0.1:4218/#3302-6)。在三张卡片中展开个人记录，比较模型日记、目标和最终可执行的规则。在改选记录里选第 2491 步，对照保留旧计划和移除个人策略。
- 切换等待和提醒小岚，查看同一人、同一座岛的两条轨迹。原档在第六天日暮提醒一次。两边相同也是可能的结果。
- 展开“亲自引光”，选日期与两边共同可达的果地，按“重演”。第 6 或 12 天需要本机 MLX 环境，重新调用 4B 生成之后的 16 或 8 份计划。第 18 天已经完成复盘，只改变后续路径。每次从原等待世界重新分岔，不叠加提示。新结果不写盘，刷新、恢复原档或换岛会清除。
- 试试 3301 岛第 12 天去绯果。数字 0 到 5 依次表示绯果、青果、蜜果、野莓、山梨、朱樱。正权重鼓励，负权重抑制。目标中的数量不是强制配额。

## 如何复验

```bash
e=experiments/hybrid_strategies
out="$(mktemp -d)"
node --test "$e/tests/simulation.test.mjs"
node "$e/src/report.mjs" "$e/results/v1/proposals.jsonl" "$out" "$out/worlds.json"
cmp "$out/summary.json" "$e/results/v1/summary.json"
```

已有 [4B 固定权重与环境](../cross_day_goals/README.md) 时可重新推理。先通过 [weights.py](../cross_day_goals/src/weights.py) 的本地校验。工作进程自动离线运行，缺文件会退出，不会下载。输出使用新路径，耗时、内存和跨版本推理结果可能变化。

```bash
node "$e/src/generate.mjs" "$out/new.jsonl"
node "$e/src/report.mjs" "$out/new.jsonl" "$out/new"
```

浏览器回归沿用 [G1](../../docs/game/g1/PROGRESS.md) 的 Playwright 与 Chromium。启动服务后执行 `node "$e/tests/browser.cjs" "$out"`。加 `--live` 还会真实调用本机 4B 完成第 12 天的新分支。

## 文件边界

[src/model.py](src/model.py) 先写短日记和目标，再由同一模型逐项选择合法符号。日记与规则原文保存在 [proposals.jsonl](results/v1/proposals.jsonl)，首行为模型和系统提示。其他四份 pilot 是接口失败或校准记录，不入统计。只提交模拟信息，不含模型、私人存档和缓存。

[src/strategy.mjs](src/strategy.mjs) 组装个人记录并验证提案。[src/island.mjs](src/island.mjs) 串起三餐学习、复盘和分岔。[src/audit.mjs](src/audit.mjs) 与 [测试](tests/simulation.test.mjs) 分别核对每次改选。只在实验分粮和选路时施加有限权重，不能执行模型生成的代码或直接写入资源。
