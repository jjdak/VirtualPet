import test from 'node:test'
import assert from 'node:assert/strict'
import {DAY,YEAR,found,checkFood} from '../core/residents.mjs'
import {checkWood} from '../core/winter.mjs'
import {island,related,stage,applyLessons,SEASON} from '../core/generations/life.mjs'
import {advance,create,illuminate,recipe,replay,rewind,finished} from '../core/generations/timeline.mjs'
import {start,advance as previous} from '../core/parallel.mjs'

const fresh=()=>advance(create(14),DAY)
test('G3 still ends after one year. G4 crosses it without resetting inventory, work or memory',()=>{
  const pair=advance(create(14),YEAR)
  const w=pair.main
  assert(!w.end)
  const {winter,map,residents,life}=w
  const tries=residents[0].memory.map(x=>x.tries)
  assert.equal(life.years.length,1)
  assert.equal(w.water.season,3)
  const basket=w.basket,consumed=winter.consumed
  advance(pair)
  assert.equal(w.water.season,0)
  assert.equal(w.map,map)
  assert.equal(w.residents,residents)
  assert.equal(w.winter,winter)
  assert(winter.consumed>=consumed&&w.basket>=basket)
  assert(residents[0].memory.every((x,i)=>x.tries>=tries[i]))
  const g3=start(14)
  previous(g3,YEAR)
  assert(!g3.main.life&&g3.main.end)
  checkFood(w);checkWood(w)
})
test('birthdays between meals, a third generation and acquired lessons are reproducible',()=>{
  const pair=fresh()
  assert(illuminate(pair,0,0))
  const w=pair.main
  const baby=w.residents.find(p=>p.parents.length&&p.born%80)
  assert(baby&&!illuminate(pair,baby.id,0))
  advance(pair,baby.born+YEAR-pair.tick)
  const survivors=w.residents.filter(p=>p.parents.length&&p.alive&&p.born%80)
  for(const p of survivors)assert.equal(p.age,Math.floor((w.tick-p.born)/YEAR))
  advance(pair,30*YEAR-pair.tick)
  assert(w.residents.some(p=>p.generation>=2))
  assert(w.residents.some(p=>p.born%80&&p.parents.length&&p.age>=18))
  assert(w.residents.some(p=>p.applied>0))
  for(const p of w.residents){
    assert.equal(p.age,Math.floor(((p.died??w.tick)-p.born)/YEAR))
    assert(p.outings.length<=32)
    for(const i of p.parents)assert(related(w,p,w.residents[i]))
    for(const t of p.lessons){
      const q=w.residents[t.teacher]
      assert(q.born<p.born&&(!q.died||q.died>t.tick))
      assert(t.hits>=2&&t.tries>=4)
    }
    if(p.firstUse){
      assert(p.lessons.some(t=>t.tick<p.firstUse.tick&&t.site===p.firstUse.site&&t.teacher===p.firstUse.teacher))
    }
  }
  assert.equal(stage(4),'幼儿')
  assert.equal(stage(18),'成年')
  assert.equal(stage(55),'长者')
  assert.equal(pair.first.tick,179)
  assert.equal(w.life.years.length,30)
  assert.equal(w.winter.days.length,24)
  assert(w.life.events.length<=100)
  assert.notDeepEqual(w.life.years,pair.other.life.years)
})
test('learned preferences fade and do not invent knowledge or override unavailable destinations',()=>{
  const p={lessons:[{teacher:2,site:0,initial:1}]}
  const rows=n=>[{site:1,tries:1,score:80},{site:0,tries:n,score:70}]
  assert.deepEqual(applyLessons(p,rows(1)),{teacher:2,prior:1,site:0})
  assert.equal(applyLessons(p,rows(5)),undefined)
  assert.equal(applyLessons(p,rows(1).slice(0,1)),undefined)
})
test('split, later hints, save, replay and rewind remain independent on both sides of winter',()=>{
  const pair=fresh(),base=structuredClone(pair)
  assert(illuminate(pair,0,0))
  assert(!illuminate(pair,1,1))
  advance(pair,YEAR+20)
  advance(base,YEAR+20)
  assert.deepEqual(pair.other,base.main)
  const before=structuredClone(pair)
  const p=pair.main.residents.find(p=>p.alive&&p.age>=5)
  assert(illuminate(pair,p.id,found(pair.main)[0]))
  advance(pair,SEASON)
  const data=JSON.parse(JSON.stringify(recipe(pair)))
  assert.deepEqual(replay(data),pair)
  assert.deepEqual(rewind(pair),before)
  assert.throws(()=>replay({...data,version:'island-g3-v1'}))
  assert.throws(()=>replay({...data,commands:[...data.commands,{tick:0}]}))
  assert.throws(()=>replay({...data,commands:[{kind:'light',tick:0,id:0,site:6}]}))
})
test('empty worlds stay empty and a surviving parallel world keeps running',()=>{
  const pair=fresh()
  illuminate(pair,0,0)
  for(const p of pair.main.residents){
    p.born=-p.age*YEAR
    p.lifespan=p.age+1
    p.lastChild=pair.tick
  }
  advance(pair,YEAR-DAY)
  assert(pair.main.end&&!pair.other.end&&!finished(pair))
  const copy=structuredClone(pair.main)
  advance(pair,DAY)
  assert.deepEqual(pair.main,copy)
  assert.equal(pair.other.tick,YEAR+DAY)
  assert(pair.main.life.years.at(-1).aged>0)
  checkFood(pair.main);checkWood(pair.main)
})
test('close kin checks do not depend on seed-specific stories',()=>{
  const w=island(4)
  const a=w.residents[0],b=w.residents[1]
  assert(!related(w,a,b))
  const kid={parents:[0,1],id:8}
  assert(related(w,kid,a))
  assert(related(w,kid,{parents:[1,3],id:9}))
})
