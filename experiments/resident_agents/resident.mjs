import {roll} from '../../game/core/residents.mjs'

export const axes=['好奇心','风险承受','共情','社交意愿','耐心']
const band=n=>n<34?'低':n<67?'中':'高'
export function createAgent(seed,id){
  return {version:1,id,traits:axes.map((_,i)=>roll(seed,920+i,id,0)%101),episodes:[]}
}
export function profile(agent,reverse=false){
  const parts=axes.map((s,i)=>s+band(agent.traits[i]))
  return (reverse?parts.reverse():parts).join('、')
}
export function record(agent,round,event){
  if(round!==agent.episodes.length+1||!event)throw Error('经历时序错误')
  const {intent,transfer,act,feedback,miss,gifts,paid,got}=event
  agent.episodes.push({round,intent,transfer,act,feedback,miss,gifts:[...gifts],paid,got})
}
export function restore(json,id){
  const a=JSON.parse(json)
  if(!Number.isInteger(id)||id<0||id>=8||a?.version!==1||a.id!==id||!Array.isArray(a.traits)||a.traits.length!==axes.length||
    !a.traits.every(n=>Number.isInteger(n)&&n>=0&&n<=100)||!Array.isArray(a.episodes)||
    !a.episodes.every((e,i)=>e?.round===i+1&&['intent','transfer','act','feedback'].every(k=>typeof e[k]==='string')&&
      Array.isArray(e.gifts)&&e.gifts.every(n=>Number.isInteger(n)&&n>=1&&n<=8)&&
      typeof e.paid==='boolean'&&Number.isInteger(e.got)&&Number.isInteger(e.miss)))
    throw Error('居民档案有误')
  return a
}

// Keep the evidence intact. Display and diagnostic queries are read-only.
export function recall(agent,view,decay=true){
  const rows=agent.episodes.map(e=>{
    const age=view.round-e.round-1
    if(age<0)throw Error('不能读取未来经历')
    const social=e.gifts.length>0||e.paid&&e.transfer.startsWith('给')
    const importance=Number(e.miss>0)+Number(social)+Number(e.feedback.includes('扑空'))
    const strength=decay?2**(-age/(1.25+importance)):1
    const related=Number(view.food===0&&e.miss>0)+Number(view.light!=null&&e.act==='采'+view.light)
    const score=strength+importance*0.18+related*0.25
    return {round:e.round,strength,score,state:strength<0.4?'faded':'shelved'}
  })
  const candidates=rows.filter(x=>x.state!=='faded').sort((a,b)=>b.score-a.score||b.round-a.round)
  for(const row of candidates.slice(0,3))row.state='recalled'
  return rows
}

export function perceive(view,agent,{temperament=agent,memory=agent,reverse=false,decay=true}={}){
  if(!view||view.id!==agent.id+1)throw Error('观察与居民身份不符')
  const ledger=recall(memory,view,decay)
  const recent=memory.episodes.at(-1)
  const facts=ledger.filter(r=>r.state==='recalled').map(r=>{
    const e=memory.episodes[r.round-1]
    return '第'+e.round+'餐，尝试'+e.transfer+'、'+e.act+'，'+e.feedback
  })
  return {traits:profile(temperament,reverse),ledger,facts,goal:recent?.intent??''}
}
