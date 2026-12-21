import {test} from 'node:test'
import assert from 'node:assert/strict'
import {create,advance,light,rewind,recipe,replay,seek,urgentAt} from '../core/crossing/timeline.mjs'
import {assist} from '../core/crossing/relief.mjs'
import {related} from '../core/generations/population.mjs'
import {region} from '../core/crossing/region.mjs'
import {DAY,YEAR,checkFood,route} from '../core/residents.mjs'
import {create as single,advance as run} from '../core/generations/timeline.mjs'
import {check} from './g4/crossing.mjs'

test('two isolated camps match both original G4 runs through three winters',()=>{
  const pair=advance(create(3,'base'),3*YEAR)
  for(const w of pair.main.camps){
    const base=run(single(w.map.seed),3*YEAR).main
    assert.deepEqual(w.life.years,base.life.years)
    assert.deepEqual(w.stock,base.stock)
    assert.deepEqual(w.residents.map(p=>[p.born,p.died,p.pos]),base.residents.map(p=>[p.born,p.died,p.pos]))
  }
  check(pair.main)
})

function situation(personal){
  const w=region(3,personal?'relay':'store').camps[0]
  const [p,q]=w.residents
  w.tick=1
  p.pos=w.map.camp;p.generosity=150
  q.pos=route(w,p.pos,w.map.fruit[0])[2]
  q.bag=0;q.miss=3
  w.eaten=2
  return {w,p,q}
}
test('withdrawal, walking and handoff take separate actions and conserve food',()=>{
  const {w,p,q}=situation(false)
  w.basket=1;w.eaten--
  for(let i=0;i<3;i++){
    assist(w,[p,q]);checkFood(w)
    if(!i)assert.equal(w.basket,0)
    if(i<2)assert.equal(q.bag,0)
    w.tick++
  }
  assert.equal(q.bag,1)
  assert.equal(w.life.relief.public,1)
  assert.equal(w.life.relief.urgent,1)
  assert.equal(w.life.relief.steps,1)
})
test('empty stock can mobilize a private ration, but a lost contact never teleports a meal',()=>{
  const {w,p,q}=situation(false)
  assist(w,[p,q])
  assert(!p.errand)
  w.life.relief.personal=true
  assist(w,[p,q])
  assert(p.errand.empty)
  w.tick++
  q.pos=w.map.fruit[0]
  assist(w,[p,q])
  assert.equal(w.life.relief.failed,1)
  assert.equal(q.bag,0)
  checkFood(w)
})
test('one crossing can reopen opportunities, consumes food and keeps one active identity and family',()=>{
  const pair=advance(create(3),DAY)
  const f=seek(pair,'main','move')
  const [dst,src]=pair.main.camps
  const trip=pair.main.trips[0]
  assert.deepEqual(trip.before,[0,0])
  assert.deepEqual(trip.after,[3,0])
  assert(!dst.life.closed&&src.life.closed)
  const away=src.residents[trip.from],now=dst.residents[f.id]
  assert(away.departed&&!away.alive&&!away.died)
  assert.equal(away.identity,now.identity)
  assert.equal(away.age,now.age)
  assert.equal(away.lastChild,now.lastChild)
  assert.deepEqual(away.lineage,now.lineage)
  assert(now.memory.every(m=>m.seen===-1))
  assert(related(dst,now,src.residents[away.parents[0]]))
  const copy=structuredClone(away)
  check(pair.main)
  const aid=seek(pair,'main','aid')
  assert.equal(aid.id,dst.life.relief.recent.at(-1).to)
  assert.equal(dst.life.relief.recent.at(-1).from,now.id)
  advance(pair,2*YEAR)
  assert(dst.residents.some(c=>c.parents.includes(now.id)))
  assert.deepEqual(away,copy)
  assert.deepEqual(replay(recipe(pair)),pair)
  check(pair.main)
})
test('migration can cost the source candidates, and migrants can die',()=>{
  const r=advance(create(3),60*YEAR).main
  check(r)
  assert(r.trips.some(t=>t.before[t.side]>t.after[t.side]))
  assert(r.camps.some(w=>w.residents.some(p=>p.arrival&&p.died)))
})
test('light forks both islands, rewind and JSON restore the independent histories',()=>{
  const p=advance(create(14),DAY),before=structuredClone(p)
  assert(light(p,0,0,0))
  assert(!light(p,1,0,0))
  advance(p,3*YEAR)
  assert.deepEqual(p.other,advance(create(14),3*YEAR+DAY).main)
  assert.notDeepEqual(p.main.camps[0].residents,p.other.camps[0].residents)
  assert.deepEqual(replay(JSON.parse(JSON.stringify(recipe(p)))),p)
  assert.deepEqual(rewind(p),before)
  check(p.main);check(p.other)
  assert.throws(()=>replay({...recipe(p),commands:[{tick:DAY,side:3,id:0,site:1}]}))
  assert.throws(()=>replay({...recipe(p),mode:'unknown'}))
})

test('the meal comparison holds the clock still and removes only the delivery on the chosen branch',()=>{
  const p=advance(create(302,'relay'),DAY)
  assert(light(p,0,0,0))
  const f=seek(p,'other','aid')
  const original=structuredClone(p)
  assert.equal(p.tick,3168)
  assert.deepEqual(urgentAt(p,'other',f.side,f.id),{meal:3200,delivered:true,cancelled:false,cause:'starved',name:'江白'})
  assert.deepEqual(p,original)
})
