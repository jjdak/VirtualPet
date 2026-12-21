# 岔路口的判断

[计划](../../docs/game/plan-review/PLAN.md) · [结果与反例](../../docs/game/plan-review/PROGRESS.md) · [汇总数据](results/v1/summary.json)

从仓库根目录启动 `./experiments/plan_review/run.command`，看[本机回放](http://127.0.0.1:4219/)。只监听回环地址。默认回放使用 Node 24，不会启动模型。

1. [山茶第 2 次分歧](http://127.0.0.1:4219/#3301-7-2)显示当时两条路的预估。绿色一侧是本人所见，另一侧只供你核对。点不同趟次观察采用计划的概率怎样改变。
2. [阿栗](http://127.0.0.1:4219/#3301-3-2)两条路都扑空。看[冬青](http://127.0.0.1:4219/#3301-4-3)的第 16 天复盘，展开原文可看到同一时刻去掉成绩单后的提案。数字 0 到 5 依次是绯果、青果、蜜果、野莓、山梨、朱樱。
3. “一直等待”和“提醒小岚”切换同一存档的分支。点“亲自引光”可换时间和果地。每次从等待世界重新分岔。第 18 天没有后续复盘。更早提醒可能需要本机 4B，逐份生成，只保留在当前页面，恢复原档或刷新即清除。仅在两条路线有不同首选且实际出发时才产生记录。

## 复现

在仓库根目录运行。沿用上轮 [MLX 与 Qwen3 4B 环境](../hybrid_strategies/README.md)，没有新增下载或依赖。

```bash
e=experiments/plan_review
out="$(mktemp -d)"
node --test "$e/tests/study.test.mjs"
node "$e/src/report.mjs" "$e/results/v1/proposals.jsonl" "$out" "$out/worlds.json"
cmp "$e/results/v1/summary.json" "$out/summary.json"
```

在已有本机权重时，可运行 `node "$e/src/calls.mjs" "$out/new.jsonl"` 重新推理新增输入。输出路径必须不存在。随后用新文件替换上面命令中的输入路径，输出到另一个临时目录。每个模型输入的指纹覆盖系统、用户、可用动作、条件及日记指令，输入完全相同才复用 [#46 原档](../hybrid_strategies/results/v1/proposals.jsonl) 和本次已生成的记录。每次新推理的耗时和跨环境结果可能不同。

浏览器沿用 [G1](../../docs/game/g1/PROGRESS.md) 的 Playwright 与 Chromium。服务运行时执行 `node "$e/tests/browser.cjs" "$out"`。追加 `--live` 会测试 3303 岛第 6 天提醒去山梨，最多现场重算 32 份提案。

## 文件和统计

- [learning.mjs](src/learning.mjs) 保存两类实际尝试和出发前的估计。plan、base 表示两条候选果地编号，use 表示按计划走，draw 是本人的抽样值，trust 是执行计划的概率。p 和 b 是两类预估，pooled 是合并历史得到的预估。after 是结算后的执行概率。
- [world.mjs](src/world.mjs) 在第 4、10、16 天调用同一模型接口。只在逐趟核验组的后两次加入个人成绩单。模型写目标和规则，本地统计模块计算概率。
- [audit.mjs](src/audit.mjs) 在模拟结束后独立重放另一条路。result 是实际结果，other 是反过来选的结果。跨过引光、下次复盘或年末的未完成对照不合计。遇到留果等非收获行为不当作扑空。
- [report.mjs](src/report.mjs) 中数组 end 与成绩单额外对照的字段次序依次是采到、漏餐、赠粮和存活。归档只保留[新增的模型原文](results/v1/proposals.jsonl)与汇总，完整轨迹可在临时目录重建。
