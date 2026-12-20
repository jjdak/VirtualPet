# 三天的心意 · 跨日目标实验

[双击回放页](replay.html) · [实验计划](../../docs/game/cross-day-goals/PLAN.md) · [观察结果](../../docs/game/cross-day-goals/PROGRESS.md) · [固定协议](protocols/README.md)

浏览器打开 `replay.html` 即可。也可以从仓库根目录运行 `python3 -m http.server 4215 --bind 127.0.0.1 --directory experiments/cross_day_goals`，打开 [1548 号岛](http://127.0.0.1:4215/replay.html#1548)。不需要加载模型。筛选按 C 世界统计。切换等待和提示时，若原岛不符合当前筛选，页面将选第一座匹配的岛。

## 目录

- `protocols/` 保存取样、分配规则、模型版本、提示与文件校验值。
- `src/` 提取 G3 亲历，分别运行原版、规则、4B 目标，记录同一步去掉意图后的分粮。只用原游戏的公开模块，不改游戏代码。
- `results/v1/raw/4B.json` 包含 88 条可比较请求和 96 条目标提案的完整输入、输出和计时。模型系统指令见 `protocols/policy.json` 和[上轮 v2](../resident_goals/protocols/semantic.json)。
- `results/v1/summary.json` 保存主试验汇总与逐日记录摘要指纹，`sensitivity.json` 是事后对照。回放页仅读取 `review/islands.js` 的显示数据，不调用模型或外部服务。

## 离线验证

从仓库根目录执行。Node 24、Python 3.11，无需安装 MLX 或权重。模型回放用已归档的原始回答。冻结时的 [G3 基线](https://github.com/jjdak/VirtualPet/commit/a1971ac1dd1f49ca9c809f2ed4cca743e4103a89) 及上轮脚本需保留，后续更改世界规则时应回到本实验版本复查。

```bash
e=experiments/cross_day_goals
out="$(mktemp -d)"
python3.11 -m unittest discover -s "$e/tests" -p '*_test.py' -v
node --test "$e/tests/trial.test.mjs"
node "$e/src/report.mjs" "$e/results/v1/raw/4B.json" "$out/trial"
cmp "$out/trial/summary.json" "$e/results/v1/summary.json"
node "$e/src/sensitivity.mjs" "$e/results/v1/raw/4B.json" > "$out/sensitivity.json"
cmp "$out/sensitivity.json" "$e/results/v1/sensitivity.json"
node "$e/src/view-data.mjs" "$out/trial/trials.jsonl" "$out/islands.js"
cmp "$out/islands.js" "$e/results/v1/review/islands.js"
```

另可用已有 Playwright 与 Chromium 运行 `node experiments/cross_day_goals/tests/browser.cjs`，依赖路径沿用 [G1](../../docs/game/g1/PROGRESS.md)。脚本在离线页面测试筛选与切换，可附加已有的临时目录参数输出截图。

## 重新推理

Apple Silicon 上复用 [E1 隔离环境](../two_agents/README.md) 的 MLX-LM。下载器只取 [固定模型](protocols/model.json) 的数据文件，约 2.28 GB。核对权重 SHA-256、其他文件 LFS SHA-256 或 Git blob ID。模型位于 Git 忽略的 `PrivateAssets/AgentLab/models/Qwen3-4B-Instruct-2507-4bit/`，不写入旧模型清单。

```bash
e=experiments/cross_day_goals
out="$(mktemp -d)"
python3.11 "$e/src/weights.py"
HF_HUB_OFFLINE=1 TOKENIZERS_PARALLELISM=false PrivateAssets/Tools/agent-lab-venv/bin/python "$e/src/infer.py" "$out/new-4B.json"
node "$e/src/report.mjs" "$out/new-4B.json" "$out/new-trial"
```

使用全新的输出文件和结果目录。不同系统、运行库和负载可能改变计时或解码结果，重新推理与确定性重放分开。
