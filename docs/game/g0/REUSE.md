# G0 · 哪些东西值得借

[进展与阅读顺序](PROGRESS.md) · 2026-12-19。按最小可用机制选型。下面的仓库与作者资料是设计依据，只有标明版本的三种候选库在临时目录运行过。没有把游戏源码、美术或包引入正式运行时。链接中的维护分支会变化，真正引入时须固定版本、逐项保存许可与署名。

## 从玩家能影响的事开始

| 一手资料与边界 | 借用的具体做法 | 在本项目的取舍和验证 |
| --- | --- | --- |
| [Globulation 2](https://github.com/Globulation2/glob2) · [区域与旗帜玩法说明](https://libregamewiki.org/Globulation_2) · GPL，仅读机制 | 玩家在地图上改变局部吸引力，个体有自己的行动规则 | 把标记缩成一次只给一人的微光。对比标记前后同一人的候选排序。即使她拒绝，也要看得懂为何拒绝。去掉兵种配额和框选 |
| [DeepMind Melting Pot](https://github.com/google-deepmind/meltingpot) · [Commons Harvest Open 配置与解释](https://raw.githubusercontent.com/google-deepmind/meltingpot/main/meltingpot/configs/substrates/commons_harvest__open.py) · Apache-2.0 | 剩得越少，周围资源再生越难。个人抢最后一份有利，群体可能因此吃亏 | 缩到斑块耗尽后下一天减产，加恢复底线。比较留种与扫空的实际次日供给。保留社会难题，省去训练和 Python 环境 |
| [Widelands](https://github.com/widelands/widelands) · [面包房配方](https://raw.githubusercontent.com/widelands/widelands/master/data/tribes/buildings/productionsites/barbarians/bakery/init.lua) · 代码 GPL v2+，素材另计 | 输入、耗时、输出分段定义 | G3 只做一座公共粮棚。材料先放工地，饥饿中断可换人续工，测试不会重复结算。物流先依靠个人背包 |
| [Unknown Horizons 调度器](https://raw.githubusercontent.com/unknown-horizons/unknown-horizons/master/horizons/scheduler.py) · GPL v2+ | 固定逻辑时刻、顺序号和同一步追加工作的边界 | 仅存到期时刻、序号、类型与参数。新派生的定时任务最早下一步执行，避免重入。用保存前后的到期顺序做回归 |
| [OpenRA](https://github.com/OpenRA/OpenRA) · [ReplayConnection](https://raw.githubusercontent.com/OpenRA/OpenRA/bleed/OpenRA.Game/Network/ReplayConnection.cs) · GPL v3+ | 按帧还原输入包，检查同步信息 | 单机只记外部命令和规则版本，季末校验状态。并行世界共享分岔前历史。去掉网络协议、逐帧坐标和视频 |
| [Courtyard Block](https://github.com/crs48/courtyard-block) · 原创部分 MIT，另有第三方清单 | 社区模拟和说明站点分离，项目提供可研究的 Godot 路线 | 参考公开与第三方材料边界。当前的 JS 规则与浏览器回放已能独立验证，移植整套项目没有直接收益 |

**组合假设**　地里最后一份、归途上的同伴、仓里最后一个空位都可以引起选择。玩家改变其中一个条件，年末能追到一个具体的人。这比一次性引入一整套城建系统更容易查清意外来自哪里。

## 世界、工具与运行时

| 候选与依据 | 决策 |
| --- | --- |
| [Red Blob 的地形笔记](https://www.redblobgames.com/maps/terrain-from-noise/) · [mapgen2](https://github.com/redblobgames/mapgen2) Apache-2.0 · [WorldEngine](https://github.com/Mindwerks/worldengine) MIT | 采用独立高度、湿度、向海岸衰减的思路。多边形拓扑会增加栅格转换，板块、雨影和侵蚀在一座步行小岛上难以读出。先用方格值噪声，固定种子做连通检查 |
| [simplex-noise.js](https://github.com/jwagner/simplex-noise.js) MIT | 已试 4.0.3，传独立随机源。陆地面积离散更小，留作美术比较。首版值噪声已够验证通行。更换生成器必须升版本 |
| [反向距离场](https://www.redblobgames.com/pathfinding/tower-defense/) · [PathFinding.js](https://raw.githubusercontent.com/qiao/PathFinding.js/master/README.md) MIT · [rot.js](https://github.com/ondras/rot.js) BSD-3-Clause | 同一营地、少量目的地、等价四邻边，选每个目的地一张反向 BFS 表。前者 A* 会修改网格，探针对每次查询克隆。后者 Dijkstra 可复用同目标搜索，适合作为交叉检查。引入不同移动成本时重新比较加权算法 |
| [PixiJS 场景树](https://pixijs.com/8.x/guides/concepts/scene-graph) 与 [tilemap](https://github.com/pixijs/tilemap) MIT · [Godot](https://github.com/godotengine/godot) MIT 的 [TileMapLayer](https://docs.godotengine.org/en/stable/classes/class_tilemaplayer.html) 和 [AStarGrid2D](https://docs.godotengine.org/en/stable/classes/class_astargrid2d.html) | 先用 Canvas 静态块缓存与动态层。若绘制超预算，拿相同帧数据比较 Pixi 批处理。Godot 有原生分层地图和网格寻路，适合未来独立客户端，代价是双端同步与打包。旧庭院的 3D 工程独立保留 |
| [Tiled JSON](https://doc.mapeditor.org/en/stable/reference/json-map-format/) · [工具许可](https://raw.githubusercontent.com/mapeditor/tiled/master/COPYING) · [LDtk](https://github.com/deepnight/ldtk) MIT 与 [JSON](https://ldtk.io/json/) | 首岛由种子生成，无编辑器依赖。需要手修局部地貌时选 Tiled 的地块层与对象层离线导入，保留外部图集引用校验。需要强类型实体模板时再考虑 LDtk。编辑器许可与图集许可分开记录 |
| [Kenney Tiny Town](https://kenney.nl/assets/tiny-town) CC0 | 首选可试用的房屋、地表占位素材。G1 检查图块接缝、季节调色、八人剪影和缩放可读性后再决定。样稿全为自绘几何图形，未下载素材 |
| [LimboAI](https://github.com/limbonaut/limboai) MIT | 参考行为树与状态机的中断和恢复边界。沿用显式行动状态与证据评分，可逐次解释。暂不引入引擎插件、LLM、强化学习服务或聊天 |
| [Web Worker](https://developer.mozilla.org/en-US/docs/Web/API/Web_Workers_API/Using_web_workers) · [idb](https://github.com/jakearchibald/idb) ISC 与 [事务示例](https://raw.githubusercontent.com/jakearchibald/idb/main/README.md) · [存储配额](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria) | 模拟与界面隔离。先用原生 IndexedDB，等事务完成才显示已保存。若事务封装复杂再用 idb。配额失败可导出，不承诺浏览器永久保留 |

## 隔离小试

[探针](checks/probe.mjs) · [固定输出](checks/results.json)。Node 24.13.0，仓库根目录执行，临时目录位于仓库外。PathFinding.js 的传递依赖 heap 0.2.5 元数据列 PSF，仅用于探针。

```sh
probe_dir="$(mktemp -d)"
npm install --prefix "$probe_dir" --ignore-scripts --no-audit --no-fund simplex-noise@4.0.3 pathfinding@0.4.18 rot-js@2.2.1 heap@0.2.5
G0_PROBE_DIR="$probe_dir" node docs/game/g0/checks/probe.mjs > "$probe_dir/results.json"
diff -u docs/game/g0/checks/results.json "$probe_dir/results.json"
```

- 同一径向衰减、两层噪声和振幅，种子 1–100，各自生成两遍。两组均可复现且组内图案互异。粗筛要求陆地占 40%–60%，中心可达陆地占比 ≥97%。值噪声 100/100，陆地 1,734–2,385 格。Simplex 99/100，1,932–2,138 格。两种噪声未分别调参，海岸线审美、河流、营地与资源公平性留给 G1。
- 50 张障碍网格各开桥和断桥，8 个起点，400 次可达、400 次不可达。三种算法在 800 次查询的最短步数或无路判定完全一致。验证的是重新算表的正确性，尚未验证缓存失效实现、并发移动、速度或耗电。
- 食物先按季向下取整做敏感性检查，再单独按日轮换余数，加入采空减产，对比全采与留一份。两项都是容量与难度预警，见[收支表](WORLD.md)。未跑八人 AI，不能推断通关率。
