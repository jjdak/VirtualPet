# A1 · 八份记忆

[研究来源](../../docs/game/a1/RESEARCH.md) · [比较计划](../../docs/game/a1/PLAN.md) · [实测与局限](../../docs/game/a1/PROGRESS.md)

## 从记录生成离线页

在仓库根目录运行。打开生成的 index.html 即可查看真实模型的历史决定，不用装模型。

```sh
out=$(mktemp -d)
cd experiments/resident_agents
node run.mjs replay a1.json > "$out/trace.json"
node analysis.mjs a1.json > "$out/study.json"
cmp "$out/study.json" ../../docs/game/a1/study.json
node report.mjs a1.json > "$out/index.html"
echo "$out/index.html"
node --test tests/*.test.mjs
node tests/browser.mjs "$out/index.html"
```

浏览器检查复用 Playwright 和 Chromium，可设置 PLAYWRIGHT_MODULE_PATH 和 PLAYWRIGHT_BROWSERS_PATH 指向本机安装。初始停在第四餐。选引光或等待，在第五餐比较同一人的决定。选日期和姓名，查看当时想起的片段和未进入模型的记录。下方复问始终是等待世界的第五餐，与上方当前餐分开。

个人档案导出当前世界截至所选餐次的出生倾向和本人事件。通过 `restore(jsonText, id)` 可独立还原一位居民的档案，id 从 0 起。个人档案不含其他居民、模型或地图，无法独自恢复整个岛。全岛从模型原答、种子及引光指令重算。回放校验完整输入指纹，缺失或多余回答都会报错。

## 重新运行共享模型

原实验的 [MLX Python 环境](../eight_intentions/README.md)和[固定版私有权重](../cross_day_goals/protocols/model.json)可用时，在本目录运行以下命令。只加载一次权重，八人的文本彼此隔离。末两项参数是玩家提醒的居民和果地编号，均从 1 起，默认小岚与朱樱。新运行写到新文件，不能覆盖现有原答。

```sh
node run.mjs live "$out/alternate.json" 2 3 > "$out/alternate-trace.json"
node report.mjs "$out/alternate.json" > "$out/alternate.html"
```

[resident.mjs](resident.mjs) 管理性情与个人记录。[session.mjs](session.mjs) 的 run 接受异步函数 ask 和一次引光参数。ask 只接收互相隔离的消息列表和 intent 或 act 阶段，按输入顺序返回字符串数组。试验复用前轮世界和推理进程；当前未接外部在线服务。[analysis.mjs](analysis.mjs) 单独核算只替换一人行动的后果。[report.mjs](report.mjs) 生成可携带的离线页，view.html 是模板。
