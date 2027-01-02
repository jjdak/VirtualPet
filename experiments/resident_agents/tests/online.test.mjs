import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {create,learn,choose,predict,kinds} from '../online/policy.mjs'
import {advance,begin,run,restore,save,year} from '../online/world.mjs'
import {metrics,study} from '../online/study.mjs'
import {play,playRound,start} from '../../eight_intentions/world.mjs'
import {calendar,passable} from '../../../game/core/routes.mjs'
import {route,checkFood} from '../../../game/core/residents.mjs'

test('an individual network learns both directions and only trains the selected head',()=>{
  const m=create('network',2201,0),other=create('network',2201,1),copy=structuredClone(m)
  assert.equal(m.input.length+m.hiddenBias.length+m.output.length+m.bias.length,78)
  const p=predict(m,0)[1]
  assert.notDeepEqual(m.input,other.input)
  learn(m,0,1,true)
  assert(predict(m,0)[1]>p)
  assert.notDeepEqual(m.input,copy.input)
  assert.deepEqual(m.input.slice(8),copy.input.slice(8))
  assert.deepEqual(m.output.slice(0,8),copy.output.slice(0,8))
  assert.deepEqual(m.output.slice(16),copy.output.slice(16))
  const up=predict(m,0)[1]
  learn(m,0,1,false)
  assert(predict(m,0)[1]<up)
  assert.deepEqual(other,create('network',2201,1))
  assert.throws(()=>learn(m,0,6,false))
  assert.throws(()=>choose(m,1,1,6))
})

test('Thompson evidence belongs to a single time and place, and querying never trains',()=>{
  const model=create('thompson',10,7)
  const copy=structuredClone(model)
  assert.deepEqual(choose(model,15,3),choose(copy,15,3))
  choose(model,15,3,5)
  assert.deepEqual(model,copy)
  learn(model,1,4,true)
  assert.equal(predict(model,1)[4],2/3)
  assert.deepEqual(predict(model,0),Array(6).fill(.5))
  assert.equal(predict(model,1)[5],.5)
  assert.equal(model.updates,1)
})

test('earlier histories are private and no details of future fruit enter choices',()=>{
  const world=start()
  play(world,Array.from({length:8},(_,i)=>i===0?'果|无|采2':'待|无|休'))
  const s=begin('network',3,world),q=structuredClone(s)
  assert.deepEqual(s.models.map(m=>m.updates),[1,0,0,0,0,0,0,0])
  q.w.stock.reverse()
  const a=advance(s),b=advance(q)
  assert.deepEqual(a.map(e=>[e.site,e.p]),b.map(e=>[e.site,e.p]))
  assert.deepEqual(world.residents.map(p=>p.diary.length),Array(8).fill(1))
})

test('a single cue is private to Xiaolan on the fifth meal; no evidence is borrowed',()=>{
  for(const k of kinds){
    const s=begin(k,2202),q=structuredClone(s)
    assert.deepEqual(run(s,4),run(q,4,{light:true}))
    const a=advance(s),b=advance(q,{light:true})
    assert.deepEqual(a.map(e=>e.p),b.map(e=>e.p))
    assert.deepEqual(a.slice(1).map(e=>e.site),b.slice(1).map(e=>e.site))
    for(const s of [begin(k,2204),begin(k,2205)]){
      run(s,5)
      assert.deepEqual(advance(structuredClone(s)),advance(s,{light:true}))
    }
  }
})

test('JSON save and resume, frozen copies, mortality, and invalid archives',()=>{
  for(const k of kinds){
    const s=begin(k,2201)
    run(s,year)
    const text=save(s),q=restore(text),f=restore(text)
    const before=structuredClone(f.models)
    const a=run(q,year,{late:true}),b=run(f,year,{late:true,frozen:true})
    assert.deepEqual(a[0],b[0])
    assert.deepEqual(before,f.models)
    assert.deepEqual(run(s,year,{late:true}),a)
    for(const [i,m] of q.models.entries())if(k!=='random'){
      assert.equal(m.updates-before[i].updates,a.filter(row=>row[i]).length)
    }
    const bad=JSON.parse(text)
    bad.models[0].id=1
    assert.throws(()=>restore(JSON.stringify(bad)))
    if(k==='network'){
      const broken=JSON.parse(text)
      broken.models[0].input.pop()
      assert.throws(()=>restore(JSON.stringify(broken)))
      assert.equal(a[0].filter(e=>e&&!e.alive).length,5)
    }
  }
})

test('only fruit timing shifts; at both dawn and noon all meals and ledgers close',()=>{
  const orders=Array(8).fill('留营|无|休')
  const a=start(),b=start()
  playRound(a,orders)
  playRound(b,orders,80)
  assert(a.grown>0)
  assert.equal(b.grown,0)
  playRound(a,orders)
  playRound(b,orders,80)
  assert.deepEqual(a.stock,b.stock)
  assert.equal(a.eaten,b.eaten)
  assert.throws(()=>playRound(b,orders,3))
  checkFood(a);checkFood(b)
  const flood=calendar(8)
  assert(flood.flood)
  for(const cell of a.map.fruit){
    const path=route(a,a.map.camp,cell,flood)
    assert(path.length>0&&path.every(i=>passable(a.map,i,flood)))
  }
})

test('mortality is reflected in meals served even if missed meals stop',()=>{
  const r=metrics([[{alive:false,got:0,miss:true,probability:.5}],[null]])
  assert.equal(r.alive,0);assert.equal(r.missed,1);assert.equal(r.fed,0)
})

test('all 16 paired runs reproduce, including historical 4B trajectories and spring diagnosis',async()=>{
  const result=await study()
  assert.deepEqual(result,JSON.parse(readFileSync(new URL('../../../docs/game/a22/study.json',import.meta.url))))
  assert.equal(result.short.model.wait.fruit,34)
  assert.equal(result.short.model.light.missed,6)
  assert.equal(result.islands.length,16)
  for(const [i,island] of result.islands.entries())for(const k of kinds){
    const spring=result.spring[i][k]
    assert.equal(island[k].dawn.alive,spring.dawn.alive)
    for(const schedule of ['dawn','noon']){
      const m=island[k][schedule]
      assert.equal(m.fed+m.missed,m.trips)
      if(k!=='random')assert.equal(m.immediate,island[k][schedule+'Frozen'].immediate)
    }
  }
})
