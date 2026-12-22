import {island,update,SEASON} from '../generations/life.mjs'
import {track} from '../generations/population.mjs'
import {DAY,YEAR,person,roll,checkFood} from '../residents.mjs'
import {equip} from '../winter.mjs'
import {distance} from '../routes.mjs'
import {office,ferryModes,nextMeal} from './ferry.mjs'
import {visitModes,departureMemory,visit} from './visits.mjs'
import {assist,ledger,followUp} from './relief.mjs'

export const modes=['base','store','relay','ferry','both']
export const living=w=>w.residents.filter(p=>p.alive)
export const ended=r=>r.camps.every(w=>w.end)
const otherNames=['小汀','青芦','昭月','秋石','木棉','洄舟','江白','栖云']
export function region(seed,mode='both'){
  const visits=visitModes.includes(mode)||ferryModes.includes(mode)
  if(!modes.includes(mode)&&!visits)throw Error('未知的双岛规则')
  const camps=[island(seed),island((seed+1000)>>>0)]
  for(const [i,w] of camps.entries()){
    Object.assign(w.life,{region:true,netFood:0,relief:ledger(mode!=='store')})
    for(const p of w.residents){
      if(i)p.name=otherNames[p.id]
      p.identity=w.map.seed+':'+p.key
      p.lineage=[]
    }
  }
  const r={camps,mode,tick:0,offers:0,refused:0,trips:[],lastContact:-1}
  if(visits)r.calls={season:-1,active:null,history:[]}
  if(mode==='ties'||ferryModes.includes(mode))r.ferry=office()
  return r
}

// Source row remains in the family book, never in the active population.
// Place knowledge and contacts stay with that record. A new camp has new sites.
function arrive(src,dst,p){
  const id=dst.residents.length
  let uid=roll(src.map.seed,215,p.uid,src.tick)
  while(dst.residents.some(x=>x.uid===uid))uid=(uid+1)>>>0
  const q=person(dst.map.seed,uid,dst.map.camp)
  equip(q)
  for(const k of ['name','identity','age','born','lastChild','lifespan','generation','skill','adultSkill',
    'curiosity','generosity','patience','sight','missed','meals','received','given'])q[k]=p[k]
  Object.assign(q,{id,uid,key:p.identity,parents:[],lineage:[...p.lineage],lessons:[],applied:0,firstUse:null,
    died:null,cause:null,bag:p.bag-1,arrival:dst.tick,origin:src.map.seed,formerId:p.id,bonds:Array(id+1).fill(0)})
  for(const a of living(dst))a.bonds[id]=0
  dst.residents.push(q)
  src.life.netFood-=p.bag
  dst.life.netFood+=q.bag
  p.bag=0;p.alive=false;p.departed=src.tick;p.mode='away';p.goal=null
  return q
}

function ready(w,p){
  return p.alive&&p.age>=18&&!p.miss&&!p.errand&&!p.hint&&!p.job.wood&&
    distance(w.map.camp,p.pos)<=1&&['choose','rest','return'].includes(p.mode)&&
    !w.life.relief.pending.some(e=>e.from===p.id||e.to===p.id)
}
function refresh(w){
  const live=living(w)
  w.end=live.length===0
  delete w.life.closed
  track(w,live,true)
  checkFood(w)
}

// An abstract ferry connects the camp clearings for the first day of each season.
// Neither side can inspect future fertility or surviving candidate counts.
export function contact(r){
  if((!r.calls&&!['both','ferry'].includes(r.mode))||r.trips.length>=3||r.camps.some(w=>w.end))return
  const t=r.tick,s=Math.floor((t-1)/SEASON)
  if(t%8||(t-1)%SEASON>=DAY||r.lastContact===s||t-(r.trips.at(-1)?.tick??-Infinity)<5*YEAR)return
  for(const [side,src] of r.camps.entries()){
    const dst=r.camps[1-side]
    if(dst.basket<8||dst.basket-src.basket<8)continue
    const host=dst.residents.find(p=>ready(dst,p))
    if(!host)continue
    const p=src.residents.find(a=>ready(src,a)&&!a.arrival&&a.bag>=1&&
      (a.lastChild<0||t-a.lastChild>=5*YEAR)&&
      roll(src.map.seed,213,a.uid,s)%100<a.curiosity/2+Math.min(40,a.missed*4))
    if(!p)continue
    r.lastContact=s;r.offers++
    if(roll(dst.map.seed,214,host.uid,s)%100>=host.generosity/2+Math.min(45,dst.basket-8)){
      r.refused++;return
    }
    const before=r.camps.map(w=>w.life.horizon.possible)
    const q=arrive(src,dst,p)
    if(r.calls)departureMemory(src,p,q)
    refresh(src);refresh(dst)
    const trip={tick:t,side,from:p.id,to:q.id,host:host.id,identity:p.identity,carried:q.bag,
      stocks:r.camps.map(w=>w.basket),before,after:r.camps.map(w=>w.life.horizon.possible)}
    r.trips.push(trip)
    return trip
  }
}

export function progress(r,decideAtDock){
  if(ended(r))return
  r.tick++
  const support=r.calls||['store','relay','both'].includes(r.mode)
  for(const w of r.camps){
    if(w.end)continue
    update(w,support?assist:undefined)
    if(support){
      followUp(w)
      if(w.tick%8===0)for(const p of w.residents)if(!p.alive&&p.errand){
        w.life.relief.failed++
        p.errand=null
      }
    }
  }
  if(r.ferry&&r.tick%80===0)nextMeal(r)
  contact(r)
  if(r.calls)visit(r,decideAtDock)
}
