import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {step} from '../../../game/core/residents.mjs'
import {distance} from '../../../game/core/routes.mjs'
import pref from '../src/preference.js'
import {create,experience,fixture,draw,testGift,observe,naturalOpportunity} from '../src/world.mjs'
import {sample,summarize,compact} from '../src/study.mjs'
import {intervene} from '../src/intervene.mjs'

const read=file=>readFileSync(new URL('../results/v1/'+file,import.meta.url),'utf8')

// Reference implementation: compare each unlike peer outcome in the stratum.
function direct(tape,day){
  let w=0,d=0
  for(const row of pref.groups(tape,day)){
    if(!row.length)continue
    for(const [peer,a] of row)for(const [other,b] of row)if(peer && !other){
      w+=1/row.length
      d+=(a-b)/row.length
    }
  }
  const n=50*d/(4+w)
  return Math.sign(n)*Math.round(Math.abs(n)+1e-10)||0
}

test('same roster and event seed survive geography changes',()=>{
  const a=create(1707),b=create(1707,1807)
  assert.notDeepEqual(a.map.tiles,b.map.tiles)
  assert.equal(a.map.seed,b.map.seed)
  const normalized=w=>w.residents.map(p=>({...p,pos:p.pos-w.map.camp}))
  assert.deepEqual(normalized(a),normalized(b))
  assert(a.residents.every(p=>p.generosity===50))
})

test('nearest visible peer only, no missing-peer imputation or lookahead',()=>{
  const w=create(1723),p=w.residents[0],logs=Array(8).fill('')
  for(const q of w.residents.slice(1))q.pos=p.pos+10
  observe(w,logs)
  assert.equal(pref.decode(logs[0]).peer,-1)
  w.residents[1].pos=p.pos+3
  w.residents[2].pos=p.pos+1
  w.residents[2].miss=1
  observe(w,logs)
  assert.deepEqual(pref.decode(logs[0][1]),{peer:2,self:1,other:0})
  assert.equal(pref.learn(logs[0]).seen,0)
  observe(w,logs)
  assert.equal(pref.learn(logs[0]).seen,1)
  assert.equal(pref.learn(logs[0],18,2).seen,0)
  const life=experience(1707,1807).wait.tapes[0]
  assert.deepEqual(pref.learn(life,12),pref.learn(life.slice(0,24),12))
  assert.equal(pref.learn(life,18,-1,true).score,pref.learn(life.slice(24),6).score)
})

test('no direction with one-sided history, and reversing paired outcomes reverses the sign',()=>{
  assert.equal(pref.estimate([[[1,0],[1,1]]]).score,0)
  assert.equal(pref.estimate([[[1,1]],[[0,0]]]).score,0)
  const positive=pref.estimate([[[1,1],[0,0]]]).score
  assert(positive>0)
  assert.equal(pref.estimate([[[1,0],[0,1]]]).score,-positive)
})

test('full G3 step agrees with the display for varied pressure, recipient and relationship',()=>{
  for(const seed of [1707,1716,1753,1791,2089]){
    const w=create(seed)
    for(let id=0;id<8;id++)for(const k of [1,2])for(const miss of [0,1,2,3])for(const bond of [0,1,3]){
      const to=(id+k)%8, fixed=fixture(w,id,to,miss,bond)
      const number=draw(seed,id,to,5)
      for(const value of [-12,0,8]){
        assert.equal(testGift(fixed,id,value),number<=pref.threshold(value,miss,bond))
      }
    }
  }
})

test('optional cue changes no prior memory, and the untouched arm is identical',()=>{
  const actual=experience(1707,1807)
  const primary=intervene(1707,1,1)
  assert.deepEqual(primary.hint.mem,actual.cue.tapes)
  for(const day of [1,6,12]){
    const test=intervene(1707,1,day,2)
    assert.deepEqual(test.wait.mem,actual.wait.tapes)
    for(let id=0;id<8;id++)assert.equal(test.hint.mem[id].slice(0,2*day),test.wait.mem[id].slice(0,2*day))
  }
  assert.throws(()=>intervene(1707,1,1,5),RangeError)
  assert.throws(()=>intervene(900,0,1),RangeError)
})

test('rare natural decision has an actual nearby recipient, a common state and no competing donor',()=>{
  const {wait:{w}}=experience(2089,2089)
  while(w.tick<2900)step(w)
  const p=w.residents[2],q=naturalOpportunity(w,p)
  assert.equal(q.id,4)
  assert.equal(p.bag,2)
  assert.equal(q.bag,0)
  assert(distance(p.pos,q.pos)<=1)
  const original=structuredClone(w)
  assert(testGift(w,p.id,0))
  assert(!testGift(w,p.id,-5))
  assert.deepEqual(w,original)
})

test('100 frozen pairs, score reconstruction, role swap, zero control, summary and archive',()=>{
  const rows=Array.from({length:100},(_,i)=>sample(i+1701))
  assert.deepEqual(summarize(rows),JSON.parse(read('summary.json')))
  assert.equal('const worlds=[\n'+compact(rows).map(r=>JSON.stringify(r)).join(',\n')+'\n]\n',read('islands.js'))
  for(const {people} of rows)for(const p of people){
    assert.equal(p.options.zero[0],p.options.zero[1])
    for(let i=0;i<3;i++){
      const day=(i+1)*6
      const values=p.tapes.map(t=>t.length<2*day?null:direct(t,day))
      assert.deepEqual(p.points[i].scores,values)
      const swapped=values.slice(0,2).reverse().map(v=>v===null?null:Number(p.roll<=50+v))
      assert.deepEqual(swapped,p.points[i].gifts.slice(0,2).reverse())
    }
  }
})

test('removing one recorded transition, then restoring it, changes the 1707 decision without changing the tape',async()=>{
  const {default:influence}=await import('../src/influence.js')
  const tape=experience(1707,1807).wait.tapes[0]
  const {strongest,full}=influence(pref,tape,18)
  assert.deepEqual([strongest.i,strongest.peer,full.score],[17,1,-5])
  const removed=influence(pref,tape,18,-1,strongest.i)
  assert.equal(removed.selected.score,-3)
  assert.deepEqual(influence(pref,tape,18).selected,full)
  assert.equal(removed.selected.seen+1,full.seen)
  assert.deepEqual(influence(pref,tape,6,-1,strongest.i).selected,pref.learn(tape,6))
})

test('fixed late-life scores cannot change the unmodified G3 winter trajectory',async()=>{
  const {winterTests,finish}=await import('../src/world.mjs')
  const {wait}=experience(2089,2089),baseline=structuredClone(wait)
  const trials=winterTests(wait.w,Array.from({length:8},()=>({scores:[30,-30,0,5,0]})))
  assert(trials.length>0)
  finish(baseline)
  assert.deepEqual(wait,baseline)
})
