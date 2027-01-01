# A2.5 · 选择与后果

[先行计划](../../../docs/game/a25/PLAN.md) · [进展](../../../docs/game/a25/PROGRESS.md) · [逐岛结果](../../../docs/game/a25/study.json)

在仓库根目录运行，使用 Node 内置模块。完整复演由最多六个工作线程计算，按岛和组别写入独立临时目录。生成时终端会列出完成的岛号、组名和分叉数。保留该目录可单独重算统计。

```sh
out=$(mktemp -d)
cd experiments/resident_agents/attribution
node generate.mjs "$out/forks"
node study.mjs "$out/forks" > "$out/study.json"
cmp "$out/study.json" ../../../docs/game/a25/study.json
node --test ../tests/attribution.test.mjs
```

- [共同模拟](../../../game/core/learning/world.mjs)使用 start(seed, 'delayed', false, variant)。original 是原版，available 在轮到本人时检查实际仓位，relative 按个人往常的处境计算反馈，both 同时使用两者。实验入口保持旧版导入路径。
- [对照生成](generate.mjs)复用 A2.4 的 [逐机会反转](../consequences/forks.mjs)。每个档案恢复后仅在一餐、一个人的请求上动一次，随后自主运行。每组还保留第一餐提示小岚存粮、第五餐提示朱樱，各自从原线另行出发。
- [核对与汇总](study.mjs)重跑每组未干预的原线。检查机会顺序、自然选择、倾向、实际可执行性和全体终局。对过滤仓满的两组，逐个检查被拒绝的请求不会造成后续改选、进食或生存分歧。
- fed 与 alive 均为 16 岛合计，paired 为相对原版逐岛的胜平负与合计差。blockedMoves 是仓满的两边后来出现不同选路或不同存粮请求的次数，blockedIdentityChanges 是最终在世名单不同的次数。learn 的各项沿用 [A2.4](../consequences/README.md)。margin 为可评分机会中判断正确的次数减去两种固定猜测较好者的正确次数。leaveOneOut 按岛号依次去掉一岛，重新计算本组与原版的 margin 差。各组的可评分机会与人数都可能不同。

另用以下命令抽查。每岛每组复原第一次、最后一次、首个落空机会（如有）及两种固定提示，按终局账本独立核对每人实际餐数和名单，另核对每组全量评分方向。

```sh
node verify.mjs "$out/study.json" "$out/forks"
```

用 `node trace.mjs 2507` 追查自然线第一处分歧。输出的 meal 是从 1 开始的全局餐次。首个分歧与最终在世者之间可能还有多次相互影响。
