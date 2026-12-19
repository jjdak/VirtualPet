import test from 'node:test'
import assert from 'node:assert/strict'
import {generate} from '../core/world.mjs'
import {calendar,adjacent,RIVER,distance,passable} from '../core/routes.mjs'
import {birth,step,rank,checkFood,found,DAY,YEAR} from '../core/residents.mjs'
import {start,recipe,advance,illuminate,compare,replay,rewind} from '../core/parallel.mjs'

function quiet(){
  const w=birth(generate(20))
  w.tick=2
  for(const p of w.residents){p.mode='rest';p.wait=500}
  return w
}
test('independent residents, local observations and no remote stock oracle',()=>{
  const w=quiet(),p=w.residents[0]
  assert.equal(new Set(w.residents.map(r=>r.pos)).size,8)
  assert.deepEqual(found(w),[])
  assert(p.bonds.every(v=>v===0))
  const cell=w.map.fruit[5]
  p.pos=cell;w.stock[5]=3;w.grown=3
  step(w)
  assert.equal(p.memory[5].stock,3)
  assert.equal(w.residents[2].memory[5].stock,null)
  p.pos=w.map.camp
  const before=rank(w,p)
  w.stock[5]=0
  assert.deepEqual(rank(w,p),before)
  assert.notEqual(p.memory[5],w.residents[2].memory[5])
})
test('one-hop report preserves the true observation time and no private payoff',()=>{
  const w=quiet(),[a,b,c]=w.residents
  a.pos=w.map.camp-1;b.pos=w.map.camp;c.pos=w.map.camp+1
  Object.assign(a.memory[5],{source:a.id,seen:1,stock:2,tries:4,hits:3})
  step(w)
  assert.equal(b.memory[5].source,a.id)
  assert.equal(b.memory[5].seen,1)
  assert.equal(b.memory[5].tries,0)
  assert.equal(c.memory[5].seen,-1)
})
test('personal payoffs can reverse a ranking with all other inputs frozen',()=>{
  const w=quiet(),p=w.residents[0]
  for(const r of p.memory) Object.assign(r,{seen:1,stock:2})
  const first=rank(w,p).sort((a,b)=>b.score-a.score)[0]
  Object.assign(p.memory[first.site],{tries:6,hits:0})
  const scored=rank(w,p)
  assert.notEqual(scored.sort((a,b)=>b.score-a.score)[0].site,first.site)
  w.learn=false
  assert.equal(rank(w,p).sort((a,b)=>b.score-a.score)[0].site,first.site)
})
test('last unit contention awards once, losers learn, depletion lasts one dawn',()=>{
  const w=quiet()
  w.stock[0]=1;w.grown=1
  for(const p of w.residents){
    p.mode='pick';p.wait=1;p.site=0;p.pos=w.map.fruit[0]
    p.outings.push({tick:1,site:0,got:null})
  }
  step(w)
  assert.equal(w.stock[0],0)
  assert.equal(w.residents.filter(p=>p.picked).length,1)
  assert(w.residents.every(p=>p.memory[0].tries===1))
  w.tick=160;step(w)
  assert.equal(w.penalty,1)
  w.tick=320;step(w)
  assert.equal(w.penalty,1)
})
test('sharing is local, voluntary, conservative, and changes only the recipient bond',()=>{
  const w=quiet(),[a,b]=w.residents
  for(const p of w.residents)p.pos=w.map.fruit[5]
  a.pos=w.map.camp;a.bag=4;a.generosity=100
  b.pos=w.map.camp+1;b.bag=0;b.miss=2
  step(w)
  assert.deepEqual([a.bag,b.bag,w.shares],[3,1,1])
  assert.equal(b.bonds[a.id],1)
  assert.equal(a.bonds[b.id],0)
  checkFood(w)
})
test('four consecutive missed meals stop life, no actions after death',()=>{
  const w=quiet(),p=w.residents[0]
  p.bag=0;w.eaten=2;p.pos=w.map.fruit[5]
  for(const t of [80,160,240,320]){
    w.tick=t-1;step(w)
    assert.equal(p.alive,t!==320)
  }
  const before=structuredClone(p)
  step(w)
  assert.deepEqual(p,before)
})
test('flood evacuation uses one legal step instead of teleportation',()=>{
  const w=quiet(),p=w.residents[0]
  w.tick=7*DAY;w.water=calendar(7)
  p.pos=w.map.ford;p.mode='return';p.goal=w.map.camp
  step(w)
  assert(w.water.flood && adjacent[w.map.ford].includes(p.pos))
  assert.notEqual(w.map.tiles[p.pos],RIVER)
})
test('hint admission, expiry and duplicate rejection',()=>{
  const pair=start(20)
  assert(!illuminate(pair,0,0))
  advance(pair,160)
  assert(!illuminate(pair,-1,0))
  assert(!illuminate(pair,0,9))
  const p=pair.main.residents[0]
  p.alive=false
  assert(!illuminate(pair,0,0))
  p.alive=true
  assert(illuminate(pair,0,0))
  assert(!illuminate(pair,1,0))
  // Start an independent long rest away from the dawn reset.
  const q=start(20);advance(q,162)
  assert(illuminate(q,0,0))
  const person=q.main.residents[0]
  person.mode='rest';person.goal=null;person.wait=200
  advance(q,80)
  assert(person.hint)
  advance(q)
  assert.equal(person.glow.result,'expired')
})
test('a rejected suggestion can leave both behaviours identical',()=>{
  const pair=start(87);advance(pair,160)
  assert(illuminate(pair,0,0))
  advance(pair,160)
  assert.equal(pair.main.residents[0].glow.result,'decline')
  assert.equal(pair.first,null)
  assert.deepEqual(compare(pair,0),{different:-1,timing:-1,extra:0,harvest:0,gifts:0,meals:0})
})
test('fork removes only this input, rewind and replay preserve earlier seasons',()=>{
  const a=start(20),b=start(20)
  advance(a,160);advance(b,320)
  const before=structuredClone(a)
  assert(illuminate(a,0,0))
  advance(a,160)
  assert.deepEqual(a.other,b.main)
  assert.deepEqual(rewind(a),before)
  assert(compare(a,0).different>=0)
  assert.notEqual(a.main.residents[0].memory,a.other.residents[0].memory)
  assert.deepEqual(replay(recipe(a)),a)
  advance(a,640)
  const prev=structuredClone(a)
  assert(illuminate(a,1,0))
  advance(a,32)
  assert.deepEqual(rewind(a),prev)
  assert.deepEqual(replay(recipe(a)),a)
})
test('invalid replay is isolated, including future and duplicate commands',()=>{
  const a=start(20)
  advance(a,160);illuminate(a,0,0)
  const data=recipe(a)
  for(const patch of [{tick:1},{version:'other'},{tick:YEAR+1},{commands:[...data.commands,...data.commands]},{seed:-1}]){
    assert.throws(()=>replay({...data,...patch}))
  }
  assert.deepEqual(recipe(a),data)
})
test('full year: legal movement, no food creation, deterministic end',()=>{
  const a=start(48)
  for(let t=1;t<=YEAR;t++){
    const prior=a.main.residents.map(p=>p.pos)
    advance(a)
    for(const p of a.main.residents){
      assert(distance(prior[p.id],p.pos)<=1)
      if(p.alive)assert(passable(a.main.map,p.pos,a.main.water))
    }
    checkFood(a.main)
  }
  assert(a.main.end)
  advance(a)
  assert.deepEqual(a,replay(recipe(a)))
})
