import {start,playRound,SPAN,FORK} from '../../eight_intentions/world.mjs'
import {create,choose,learn} from './policy.mjs'
import {YEAR,checkFood} from '../../../game/core/residents.mjs'
import {checkWood} from '../../../game/core/winter.mjs'

export const year=YEAR/SPAN
export function begin(kind,seed,world=start(seed)){
  const w=structuredClone(world)
  const models=w.residents.map(p=>{
    const m=create(kind,seed,p.id)
    for(const [t,e] of p.diary.entries())if(e.act.startsWith('采'))learn(m,t%2,Number(e.act[1])-1,e.got>0)
    return m
  })
  for(const p of w.residents)p.diary=[]
  return {version:1,w,models,seed}
}
export function restore(text){
  const state=JSON.parse(text)
  const {w,models,seed}=state
  if(state.version!==1||!Number.isSafeInteger(seed)||w.tick%SPAN||w.residents.length!==8||models.length!==8)throw Error('存档不完整')
  for(const [i,m] of models.entries()){
    if(m.id!==i||w.residents[i].id!==i||!Number.isSafeInteger(m.updates)||m.updates<0||m.updates>w.tick/SPAN)throw Error('个人档案错误')
    const original=create(m.kind,seed,i)
    if(m.kind==='network'){
      for(const key of ['input','hiddenBias','output','bias']){
        if(!Array.isArray(m[key])||m[key].length!==original[key].length||!m[key].every(Number.isFinite))throw Error('网络维度错误')
      }
    }
    if(m.kind==='thompson'&&(m.counts.length!==12||!m.counts.every(pair=>pair.length===2&&pair.every(n=>Number.isSafeInteger(n)&&n>0))||
      m.counts.flat().reduce((a,b)=>a+b,0)!==24+m.updates))throw Error('计数错误')
  }
  checkFood(w);checkWood(w)
  return state
}
// Map indices survive JSON reload as ordinary arrays.
export function save(state){
  return JSON.stringify(state,(_,v)=>ArrayBuffer.isView(v)?Array.from(v):v)
}
export function commands(w,sites){
  return w.residents.map((p,i)=>p.alive?'采果|'+(p.bag&&w.basket<w.winter.capacity?'存':'无')+'|采'+(sites[i]+1):null)
}
export function advance(state,{light=false,late=false,frozen=false}={}){
  const {w,seed,models}=state,t=w.tick/SPAN
  if(w.end)return w.residents.map(()=>null)
  const choices=w.residents.map((p,i)=>p.alive?choose(models[i],seed,t,light&&i===0&&t===FORK?5:null):null)
  const events=playRound(w,commands(w,choices.map(c=>c?.site)),late?SPAN:0)
  return events.map((e,i)=>{
    if(!e)return null
    if(!e.act.startsWith('采')||e.result==='无法按时往返')throw Error('行程异常')
    const {site,probability,p}=choices[i]
    if(!frozen)learn(models[i],t%2,site,e.got>0)
    // The world does not use its text diary for this experiment.
    w.residents[i].diary.length=0
    return {site,got:e.got,miss:e.miss>0,alive:e.alive,probability,p}
  })
}
export function run(state,n,settings){
  return Array.from({length:n},()=>advance(state,settings))
}
