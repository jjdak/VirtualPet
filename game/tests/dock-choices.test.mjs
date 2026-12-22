import test from 'node:test'
import assert from 'node:assert/strict'
import {visit} from '../core/crossing/visits.mjs'
import {execute,scenes} from '../../experiments/dock_choices/study.mjs'

const sample=[...scenes(601)]
test('a solo resident can stay, visit or carry food before any willingness test',()=>{
  const s=sample.find(s=>s.input.people.some(p=>p.miss!==null))
  assert(s)
  for(const [index,a] of s.input.options.entries()){
    const result=execute(s,index)
    assert.equal(result.kind,a.kind)
    if(a.kind==='deliver')assert.notEqual(s.input.people[a.index].miss,null)
  }
  assert.equal(execute(s,0).outcome,'wait')
  assert(sample.some(s=>execute(s,1).kind!==execute(s).kind))
})

test('invalid, failed and mutated replies cannot change the dock, actions or memory',()=>{
  const s=sample.at(-1)
  const reference=structuredClone(s.state)
  visit(reference)
  for(const bad of [-1,10**6,s.input.options.length,'1',true,{},null,NaN,0.5,undefined]){
    const r=structuredClone(s.state)
    visit(r,v=>{
      v.store=0
      v.people.length=0
      v.options.push({kind:'deliver',index:0})
      v.departures.length=0
      return bad
    })
    assert.deepEqual(r,reference)
  }
  const r=structuredClone(s.state)
  visit(r,()=>{throw Error('no answer')})
  assert.deepEqual(r,reference)
})

test('only personal observations are passed and simultaneous travellers keep original allocation',()=>{
  const s=sample[0]
  assert.deepEqual(Object.keys(s.input).sort(),['age','departures','food','name','options','people','store','time'])
  const r=structuredClone(s.state)
  // Two adults at the same dock, both physically eligible.
  const camp=r.camps.find(w=>w.residents.some(p=>p.alive&&p.name===s.input.name))
  const adults=camp.residents.filter(p=>p.alive&&!p.away&&p.age>=18).slice(0,2)
  assert.equal(adults.length,2)
  for(const p of adults)Object.assign(p,{pos:camp.map.camp,errand:null,hint:null,job:{wood:0},
    lastVisitAway:null,mode:'rest',arrival:0,bag:1,miss:0})
  let asked=false
  visit(r,()=>{asked=true;return 0})
  assert.equal(asked,false)
})
