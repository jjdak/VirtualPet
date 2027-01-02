# A2.2 · 第二年的第一餐

[计划](../../../docs/game/a22/PLAN.md) · [进展与口径](../../../docs/game/a22/PROGRESS.md) · [统计](../../../docs/game/a22/study.json) · [性能记录](../../../docs/game/a22/benchmark.json)

## 在仓库根目录运行

Node 自带模块即可复演，无需 4B 权重。原答来自 A2.1。最后一行需要已有的 Chromium 和 Playwright，支持 PLAYWRIGHT_MODULE_PATH 与 PLAYWRIGHT_BROWSERS_PATH。

```sh
out=$(mktemp -d)
cd experiments/resident_agents/online
node study.mjs > "$out/study.json"
cmp "$out/study.json" ../../../docs/game/a22/study.json
node benchmark.mjs
node report.mjs > "$out/index.html"
echo "$out/index.html"
node --test ../tests/online.test.mjs
node ../tests/online-browser.mjs "$out/index.html"
```

页面上方固定第一座新岛 2201。保留默认神经网络和清晨补充，点下一处分歧。在第二年第六天下午，小岚在两边去了不同果地。回到年初切换午后补充，检查冬末连续漏餐的影响。统计区可切换冬末与春末分叉，只改变统计窗口。页面底部固定 701 岛，可切换 64 份种子，在相同起点比较提醒一次与一直等待。4B 使用两条已有轨迹。

## 继续一名居民的学习

[policy.mjs](policy.mjs) 的 create、choose、learn 和 predict 与地图及文本模型分离。时段 0 表示清晨，1 表示午后，地点编号从 0 开始。choose 接收个人模型、决策种子、从 0 开始的餐次与可选地点提示，返回决策前的六个估计与选中的地点。只在真实结果返回后调用 learn。每份网络独立，分级调度时应保留原始事件时间和身份，未行动者不能补写失败。

[world.mjs](world.mjs) 的 save 与 restore 支持在完整一餐后恢复整个实验。以下代码在本目录运行，第二年开始时分叉。late 控制这一天的果实补充，两个半天必须设成相同值。frozen 关闭训练，保留探索采样。世界仍是八人。

```js
import {begin,run,save,restore,year} from './world.mjs'
const world=begin('network',2201)
run(world,year)
const snapshot=save(world)
const active=run(restore(snapshot),year,{late:true})
const frozen=run(restore(snapshot),year,{late:true,frozen:true})
```

[study.mjs](study.mjs) 中 short 是原档比较，summary 与 islands 是主试验均值与逐岛记录，postHoc 和 spring 对应春末追加分叉。first 表示分叉前全部餐次，dawn 和 noon 表示分叉后补充时刻，Frozen 后缀表示停止更新。paired 的 more、same、less 表示前者数值更高、相等、更低，误差是越小越好。snapshotError 是冻结模型对继续学习者实际所选地点的误差，与冻结世界自己走出的轨迹分开统计。benchmark 单独运行，计时随机器负载变化。
