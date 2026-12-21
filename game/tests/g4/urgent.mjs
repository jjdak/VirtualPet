import {strict as assert} from 'node:assert'
import {region,progress,ended} from '../../core/crossing/region.mjs'
import {assist} from '../../core/crossing/relief.mjs'
import {update} from '../../core/generations/life.mjs'
import {YEAR,DAY} from '../../core/residents.mjs'

function first(seed){
  const r=region(seed,'relay')
  while(!ended(r)&&r.tick<60*YEAR){
    progress(r)
    for(const [side,w] of r.camps.entries()){
      const e=w.life.relief.recent.find(e=>e.tick===r.tick&&e.miss===3)
      if(e)return {side,e}
    }
  }
}
function trial(seed){
  const sample=first(seed)
  if(!sample)return {seed}
  const {side,e}=sample
  const r=region(seed,'relay')
  while(r.tick<e.tick-1)progress(r)
  const a=r.camps[side],b=structuredClone(a)
  const meals=a.residents[e.to].meals
  assert.equal(b.residents[e.from].errand.to,e.to)
  b.residents[e.from].errand=null
  while(a.residents[e.to].alive&&a.residents[e.to].meals===meals){
    update(a,assist)
    assert(a.tick<e.tick+DAY)
  }
  const meal=a.tick
  while(b.tick<meal&&!b.end)update(b,assist)
  assert(a.life.relief.recent.some(v=>v.tick===e.tick&&v.from===e.from&&v.to===e.to))
  const q=a.residents[e.to],other=b.residents[e.to]
  return {seed,side,tick:e.tick,source:e.source,from:e.from,to:e.to,meal,
    delivered:q.alive,cancelled:other.alive,cause:other.cause}
}
console.log(JSON.stringify(Array.from({length:16},(_,i)=>trial(301+i)),null,2))
