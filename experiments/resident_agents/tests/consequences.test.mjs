import test from 'node:test'
import assert from 'node:assert/strict'
import {start,save,restore,advance,year} from '../survival/world.mjs'
import {horizon,features,probability,settle,createPolicy} from '../survival/policy.mjs'
import {compare,end,verifyFork,deltas,judgment} from '../consequences/forks.mjs'
import {score,summary,effects,direction} from '../consequences/study.mjs'

const first=()=>start(2301)
const play=(s,n)=>Array.from({length:n},()=>advance(s))

test('one changed request preserves probabilities, routes, other requests and the original save',()=>{
  const s=first()
  play(s,22)
  const snap=save(s),a=restore(snap),b=restore(snap)
  const flip={id:0,t:22}
  const left=advance(a),right=advance(b,{flip})
  verifyFork(left,right,0)
  assert.equal(left.residents[0].requested,false)
  assert(right.residents[0].paid)
  assert.equal(save(s),snap)
  assert.deepEqual(advance(s),left)
  const minimal=restore(save(b))
  assert.deepEqual(advance(b,{flip}),advance(minimal))
  assert.throws(()=>advance(first(),{flip:{t:0,id:9}}))
  assert.throws(()=>advance(first(),{flip:{t:0,id:2},reminder:{t:0,kind:'store'}}))
  const full=first()
  full.sim.w.winter.capacity=0
  assert.throws(()=>advance(full,{flip:{t:0,id:0}}),/不可反转/)
})

test('null branch reproduces all later meals and preserves shared deaths across years',()=>{
  const rows=play(first(),end),s=first()
  play(s,year)
  const {result:r}=compare(rows,restore(save(s)),year,{})
  assert.deepEqual(r.waitDeath,[48,47,47,0,0,47,0,0])
  assert.deepEqual(r.waitDeath,r.altDeath)
  assert.deepEqual(r.fed,Array(8).fill(0))
  assert.equal(r.firstFood,null)
  assert.equal(r.firstDeath,null)
  assert.equal(r.firstMove,null)
})

test('a forced action and a reminder that can be ignored are distinct interventions',()=>{
  const rows=play(first(),end)
  const direct=compare(rows,first(),0,{flip:{t:0,id:0}})
  const cue=compare(rows,first(),0,{reminder:{t:0,kind:'store'}})
  assert.equal(direct.initial.residents[0].p,.5)
  assert(direct.initial.residents[0].requested)
  assert(!cue.initial.residents[0].requested)
  assert(cue.initial.residents[0].p>.73)
  const s=first()
  play(s,22)
  const {result}=compare(rows,s,22,{flip:{t:22,id:0}})
  assert.equal(result.fed[2],433)
  assert.equal(result.fed[7],-1)
  assert.equal(result.fed.reduce((n,v)=>n+v),432)
  assert.equal(result.altDeath[2],0)
  assert.equal(result.waitDeath[2],47)
  assert.equal(result.fed[0],0)
  assert.deepEqual(result.firstDeath,[47,2])
})

test('deposit orientation is invariant to which world is the original, and notices swaps',()=>{
  const a={id:0,stored:false,executed:true,displaced:[],fed:[2,-2,0],near:[1,-1,0],
    waitDeath:[40,0,10],altDeath:[0,42,10],p:.5,after:.7,credit:-.01}
  const b={...a,stored:true,fed:[-2,2,0],near:[-1,1,0],waitDeath:a.altDeath,altDeath:a.waitDeath}
  assert.deepEqual(deltas(a),deltas(b))
  const s=summary([a,b,{...a,executed:false}])
  assert.equal(s.executed,2)
  assert.equal(s.switched,2)
  assert.equal(s.conflict,2)
  assert.equal(s.learn.correct,2)
  assert.equal(s.credit.wrong,2)
  assert.equal(s.peerLearn.wrong,2)
  assert.equal(s.blockedIdentityChanges,1)
  assert.equal(effects(a).population,0)
})

test('abstentions, terminal censoring and harmless choices are not successes',()=>{
  assert.equal(direction(1e-10),0)
  assert.equal(direction(null),null)
  assert.deepEqual(score([{self:3,update:null},{self:2,update:0},{self:-5,update:-1},
    {self:1,update:-1},{self:0,update:1}]),{different:4,unavailable:1,flat:1,correct:1,wrong:1,alwaysStore:1,alwaysKeep:1,movedOnTie:1})
})

test('direct credit matches the observed logit difference with that history entry removed',()=>{
  const x=features({season:2,slot:0,stock:5,miss:0,bag:2})
  const policy=createPolicy(),omit=createPolicy(),rows=[]
  for(let t=0;t<horizon;t++){
    const yes=t===0,miss=Number([11,23].includes(t)),p=probability(policy,x)
    const a={x,yes,p}
    rows.push({residents:[{miss,p,requested:yes}]})
    settle(policy,t,a,-miss)
    settle(omit,t,t===0?null:a,-miss)
  }
  const base={rows,checks:[[policy.weights]]}
  const {credit,after}=judgment(base,0,0,x)
  const logit=m=>m.weights.reduce((n,w,i)=>n+w*x[i],0)
  assert(Math.abs(logit(policy)-logit(omit)-credit)<1e-12)
  assert(credit<0)
  assert.equal(after,probability(policy,x))
  assert.deepEqual(judgment({rows,checks:[[null]]},0,0,x),{after:null,credit:null})
})

test('blocked requests with a later survival effect change only the initial learning trace',()=>{
  // Post hoc check of all five blocked requests with a final roster change.
  for(const [seed,t,id] of [[2302,28,5],[2316,29,1],[2316,29,3],[2316,40,5],[2316,40,6]]){
    const s=start(seed)
    play(s,t)
    const a=restore(save(s)),b=restore(save(s))
    const left=advance(a),right=advance(b,{flip:{t,id}})
    verifyFork(left,right,id)
    assert.equal(left.residents[id].paid,false)
    assert.equal(right.residents[id].paid,false)
    assert.notDeepEqual(a.people[id].store.trace,b.people[id].store.trace)
    const replay=restore(save(b))
    replay.people[id].store.trace=structuredClone(a.people[id].store.trace)
    assert.equal(save(a),save(replay))
    for(const state of [a,b,replay])play(state,end-t-1)
    assert.equal(save(a),save(replay))
    const roster=state=>state.sim.w.residents.map(p=>p.alive)
    assert.notDeepEqual(roster(a),roster(b))
  }
})
