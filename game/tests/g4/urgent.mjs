import {region,progress,ended} from '../../core/crossing/region.mjs'
import {compareMeal} from '../../core/crossing/meal.mjs'
import {YEAR} from '../../core/residents.mjs'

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
  return {seed,side,tick:e.tick,source:e.source,from:e.from,to:e.to,...compareMeal(r.camps[side],e)}
}
console.log(JSON.stringify(Array.from({length:16},(_,i)=>trial(301+i)),null,2))
