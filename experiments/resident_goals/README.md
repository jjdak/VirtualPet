# 居民的三日目标 · 离线调研

[计划](../../docs/game/resident-goals/PLAN.md) · [本机结果与边界](../../docs/game/resident-goals/PROGRESS.md) · [接入建议](../../docs/game/resident-goals/DESIGN.md) · [实验口径](protocols/README.md) · [时间互换](protocols/swap.md)

本目录借用 G3 的模拟生成经历，独立调用模型。无服务器，模型不能影响游戏。所有命令从仓库根目录执行。结果依赖本次 G3 版本，后续世界规则变化请回到本次调研提交复核。

## 离线验证

Python 3.11 与 Node 即可，不需要权重。抽取脚本读取八人的计数增量，重建两批困难记录及第 2880 步队列。检查提示、原文、合法性、统计与模型版本。历史 v1 的脚本用[冻结版本](https://github.com/jjdak/VirtualPet/tree/b24e70d5136f27d990fc52530191b5a5f6e1a1f0/experiments/resident_goals)对照，v2 见[第二次冻结](https://github.com/jjdak/VirtualPet/tree/5bdfdc50e027477701b0b01c5814214a202dbe08/experiments/resident_goals)。

```sh
python3.11 -m unittest discover -s experiments/resident_goals/tests -v
```

## 重新推理

依赖和模型沿用 [E1](../two_agents/README.md) 的隔离环境与 [版本锁](../two_agents/models-lock.json)。下面假定已有本机缓存。输出到独立临时目录，拒绝覆盖。每个命令只加载一套模型，按照顺序执行，避免测到模型间的资源争用。

```bash
out="$(mktemp -d)"
py=PrivateAssets/Tools/agent-lab-venv/bin/python
export HF_HUB_OFFLINE=1 TOKENIZERS_PARALLELISM=false
for spec in probe semantic; do
  for size in 0.6B 1.7B; do
    "$py" experiments/resident_goals/src/study.py "$size" "$out/$spec-$size.json" --protocol "$spec"
  done
done
"$py" experiments/resident_goals/src/swap.py "$out/swap.json"
```

最后一项与仓库内固定的 v2 原始片段配对，避免把新运行的不同输出混作原对照。归档中记录输入、实际输出、模型 revision、时间、脚本和世界源码散列。含模板的系统指令在 [v1](protocols/probe.json) 与 [v2](protocols/semantic.json) 中。性能随负载、缓存和软件版本变化。
