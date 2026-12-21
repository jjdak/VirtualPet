import test from 'node:test'
import assert from 'node:assert/strict'
import {assess,bonus,ordered,nextMeal,notebook,runClock,settle} from '../src/clock.mjs'
import {plain} from '../src/control.mjs'
import {state} from '../../choice_outcomes/src/trial.mjs'

const row={site:1,steps:5,observed:0}
function setup(t){
  const m=notebook(),c=m.clock,p={pos:2,skill:3,missed:0,job:{draws:0},outings:[{got:null}]}
  const r={tick:t,choice:assess(m,row,p,t,4),deadline:nextMeal(t),missed:0,index:0,draws:0}
  c.open=r;c.due.push(r)
  return {c,r,p}
}
test('step 80 is a meal after movement and harvest, including exact pickup and return boundaries',()=>{
  assert.deepEqual([1,80,81,160].map(nextMeal),[80,80,160,160])
  const {c,r,p}=setup(69)
  assert.equal(r.choice.cost,12)
  assert.equal(r.choice.home.prob,.5)
  assert.equal(setup(70).r.choice.home.prob,0)
  assert.equal(setup(73).r.choice.pick.prob,.5)
  assert.equal(setup(74).r.choice.pick.prob,0)
  p.outings[0].got=true
  settle(c,p,76,0)
  assert.deepEqual(c.home,{})
  assert.equal(r.closed,undefined)
  p.pos=0
  settle(c,p,80,0)
  assert.equal(r.pick,76)
  assert.equal(r.home,80)
  assert(r.fed)
  assert.deepEqual(c.home[r.choice.home.key],[1,1])
  assert.equal(c.open,null)
})
test('eating away from camp is distinct from returning, and a late pickup cannot rewrite the meal',()=>{
  for(const got of [true,null]){
    const {c,r,p}=setup(73)
    p.outings[0].got=got
    if(!got)p.missed++
    settle(c,p,80,0)
    p.outings[0].got=true;p.pos=0
    settle(c,p,81,0)
    assert.equal(r.fed,!!got)
    assert.equal(r.home,undefined)
    assert.deepEqual(c.pick[r.choice.pick.key],[Number(got),1])
    assert.deepEqual(c.home[r.choice.home.key],[0,1])
  }
})
test('deliberately sparing a fruit does not teach failure, receiving public food does not teach a return',()=>{
  const {c,r,p}=setup(69)
  p.outings[0].spared=true
  settle(c,p,76,0)
  p.pos=0;p.job.draws++
  settle(c,p,80,0)
  assert.deepEqual([c.home,c.pick],[{},{}])
  assert(r.spared&&r.fed&&!r.home)
  assert.equal(r.via,'公粮')
})
test('learning is personal and hunger changes the cost of missing the deadline',()=>{
  const a=notebook(),b=notebook(),p={skill:3,bag:0,miss:0}
  const x=assess(a,row,p,73,4)
  a.clock.pick[x.pick.key]=[5,5]
  assert.deepEqual(assess(b,row,p,73,4),x)
  const y=assess(a,row,p,73,4)
  assert(y.pick.prob>x.pick.prob)
  assert.equal(bonus(y,p,'fixed'),bonus(x,p,'fixed'))
  assert.equal(bonus(y,p,'off'),0)
  assert(bonus(y,p,'learn')>bonus(x,p,'learn'))
  assert(bonus(y,{...p,miss:3},'learn')>bonus(y,p,'learn'))
  assert(bonus(y,{...p,bag:1},'learn')<bonus(y,p,'learn'))
})
test('disabling time scores restores three-meal learning and clocks survive a fork with a trip in flight',()=>{
  for(const seed of [3701,3715,3740]){
    assert.deepEqual(plain(seed,'off'),plain(seed,'base'))
    const s=state(seed),b={s,plans:[],gate:0,mem:s.people.map(notebook)}
    while(s.w.tick<400&&!b.mem.some(m=>m.clock.open))runClock(b,s.w.tick+1)
    const before=s.w.tick
    const fork=structuredClone(b)
    assert(fork.mem.some(m=>m.clock.open))
    runClock(fork,480)
    assert.equal(b.s.w.tick,before)
    runClock(b,480)
    assert.deepEqual(fork,b)
  }
})
test('the supplementary projection corrects impossible order without rewriting the original estimates',()=>{
  const row={pick:{prob:.25},home:{prob:.75}}
  const fixed=ordered(row)
  assert.equal(row.pick.prob,.25)
  assert.equal(fixed.home.prob,.5)
  assert.equal(fixed.pick.prob,.5)
  assert.equal(ordered(fixed),fixed)
})
