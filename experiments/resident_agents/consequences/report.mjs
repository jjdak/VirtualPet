import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {names,places} from '../../../game/core/residents.mjs'
import {year} from '../survival/world.mjs'
import {study,effects} from './study.mjs'
import {end} from './forks.mjs'

const read=path=>readFileSync(new URL(path,import.meta.url),'utf8')
const islands=JSON.parse(readFileSync(process.argv[2]))
const results=study(islands)
assert.deepEqual(results,JSON.parse(read('../../../docs/game/a24/study.json')))
const previous=JSON.parse(read('../../../docs/game/a23/study.json')).standard.islands
const count=v=>v.filter(n=>!n).length
const sum=v=>v.reduce((n,x)=>n+x,0)
for(const [i,{cases,cues,seed}] of islands.entries()){
  const prev=previous[i],deaths=cases[0].waitDeath
  assert.equal(prev.seed,seed)
  assert.equal(count(deaths),prev.delayed.alive)
  assert.equal(sum(cases[0].waitFed),prev.delayed.fed)
  const ids=new Set()
  for(const c of cases){
    const k=c.id+'/'+c.t
    assert(!ids.has(k))
    ids.add(k)
    assert(!deaths[c.id]||deaths[c.id]>c.t)
    assert.equal(c.after===null,Boolean(deaths[c.id]&&deaths[c.id]<=c.t+24))
    const e=effects(c)
    c.verdict=c.after===null?'unavailable':!c.executed?'blocked':!e.self?'tie':!e.update?'flat':
      e.update*e.self>0?'correct':'wrong'
  }
  for(const c of [...cases,...cues]){
    assert.deepEqual(c.waitDeath,deaths)
    for(const [id,d] of c.altDeath.entries()){
      if(deaths[id]&&deaths[id]<=c.t)assert.equal(d,deaths[id])
      const meals=c.waitFed[id]+c.fed[id]
      assert(meals>=0&&meals<=Math.max(0,(d?d-1:end)-c.t))
    }
  }
  for(const kind of ['store','route']){
    const c=cues.find(v=>v.kind===kind)
    assert.equal(sum(c.fed),prev[kind].fed)
    assert.equal(count(c.altDeath)-count(deaths),prev[kind].alive)
    assert.equal(c.before.site!==c.after.site||c.before.requested!==c.after.requested,prev[kind].changed)
  }
  assert.equal(cues.length,1+cases.filter(c=>c.id===0&&c.t<year).length)
}
const payload={islands,names,places,stats:results.all}
console.log(read('view.html').replace('/*DATA*/',()=>JSON.stringify(payload).replaceAll('<','\\u003c')))
