import assert from 'node:assert/strict'
import {state} from '../../choice_outcomes/src/trial.mjs'
import {YEAR} from '../../../game/core/residents.mjs'
import {ordered,notebook,runClock} from './clock.mjs'
import {plain,outcome,total} from './control.mjs'

const worlds={base:[],learn:[],ordered:[]}
const loss={pick:0,home:0,correctedPick:0,correctedHome:0}
let count=0,conflicts=0
for(let seed=3801;seed<=3840;seed++){
  const s=state(seed)
  const b={s,plans:[],gate:0,mem:s.people.map(notebook)}
  runClock(b,YEAR)
  worlds.base.push(outcome(plain(seed,'base').w))
  worlds.learn.push(outcome(s.w))
  worlds.ordered.push(outcome(plain(seed,'ordered').w))
  for(const m of b.mem){
    for(const r of m.clock.trips){
      if(r.spared)continue
      count++
      const old=r.choice,fixed=ordered(old)
      conflicts+=Number(old.home.prob>old.pick.prob)
      assert(fixed.home.prob<=fixed.pick.prob)
      const err=(x,k)=>(x[k].prob-Number(r[k]!=null))**2
      loss.pick+=err(old,'pick')
      loss.home+=err(old,'home')
      loss.correctedPick+=err(fixed,'pick')
      loss.correctedHome+=err(fixed,'home')
    }
  }
}
const totals=Object.fromEntries(Object.entries(worlds).map(([k,v])=>[k,total(v)]))
const delta=worlds.ordered.map((r,i)=>r.alive-worlds.learn[i].alive)
const brier=Object.fromEntries(Object.entries(loss).map(([k,n])=>[k,n/count]))
console.log(JSON.stringify({count,conflicts,brier,totals,more:delta.filter(x=>x>0).length,
  fewer:delta.filter(x=>x<0).length,tied:delta.filter(x=>!x).length},null,2))
