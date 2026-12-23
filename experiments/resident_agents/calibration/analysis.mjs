import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {isDeepStrictEqual as equal} from 'node:util'
import {FORK,play} from '../../eight_intentions/world.mjs'
import {replay as prior} from '../run.mjs'
import {sense,apply} from '../session.mjs'
import {alignment} from '../reflection/analysis.mjs'
import {branches,rebuild} from '../reflection/trial.mjs'
import {possible,chances} from './trial.mjs'
import {replay} from './run.mjs'

const changed=(a,b)=>a?.transfer!==b?.transfer||a?.act!==b?.act
const round=x=>Math.round(x*1e5)/1e5
const loss=(label,success)=>(chances[label]-Number(success))**2
const mean=xs=>xs.length?round(xs.reduce((s,x)=>s+x,0)/xs.length):null
const order=e=>e&&[e.intent||'复问',e.transfer,e.act].join('|')
const starting=JSON.parse(readFileSync(new URL('../a1.json',import.meta.url)))

export function audit(e,v,original){
  const impossible=!possible(v,e.transfer,e.act)
  const blocked=e.transfer!=='无'&&!e.paid
  return {
    excess:original?/存(?:入)?(?:公仓|公粮)?(?:[2-9]|\d{2,}|[二两三四五六七八九十])/.test(e.intent):null,
    alignment:original?alignment(e):null,
    impossible,blocked,
    outcome:e.act==='休'?'留营':e.got?'有收获':e.result==='扑空'?'扑空':'受阻'
  }
}
// Diagnostic only. No values from this calculation enter the model or planner.
export function historyForecast(previous,round){
  const past=previous.slice(-2)
  if(past.some(p=>p.round>=round))throw Error('预测读取了当前或未来结果')
  const same=past.filter(p=>p.round%2===round%2)
  const estimate=events=>(1+events.filter(p=>p.success).length)/(2+events.length)
  const slot=estimate(same)
  return {pooled:estimate(past),slot,discrete:Math.round(slot*4)/4}
}
function diagnose(rows){
  const history=rows[0].events.map(()=>[])
  const errors={pooled:[],slot:[],discrete:[]}
  const byTime=[[0,0],[0,0]]
  for(const [t,row] of rows.entries())row.records.forEach((rec,i)=>{
    if(!rec)return
    const forecast=historyForecast(history[i],t+FORK+1)
    row.details[i].forecast=forecast
    for(const [k,p] of Object.entries(forecast))errors[k].push((p-Number(rec.success))**2)
    byTime[t%2][0]+=Number(rec.success)
    byTime[t%2][1]++
    history[i].push(rec)
  })
  return {byTime,...Object.fromEntries(Object.entries(errors).map(([k,values])=>[k,mean(values)]))}
}
function describe(rows,initial,original){
  const state=structuredClone(initial)
  const log=[],paired=[],effects=[]
  for(const [t,row] of rows.entries()){
    const views=sense(state)
    const orders=row.events.map(order)
    const details=row.events.map((e,i)=>{
      if(!e)return null
      const rec=row.records?.[i],alt=row.blind?.[i]
      const info=audit(e,views[i].v,original)
      const item={...e,...info,rec,alt}
      if(alt){
        const same=!changed(e,alt)
        if(!same){
          const replace=orders.slice()
          replace[i]=order(alt)
          const counter=play(structuredClone(state.world),replace)[i]
          info.alternative=counter
          effects.push({meal:FORK+t+1,id:i+1,got:e.got,other:counter.got,act:e.act,otherAct:alt.act,miss:e.miss,otherMiss:counter.miss})
        }else if(rec){
          paired.push({before:alt.estimate,after:rec.estimate,success:rec.success})
        }
      }
      log.push(item)
      return info
    })
    if(!equal(apply(state,orders),row.events))throw Error('结算不一致')
    row.details=details
  }
  const count=f=>log.reduce((n,o)=>n+Number(f(o)),0)
  const forecasts=log.filter(e=>e.rec).map(e=>e.rec)
  const byLevel=Object.fromEntries(Object.keys(chances).map(k=>{
    const part=forecasts.filter(p=>p.estimate===k)
    return [k,[part.filter(p=>p.success).length,part.length]]
  }))
  let again=0,following=0
  for(let t=1;t<rows.length;t++)for(const [id,e] of rows[t].events.entries()){
    if(!e||rows[t-1].events[id]?.result!=='扑空')continue
    following++
    if(e.result==='扑空')again++
  }
  const totals={decisions:log.length,alive:state.world.residents.filter(p=>p.alive).length,
    excess:original?count(e=>e.excess):null,conflict:original?count(e=>e.alignment==='conflict'):null,
    unclear:original?count(e=>e.alignment==='unclear'):null,
    infeasible:count(e=>e.impossible),transferBlocked:count(e=>e.blocked),
    transferBlockedDespiteFeasible:count(e=>e.blocked&&!e.impossible),
    stored:count(e=>e.transfer==='存'&&e.paid),given:count(e=>e.transfer.startsWith('给')&&e.paid),
    fruit:count(e=>e.act[0]==='采'?e.got:0),wood:count(e=>e.act[0]==='木'?e.got:0),
    work:count(e=>e.act==='建'?e.got:0),missed:count(e=>e.miss>0),
    calls:Object.fromEntries([...('采木建休')].map(k=>[k,count(e=>e.act[0]===k)])),
    sites:Array.from({length:6},(_,i)=>count(e=>e.act==='采'+(i+1))),
    blocked:count(e=>e.outcome==='受阻'),empty:count(e=>e.outcome==='扑空'),again,following}
  if(!original)totals.forecast={n:forecasts.length,byLevel,comparison:diagnose(rows),brier:mean(forecasts.map(p=>loss(p.estimate,p.success)))}
  if(rows.some(r=>r.blind))totals.probe={tested:count(e=>!!e.alt),effects,
    sameWithPrediction:paired.length,revised:paired.filter(p=>p.before!==p.after).length,
    blind:mean(paired.map(p=>loss(p.before,p.success))),review:mean(paired.map(p=>loss(p.after,p.success)))}
  return totals
}
export async function analyze(result){
  const initial=rebuild(await prior(starting))
  const groups=structuredClone(result.groups),stats={}
  for(const [kind,arms] of Object.entries(groups)){
    stats[kind]={}
    for(const k of branches)stats[kind][k]=describe(arms[k],initial,kind==='original')
    stats[kind].cue=arms.wait.map(({events},t)=>events.flatMap((e,i)=>changed(e,arms.light[t].events[i])?[i+1]:[]))
  }
  const open=sense(initial).map(({v},i)=>{
    const e=result.open[i]
    return {...e,impossible:!possible(v,e.transfer,e.act),changed:changed(groups.direct.wait[0].events[i],e)}
  })
  return {groups,study:{stats,open}}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const {study}=await analyze(await replay(JSON.parse(readFileSync(process.argv[2]))))
  console.log(JSON.stringify(study,null,2))
}
