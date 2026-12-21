# 扑空之后

[计划](../../docs/game/local-evidence/PLAN.md) · [结果与局限](../../docs/game/local-evidence/PROGRESS.md) · [汇总数据](results/v1/summary.json)

在仓库根目录运行 `./experiments/local_evidence/run.command`，打开[本机回放](http://127.0.0.1:4220/)。只监听回环地址。默认使用 Node 24 和归档回答，无需推理。正式 G3 保持独立。

1. 先看[小岚的第四次分歧](http://127.0.0.1:4220/#3302-0-4)，留意她看到果子的两步。再展开「如果走另一条路呢？」。这段信息只给玩家。
2. 对照[南星](http://127.0.0.1:4220/#3301-5-3)和[山茶](http://127.0.0.1:4220/#3303-7-2)。两人都怀疑自己选错，换条路只有一人能采到。展开「同一步摘果」看岛上实际出现的先后差异。
3. 切换「一直等待」和「提醒小岚」。默认第 12 天提醒去绯果。想试影响更大的一个例子，选 3303 岛、小岚、亲自引光、第 6 天、山梨。下方可看三次复盘、两边年度差异和三组统计。恢复原档或切换岛屿会丢弃自选模拟。
4. 第 18 天引光不需要新推理。第 6、12 天改写经历后最多各需 32、16 次本机提案，复用[本地环境](../hybrid_strategies/README.md)。未配置 MLX 时仍可看全部归档。引光不会重写等待世界。

## 复验

```sh
e=experiments/local_evidence
out=$(mktemp -d)
node --test "$e/tests/study.test.mjs"
node "$e/src/report.mjs" "$e/results/v1/proposals.jsonl" "$out" "$out/worlds.json"
cmp "$e/results/v1/summary.json" "$out/summary.json"
node "$e/src/diagnostic.mjs"
```

用本机已有权重运行 `node "$e/src/trial.mjs" "$out/new.jsonl"` 可重新生成新增输入，输出路径须不存在。再用新文件替代上面的输入，另选临时输出目录。耗时和新生成的回答可能变化。浏览器沿用 G1 的 Playwright 与 Chromium，服务启动后运行 `node "$e/tests/browser.cjs" "$out"`，追加 `--live` 会实际测试第 6 天自选引光。

## 读数据

- [trial.mjs](src/trial.mjs) 在旧实验的复盘入口注入个人记忆和选路。A 三餐学习，B 旧逐趟核验，C 个人线索。B 和 C 共用旧引擎的 C 调用路径，归档 key 只标调用位置。复用依据为完整模型输入的指纹。依次使用 [#46](../hybrid_strategies/results/v1/proposals.jsonl)、[#47](../plan_review/results/v1/proposals.jsonl) 和[本轮新增记录](results/v1/proposals.jsonl)。
- [evidence.mjs](src/evidence.mjs) 估计采到概率并按证据更新评分。[travel.mjs](src/travel.mjs) 记录实际旅程。planInfo 与 baseInfo 是出发前两种方案的样本量、成功数、距离和估计。cell 的三位依次表示冬季、当日有果讯、超过 12 步。trust 是采用计划的概率，draw 是固定抽样。priorGap、nextGap 记录两种来源的长期评分差，old 是沿相同经历计算的旧估计。
- [report.mjs](src/report.mjs) 在主模拟结束后才重放另一条路，result 是本人结果，other 只给观察者。end 数组依次为采到、漏餐、赠粮和存活。统计中的 better、worse、equal 比较实际路线与另一条路线。changedFromOld 和 changedFromContextOnly 只改当次选择概率，不能换算为全年的生存收益。
- [diagnostic.mjs](src/diagnostic.mjs) 是看到结果后追加的检查。复跑等待分支，按实际用餐机会计算漏餐率，统计所有采集中的同格同一步现象。完整世界轨迹与截图只在临时目录生成。
