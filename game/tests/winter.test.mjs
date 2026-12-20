import test from 'node:test'
import assert from 'node:assert/strict'
import {start,advance,illuminate,recipe,replay,rewind} from '../core/parallel.mjs'
import {step,DAY,YEAR,checkFood} from '../core/residents.mjs'
import {VERSION,checkWood,fruitBonus,dawn,see} from '../core/winter.mjs'

function quiet(){
  const w=start(13,VERSION).main
  w.tick=2
  for(const p of w.residents){
    p.mode='rest';p.wait=500;p.pos=w.map.camp
  }
  return w
}
function supply(w,count){
  for(let n=0;n<count;n++){
    w.winter.wood[n%3]--
    w.winter.stock++
    w.residents[0].job.timber++
  }
}
test('six steps, one remaining bundle, two claims and four shared slots',()=>{
  const w=quiet(),s=w.winter
  supply(w,7)
  for(const p of w.residents.slice(0,2)){
    p.mode='wood';p.goal=p.pos=w.map.wood[0];p.wait=6
  }
  for(let n=0;n<5;n++)step(w)
  assert.equal(s.wood[0],1)
  step(w)
  assert.equal(s.wood[0],0)
  assert.equal(w.residents.filter(p=>p.job.wood===1).length,1)
  const owner=w.residents.find(p=>p.job.wood)
  owner.bag=4
  assert.throws(()=>checkWood(w))
  owner.bag=2
  dawn(w)
  assert.deepEqual(s.wood,[1,3,3])
  checkWood(w)
})
test('delivery, extra bundle on the ground, simultaneous last labour and one completion',()=>{
  const w=quiet(),s=w.winter
  supply(w,7)
  for(const p of w.residents.slice(0,2)){
    p.mode='haul';p.pos=p.goal=s.site;p.job.wood=1;s.wood[2]--
  }
  step(w)
  assert.equal(s.stock,8)
  assert.equal(s.drops[s.site],1)
  w.residents.forEach(p=>{p.mode='build';p.pos=p.goal=s.site;p.wait=12})
  s.work=47;w.residents[0].job.labor=47
  step(w);step(w)
  assert.deepEqual([s.stock,s.work,s.consumed,s.capacity],[0,48,8,72])
  assert.equal(w.events.filter(e=>e.type==='built').length,1)
  checkWood(w)
})
test('hunger interrupts labour and a different person can continue',()=>{
  const w=quiet(),[a,b]=w.residents,s=w.winter
  supply(w,8)
  Object.assign(a,{mode:'build',pos:s.site,goal:s.site,wait:6})
  step(w)
  a.bag=0;w.eaten=2
  step(w)
  assert.equal(a.mode,'return')
  assert.equal(s.work,1)
  // Keep the relief worker's last ration so this step cannot become a gift.
  b.bag=1;w.eaten++
  Object.assign(b,{mode:'build',pos:s.site,goal:s.site,wait:6})
  step(w)
  assert.equal(s.work,2)
  assert.equal(b.job.labor,1)
})
test('death drops carried wood exactly once',()=>{
  const w=quiet(),a=w.residents[0],s=w.winter
  w.tick=79;a.bag=0;a.miss=3;w.eaten=2;s.wood[0]--
  a.job.wood=1;a.pos=w.map.wood[0]
  step(w);step(w)
  assert(!a.alive)
  assert.equal(a.job.wood,0)
  assert.equal(s.drops[a.pos],1)
  checkWood(w)
})
test('a full basket does not trigger repeated work lotteries while waiting',()=>{
  const w=quiet(),a=w.residents[0]
  w.basket=24;w.grown=25;a.bag=3;a.wait=0
  for(let i=0;i<20;i++)step(w)
  assert.equal(a.job.refused,1)
  assert(a.job.visits<=1)
  checkFood(w)
})
test('fruit evidence needs next-day personal sight and does not read hidden regrowth',()=>{
  const w=quiet(),a=w.residents[0],b=w.residents[1]
  a.job.trials[0]={date:1,left:true}
  w.tick=DAY+1;w.stock[0]=8
  see(w,a)
  assert.equal(fruitBonus(a),0)
  Object.assign(a.memory[0],{source:b.id,stock:4,seen:w.tick})
  see(w,a)
  assert.equal(fruitBonus(a),0)
  a.memory[0].source=a.id
  see(w,a);see(w,a)
  assert.equal(a.job.outcomes[1].n,1)
  assert.equal(fruitBonus(a),24)
  assert.equal(fruitBonus(b),0)
})
test('spare decisions, other takers and overnight saves are separate',()=>{
  const w=start(1,VERSION).main
  while(!w.end)step(w)
  const s=w.winter
  assert(s.saved>0 && s.taken>0)
  assert(w.residents.reduce((n,p)=>n+p.job.spared,0)>=s.saved+s.taken)
  assert.equal(w.residents.reduce((n,p)=>n+p.job.protected,0),s.saved)
  assert.equal(s.days.length,24)
  assert.equal(w.grown+w.penalty+w.overflow,432)
})
test('a suggestion cannot suppress the next work opportunity or shift a later work draw',()=>{
  const pair=start(8,VERSION)
  advance(pair,DAY)
  assert(illuminate(pair,0,0))
  advance(pair,YEAR-DAY)
  assert.equal(pair.first,null)
  assert.deepEqual(pair.main.winter,pair.other.winter)
})
test('G3 replay, previous-version isolation and the untreated island',()=>{
  const pair=start(13,VERSION),g2=start(13)
  advance(pair,DAY)
  const before=structuredClone(pair)
  assert(illuminate(pair,0,0))
  advance(pair,YEAR-DAY)
  const blank=start(13,VERSION);advance(blank,YEAR)
  assert.deepEqual(pair.other,blank.main)
  assert.deepEqual(rewind(pair),before)
  assert.deepEqual(replay(recipe(pair)),pair)
  assert.notEqual(recipe(pair).version,recipe(g2).version)
  assert.equal(replay(recipe(g2)).main.winter,undefined)
  assert.notEqual(pair.main.winter.built,pair.other.winter.built)
})
