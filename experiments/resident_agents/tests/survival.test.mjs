import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {features,createPolicy,probability,probe,settle,horizon,discount,rate} from '../survival/policy.mjs'
import {start,advance,save,restore,year,holdings} from '../survival/world.mjs'
import {run,study} from '../survival/study.mjs'
import {begin,advance as prior} from '../online/world.mjs'
import {playRound} from '../../eight_intentions/world.mjs'
import {checkFood} from '../../../game/core/residents.mjs'

test('a missed meal reaches only actual choices in the personal window, in either direction',()=>{
  const x=features({slot:0,season:2,stock:12,bag:2,miss:0})
  const offer={x,p:.5,yes:true}
  const a=createPolicy(),b=createPolicy(),control=createPolicy()
  assert.deepEqual(probe(a),Array(4).fill(.5))
  settle(a,0,offer,0)
  settle(b,0,{...offer,yes:false},0)
  settle(control,0,offer,0,1)
  assert.equal(probability(a,x),.5)
  settle(a,horizon-1,null,-1)
  assert.equal(probability(b,x),.5)
  settle(b,horizon-1,null,-1)
  settle(control,1,null,-1,1)
  assert.equal(a.weights[0],-rate*.5*discount**(horizon-1))
  assert.equal(b.weights[0],-a.weights[0])
  assert.deepEqual(control,createPolicy())
  const prev=[...a.weights]
  settle(a,horizon,null,-4)
  assert.deepEqual(a.weights,prev)
  assert.equal(a.trace.length,0)
  settle(control,2,offer,-4,1)
  assert.equal(control.weights[0],-rate*2)
})

test('voluntary fasting consumes neither private nor public stock, four misses are terminal',()=>{
  const s=start(2301),w=s.sim.w
  for(let t=0;t<4;t++){
    const orders=w.residents.map((p,i)=>i===1&&!t?'留营|存|休':'留营|无|休')
    const row=playRound(w,orders,0,p=>p.id===0)
    assert.equal(row[0].food,2)
    assert.equal(row[0].miss,t+1)
    assert.equal(row[0].alive,t<3)
    assert.equal(w.residents[0].job.draws,0)
    if(!t)assert.equal(w.basket,1)
    checkFood(w)
  }
  assert.equal(holdings(s).lost,2)
  assert.equal(advance(s)?.residents[0]??null,null)
})

test('always deposit exactly reproduces A2.2 including route intervention',()=>{
  const a=start(2301,'always'),b=begin('network',2301)
  for(let t=0;t<year;t++){
    advance(a,{reminder:{kind:'route',t:4}})
    prior(b,{light:true})
  }
  assert.deepEqual(a.sim,b)
})

test('save, resume and freeze across deaths and many winters keep complete histories',()=>{
  for(const mode of ['ration','delayed']){
    const a=start(2301,mode)
    for(let i=0;i<12;i++)advance(a)
    assert(a.people.some(p=>p.store.trace.length))
    const data=save(a),b=restore(data),invalid=JSON.parse(data)
    invalid.people[0].store.trace=[{t:12,gradient:Array(9).fill(0)}]
    assert.throws(()=>restore(JSON.stringify(invalid)),/存档/)
    for(let t=12;t<year*10;t++){
      assert.deepEqual(advance(a),advance(b))
      if(t===year-1){
        const f=restore(save(a))
        const weights=f.people.map(p=>[...p.store.weights])
        run(f,1,{freeze:true})
        assert.deepEqual(f.people.map(p=>p.store.weights),weights)
        assert.equal(save(restore(save(f))),save(f))
      }
    }
    assert.equal(save(a),save(b))
    assert.equal(save(restore(save(b))),save(b))
  }
})

test('cue is local, optional and transient, same pre-cue world can be replayed',()=>{
  const a=start(2301)
  const copy=restore(save(a))
  const r=advance(copy,{reminder:{t:0,kind:'store'}})
  assert.equal(r.residents[0].requested,false)
  assert(r.residents[0].p>.73)
  assert.equal(advance(copy).residents[0].p,.5)
  for(let i=0;i<22;i++)advance(a)
  const b=restore(save(a)),reminder={t:22,kind:'store'}
  const wait=advance(a),cue=advance(b,{reminder})
  assert.equal(wait.residents[0].requested,false)
  assert(cue.residents[0].paid)
  for(let i=1;i<8;i++)for(const key of ['p','requested','site'])assert.equal(cue.residents[i][key],wait.residents[i][key])
  assert.equal(advance(b,{reminder}).residents[0].p,null)
})

test('all paired island and warehouse results reproduce from scratch',()=>{
  const ref=JSON.parse(readFileSync(new URL('../../../docs/game/a23/study.json',import.meta.url)))
  assert.deepEqual(study(),ref)
})
