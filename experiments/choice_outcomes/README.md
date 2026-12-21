# 分出去的那一份

[计划](../../docs/game/choice-outcomes/PLAN.md) · [实验结果](../../docs/game/choice-outcomes/PROGRESS.md) · [离线回放](index.html) · [统计与摘要哈希](results/v1/summary.json)

在项目根目录运行 `./experiments/choice_outcomes/run.command`，打开[本机实验](http://127.0.0.1:4217/)。只监听回环地址，不写盘。直接打开 index.html 可离线查看五个按结果选出的案例及同岛所有人，换岛范围和引光时刻受限。

1. 先看 3070 岛的小满。切换春末与夏末，看他面对同一位从未见过的旅人怎么选。下面选第一条经历，拿掉这一条后决定就变了。
2. 点“小岚 · 判断失准”。带 ↔ 的经历有另一条分支。比较小岚当时的判断、实际选择和反过来选之后各吃到了几餐。
3. 点“小岚 · 一次引光”，挑一个日暮，再选果地按“引光并对照”。用“跟随”换人，下方选择回看等待或提示。换时刻或岛屿会先重算第一个可达地点。换季节只切换检查点，不回写人生。

## 数据和代码

- [试验](src/trial.mjs)复用上轮的地图初始化、单一分粮机会识别、抽样核对和分层估计。G3 的 [step](../../game/core/residents.mjs) 接收可选的本步分粮偏移，不修改出生属性，不影响原版无参数调用。关闭偏好时依旧保留 G3 的人情和原有学习。
- 每人的选择保存在 rows 数组。tick 为当步，to 为对象，give 为选择，score 为选择前的偏好。cell 的高位是冬季，低位是对方上餐没吃到。self 为自己吃到的餐数，visible、peer 为可见餐数及其中对方吃到的餐数，returned 为收到对方回赠的次数，later 为随后又给对方的次数。end 缺失表示还未完成。other 只存等待分支的反向复演结果，结算函数不读取它。
- [汇总](src/study.mjs)的分母包括年度存活者、当时存活者、个人记录和逐步机会，见报告。control 依次记录关闭实验反馈的全年赠粮、漏餐和年末存活。仓库只保存统计与[五个样例](results/v1/examples.js)。完整数据可在临时目录重建。
- [回放](view.js)与 Node 使用相同的分数估计。移除一条记录只重算当季末测试，不会改写后来的经历。引光会真正重跑另一条世界线。

## 复验

使用 Node 24，不需模型、网络或额外游戏依赖。以下从仓库根目录运行。

```bash
e=experiments/choice_outcomes
out="$(mktemp -d)"
node --test game/tests/*.test.mjs "$e/tests/trial.test.mjs" experiments/learned_preferences/tests/preferences.test.mjs experiments/cross_day_goals/tests/trial.test.mjs
node "$e/src/study.mjs" "$out" "$out/full.jsonl"
cmp "$e/results/v1/summary.json" "$out/summary.json"
cmp "$e/results/v1/examples.js" "$out/examples.js"
```

浏览器回归沿用 [G1](../../docs/game/g1/PROGRESS.md) 的 Playwright 和 Chromium。启动上述本机服务后执行 `node experiments/choice_outcomes/tests/browser.cjs`，可附加临时目录保存宽屏与手机截图。
