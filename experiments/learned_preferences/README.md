# 同一个人，两段人生

[计划](../../docs/game/learned-preferences/PLAN.md) · [结果与边界](../../docs/game/learned-preferences/PROGRESS.md) · [固定协议](protocols/README.md) · [追加复核](protocols/replication.md)

从仓库根目录运行 `./experiments/learned_preferences/run.command`，打开[本机页面](http://127.0.0.1:4216/)。也可以直接打开 [index.html](index.html) 离线查看首批实验和一个追加案例。离线版本保留第一天的已记录引光，换时刻与果地需要启动本机服务。浏览器刷新恢复默认样本，不读写正式游戏存档。

1. 从 1707 组小岚开始。切换第 6、12、18 天。试试拿掉乙岛的关键记录，再把它恢复。选“清零”可看两段人生没有学得偏好时的结果。
2. 点“一束光改变了什么”。在乙岛选择日暮和果地，按“引光并对照”。切换时刻或岛屿会重算并显示首个可达地点。切换人物可以追查同一提示如何影响别人。第 6 或 12 天日暮给提示，只有之后的经历会变化。
3. 点“冬日里的小苔”。标准现场与下方冬季相遇的对象、随机值不同。上面的控制只重算标准现场。下方保留真实相遇的固定对照。

## 复验

Node 24，无需权重及第三方游戏依赖。运行以下命令不会覆盖原结果。全部从仓库根目录执行。

```bash
e=experiments/learned_preferences
out="$(mktemp -d)"
node --test "$e/tests/preferences.test.mjs"
node "$e/src/study.mjs" "$out/primary"
cmp "$out/primary/islands.js" "$e/results/v1/islands.js"
cmp "$out/primary/summary.json" "$e/results/v1/summary.json"
node "$e/src/replicate.mjs" > "$out/replication.json"
cmp "$out/replication.json" "$e/results/v1/replication.json"
node "$e/src/winter-case.mjs" > "$out/winter-case.js"
cmp "$out/winter-case.js" "$e/results/v1/winter-case.js"
node "$e/src/robustness.mjs" > "$out/robustness.json"
cmp "$out/robustness.json" "$e/results/v1/robustness.json"
```

浏览器复核使用现有 Playwright 与 Chromium，设置方式沿用 [G1](../../docs/game/g1/PROGRESS.md)。启动本机服务后运行 `node experiments/learned_preferences/tests/browser.cjs`。可附加已有的临时目录作为截图输出位置。

## 数据与代码

- [world.mjs](src/world.mjs) 在两种地形使用同一行为种子，从第 1 天存档分岔。完整模拟由 G3 驱动。观察期的经历不反写，冬季试算逐步克隆，不作为后续世界的新事实。
- [preference.js](src/preference.js) 供实验和离线界面共用。每人每餐用一个 36 进制字符记录。最低位为邻居是否吃到，次低位为本人是否吃到，其余为邻居编号加一，零表示未目击。记录在死亡或第 18 天结束。结果须到下一餐才能配对。
- [study.mjs](src/study.mjs) 输出每组详细审计 JSONL 至临时目录。仓库只保留[摘要](results/v1/summary.json)、[精简回放](results/v1/islands.js)、[复核摘要](results/v1/replication.json)、[冬季案例](results/v1/winter-case.js)和[单记录敏感性](results/v1/robustness.json)。甲等待、乙等待、甲引光、乙引光为固定顺序。冬季数组末项另附零学习。年度数字依次为实际赠粮、本人漏餐、年末存活。
- [intervene.mjs](src/intervene.mjs) 只处理玩家新选的日暮与地点，从同一时刻重演等待与引光。只绑定回环地址，静态文件限于页面所需清单，无保存接口。
