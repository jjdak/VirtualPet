# A2.3 · 一份粮，十个冬天

[计划](../../../docs/game/a23/PLAN.md) · [观察与限制](../../../docs/game/a23/PROGRESS.md) · [16 岛统计](../../../docs/game/a23/study.json)

在仓库根目录运行。模拟与离线页只需要 Node。最后一行另需已有的 Playwright 和 Chromium，可指定 PLAYWRIGHT_MODULE_PATH 与 PLAYWRIGHT_BROWSERS_PATH。

```sh
out=$(mktemp -d)
cd experiments/resident_agents/survival
node study.mjs > "$out/study.json"
cmp "$out/study.json" ../../../docs/game/a23/study.json
node report.mjs > "$out/index.html"
echo "$out/index.html"
node --test ../tests/survival.test.mjs
node ../tests/survival-browser.mjs "$out/index.html"
```

打开生成的页面，先在 2301 岛选「提醒存一份」，再试第 23 餐。换 2306 岛第 24 餐，对照相反的结果。点年份查看名单和收支。「一直等」恢复未干预的世界，改岛和改时机都会重置。指向朱樱始终发生在第 5 餐，和存粮提醒互斥。下方仓容选择只切换无人干预的群体统计。页面离线读取生成时计算的 295 个存粮分叉、16 个选路分叉和 16 条等待线，不会现场训练。

## 从自己选的时刻分叉

在本目录用 Node 模块运行。时间从零开始，每年 48 餐。实验存档包含世界、选路网络、个人策略和仍会受后果影响的选择。分叉时需另外指定后续的玩家输入和是否冻结。

```js
import {start,advance,save,restore} from './world.mjs'
const waiting=start(2301)
for(let t=0;t<22;t++)advance(waiting)
const snapshot=save(waiting)
const cue=restore(snapshot)
console.log(advance(waiting).residents[0])
console.log(advance(cue,{reminder:{kind:'store',t:22}}).residents[0])
```

- [world.mjs](world.mjs) 的 start 依次接收岛号、组别和是否用大仓。默认 delayed。随机组 random、即时组 immediate 和旧规则 always 共用选路和生理规则。ration 另让有随身粮的居民自主进食。advance 只推进一餐，全员离世后返回 null。冻结对照在首年结束复制 delayed，之后每餐传入 {freeze:true}，仅保留选路学习，清空不再更新的存粮历史。
- [policy.mjs](policy.mjs) 仅用有机会时的个人选择。存粮意愿和抽样结果由 p、requested 给出，无机会时 p 为 null。实际存入看 paid。出发同时决策，执行时可能已有别人占满仓位。策略追踪的是尝试过的行动。
- [study.mjs](study.mjs) 输出 standard 和 large。islands 为逐岛十年合计，summary 为组均值和年度明细，vs 为跨餐组减相应对照，cues 为固定时机的干预。annual 的 autumn、earlier 是有机会岛屿的平均比例。页面使用各组 totals 的请求数除以机会数，按机会加权，分母为零显示横线。meanStock、meanPrivate、lost 是入冬时公粮、活人背包和离世者背包的十年均值。
