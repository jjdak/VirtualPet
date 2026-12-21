// Exploratory check on the 40 non-model islands, added after survival
// declined. The archived comparison is unchanged. No model calls.
import assert from 'node:assert/strict'
import {DAY} from '../../../game/core/residents.mjs'
import {state} from '../../choice_outcomes/src/trial.mjs'
import {notebook,runClock} from './clock.mjs'
import {audit} from './audit.mjs'
import {outcome,plain} from './control.mjs'
import {metrics} from './report.mjs'

const trips=[]
for(let seed=3701;seed<=3740;seed++){
  const s=state(seed)
  const b={s,plans:[],gate:0,mem:s.people.map(notebook)}
  const observer=audit(24),meals=new Map()
  for(let d=1;d<=24;d++){
    observer.beforeDay(b,d,'both')
    for(const t of [d*DAY-80,d*DAY]){
      runClock(b,t)
      meals.set(t,s.w.residents.map(p=>p.meals))
    }
  }
  assert.deepEqual(outcome(s.w),outcome(plain(seed,'learn').w))
  for(const [id,m] of b.mem.entries()){
    for(const r of m.clock.trips){
      if(r.prior.site===r.choice.site)continue
      let others
      const other=observer.replay(id,r,'wait',w=>{
        const diff=w.residents.map(p=>meals.get(r.deadline)[p.id]-p.meals)
        others=diff.reduce((s,n,i)=>i===id?s:s+n,0)
      })
      trips.push({...r,seed,id,other,others})
    }
  }
}
const stats=rows=>{
  const {switches,meal,brought,picked,shorter,gainsViaBasket,lossesViaBasket}=metrics(rows)
  return {switches,meal,brought,picked,shorter,gainsViaBasket,lossesViaBasket}
}
const changedMeals=trips.filter(r=>r.fed!==r.other.fed)
console.log(JSON.stringify({
  mealGainWithPeerNetLoss:trips.filter(r=>r.fed&&!r.other.fed&&r.others<0).length,
  all:stats(trips),empty:stats(trips.filter(r=>!r.bag)),
  hungry:stats(trips.filter(r=>r.miss)),
  uniqueAffectedMeals:new Set(changedMeals.map(r=>[r.seed,r.id,r.deadline].join('/'))).size
},null,2))
