# A2 · 昨夜随记

[计划](../../../docs/game/a2/PLAN.md) · [结果与反例](../../../docs/game/a2/PROGRESS.md) · [A1 个人档案与运行环境](../README.md)

在仓库根目录执行。仅复演无需模型，按提示打开生成的 HTML 即可。先看小岚第五餐的取木计划和采果行动。再试页底四个按钮，观察山茶第九餐的决定。点击回看可返回第九餐，混合复问时默认回到等待线。

```sh
out=$(mktemp -d)
cd experiments/resident_agents/reflection
node run.mjs replay a2.json > "$out/trace.json"
node analysis.mjs a2.json > "$out/study.json"
node indirect.mjs replay indirect.json > "$out/indirect.json"
cmp "$out/study.json" ../../../docs/game/a2/study.json
cmp "$out/indirect.json" ../../../docs/game/a2/indirect.json
node report.mjs > "$out/index.html"
echo "$out/index.html"
node --test ../tests/*.test.mjs
node ../tests/reflection-browser.mjs "$out/index.html"
```

最后一项需要 Playwright 与 Chromium。可以用 PLAYWRIGHT_MODULE_PATH 和 PLAYWRIGHT_BROWSERS_PATH 指定已有安装。页面内嵌归档结果，切换时不发送请求。第 5～10 餐按上方世界切换，第五餐复问和最下方个案各自固定时刻。查看原版完整十餐和导出个人档案请用 A1。

## 使用同版本私有权重重新推理

在本目录执行，需要与 A1 相同的本机 MLX 环境。指定不存在的输出文件。A2 固定使用 A1 的同一起点、已记录的相同输入及原版两线。第一条命令计算其他输入，第三条单独重算归档 A2 的山茶个案。推理环境改变时新结果可能不同，离线页仅绑定已核对的两份原答。

```sh
node run.mjs live "$out/new-main.json" > "$out/new-trace.json"
node analysis.mjs "$out/new-main.json" > "$out/new-study.json"
node indirect.mjs live "$out/new-case.json" > "$out/new-case-study.json"
```

[trial.mjs](trial.mjs) 负责个人笔记、借用和遮蔽副本、两线结算。[analysis.mjs](analysis.mjs) 做同场替换及六餐统计。[indirect.mjs](indirect.mjs) 只读检查山茶个案。[report.mjs](report.mjs) 生成离线页。原答只包含模拟中的模型短文本与指令，按完整输入指纹复用。

[个案结果](../../../docs/game/a2/indirect.json) 中 harvest 从下标 0 至 3，最低位决定第七餐是否改用引光线小岚的指令，下一位管第八餐。各行依次给出山茶两餐的采果数。commands 从 0 至 15，低位到高位依次代表公粮、上次打算、亲历、随记。0 使用等待线，1 使用引光线。flips 统计只翻转这一位、每对只数一次时的指令变化次数。
