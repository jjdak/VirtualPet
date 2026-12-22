# 一班船，谁来选

[计划与追加对照](../../docs/game/g4/model-actions/PLAN.md) · [结果](../../docs/game/g4/model-actions/PROGRESS.md)

从仓库根目录执行。只重放已记录的真实模型指令，无需下载模型。用浏览器打开输出目录里的 index.html。它在本机独立运行，允许查看同一个现场每项合法行动在七步后的结果。

```sh
out=$(mktemp -d)
node experiments/dock_choices/report.mjs > "$out/index.html"
node experiments/dock_choices/browser.mjs "$out/index.html"
node experiments/dock_choices/study.mjs experiments/dock_choices/letters.json > "$out/letters-run.json"
node experiments/dock_choices/study.mjs experiments/dock_choices/verbs.json > "$out/verbs-run.json"
```

浏览器测试复用项目 Playwright，必要时设置 PLAYWRIGHT_MODULE_PATH 和 PLAYWRIGHT_BROWSERS_PATH。两个 JSON 归档中的 scene 是按原版时间线采到的当下输入，model、reverse、masked 为映射回原行动表的零起点索引。重演会重新生成现场、核对输入、执行动作、核对账目。输出含旧规则和种子固定的随机选择。查看报告需先运行 report.mjs，view.html 只是模板。

在已有 MLX 环境和[指定版本权重](../cross_day_goals/protocols/model.json)的 Mac 上，可重新推理。加载前按文件核对摘要，缺文件即停止。不会联网下载。模型只接收个人视角和动作菜单，不读取档案中的种子、步号或其他分支。

```sh
node experiments/dock_choices/study.mjs > "$out/scenes.json"
py=PrivateAssets/Tools/agent-lab-venv/bin/python
"$py" -B experiments/dock_choices/choose.py < "$out/scenes.json" > "$out/letters.json"
"$py" -B experiments/dock_choices/choose.py --verbs < "$out/scenes.json" > "$out/verbs.json"
node experiments/dock_choices/study.mjs "$out/letters.json" > "$out/new-letters-run.json"
node experiments/dock_choices/study.mjs "$out/verbs.json" > "$out/new-verbs-run.json"
```

动词版当前样本最多六位对象。若扩展到多位数编号，需先消除编号前缀歧义。两个版本都在合法词元间贪心选择。对照世界各自复制当下状态，每次只接管一人一个决定。旧网页存档没有插入这些试验指令。
