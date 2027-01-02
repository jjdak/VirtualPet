# A2.4 · 岔路上的一份粮

[固定计划](../../../docs/game/a24/PLAN.md) · [结果与反例](../../../docs/game/a24/PROGRESS.md) · [分组和逐岛统计](../../../docs/game/a24/study.json)

## 重建离线回放

在仓库根目录执行。模拟仅用 Node 自带模块，最多四个工作线程，按岛并行。每次生成约需几分钟。最后一行另需 Playwright 和 Chromium，可指定 PLAYWRIGHT_MODULE_PATH 与 PLAYWRIGHT_BROWSERS_PATH。

```sh
out=$(mktemp -d)
cd experiments/resident_agents/consequences
node generate.mjs > "$out/forks.json"
node study.mjs "$out/forks.json" > "$out/study.json"
cmp "$out/study.json" ../../../docs/game/a24/study.json
node report.mjs "$out/forks.json" > "$out/index.html"
echo "$out/index.html"
node --test ../tests/consequences.test.mjs
node ../tests/consequences-browser.mjs "$out/index.html"
```

先看「改一次选择」中的自主线和改选线，换岛、居民和餐次，或选「同人数，换了人」。再用「只提醒小岚」对照玩家的一次提示和一直等待。可选首年全部存粮机会，朱樱固定第五餐。两种玩法都从未干预存档出发，切换不累积。页面读取预先计算的结果。

## 重做一次分叉

以下代码在本目录作为 Node 模块运行。第 23 餐出发前保存，复原两次，只在其中一边替换小岚这一次请求。两边之后都使用原来的策略与随机数。

```js
import {start,advance,save,restore} from '../survival/world.mjs'
import {end} from './forks.mjs'
const s=start(2301)
for(let t=0;t<22;t++)advance(s)
const snapshot=save(s)
const a=restore(snapshot),b=restore(snapshot)
for(let t=22;t<end;t++){
  advance(a)
  advance(b,t===22?{flip:{t,id:0}}:{})
}
for(const side of [a,b])console.log(side.sim.w.residents.map(p=>[p.id,p.alive,p.meals]))
```

## 数据约定

- [forks.mjs](forks.mjs) 的 inspect(seed) 生成该岛的 cases 和 cues。id、t、site 从零开始。自然线每岛只模拟一次作为共同参照，另逐餐复演至分叉点，检查状态下的选择和结果一致。改选线从同一餐前的完整 JSON 存档恢复。flip 只用于有机会的 delayed 组，不与 reminder 同时使用。若没有仓位，尝试可能落空。
- 每人一个数组位置。waitFed 是参照线从分叉当餐到第十年末吃上饭的次数。fed 和 near 是改选或提醒减参照，后者只取前 24 餐。waitDeath、altDeath 是从 1 开始的全局离世餐号，零表示仍在。firstMove 记录当餐之后两边都在世时第一次选路或请求差异，firstFood、firstDeath 分别记录最早的吃饭和存活差异。同餐多人变化只显示编号最小者。
- [study.mjs](study.mjs) 按存入减自留统一方向。stored 表示自然线发起请求，executed 表示两边有一边真正存入。after 仅在自然线存活到第 24 餐末时读取，credit 为该次行动对原情境存粮对数几率的直接贡献。learn 是整个策略的变化。alwaysKeep 和 alwaysStore 只在该项相同可评分子集上比较。total 是各分叉差值之和，不能累加为一座岛的收益。
- [report.mjs](report.mjs) 核对每座岛的自然线和固定玩家干预与 A2.3 归档一致，检查分叉前的共同历史、离世者的餐数上限、重复机会和读数时机。完整轨迹、网页和浏览器截图只留在本地。
