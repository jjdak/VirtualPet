import {BASKET,SHED} from '../winter.mjs'
import {playRound,SPAN,FORK} from './round.mjs'
import {begin,restore as loadOnline,save as saveOnline,year} from './forage.mjs'
import {choose,learn} from './route-policy.mjs'
import {createPolicy,features,decide,settle,probe,validate,relative,references,update} from './policy.mjs'

export const variants=['original','available','relative','both']
export const modes=['always','random','immediate','delayed','ration']
export const seasons=year/4
export {year}
export function start(seed,mode='delayed',large=false,variant='original'){
  if(!variants.includes(variant)||variant!=='original'&&mode!=='delayed')throw Error('未知归因组')
  if(!modes.includes(mode))throw Error('未知策略')
  const sim=begin('network',seed)
  if(large)sim.w.winter.capacity=sim.w.winter.fixed=BASKET+SHED
  const s={version:1,mode,sim,people:sim.models.map(m=>({id:m.id,store:createPolicy(),eat:createPolicy()}))}
  if(variant!=='original')s.variant=variant
  if(variant==='relative'||variant==='both')for(const p of s.people)p.reference=references()
  return s
}
export const save=state=>JSON.stringify({...state,sim:JSON.parse(saveOnline(state.sim))})
export function restore(text){
  const s=JSON.parse(text)
  if(s.version!==1||!modes.includes(s.mode)||s.people.length!==8)throw Error('实验版本错误')
  s.sim=loadOnline(JSON.stringify(s.sim))
  const t=s.sim.w.tick/SPAN
  for(const [i,p] of s.people.entries()){
    if(p.id!==i||s.sim.models[i].kind!=='network')throw Error('身份或选路策略错误')
    if(!variants.includes(s.variant??'original'))throw Error('未知归因组')
    if(s.variant==='relative'||s.variant==='both'){
      if(p.reference?.length!==16||!p.reference.every(a=>Array.isArray(a)&&a.length===2&&
        a.every(Number.isSafeInteger)&&a[0]>=0&&a[1]<=0&&a[1]>=-4*a[0])||
        p.reference.reduce((n,a)=>n+a[0],0)>t)throw Error('个人基线存档错误')
    }else if(p.reference)throw Error('多余基线')
    validate(p.store,t);validate(p.eat,t)
  }
  return s
}
export function readSeason(s,key='store'){
  return s.people.map((p,i)=>s.sim.w.residents[i].alive?probe(p[key]):null)
}
export function holdings(s){
  const w=s.sim.w
  return {stock:w.basket,private:w.residents.reduce((a,p)=>a+(p.alive?p.bag:0),0),
    lost:w.residents.reduce((a,p)=>a+(p.alive?0:p.bag),0),alive:w.residents.filter(p=>p.alive).length}
}
function action(policy,p,w,t,seed,channel,boost=0){
  const x=features({slot:t%2,season:Math.floor(t%year/seasons),bag:p.bag,stock:w.basket,miss:p.miss})
  return {x,...decide(policy,x,seed,p.id,t,channel,boost)}
}
export function advance(s,{freeze=false,reminder=null,flip=null,light=null}={}){
  const {sim:{w,seed,models},people,mode}=s
  if(w.end)return null
  const t=w.tick/SPAN
  const cue=reminder?.t===t?reminder.kind:null
  const requests=w.residents.map((p,i)=>{
    if(!p.alive)return null
    const hint=light?.kind==='guide'&&light.id===i?light.site:i===0&&cue==='route'&&t===FORK?5:null
    const site=light?.kind==='direct'&&i===light.id?light.site:choose(models[i],seed,t,hint).site
    const opportunity=p.bag>0&&w.basket<w.winter.capacity
    const store=opportunity?action(people[i].store,p,w,t,seed,930,(i===0&&cue==='store'||light?.kind==='store'&&light.id===i)?1:0):null
    if(store&&mode==='always'){store.p=1;store.yes=true}
    return {site,store,draws:p.job.draws,hungry:p.miss>0}
  })
  // Experimental intervention after simultaneous decisions, before exchange.
  // The natural probability stays unchanged, only the executed request differs.
  if(flip&&flip.t===t){
    const choice=requests[flip.id]?.store
    if(mode!=='delayed'||reminder||!Number.isInteger(flip.id)||!choice)throw Error('不可反转存粮请求')
    choice.yes=!choice.yes
  }
  const orders=requests.map(r=>r&&['采果',r.store?.yes?'存':'无','采'+(r.site+1)].join('|'))
  const eat=mode==='ration'?p=>{
    const a=action(people[p.id].eat,p,w,t,seed,931)
    requests[p.id].eat=a
    return !a.yes
  }:undefined
  const slots=s.variant==='available'||s.variant==='both'?[]:null
  const events=playRound(w,orders,0,eat,slots)
  const residents=events.map((e,i)=>{
    if(!e)return null
    const r=requests[i],p=people[i],person=w.residents[i]
    if(!e.act.startsWith('采')||e.result==='无法按时往返')throw Error('行程异常')
    const loss=!e.alive?-4:e.miss?-1:0
    const signal=p.reference?relative(p.reference,Math.floor(t%year/seasons),t%2,r.hungry,loss):loss
    const allowed=!slots||slots[i]
    if(s.variant&&!freeze)update(p.store,t,allowed?r.store:null,signal)
    else if(!freeze&&mode!=='always'&&mode!=='random'){
      settle(p.store,t,r.store,loss,mode==='immediate'?1:undefined)
      if(mode==='ration')settle(p.eat,t,r.eat,loss)
    }
    // A closed history cannot train a future choice or outlive the save window.
    if(freeze||!e.alive){p.store.trace.length=0;p.eat.trace.length=0}
    learn(models[i],t%2,r.site,e.got>0)
    person.diary.length=0
    return {...(s.variant?{signal,allowed}:{}),before:e.before,site:r.site,got:e.got,p:r.store?.p??null,requested:r.store?.yes??false,
      paid:e.paid,bag:e.food,miss:e.miss,alive:e.alive,drew:person.job.draws>r.draws,
      eat:r.eat?.yes??null}
  })
  return {t,residents,...holdings(s)}
}
