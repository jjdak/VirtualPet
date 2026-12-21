import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {memory,settle,forecast,feedback} from '../src/learning.mjs'
import {compare,rebuild,unpack} from '../src/report.mjs'
import {cache,hash} from '../src/calls.mjs'
import {simulate,seeds} from '../src/world.mjs'
import {state,advance} from '../../choice_outcomes/src/trial.mjs'
import {island} from '../../hybrid_strategies/src/island.mjs'
import {YEAR} from '../../../game/core/residents.mjs'

const read=name=>readFileSync(new URL('../results/v1/'+name,import.meta.url),'utf8')
const raw=read('proposals.jsonl')
const {rows}=unpack(raw)
const {ask}=cache(rows)

test('learning waits for the outcome, sees only the chosen route and ignores missing evidence',()=>{
  const m=memory()
  const p={alive:true,mode:'go',outings:[{got:null}]}
  const start=forecast(m)
  assert.equal(start.trust,.5)
  m.pending={index:0,use:true}
  settle(m,p,1)
  assert.deepEqual(forecast(m),start)
  p.outings[0].spared=true
  settle(m,p,2)
  assert.deepEqual(forecast(m),start)
  assert.equal(m.pending,null)
  p.outings[0]={got:false}
  m.pending={index:0,use:true}
  settle(m,p,3)
  assert.deepEqual(m.plan,[0,1])
  assert.deepEqual(m.base,[0,0])
  assert(forecast(m).trust<.5)
  const memo=feedback(m)
  m.trips.push({other:1})
  assert.equal(feedback(m),memo)
  assert.equal(forecast({plan:[0,1],base:[0,1]}).trust,.5)
  const reversed=forecast({base:m.plan,plan:m.base})
  assert(Math.abs(forecast(m).trust+reversed.trust-1)<1e-9)
})

test('both reference arms match the earlier implementations, including original model responses',async()=>{
  for(const seed of seeds){
    const a=await simulate(seed,'A',ask)
    assert.deepEqual(a.wait.s,advance(state(seed),YEAR))
    const b=await simulate(seed,'B',ask)
    const old=await island(seed,'C',ask,{day:12})
    for(const arm of ['wait','cue'])assert.deepEqual(b[arm].s,old[arm].s)
  }
})

test('every recorded guess uses only prior completed trips and an actual G3 destination',async()=>{
  for(const seed of seeds){
    const run=await simulate(seed,'C',ask)
    for(const [arm,b] of [['wait',run.wait],['cue',run.cue]]){
      for(const [id,m] of b.mem.entries()){
        const person=b.s.w.residents[id]
        const counters={plan:[0,0],base:[0,0]}
        for(const r of m.trips){
          const a=person.outings[r.index]
          assert.equal(a.tick,r.tick)
          assert.equal(a.site,r.use?r.plan:r.base)
          assert.equal(r.use,r.draw<r.trust)
          assert.notEqual(r.plan,r.base)
          assert(!('other' in r))
          const p=(counters.plan[0]+1)/(counters.plan[1]+2)
          const q=(counters.base[0]+1)/(counters.base[1]+2)
          assert.equal(r.p,p)
          assert.equal(r.b,q)
          assert.equal(r.trust,Math.max(.1,Math.min(.9,.5+(p-q))))
          if(r.result==null){assert.equal(a.got,null);continue}
          assert.equal(r.result,+a.got)
          assert(r.end>=r.tick)
          const pair=counters[r.use?'plan':'base']
          pair[0]+=r.result;pair[1]++
          assert.equal(r.after,forecast(counters).trust)
        }
        assert.deepEqual(m.plan,counters.plan)
        assert.deepEqual(m.base,counters.base)
        for(const e of b.log.filter(e=>e.id===id&&e.d>4)){
          const before=memory()
          for(const r of m.trips.filter(r=>r.result!=null&&r.end<=e.d*160)){
            const pair=before[r.use?'plan':'base']
            pair[0]+=r.result;pair[1]++
          }
          assert.equal(e.report,feedback(before),arm)
        }
      }
    }
    assert.deepEqual(run.wait.days.slice(0,12),run.cue.days.slice(0,12))
    assert.deepEqual(run.wait.log.slice(0,16),run.cue.log.slice(0,16))
  }
})

test('the observer fork cannot affect memories, actions, or later prompts',async()=>{
  const plain=await simulate(3301,'C',ask)
  const archived=await compare(3301,ask)
  const w=archived.worlds.C.wait
  assert.equal(hash(plain.wait.s),w.digest)
  assert.deepEqual(plain.wait.log,w.log)
  const r=w.people[7].trips[1]
  assert.deepEqual([r.tick,r.use,r.result,r.other],[1295,false,1,0])
  assert(r.draw<.5&&r.draw>=r.trust)
  assert.equal(w.people[3].trips[1].other,0)
  assert.equal(w.people[3].trips[1].result,0)
})
test('custom cue at a different dusk never writes back or uses a mismatched proposal',async()=>{
  const baseline=await compare(3301,ask)
  const newly=[]
  const custom=cache(rows,({key})=>{newly.push(key);return {finish:'length',raw:''}})
  for(const day of [6,12,18]){
    const r=await compare(3301,custom.ask,{day,site:baseline.available[day].at(-1),ablate:false})
    for(const k of ['A','B','C'])assert.equal(r.worlds[k].wait.digest,baseline.worlds[k].wait.digest)
    assert.deepEqual(r.worlds.C.wait.days.slice(0,day),r.worlds.C.cue.days.slice(0,day))
  }
  assert(newly.every(key=>key.includes('/cue/')))
  await assert.rejects(ask('edited',{user:'edited'}))
  await assert.rejects(compare(3301,ask,{day:8}))
  await assert.rejects(compare(3301,ask,{site:9}))
})
test('four islands, local trip comparisons and last-review ablation reproduce exactly',async()=>{
  const {summary}=await rebuild(raw)
  assert.deepEqual(summary,JSON.parse(read('summary.json')))
  const m=summary.wait.metrics
  assert.equal(m.actual-m.coin,m.gained-m.lost)
  assert.equal(m.disputes,m.incomplete+m.brier.n)
})
