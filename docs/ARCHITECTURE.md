# 居民如何做决定

[试玩入口](../game/README.md) · [设计时的架构方案](game/g0/ARCHITECTURE.md) · [旧版原型架构](archive/PROTOTYPE_ARCHITECTURE.md)

## 八盏灯 · 首局

[游戏循环](../game/core/lanterns.mjs)每餐结算一趟真实往返，八人分别用[个人选路网络](../game/core/learning/route-policy.mjs)和[存粮策略](../game/core/learning/policy.mjs)学习。共同的[行动结算](../game/core/learning/round.mjs)负责地图通路、仓位和采集顺序。保留原实验的导入路径。A2.5 的条件基线与过滤各自可复验，游戏沿用 original 组。

地图按同一条路播放已完成的回合。玩家预览不推进时间，不写记忆。确认时复制当前世界为等待线，用光只进主世界。两边从下一餐恢复自主行动。存档仅存开局种子、走过的餐数、用光命令与年末暂停状态，恢复时重放两条线。参考[实际边界](game/first-light/PROGRESS.md)。

## G4 船班

[出发调度](../game/core/crossing/ferry.mjs)在旧探访意愿筛选后运行，按居民身份或出发地记录已完成的行程与后续新消息。[分工统计](../game/core/crossing/routines.mjs)只读历史，不回写职业。[下一餐复核](../game/core/crossing/ferry-meal.mjs)在独立副本中改动第一次留船选择。双岛没有模型请求，玩家操作仍由种子和引光指令复演。[对照和验证](game/g4/ferry/PROGRESS.md)

## G4 回访

[探访规则](../game/core/crossing/visits.mjs)在迁徙时按稳定身份保留真实收粮和受教经历。临时访客在途中缺席，不会成为对岸的常住人口。船费、在途货物和未送达退粮按两地合计检查。三个新模式分别使用当下消息、迁徙前经历和往来记忆。[两岸往来](game/g4/homecoming/PROGRESS.md)把意愿、实际送达与群体持续性分开统计。

## G4 双岛

[双岛模拟](../game/core/crossing/region.mjs)同步推进两份单岛状态。救助在普通分享前占用行动，迁徙在两地当步结算后转移一个人和实际口粮。双岛使用独立家系标识检查亲缘。[双岛时间线](../game/core/crossing/timeline.mjs)在引光前复制整对岛，存档保留规则、种子、时间和命令。送粮短对照在无渡口模式下单独重演，不写入任一玩家时间线。[方法与复验](game/g4/crossing/PROGRESS.md)。

## G4 从一代到下一代

[跨年模拟](../game/core/generations/life.mjs)复用 G3 的逐步行动与物资守恒。出生创建独立的人格、行囊和账本。传授保留来源与样本，随着本人尝试衰减。[两条时间线](../game/core/generations/timeline.mjs)以出生来源识别居民，各自保存人口、关系和经验。年度记录与命令可复验，单边灭绝不停止另一边。

[人口模块](../game/core/generations/population.mjs)逐季记录真实相遇和出生机会，另算在世居民今后的年龄重叠、亲缘和抚育间隔。评估只读当前状态，不能读取未来抽样。无候选后仍正常推进，直到无人。统计随两条时间线各自复演，无需改变 v1 存档。[五组对照和限制](game/g4/population/PROGRESS.md)。

[页面](../game/web/generations.mjs)通过[工作线程](../game/web/generations-worker.mjs)推进和回看。[模型接口](game/g4/PROVIDERS.md)由宿主显式调用，浏览器不持有密钥。[生命周期与验证](game/g4/PROGRESS.md)给出人群规则和实验边界。下文的八人单年示例仍可在 G2 和 G3 复现。

## 一次出发

小岚在营地选择下一处果林。她只比较已知或被提示、仍有路可走的候选地。当天刚看到空了的果林会被跳过。路程、临近吃饭的风险、眼前的果量、好奇心和引光都会改变排序。

过去的收获也有分量。在学习开启时，假设两地都去过四次，一处成功三次，另一处只成功一次。[选址函数 rank](../game/core/residents.mjs) 按 `100 × (1 + 成功次数) / (2 + 尝试次数)` 四舍五入，得 67 和 33。以 50 为中性分，前者加 17，后者减 17。一次引光加 12 分，所以提醒未必能改变她的选择。

八个人共用这套规则，各自保存见闻、消息来源、性格和收获记录。另一个人到了同一位置，也可能选另一条路。

