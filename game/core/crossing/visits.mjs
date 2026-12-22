import {YEAR,checkFood,roll} from '../residents.mjs'
import {signals,selectBoat,finishBoat,phase} from './ferry.mjs'
import {distance} from '../routes.mjs'

export const visitModes=['news','roots','ties']
const season=YEAR/4
const present=(w,p)=>p.alive&&!p.away&&p.arrival!==w.tick&&distance(w.map.camp,p.pos)<=1
const needs=(w,p)=>p.bag<2&&(p.miss>0||w.basket<8)
const note=(p,q)=>(p.contacts??={})[q.identity]??={
  name:q.name,shared:0,taught:0,meet:0,received:0,last:null
}

// Re-index only observed experience, never a name, kinship or camp preference.
function remember(p,q){
  const shared=p.bonds[q.id]??0,taught=p.lessons.filter(x=>x.teacher===q.id).length
  if(shared||taught)Object.assign(note(p,q),{shared,taught})
}
export function departureMemory(src,p,q){
  for(const other of src.residents){
    if(other===p)continue
    remember(p,other)
    if(other.alive)remember(other,p)
  }
  q.contacts=structuredClone(p.contacts??{})
}

export function weigh(mode,memory,person,request,tick,draw){
  const {shared=0,taught=0,meet=0,received=0,last=null}=memory??{}
  const base=request?12+Math.floor(person.generosity/3)+Math.min(15,request.miss*5):Math.floor(person.curiosity/10)
  const old=mode==='news'?0:Math.min(36,12*shared+10*taught)
  const recent=mode!=='news'&&mode!=='roots'&&last!==null?Math.max(0,Math.min(38,6*meet+20*received)-Math.floor((tick-last)/YEAR)*3):0
  return {base,old,recent,draw,margin:base+old+recent-draw,shared,taught,meet,received,last}
}

// Physical access and public requests do not depend on willingness.
function* opportunities(r,at){
  const t=r.tick
  for(const [side,w] of r.camps.entries()){
    // Trip fare and any gift come from a visible surplus at the home dock.
    if(w.basket<10)continue
    const dest=r.camps[1-side]
    for(const p of at[side]){
      if(p.age<18||p.miss||p.errand||p.job.wood||p.hint||!p.bag||p.bag===4||
        !['rest','choose','return'].includes(p.mode)||t-(p.lastVisitAway??-Infinity)<YEAR)continue
      for(const q of at[1-side]){
        if(q.errand||q.age<5)continue
        const request=needs(dest,q)?{miss:q.miss}:null
        yield {side,w,dest,p,q,request}
      }
    }
  }
}

// Optional single-actor host experiment. No authority to allocate a contested
// boat. Providers only receive detached observations, never the simulation.
function direct(r,rows,decide){
  const {side,w,p}=rows[0],options=[{kind:'wait'}]
  const people=rows.map(({q,request},index)=>{
    options.push({kind:'visit',index})
    if(request)options.push({kind:'deliver',index})
    const m=p.contacts?.[q.identity]
    return {name:q.name,miss:request?.miss??null,
      history:m?{shared:m.shared,taught:m.taught,met:m.meet,received:m.received}:null}
  })
  let index
  try{
    index=decide(structuredClone({name:p.name,time:phase(r.tick),age:p.age,food:p.bag,store:w.basket,
      departures:r.ferry.people[p.identity]??[],people,options}))
  }catch{return}
  if(!Number.isInteger(index)||index<0||index>=options.length)return
  const action=options[index]
  if(action.kind==='wait')return null
  const {q,request,dest}=rows[action.index]
  r.ferry.held=null
  return {tick:r.tick,side,from:p.id,to:q.id,home:p.origin===dest.map.seed,person:p.identity,
    target:q.identity,miss:request?.miss??null,cargo:Number(action.kind==='deliver'),
    plan:{slot:phase(r.tick),direct:true}}
}

function willing(r,rows,s){
  const candidates=[]
  for(const {side,w,p,q,request,dest} of rows){
    const draw=roll(w.map.seed,317+p.uid,q.uid,s)%100
    const score=weigh(r.mode,p.contacts?.[q.identity],p,request,r.tick,draw)
    if(score.margin<=0)continue
    candidates.push({...score,tick:r.tick,side,from:p.id,to:q.id,home:p.origin===dest.map.seed,
      person:p.identity,target:q.identity,miss:request?.miss??null,cargo:Number(!!request)})
  }
  return r.ferry?selectBoat(r,candidates):candidates.reduce((a,b)=>a&&a.margin>=b.margin?a:b,null)
}

function offer(r,decide){
  const t=r.tick,s=Math.floor((t-1)/season)
  if(!r.trips.length||r.camps.some(w=>w.end))return
  const at=r.camps.map(w=>w.residents.filter(p=>present(w,p)))
  if(r.ferry)signals(r,at,needs)
  if(r.calls.season===s)return
  let rows=opportunities(r,at),chosen
  if(r.mode==='practice'&&typeof decide==='function'){
    rows=[...rows]
    if(rows.length&&rows.every(row=>row.p===rows[0].p))chosen=direct(r,rows,decide)
  }
  if(chosen===undefined)chosen=willing(r,rows,s)
  if(!chosen)return
  const w=r.camps[chosen.side],p=w.residents[chosen.from]
  w.basket-=1+chosen.cargo
  w.life.netFood-=1+chosen.cargo
  p.away=true;p.lastVisitAway=t
  r.calls.active=chosen
  r.calls.season=s
  checkFood(w)
}

function arrive(r,e){
  const w=r.camps[1-e.side],p=r.camps[e.side].residents[e.from],q=w.residents[e.to]
  e.met=present(w,q)
  e.sent=Boolean(e.met&&e.cargo&&needs(w,q)&&q.bag+q.job.wood<4)
  if(!e.met)return
  for(const memory of [note(p,q),note(q,p)]){
    memory.meet++
    memory.last=r.tick
  }
  if(!e.sent)return
  w.life.netFood++;q.bag++
  p.given++;q.received++
  note(q,p).received++
  checkFood(w)
}

// Launch just after a meeting. Return before the next meeting, meal or birthday.
// Between them a visitor is absent from the origin's movement and sharing sets.
export function visit(r,decide){
  const e=r.calls.active
  if(!e){
    if(r.tick%16===8)offer(r,decide)
    return
  }
  const elapsed=r.tick-e.tick
  if(elapsed===4)arrive(r,e)
  if(elapsed!==7)return
  const w=r.camps[e.side]
  w.residents[e.from].away=false
  if(e.cargo&&!e.sent){
    w.life.netFood++
    // A deposit may have filled the store in the visitor's absence.
    if(w.basket<w.winter.capacity)w.basket++
    else w.residents[e.from].bag++
  }
  if(r.ferry)finishBoat(r,e)
  r.calls.history.push(e)
  r.calls.active=null
  checkFood(w)
}

export function mutual(history){
  const sent=history.filter(e=>e.sent),sides=[new Set(),new Set()],pairs=new Set()
  let returns=0
  for(const e of sent){
    sides[e.side].add(Math.ceil((e.tick+4)/YEAR))
    if(pairs.has(e.target+'|'+e.person))returns++
    pairs.add(e.person+'|'+e.target)
  }
  const years=sides.map(set=>set.size)
  const span=sent.length?sent.at(-1).tick-sent[0].tick:0
  return {years,span,returns,both:years.every(n=>n>0),lasting:years.every(n=>n>=2)&&span>=5*YEAR}
}
