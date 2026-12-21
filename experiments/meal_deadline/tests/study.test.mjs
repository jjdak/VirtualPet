import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {trial,bank,seeds} from '../src/trial.mjs'
import {compare,rebuild} from '../src/report.mjs'
import {nextMeal} from '../src/clock.mjs'
import {unpack} from '../../plan_review/src/report.mjs'
import {trial as old} from '../../local_evidence/src/trial.mjs'
import {hash} from '../../plan_review/src/calls.mjs'

const read=name=>readFileSync(new URL('../results/v1/'+name,import.meta.url),'utf8')
const raw=read('proposals.jsonl')
const {ask}=bank(unpack(raw).rows)

test('the two reference groups match the original worlds on every prior island',async()=>{
  for(const seed of seeds.slice(0,-1)){
    for(const k of ['A','B']){
      const previous=await old(seed,k==='A'?'A':'C',ask)
      const current=await trial(seed,k,ask)
      for(const arm of ['wait','cue']){
        assert.deepEqual(current[arm].s,previous[arm].s)
        assert.deepEqual(current[arm].log,previous[arm].log)
      }
    }
  }
})
test('recount every forecast from earlier personal outcomes only, checking deadlines and forks',async()=>{
  for(const seed of seeds){
    const d=await trial(seed,'C',ask)
    assert.deepEqual(d.wait.days.slice(0,12),d.cue.days.slice(0,12))
    assert.deepEqual(d.wait.log.slice(0,16),d.cue.log.slice(0,16))
    for(const arm of ['wait','cue']){
      const b=d[arm]
      for(const [id,m] of b.mem.entries()){
        const p=b.s.w.residents[id],c=m.clock,past={pick:{},home:{}}
        assert.equal(c.meals.length,p.meals+p.missed)
        assert.equal(c.meals.filter(x=>!x).length,p.missed)
        assert.equal(c.meals.join('').includes('0000'),!p.alive)
        if(!p.alive)assert.deepEqual(c.meals.slice(-4),[0,0,0,0])
        assert.equal(c.open,null)
        assert.deepEqual(c.due,[])
        assert.equal(p.outings.length,c.trips.length)
        let prior=0
        for(const [i,r] of c.trips.entries()){
          assert(r.tick>prior)
          assert.equal(r.index,i)
          assert.equal(r.choice.site,p.outings[i].site)
          assert.equal(r.tick,p.outings[i].tick)
          assert.equal(r.deadline,nextMeal(r.tick))
          assert(r.tick<=r.closed&&r.closed<=r.deadline)
          assert.equal(typeof r.fed,'boolean')
          assert.equal(+r.fed,c.meals[r.deadline/80-1])
          assert(!('other' in r))
          if(r.home)assert(r.pick&&r.home>=r.pick&&r.home<=r.deadline)
          if(r.pick)assert(p.outings[i].got&&r.pick<=r.deadline)
          if(r.spared)assert(p.outings[i].spared)
          for(const key of ['pick','home']){
            for(const x of [r.choice,r.prior]){
              const v=x[key]
              const [hits,n]=past[key][v.key]??[0,0]
              assert.equal(v.n,n)
              assert.equal(v.hits,hits)
              const cost=key==='home'?x.cost:x.cost-x.back
              const feasible=cost<=r.deadline-r.tick+1
              assert.equal(v.prob,feasible?(hits+2)/(n+4):0)
              if(x===r.choice&&!feasible)assert.equal(r[key],undefined)
            }
            if(!r.spared){
              const pair=past[key][r.choice[key].key]??=[0,0]
              pair[0]+=Number(r[key]!=null)
              pair[1]++
            }
          }
          prior=r.closed
        }
        for(const k of ['pick','home'])assert.deepEqual(past[k],c[k])
      }
    }
  }
})
test('replay changes only one decision, never the waiting state or model history',async()=>{
  const a=await compare(3301,ask)
  const b=await compare(3301,ask,{day:18,site:a.available[18].at(-1)})
  for(const k of ['A','B','C']){
    assert.deepEqual(a.worlds[k].wait,b.worlds[k].wait)
    const w=await trial(3301,k,ask)
    assert.equal(hash(w.wait.s),a.worlds[k].wait.digest)
  }
  const rows=a.worlds.C.wait.people.flat()
  assert(rows.some(r=>r.fed&&r.other&&!r.other.fed))
  assert(rows.some(r=>!r.fed&&r.other?.fed))
  assert(rows.some(r=>r.home===r.deadline))
  for(const r of rows)assert.equal(!!r.other,r.choice.site!==r.prior.site)
  await assert.rejects(compare(3301,ask,{day:7}),RangeError)
  await assert.rejects(compare(3301,ask,{site:100}),RangeError)
  await assert.rejects(compare(0,ask),RangeError)
})
test('the six islands, all switches and 40 independent no-model controls rebuild exactly',async()=>{
  const {summary}=await rebuild(raw)
  assert.deepEqual(summary,JSON.parse(read('summary.json')))
  for(const k of ['wait','cue']){
    const s=summary[k].local
    assert.equal(s.switches,s.audited)
    assert.equal(s.meal.gain+s.meal.loss+s.meal.tie,s.switches)
    assert.equal(summary[k].previous.switches,0)
  }
})
