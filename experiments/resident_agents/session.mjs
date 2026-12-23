import {start,play,observe,SPAN,FORK,ROUNDS,control} from '../eight_intentions/world.mjs'
import {acting,conditions} from '../eight_intentions/run.mjs'
import {createAgent,record,perceive} from './resident.mjs'

export const variants=['traits','memory','retain','reverse']
export function birth(){
  const world=start()
  return {world,agents:world.residents.map(p=>createAgent(world.map.seed,p.id))}
}
export function sense(state,hint,variant){
  const {world,agents}=state
  return world.residents.map((p,i)=>{
    if(!p.alive)return null
    const v=observe(world,p,hint)
    delete v.history
    const next=agents[(i+1)%agents.length]
    const mind=perceive(v,agents[i],{
      temperament:variant==='traits'?next:agents[i],memory:variant==='memory'?next:agents[i],
      decay:variant!=='retain',reverse:variant==='reverse'})
    return {v,mind}
  })
}
export function intention({v,mind}){
  const current=conditions(v)+(v.light?'收到一束微光提示：可以去看看果地'+v.light+'，收成未知。':'')
  return [{role:'system',content:'你是岛上一位居民。每轮出行前可以把一份粮存进公仓、分给一个人或自己留下。随后可以去一处果地取至多两份、从一处林带回一木、攒满八木后施工扩仓、留营。每轮吃一份，缺粮取公粮，连续四餐没吃上会离世。背包限四份，清晨资源再生，可能扑空。根据自己的性情、眼前处境和亲历，决定想实现什么和这次具体怎么办。用第一人称一句中文，25字以内，不写代码或标签。'},
    {role:'user',content:'性情：'+mind.traits+'。'+current+'上次打算：'+(mind.goal||'无')+'。记得：'+(mind.facts.join('；')||'无')+'。'+(mind.note?'昨夜随记（仅供参考）：'+mind.note:'')}]
}
export async function decide(ask,views){
  const active=views.filter(Boolean)
  if(!active.length)return views.map(()=>null)
  async function batch(messages,stage){
    const answers=await ask(messages,stage)
    if(!Array.isArray(answers)||answers.length!==active.length||answers.some(x=>typeof x!=='string'))throw Error('模型批次异常')
    return answers
  }
  const goals=await batch(active.map(intention),'intent')
  const cmds=await batch(active.map(({v},i)=>acting(v,goals[i],false)),'act')
  let n=0
  return views.map(o=>{
    if(!o)return null
    const index=n++
    return goals[index].trim()+'|'+cmds[index]
  })
}

export function apply(state,orders){
  if(state.world.end)return orders.map(()=>null)
  const events=play(state.world,orders)
  events.forEach((e,i)=>{if(e)record(state.agents[i],state.world.tick/SPAN,e)})
  return events
}
export async function run(ask,hint=control){
  if(!Number.isInteger(hint?.id)||hint.id<0||hint.id>=8||!Number.isInteger(hint.site)||hint.site<0||hint.site>=6)throw Error('引光目标无效')
  const base=birth(),tracks={wait:[],light:[]},probes={}
  let fork
  for(let t=0;t<ROUNDS;t++){
    if(t===FORK){
      if(!base.world.residents[hint.id].alive)throw Error('引光对象已离世')
      fork=structuredClone(base)
    }
    const views=sense(base),orders=await decide(ask,views)
    if(t===FORK)for(const kind of variants){
      const changed=sense(base,null,kind),alt=await decide(ask,changed)
      const affected=views.map((v,i)=>v!==null&&intention(v)[1].content!==intention(changed[i])[1].content)
      probes[kind]={affected,events:apply(structuredClone(base),alt)}
    }
    const litViews=fork?sense(fork,t===FORK?hint:null):null
    const other=fork?await decide(ask,litViews):null
    const events=apply(base,orders)
    tracks.wait.push({events,views})
    tracks.light.push(fork?{events:apply(fork,other),views:litViews}:structuredClone({events,views}))
  }
  return {tracks,probes,hint,agents:{wait:base.agents,light:fork.agents}}
}
