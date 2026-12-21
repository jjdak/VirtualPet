import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {memory,observe,cell,classify,learn,feedback,prediction,forecast} from '../src/evidence.mjs'
import {race} from '../src/travel.mjs'
import {compare,rebuild} from '../src/report.mjs'
import {bank,seeds,trial} from '../src/trial.mjs'
import {unpack} from '../../plan_review/src/report.mjs'
import {simulate} from '../../plan_review/src/world.mjs'
import {DAY} from '../../../game/core/residents.mjs'

const read=name=>readFileSync(new URL('../results/v1/'+name,import.meta.url),'utf8')
const raw=read('proposals.jsonl')
const {ask}=bank(unpack(raw).rows)
const trip=()=>({site:1,plan:1,base:2,use:true,result:0,cell:0,
  planInfo:{chance:.4,n:6},baseInfo:{chance:.6,n:6}})

test('only two changing direct observations support a change, with a matching outcome',()=>{
  const r=trip(),fact={seen:5,source:1,stock:1},p={id:0,memory:[null,fact]}
  observe(r,p,5)
  fact.source=0
  observe(r,p,6)
  assert.equal(r.last,undefined)
  observe(r,p,5)
  fact.stock=0
  fact.seen=6
  observe(r,p,6)
  assert.equal(classify(r),'环境变化')
  assert.equal(classify({...r,result:1}),'保留意见')
  assert.equal(classify({...r,peer:0}),'先后碰巧')
})
test('a race requires two opposite attempts at one place on the same step',()=>{
  const p={id:3,pos:23,lastVisit:{tick:5,site:1,type:'miss'}}
  const q={id:0,pos:23,lastVisit:{tick:5,site:1,type:'pick'}}
  assert.equal(race(p,[p,q],5),0)
  assert.equal(race(p,[p,q],6),undefined)
  assert.equal(race(p,[{...q,pos:24}],5),undefined)
  for(const edit of [{tick:4},{site:2},{type:'miss'}])
    assert.equal(race(p,[{...q,lastVisit:{...q.lastVisit,...edit}}],5),undefined)
})
test('sparse or ambiguous evidence teaches the context but does not score the source',()=>{
  const m=memory(),r=trip()
  r.planInfo.n=2
  learn(m,r)
  assert.equal(r.reason,'保留意见')
  assert.deepEqual(m.plan,[0,0])
  assert.deepEqual(m.old.plan,[0,1])
  assert.deepEqual(m.all,[0,1])
  assert.equal(prediction(m,{steps:12,observed:0},18*DAY).chance,.4)
  assert.equal(cell({steps:13,observed:1},18*DAY+1),7)
  assert.equal(forecast(m,r.planInfo,r.baseInfo).trust,.5)
  const miss=trip(),hit={...trip(),use:false,result:1}
  learn(m,miss);learn(m,hit)
  assert.equal(miss.reason,'可能误判')
  assert.equal(hit.reason,'可能选对')
  assert.deepEqual(m.plan,[0,1]);assert.deepEqual(m.base,[1,1])
  assert(forecast(m,miss.planInfo,miss.baseInfo).trust<.5)
  m.trips.push(miss,hit)
  const text=feedback(m)
  miss.other=1
  assert.equal(feedback(m),text)
  assert.equal(classify({...miss,other:0}),'可能误判')
})
test('prior review policy is exactly reproduced on the four old islands',async()=>{
  for(const seed of seeds.slice(0,4)){
    const prev=await simulate(seed,'C',ask,{ablate:false})
    const current=await trial(seed,'B',ask)
    for(const arm of ['wait','cue'])assert.deepEqual(current[arm],prev[arm])
  }
})
test('all forecasts precede settlement, include non-disputes and exclude unfinished or spared harvests',async()=>{
  for(const seed of seeds){
    const d=await trial(seed,'C',ask)
    for(const arm of ['wait','cue']){
      const b=d[arm]
      for(const [id,m] of b.mem.entries()){
        const outings=b.s.w.residents[id].outings
        const tally=xs=>[xs.filter(x=>x.got).length,xs.filter(x=>x.got!=null).length]
        assert.deepEqual(m.all,tally(outings))
        assert.deepEqual(m.all,m.cells.reduce(([a,b],[x,y])=>[a+x,b+y],[0,0]))
        const past={plan:[0,0],base:[0,0]}
        for(const r of m.trips){
          assert(!('other' in r))
          const [hits,n]=tally(outings.slice(0,r.index))
          assert.equal(r.pooled,(hits+2)/(n+4))
          assert.equal(r.old.p,(past.plan[0]+1)/(past.plan[1]+2))
          assert.equal(r.old.b,(past.base[0]+1)/(past.base[1]+2))
          for(const [x,estimate] of [[r.planInfo,r.p],[r.baseInfo,r.b]]){
            assert(x.hits<=x.n&&x.n<=n)
            assert.equal(estimate,(x.hits+2)/(x.n+4))
          }
          if(r.result==null){assert.equal(r.reason,undefined);continue}
          assert.equal(r.result,+outings[r.index].got)
          if(r.last)assert(r.last.t>=r.tick&&r.last.t<r.end)
          if(r.previous)assert(r.previous.t<r.last.t)
          if(!['可能选对','可能误判'].includes(r.reason))assert.equal(r.priorGap,r.nextGap)
          const pair=past[r.use?'plan':'base']
          pair[0]+=r.result;pair[1]++
        }
        assert.deepEqual(past,m.old)
      }
    }
    assert.deepEqual(d.wait.days.slice(0,12),d.cue.days.slice(0,12))
    assert.deepEqual(d.wait.log.slice(0,16),d.cue.log.slice(0,16))
  }
})
test('replay is exact, observer-only forks do not feed back and a late intervention preserves waiting',async()=>{
  const {summary,data}=await rebuild(raw)
  assert.deepEqual(summary,JSON.parse(read('summary.json')))
  const before=data[0]
  const late=await compare(before.seed,ask,{day:18,site:before.available[18].at(-1)})
  for(const k of ['A','B','C']){
    assert.equal(late.worlds[k].wait.digest,before.worlds[k].wait.digest)
    if(k!=='A')assert.deepEqual(late.worlds[k].wait.log,before.worlds[k].wait.log)
  }
  await assert.rejects(compare(3301,ask,{day:9}),RangeError)
  await assert.rejects(compare(3301,ask,{site:999}),RangeError)
  await assert.rejects(compare(9999,ask),RangeError)
})

test('ordinary races describe real, simultaneous opposite outcomes without creating extra disputes',async()=>{
  let seen=0
  for(const seed of seeds){
    const {wait}=await trial(seed,'C',ask)
    for(const m of wait.mem){
      for(const r of m.encounters){
        assert(wait.mem[r.peer].encounters.some(x=>x.site===r.site&&x.tick===r.tick&&x.result!==r.result))
        assert(!m.trips.some(x=>x.end===r.tick))
        seen++
      }
      const report=feedback(m)
      const hidden={...m,encounters:[]}
      assert.equal(feedback(hidden),report)
    }
  }
  assert.equal(seen,44)
})
