import test from 'node:test'
import assert from 'node:assert/strict'
import {references,relative} from '../survival/policy.mjs'
import {advance,start,save,restore,variants} from '../survival/world.mjs'

test('the baseline is personal, contextual and strictly prior to the sample',()=>{
  const a=references(),b=references()
  assert.equal(relative(a,0,0,false,-1),-1)
  assert.equal(relative(a,0,0,false,0),1)
  assert.equal(relative(a,0,0,false,-1),-.5)
  assert.equal(relative(a,1,0,false,0),0)
  assert.equal(relative(a,0,1,false,0),0)
  assert.equal(relative(a,0,0,true,0),0)
  assert.deepEqual(b,references())
})

test('a full warehouse on arrival makes both intentions equivalent in filtered groups',()=>{
  for(const variant of ['available','both']){
    const s=start(2501,'delayed',false,variant)
    let tested=0
    for(let t=0;t<96;t++){
      const snap=save(s)
      const r=advance(s)
      for(const [id,e] of r.residents.entries())if(e?.p!=null&&!e.allowed){
        const other=restore(snap)
        const b=advance(other,{flip:{t,id}})
        assert.notEqual(b.residents[id].requested,e.requested)
        assert.equal(save(other),save(s))
        tested++
      }
    }
    assert(tested>0)
  }
})

test('all four arms replay from a personal snapshot, including seasonal reference cells',()=>{
  for(const variant of variants){
    const a=start(2502,'delayed',false,variant)
    for(let t=0;t<43;t++)advance(a)
    const b=restore(save(a))
    for(let t=43;t<144;t++)assert.deepEqual(advance(a),advance(b))
    assert.equal(save(a),save(b))
    if(variant==='relative'||variant==='both'){
      for(const [i,p] of a.people.entries()){
        const r=a.sim.w.residents[i]
        assert.equal(p.reference.reduce((n,cell)=>n+cell[0],0),r.meals+r.missed)
      }
      b.people[0].reference[1]=[0,-1]
      assert.throws(()=>restore(save(b)),/基线/)
    }
  }
})

test('the default arm and original release still run identical control trajectories',()=>{
  const a=start(2503),b=start(2503,'delayed',false,'original')
  for(let t=0;t<96;t++)assert.deepEqual(advance(a),advance(b))
  assert.equal(save(a),save(b))
  assert.throws(()=>start(2501,'delayed',false,'unknown'))
})

test('the five A2.4 blocked-history counterexamples now produce identical complete states',()=>{
  for(const [seed,t,id] of [[2302,28,5],[2316,29,1],[2316,29,3],[2316,40,5],[2316,40,6]]){
    const s=start(seed,'delayed',false,'available')
    for(let j=0;j<t;j++)advance(s)
    const b=restore(save(s))
    assert.equal(advance(s).residents[id].allowed,false)
    advance(b,{flip:{t,id}})
    assert.equal(save(s),save(b))
  }
})
