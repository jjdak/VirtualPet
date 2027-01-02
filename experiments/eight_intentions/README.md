# 岛上五日

[计划](../../docs/game/g4/eight-intentions/PLAN.md) · [过程和结论](../../docs/game/g4/eight-intentions/PROGRESS.md) · [分步版统计](../../docs/game/g4/eight-intentions/study.json)

## 不加载模型，重建试玩

从仓库根目录执行。打开生成的 index.html 可以离线使用，无需私有模型或外部服务。

```sh
out=$(mktemp -d)
cd experiments/eight_intentions
node report.mjs intent.json ahe.json fields.json > "$out/index.html"
echo "$out/index.html"
node run.mjs replay intent.json > "$out/run.json"
node stats.mjs "$out/run.json" > "$out/study.json"
cmp "$out/study.json" ../../docs/game/g4/eight-intentions/study.json
node --test tests/*.test.mjs
node browser.mjs "$out/index.html"
```

浏览器检查复用 Playwright 和 Chromium，必要时设置 PLAYWRIGHT_MODULE_PATH 与 PLAYWRIGHT_BROWSERS_PATH。网页默认停在第四餐。选择「先等一等」或引光，点名字和时间格，切换同一餐的两条记录。上方可切换提醒小岚、提醒阿禾和一次调用。地图画的是所选行程的实际路线。存粮、赠与和收获以结算为准，打算中的数量可能有误。页面展示已经跑过的决定，不在浏览器请求推理。

## 让本机模型重新决定

使用已有的 PrivateAssets/Tools/agent-lab-venv 和[已锁定权重](../cross_day_goals/protocols/model.json)，加载前离线校验。下列命令在本目录执行，输出必须用新路径。编号从 1 开始，居民为小岚、阿禾、小苔、阿栗、冬青、南星、小满、山茶，地点为绯果、青果、蜜果、野莓、山梨、朱樱。

```sh
node run.mjs branch "$out/my-fork.json" 3 4 > "$out/my-run.json"
node report.mjs "$out/my-fork.json" > "$out/my-fork.html"
node run.mjs live "$out/fresh.json" 1 6 > "$out/fresh-run.json"
node run.mjs fields "$out/one-call.json" 1 6 > "$out/one-run.json"
```

- branch 在第五轮只给所选一人提示。从 intent.json 复用同一模型、输入逐字一致的回答，剩下的重新推理。live 从零开始运行分步版。fields 让模型在一次生成里写出打算和指令。probe 从分步版缓存补做仅隐去后果的复核。
- replay 可读上面所有档案，也保留首轮格式失败的 plain.json。记录按完整模型消息指纹保存原始回答。复演会重建每轮输入，缺失和多余的回答都会报错。时序、个人记录、食物、木料和死亡由世界重算。指纹用于匹配输入，不能证明回答来源。
- [world.mjs](world.mjs) 复用现有单岛地图、路线和步进，由实验执行器替代旧自动决策。每轮全员先同时决定，之后按事件抽样顺序交接，移动到目标后采收或施工，回营吃饭。采果最多两份，运木最多一份，施工最多八点。每次最多交出一份，不能把本轮收到的粮立即转赠。
- [run.mjs](run.mjs) 提供批量函数边界 `run(ask, hint, version)`。内部 hint 用零起点 id、site。ask 收到互相独立的消息数组和阶段，按原序返回字符串数组。版本 intent 分两步，fields 一步。内置适配器 [model.py](model.py) 只加载一次权重，不训练。其他服务没有接入。
