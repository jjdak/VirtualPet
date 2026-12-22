# G4 模型提案接口

[模拟入口](../../../game/core/generations/timeline.mjs) · [模型适配](../../../game/core/generations/provider.mjs) · [可运行的命令](../../../game/tools/propose.mjs) · [测试](../../../game/tests/generation-provider.test.mjs)

浏览器默认离线运行。模型只提出一项短期地点偏好，不能指定出生、死亡、亲缘、库存或直接移动居民。首版按需调用，每季最多接受一批，每边至多一人。没有自动连续推理。无需为换模型重写居民决策。

[八人连续实验](../../../experiments/eight_intentions/README.md)提供批量模型适配和独立个人记录。当前模型结果可在单页回放，重新生成需要在本机启动实验。

另有[双岛直接行动试验](model-actions/PROGRESS.md)。该试验在独立宿主中让本机 4B 选择行动。下文的单岛选路接口仍独立可用。

## 直接使用本地函数

在宿主进程中提供 `propose(input, {signal})`，同步或异步均可。在仓库根目录用 Node 的模块模式运行以下示例。

```js
import {create, advance, recipe} from './game/core/generations/timeline.mjs'
import {consult} from './game/core/generations/provider.mjs'

const pair = advance(create(14), 160)
const provider = {
  async propose(input, {signal}) {
    if (signal.aborted || !input.sites.length) return null
    return {site: input.sites[0].site, weight: 5}
  }
}
const accepted = await consult(pair, pair.main.residents[0].key, provider)
console.log(accepted, recipe(pair))
```

把示例的选择换成本地推理函数或另一家服务的适配代码即可。输入为脱离模拟对象的个人观察，含版本、时刻、季节、年龄、随身粮、连续漏餐、已知果地的上次目击与个人尝试，以及传授样本。没有全图库存、平行世界结果或未选路线的收益。两边独立取样，若两边都存在同一人，会分别请求。同一适配器应按请求隔离上下文。

只采纳已知地点编号与 -10、-5、5、10 之一的整数权重。建议只影响本季仍可选的目标。空回复、错误、超时、未知地点和世界已推进时都不能写回失效建议。一边失败不阻止另一边接受合法建议。重放只读成功动作，不重发请求。

## 对接兼容聊天补全格式的服务

在浏览器「更多」导出存档。在可信宿主的环境配置 `G4_CHAT_ENDPOINT`、`G4_CHAT_MODEL` 和可选的 `G4_CHAT_TOKEN`。服务地址需要完整路径，允许本机 HTTP 或远端 HTTPS。不要将密钥放进浏览器、地址、仓库或存档。命令只在主动执行时才把上述个人观察发往所选服务。

```sh
G4_CHAT_ENDPOINT=http://127.0.0.1:8000/v1/chat/completions \
G4_CHAT_MODEL=your-model \
node game/tools/propose.mjs original.json proposed.json 0
```

最后一个参数是主世界中的居民编号，默认 0 为小岚。输入必须是本人可行动且已知果地的 G4 存档。输出路径需要是新文件。成功后将新档导入网页，选中对应居民即可查看建议，推进时生效。命令使用 15 秒超时，本地函数默认 3 秒。服务需支持 messages 请求和 choices[0].message.content 中的 JSON 字符串。其他协议实现相同回调即可。本轮只验证了模拟响应和回环测试服务。
