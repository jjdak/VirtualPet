import {generate} from '../../../game/core/world.mjs'
import {distance} from '../../../game/core/routes.mjs'
import {birth,step,found,DAY,YEAR} from '../../../game/core/residents.mjs'
import {winter} from '../../../game/core/winter.mjs'
import {illuminate} from '../../../game/core/parallel.mjs'
import pref from './preference.js'

export function create(seed,terrainSeed=seed){
  const map=generate(terrainSeed)
  // Only geometry comes from terrainSeed. Hold all event-addressed draws fixed.
  map.seed=seed
  const w=winter(birth(map))
  for(const p of w.residents)p.generosity=50
  return w
}

export function observe(w,history){
  for(const p of w.residents){
    if(!p.alive)continue
    let peer,nearest=p.sight+1
    for(let k=1;k<w.residents.length;k++){
      const q=w.residents[(p.id+k)%w.residents.length]
      if(!q.alive)continue
      const d=distance(p.pos,q.pos)
      if(d<nearest){nearest=d;peer=q}
    }
    history[p.id]+=pref.encode(p.miss===0,peer?.id,peer?.miss===0)
  }
}

const atMeal=w=>w.tick%(DAY/2)===0
export function experience(seed,terrainSeed){
  const world=create(seed,terrainSeed)
  const log=Array(8).fill('')
  for(let i=0;i<DAY;i++){step(world);if(atMeal(world))observe(world,log)}
  const pair={main:world,commands:[],fork:null,first:null,other:null}
  const site=found(world).find(i=>illuminate(pair,0,i))
  const wait={w:pair.other??world,tapes:log.slice()}
  const cue=site===undefined?null:{w:pair.main,tapes:log.slice()}
  for(const run of [wait,cue]){
    if(!run)continue
    while(!run.w.end && run.w.tick<18*DAY){
      step(run.w)
      if(atMeal(run.w))observe(run.w,run.tapes)
    }
  }
  return {wait,cue,site}
}

// Independent reconstruction of the G3 donation draw for the display and
// threshold sweep. All reported matched decisions also run the real G3 step.
export function draw(seed,id,to,tick){
  let v=seed ^ Math.imul(8+id,0x9e3779b1) ^ Math.imul(to+1,0x7f4a7c15) ^ Math.imul(Math.floor(tick/16)+1,0x165667b1)
  v=Math.imul(v^v>>>16,0x7feb352d)
  v=Math.imul(v^v>>>15,0x846ca68b)
  return ((v^v>>>16)>>>0)%130
}

export function fixture(w,id,to=(id+1)%8,miss=0,bonds=0){
  const clone=structuredClone(w)
  // Neutral, non-meal tick. No voluntary storage or other potential donors.
  clone.tick=4
  clone.basket=8
  for(const p of clone.residents){
    p.mode='rest';p.wait=8
    p.bag=p.id===id?2:p.id===to?0:1
    if(p.id===id){p.pos=clone.map.camp-1;p.bonds[to]=bonds}
    if(p.id===to){p.pos=clone.map.camp-2;p.miss=miss}
  }
  return clone
}

export function testGift(w,id,score){
  const copy=structuredClone(w)
  const p=copy.residents[id],given=p.given
  p.generosity=50+score
  step(copy)
  return p.given>given
}

export function naturalOpportunity(w,p){
  if(!p.alive || p.bag!==2)return
  const near=w.residents.filter(q=>q.alive && !q.bag && distance(p.pos,q.pos)<=1)
  if(near.length!==1)return
  const q=near[0]
  if(w.residents.some(r=>r.id!==p.id&&r.alive&&r.bag>=2&&distance(r.pos,q.pos)<=1))return
  return q
}

export function winterTests(w,people){
  const trials=[]
  const seen=new Set()
  while(!w.end && w.tick<YEAR){
    if(w.tick%DAY===0)seen.clear()
    for(const p of w.residents){
      const {id}=p
      if(seen.has(id))continue
      const q=naturalOpportunity(w,p)
      if(!q)continue
      seen.add(id)
      const {scores}=people[id]
      const test=state=>scores.map(v=>v===null?null:+testGift(state,id,v))
      const plain=structuredClone(w)
      plain.residents[id].bonds[q.id]=0
      trials.push({id,to:q.id,t:w.tick+1,bond:p.bonds[q.id],miss:q.miss,
        gifts:test(w),withoutBond:test(plain)})
    }
    // The original trajectory is never advanced by a test gift.
    step(w)
  }
  return trials
}

export function finish(run){
  if(!run)return null
  const {w}=run
  while(!w.end)step(w)
  return w.residents.map(p=>[p.given,p.missed,+p.alive])
}
