import {DAY} from '../../../game/core/residents.mjs'
import {forecast as oldForecast} from '../../plan_review/src/learning.mjs'

export const labels=['先后碰巧','环境变化','可能误判','可能选对','保留意见']
export function memory(){
  return {cells:Array.from({length:8},()=>[0,0]),all:[0,0],
    plan:[0,0],base:[0,0],old:{plan:[0,0],base:[0,0]},trips:[],encounters:[],active:null}
}
const rate=([hits,n])=>(hits+2)/(n+4)
export const cell=(row,t)=>4*Number(t>18*DAY)+2*Number(row.observed>0)+Number(row.steps>12)
export function prediction(m,row,t){
  const key=cell(row,t),pair=m.cells[key]
  return {cell:key,n:pair[1],hits:pair[0],chance:rate(pair),steps:row.steps}
}
export const supported=(a,b)=>Math.min(a.n,b.n)>=3&&Math.abs(a.chance-b.chance)>=.1-1e-12
export function forecast(m,plan,base){
  const old=oldForecast(m.old)
  const gap=supported(plan,base)?plan.chance-base.chance:0
  const priorGap=oldForecast(m).p-oldForecast(m).b
  const trust=Math.max(.1,Math.min(.9,.5+priorGap/2+gap))
  return {p:plan.chance,b:base.chance,pooled:rate(m.all),old,trust,priorGap,gap}
}

// Only a direct observation during this trip can establish a change.
// Do not call on the settlement tick: harvest overwrites stock after picking.
export function observe(r,p,t){
  const fact=p.memory[r.site]
  if(fact.seen!==t||fact.source!==p.id||fact.stock==null)return
  const present=fact.stock>0
  if(r.last?.present===present)return
  r.first??={t,present}
  r.previous=r.last
  r.last={t,present}
}
export function classify(r){
  if(r.peer!=null)return '先后碰巧'
  if(r.previous&&r.last.present===Boolean(r.result))return '环境变化'
  const [own,alt]=r.use?[r.planInfo,r.baseInfo]:[r.baseInfo,r.planInfo]
  if(supported(own,alt)){
    if(!r.result&&alt.chance>=.6&&alt.chance>own.chance)return '可能误判'
    if(r.result&&alt.chance<=.4&&alt.chance<own.chance)return '可能选对'
  }
  return '保留意见'
}
function add(pair,success){
  pair[0]+=success
  pair[1]++
}
export function learn(m,r){
  // The environmental estimator learns from all personal harvest attempts.
  add(m.cells[r.cell],r.result)
  add(m.all,r.result)
  if(r.plan===r.base)return
  const source=r.use?'plan':'base'
  add(m.old[source],r.result)
  r.reason=classify(r)
  if(r.reason==='可能选对'||r.reason==='可能误判')add(m[source],r.result)
  r.nextGap=oldForecast(m).p-oldForecast(m).b
}

export function feedback(m){
  return '本人选路分歧记录：'+labels.map(label=>label+m.trips.filter(r=>r.reason===label).length+'次').join('，')+
    '。有方向的判断中，计划可能选对/评判'+m.plan.join('/')+'，原路'+m.base.join('/')+
    '。从未看到另一条路的结局，0/0代表暂无依据，请根据可见证据调整。'
}
