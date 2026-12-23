import {readFileSync} from 'node:fs'
import {COST} from '../../../game/core/winter.mjs'
import {FORK,ROUNDS,SPAN} from '../../eight_intentions/world.mjs'
import {apply,sense,intention} from '../session.mjs'
import {branches,rebuild,withNotes,write} from '../reflection/trial.mjs'
import {replay} from '../reflection/run.mjs'

export const base=JSON.parse(readFileSync(new URL('../reflection/a2.json',import.meta.url)))
const acts=['采1','采2','采3','采4','采5','采6','木1','木2','木3','建','休']
const gifts=Array.from({length:8},(_,i)=>'给'+(i+1))
export const chances={低:0.25,中:0.5,高:0.75}
export function possible(v,x,act){
  if(!acts.includes(act)||!['无','存',...gifts].includes(x))return false
  if(x!=='无'){
    if(!v.food)return false
    if(x==='存'&&v.store>=v.capacity)return false
    if(x.startsWith('给')&&!v.others.some(([id,n])=>id===+x[1]&&n<4))return false
  }
  if(act==='休')return true
  const index=act==='建'?9:act[0]==='木'?5+Number(act[1]):Number(act[1])-1
  const d=v.distances[index]
  if(!(d>=0&&2*d+(act==='建'?8:6)<SPAN))return false
  if(act==='建')return !v.built&&v.wood>=COST
  if(act[0]==='木'&&(v.built||v.wood>=COST))return false
  return v.food-Number(x!=='无')<4
}
export function menu(v,open=false){
  const options=[]
  for(const x of ['无','存',...gifts])for(const act of acts){
    if(!open&&!possible(v,x,act))continue
    for(const estimate of act==='休'?['免']:Object.keys(chances))options.push([x,act,estimate].join('|'))
  }
  return options
}
export function request(view,history=[],open=false){
  const [_,person]=intention(view)
  const record=history.slice(-2).map(h=>'第'+h.round+'餐'+h.act+'，预计'+h.estimate+'，实际'+(h.success?'有收获':'无收获')).join('；')
  const rules='你是岛上的居民，结合性情与经历，自己选择本次行动。每餐吃一份，缺粮取公粮，连续漏四餐会离世。背包限四份，资源清晨再生，可能被人先取。先分粮，无为保留，存为存一份公粮，给N为给另一人一份，不能用尚未到手的粮。然后出行，采N去果地N取至多两份，木N去林N运回一木，建用八木施工扩仓，休为留营。最后预估这趟带回果子、木材或取得施工进展的可能性，低约25%，中约50%，高约75%，留营填免。不确定可选中。只输出分粮指令|出行指令|预估。'
  return {messages:[{role:'system',content:rules},{role:'user',content:person.content+(record?'我过去的判断：'+record+'。':'')}],
    options:menu(view.v,open)}
}
export async function choose(ask,views,histories,open=false){
  const requests=views.flatMap((v,i)=>v?[request(v,histories?.[i],open)]:[])
  const answers=requests.length?await ask(requests,'menu'):[]
  if(!Array.isArray(answers)||answers.length!==requests.length)throw Error('回答数量不符')
  let n=0
  return views.map(v=>{
    if(!v)return null
    const raw=answers[n]
    if(!requests[n++].options.includes(raw))throw Error('指令超出选项')
    const [transfer,act,estimate]=raw.split('|')
    return {transfer,act,estimate}
  })
}
const commit=e=>e&&[e.transfer+'、'+e.act,e.transfer,e.act].join('|')
export async function trial(ask){
  const prev=await replay(base)
  const initial=rebuild(prev.prior)
  const first=prev.tracks.wait[0].notes
  const open=await choose(ask,withNotes(sense(initial),first),null,true)
  const groups={original:prev.tracks}
  for(const kind of ['direct','review']){
    groups[kind]={}
    for(const branch of branches){
      const state=structuredClone(initial),history=state.agents.map(()=>[])
      const rows=[]
      for(let t=FORK;t<ROUNDS;t++){
        const notes=t===FORK?first:t%2===0?await write(ask,state,t):null
        const hint=t===FORK&&branch==='light'?prev.prior.hint:null
        const views=withNotes(sense(state,hint),notes)
        const reviewing=kind==='review'
        const choices=await choose(ask,views,reviewing?history:null)
        const blind=reviewing&&t>FORK?await choose(ask,views):null
        const events=apply(state,choices.map(commit))
        const records=choices.map((c,i)=>{
          if(!c||c.act==='休')return null
          const item={round:t+1,act:c.act,estimate:c.estimate,success:events[i].got>0}
          history[i].push(item)
          return item
        })
        rows.push({notes,events,records,blind})
      }
      groups[kind][branch]=rows
    }
  }
  return {groups,open}
}
