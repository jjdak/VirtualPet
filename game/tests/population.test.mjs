import test from 'node:test'
import assert from 'node:assert/strict'
import {YEAR,DAY,roll} from '../core/residents.mjs'
import {advance,create,illuminate,recipe,replay,rewind} from '../core/generations/timeline.mjs'
import {horizon,related,meetings,SEASON} from '../core/generations/population.mjs'
import {setup} from './g4/population.mjs'

test('age windows can open for children, but close before the 48th birthday and never skip care or the seasonal draw',()=>{
  const w=create(3).main,[a,b]=w.residents
  const possible=()=>horizon(w,[a,b]).possible
  a.born=-30*YEAR
  b.born=0
  assert.equal(possible(),0)
  a.born+=8
  assert.equal(possible(),1)
  w.tick=18*YEAR-8
  assert.equal(possible(),1)
  a.lastChild=w.tick-YEAR
  assert.equal(possible(),0)
  a.lastChild=0
  w.tick+=8
  assert.equal(possible(),0)
  a.born+=SEASON-8
  w.life.pairs['0/1']=7
  assert.equal(possible(),1) // last check of a season, next check is a fresh draw
  w.tick+=8
  assert.equal(possible(),0)
})
test('extra ancestry check is symmetric and preserves original exclusions',()=>{
  const w=create(4).main
  for(const parents of [[0,1],[0,2],[8,3],[9,4],[10,5],[11,6]])w.residents.push({parents,id:w.residents.length})
  const kin=(a,b)=>related(w,w.residents[a],w.residents[b])
  assert(kin(10,11)&&kin(8,12)&&!kin(12,13))
  w.life.kinDepth=3
  assert(kin(12,13)&&kin(13,12)&&kin(0,12)&&!kin(0,6))
})
test('contacts count once per season, separate unmet needs and same-step competition',()=>{
  const w=create(4).main,group=w.residents.slice(0,3),r=w.life.record
  for(const p of group)p.pos=w.map.camp+2
  w.tick=8
  group[0].miss=1
  meetings(w,group)
  assert.deepEqual([r.age,r.kin,r.fed,r.reserve],[3,3,1,0])
  group[0].miss=0
  w.tick+=8;w.basket=8
  meetings(w,group)
  assert.deepEqual([r.age,r.fed,r.reserve,r.met],[3,3,3,0])
  w.life.radius=3
  while(roll(w.map.seed,87,1,0)%100>=12)w.map.seed++
  const welcome=(w,a,b)=>{w.basket--;a.lastChild=b.lastChild=w.tick}
  w.tick+=8
  meetings(w,group,welcome)
  assert.deepEqual([r.met,r.draw],[3,1])
  w.tick+=8
  meetings(w,group,welcome)
  assert.equal(r.draw,1)
  w.tick=SEASON+8
  meetings(w,group,welcome)
  assert.deepEqual([r.age,r.rest],[6,3])
})
test('founder compression preserves total age, map and identities',()=>{
  const a=setup(7,'base').main,b=setup(7,'cohort').main
  const ages=w=>w.residents.map(p=>p.age)
  const sum=w=>ages(w).reduce((s,x)=>s+x)
  assert.equal(sum(a),sum(b))
  assert(Math.max(...ages(b))-Math.min(...ages(b))<=1)
  assert.deepEqual(a.map,b.map)
  assert.deepEqual(a.residents.map(p=>p.uid),b.residents.map(p=>p.uid))
})
test('extra infant meals cost real food, do not alter older meal schedules',()=>{
  const run=arm=>advance(setup(14,arm),DAY+80).main
  const a=run('base'),b=run('twoMeals')
  assert(a.life.record.infantMeals>0)
  assert(b.life.record.infantMeals+b.life.record.infantMisses>a.life.record.infantMeals+a.life.record.infantMisses)
  assert.equal(a.residents[0].meals+a.residents[0].missed,b.residents[0].meals+b.residents[0].missed)
  assert.equal(b.eaten,b.residents.reduce((n,p)=>n+p.meals,0))
})
test('one cue leaves the waiting census untouched, replay preserves both ledgers and rewind discards the fork',()=>{
  const pair=advance(create(14),DAY),start=structuredClone(pair)
  assert(illuminate(pair,0,0))
  advance(pair,3*YEAR)
  assert.deepEqual(pair.other.life,advance(create(14),DAY+3*YEAR).main.life)
  assert.notDeepEqual(pair.main.life.years,pair.other.life.years)
  assert.deepEqual(replay(recipe(pair)),pair)
  assert.deepEqual(rewind(pair),start)
})
test('14: only one non-kin overlap remains and its care interval runs beyond the older adult window',()=>{
  const pair=advance(create(14),187232),w=pair.main
  assert.equal(w.life.horizon.possible,1)
  assert(!w.life.closed)
  advance(pair,8)
  const c=w.life.closed
  assert.deepEqual([c.tick,c.basket,c.count,c.overlap,c.unrelated,c.rested],[187240,71,8,22,1,0])
  const [a,b]=w.residents.at(-1).parents.map(id=>w.residents[id])
  assert(!related(w,a,b))
  assert(Math.min(a.born,b.born)+48*YEAR<c.tick+2*YEAR)
  advance(pair,100*YEAR)
  assert.equal(w.tick,446440)
  assert.equal(w.basket,72)
  assert.equal(w.life.lastBirth.tick,c.tick)
})