## 一份口粮

[G3 越冬决策](../game/core/winter.mjs)会用个人经历调整行动概率。在营地只剩两份粮、公共篮子还有空位时，曾吃过公粮会提高自愿交出第二份的倾向，过去漏餐则会降低它。存不进去的经历也会影响之后是否参与建仓。

留果后，只有次日自己再看到那块果地，居民才更新这次经验。她能看到当时剩了多少，未必知道中间谁来过。玩家账本里记录的完整经过不会直接写进她的判断。行动规则和权重由代码定义，经历更新个人记录，不训练神经网络。

## 谁在运行世界

| 层 | 职责 |
| --- | --- |
| [本机启动脚本](../game/run.command) | Python 仅在回环地址提供静态文件。运行游戏无需模型、推理服务或 API 密钥。 |
| [页面](../game/web/island.mjs) → [工作线程](../game/web/residents-worker.mjs) → [会话](../game/web/session.mjs) | 页面发送推进、引光和回放指令。默认由一个浏览器 Worker 计算所有居民和两条时间线，Worker 不可用时在页面主线程执行同一逻辑。隐藏页面会暂停自动播放。 |
| [岛屿](../game/core/world.mjs) · [寻路](../game/core/routes.mjs) · [居民](../game/core/residents.mjs) · [越冬](../game/core/winter.mjs) | 地图、可达性、个人记忆和动作逐步更新。带种子的随机数让相同版本、开局和操作可复现。 |
| [平行世界](../game/core/parallel.mjs) | 引光前复制状态，给其中一边加入提示。下一次引光会替换比较起点。存档记录版本、种子、步数和指令，读取时重演。 |
| [动作标签](../game/web/colony.mjs) · [账本](../game/web/winter-panel.mjs) | “去取木”“搭粮棚”等来自当前动作。选择说明读取实际分数和经历，头顶文字本身不参与决策。 |

[下一餐之前](game/meal-deadline/PROGRESS.md)在上轮候选排序前加入餐点、路程和个人经历评分。选路使用当前可见路线、随身粮食、饥饿与个人统计。餐点独立记录本人是否吃到，采到与带回分开预测。撤销单次时间分的复演只供玩家查看。

[个人线索实验](game/local-evidence/PROGRESS.md)复用逐趟核验的世界与本机提案缓存。所有已结算的个人采集更新情境概率，只有证据充分的分歧才改变选路来源评分。换路复演与同格采集展示记录不进入模型。正式 G3 保持独立。

[计划核验](game/plan-review/PROGRESS.md)在建议分歧时记录两类预估，实际结算后只更新所选路线的来源记录。成绩单进入后两次本机复盘。观察者对照在主轨迹结束后单独计算，不能写回居民记忆。

[混合策略实验](game/hybrid-strategies/PROGRESS.md)由 Node 在固定日期把个人经历交给本机 MLX 工作进程。只解析合法的分粮和路线偏移，复盘点之间仍由模拟运行。回看使用输入指纹和提案原文，玩家新分岔则对受影响的复盘重新推理。

[选择后果实验](game/choice-outcomes/PROGRESS.md)在独立运行器里结算三餐，向 G3 的 step 传入仅当步分粮使用的偏移量。正式游戏不传入偏移。独立现场加入从未出现过的第九人，反向复演只给观察者看，不写回记忆。

[分粮偏好实验](game/learned-preferences/PROGRESS.md)从 G3 每餐结果累计个人经验，只在克隆现场替换分粮意愿。浏览器共享同一计算模块，离线读取精简记录，本机服务可重演自选的引光时刻和地点。

[跨日三世界实验](game/cross-day-goals/PROGRESS.md)在独立运行器内使用本机 4B 提案对照原版和规则目标。模拟只读取已归档的建议，实验和 G3 浏览器存档相互独立。

[三日目标调研](game/resident-goals/PROGRESS.md)独立使用了本机模型。[可能的接入方式](game/resident-goals/DESIGN.md)仍处于设计阶段。

早期 [E1 小模型实验](sim/TWO_AGENT_EXPERIMENT_RESULTS.md) 单独比较过 0.6B、1.7B 和经验价值表。当前游戏不加载那些模型。想检查经历是否真的改变行为，可读 [G2 选址对照](game/g2/PROGRESS.md)和 [G3 关闭不同经验后的结果](game/g3/PROGRESS.md)。
