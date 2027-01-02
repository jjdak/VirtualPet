# A2.1 · 出发之前

[计划](../../../docs/game/a2/calibration/PLAN.md) · [实测](../../../docs/game/a2/calibration/PROGRESS.md) · [A2 夜间复盘](../reflection/README.md)

## 重建离线回放

从仓库根目录运行。无需模型或网络。打开生成的 HTML。上方在等待与提醒之间切换，中间对照三组居民，下方是同一现场的复问和全岛统计。试试提醒线第六餐的小苔或山茶，比较遮住上次判断后的变化。

```sh
out=$(mktemp -d)
cd experiments/resident_agents/calibration
node run.mjs replay answers.json > "$out/trace.json"
node analysis.mjs answers.json > "$out/study.json"
cmp "$out/study.json" ../../../docs/game/a2/calibration/study.json
node report.mjs answers.json > "$out/index.html"
echo "$out/index.html"
node --test ../tests/*.test.mjs
python3 -B ../tests/menu_test.py
node ../tests/calibration-browser.mjs "$out/index.html"
```

最后一步依赖已有 Chromium 与 Playwright，可设置 PLAYWRIGHT_MODULE_PATH 和 PLAYWRIGHT_BROWSERS_PATH。网页使用内嵌记录，无需模型服务。

## 重新推理

复用 [A1 的本机环境](../README.md)、A1 与 A2 原答、第四餐存档和首夜随记。需要已校验的私有权重。文件名必须未占用。主试验之外的逐次复问不会写回居民记忆。

```sh
node run.mjs live "$out/new.json" > "$out/live.json"
node analysis.mjs "$out/new.json" > "$out/new-study.json"
node report.mjs "$out/new.json" > "$out/new.html"
```

[trial.mjs](trial.mjs) 根据可见信息构造每人可尝试的组合，模型依次输出分粮、出行和预测，留营免评。预测在指令之后生成，当前这一趟不会根据刚报出的数字重新选路。回看组的最近两次预测可影响下次选择。[MLX 进程](../../eight_intentions/model.py) 用每人独立的候选前缀树做约束解码。菜单模式的原答键覆盖消息和选项，复演拒绝缺失、多余和不在选项中的答案。引擎按同一套规则裁决。

[analysis.mjs](analysis.mjs) 从 A1 重建起点并复核每次结算。多组对照统计中的 forecast.byLevel 与 comparison.byTime 都按有收获次数、总次数记录。probe.effects 列出遮去预测记录后改选的时刻与居民，编号从 1 起，other 指替换该人的指令重算所得。按时段的参照只用于分析，不回传模型。网页各组展示的昨夜随记保留原文，可能与事实相悖。
