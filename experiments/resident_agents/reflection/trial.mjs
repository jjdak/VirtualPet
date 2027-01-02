import {FORK,ROUNDS} from '../../eight_intentions/world.mjs'
import {birth,sense,decide,apply} from '../session.mjs'
import {replay} from '../run.mjs'

export const branches=['wait','light']
export function order(e){
  if(!e)return null
  if(!e.act)throw Error('无法从无效的 A1 指令还原现场')
  return [e.intent,e.transfer,e.act].join('|')
}
export function rebuild(prior){
  const state=birth()
  for(let i=0;i<FORK;i++){
    const {events,views}=prior.tracks.wait[i]
    if(JSON.stringify(sense(state))!==JSON.stringify(views)||
      JSON.stringify(apply(state,events.map(order)))!==JSON.stringify(events))throw Error('起点不一致')
  }
  return state
}

export function notebook(a,round){
  const recent=a.episodes.slice(-2)
  if(round%2||recent.length!==2||recent[0].round!==round-1||recent[1].round!==round)throw Error('复盘时序错误')
  return [{role:'system',content:'你是岛上一位居民，天黑了。采N表示去果地N，木N表示去林N取木，建是扩仓，休是留营。对照今天两次打算、实际指令和结算。给明早的自己写一句具体反思，指出实际与打算的偏差或吻合，有什么值得调整或保留。证据不足就说不确定。别假设原因或写新经历。只写一句，30字以内。'},
    {role:'user',content:recent.map(e=>'第'+e.round+'餐，打算「'+e.intent+'」；指令「'+e.transfer+'、'+e.act+'」；结果「'+e.feedback+'」。').join('\n')}]
}
export async function write(ask,state,round){
  const active=state.agents.filter(a=>state.world.residents[a.id].alive)
  const answers=active.length?await ask(active.map(a=>notebook(a,round)),'intent'):[]
  if(!Array.isArray(answers)||answers.length!==active.length||answers.some(s=>typeof s!=='string'||!s.trim()))throw Error('复盘回答异常')
  const notes=state.agents.map(()=>null)
  active.forEach((a,i)=>{notes[a.id]=answers[i].trim()})
  return notes
}
export function withNotes(views,notes){
  return views.map((o,i)=>o&&notes?.[i]?{...o,mind:{...o.mind,note:notes[i]}}:o)
}
export function modify(views,kind){
  return views.map(({v,mind},i)=>{
    const next=views[(i+1)%views.length].mind
    const m={...mind}
    switch(kind){
      case 'plan': m.goal=next.goal;break
      case 'facts': m.facts=next.facts;break
      case 'both': m.goal=next.goal;m.facts=next.facts;break
      case 'masked': m.facts=mind.facts.map(s=>s.split('，').slice(0,2).join('，')+'，结果未显示');break
      case 'repeat': m.note=mind.facts.at(-1);break
      default: throw Error('未知复问')
    }
    return {v,mind:m}
  })
}

export async function trial(archive,ask){
  const prior=await replay(archive)
  const initial=rebuild(prior),views=sense(initial)
  const first=await write(ask,initial,FORK)
  const probes={}
  for(const k of ['plan','facts','both','masked','repeat']){
    probes[k]=await decide(ask,modify(views,k))
    if(k==='both'&&JSON.stringify(probes[k])!==JSON.stringify(prior.probes.memory.events.map(order)))throw Error('联合复问与 A1 不一致')
  }
  const tracks={}
  for(const branch of branches){
    const state=structuredClone(initial)
    const rows=[]
    for(let t=FORK;t<ROUNDS;t++){
      const notes=t===FORK?first:t%2===0?await write(ask,state,t):null
      const cue=t===FORK&&branch==='light'?prior.hint:null
      const orders=await decide(ask,withNotes(sense(state,cue),notes))
      if(t===FORK&&branch==='wait')probes.reflect=orders
      const events=apply(state,orders)
      rows.push({notes,events})
    }
    tracks[branch]=rows
  }
  return {tracks,prior,probes}
}
