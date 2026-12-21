import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DAY,YEAR,step,found} from '../../../game/core/residents.mjs'
import {illuminate} from '../../../game/core/parallel.mjs'
import {state,advance} from '../../choice_outcomes/src/trial.mjs'
import {island,policy} from '../src/island.mjs'
import {load,rebuild} from '../src/report.mjs'
import {custom} from '../src/custom.mjs'
import {parse,share,route,seeds} from '../src/strategy.mjs'
import {auditDay} from '../src/audit.mjs'

const file=name=>readFileSync(new URL('../results/v1/'+name,import.meta.url),'utf8')
const plan=rules=>parse({finish:'stop',raw:JSON.stringify({回顾:'漏餐',目标:'尝试',规则:rules})},[0,3])

test('the grammar rejects an invalid whole plan, keeps the option to do nothing and caps additive effects',()=>{
  assert(plan([]).valid)
  for(const bad of [[['余粮','分享',30],['总是','果5',20]],[['有粮','取钱',10]],
    [['总是','熟路',40]],[['挨饿','分享',10],['挨饿','分享',20]],[['空袋','分享','10']]]){
    assert(!plan(bad).valid)
    assert.deepEqual(plan(bad).rules,[])
  }
  assert(!parse({raw:'<script>',finish:'length'},[]).valid)
  const p={bag:2,miss:0},r=plan([['有粮','分享',20],['余粮','分享',30],['冬季','果0',-20]])
  assert.equal(share(r,p,1),30)
  assert.equal(share(r,{bag:0},1),0)
  assert.deepEqual(route(r,p,[{site:0},{site:3}],18*DAY),[0,0])
  assert.deepEqual(route(r,p,[{site:0},{site:3}],18*DAY+1),[-20,0])
})

test('A and B reproduce G3 and previous learner, including the cue fork. Rejected C falls back to B',async()=>{
  const fail=()=>({finish:'length',raw:''})
  for(const seed of seeds){
    const a=await island(seed,'A',fail),b=await island(seed,'B',fail),c=await island(seed,'C',fail)
    const w=state(seed).w
    while(w.tick<6*DAY)step(w)
    const pair={main:w,other:null,commands:[],fork:null,first:null}
    assert(found(w).includes(a.target)&&illuminate(pair,0,a.target))
    for(const [arm,world] of [['wait',pair.other],['cue',pair.main]]){
      while(!world.end)step(world)
      assert.deepEqual(a[arm].s.w,world)
      assert.deepEqual(c[arm].s,b[arm].s)
    }
    assert.deepEqual(b.wait.s,advance(state(seed),YEAR))
  }
})

test('the original prompts, both completions and recomputed summary match; changed inputs fail closed',async()=>{
  const raw=file('proposals.jsonl')
  const {rows,ask}=load(raw)
  assert.equal(rows.length,136)
  assert.throws(()=>ask(rows[0].key,{user:rows[0].user,system:'tamper'}))
  const {data,summary}=await rebuild(raw)
  assert.deepEqual(summary,JSON.parse(file('summary.json')))
  for(const d of data){
    for(const k of ['A','B','C','D'])assert(d.available[6].includes(d.site))
    const {wait,cue}=d.results.C
    assert.deepEqual(wait.days.slice(0,6),cue.days.slice(0,6))
    assert.deepEqual(wait.log.slice(0,8),cue.log.slice(0,8))
    assert.deepEqual(wait.checks.filter(e=>e.day<=6),cue.checks.filter(e=>e.day<=6))
    for(const arm of ['wait','cue']){
      const c=d.results.C[arm]
      for(const e of c.checks)assert(e.day>e.gate)
      assert.equal(c.log.length,24)
    }
  }
})

// Re-run full G3 ticks on all reported events, independently of the fast
// eligibility check and ranking comparison used during normal playback.
test('each reported decision survives full one-tick replay, including replacement by the previous plan',async()=>{
  const {ask}=load(file('proposals.jsonl'))
  for(const seed of seeds){
    const full=await island(seed,'C',ask,{check:auditDay})
    const plain=await island(seed,'C',ask)
    for(const arm of ['wait','cue']){
      assert.deepEqual(full[arm].s,plain[arm].s)
      const b=full[arm],s=state(seed)
      let gate=0,plans=[],old=[]
      for(let day=1;day<=24;day++){
        if(day===7&&arm==='cue'){
          const pair={main:s.w,other:null,commands:[],fork:null,first:null}
          assert(illuminate(pair,0,full.target))
        }
        if([5,11,17].includes(day)){
          gate=day-1;old=plans
          plans=b.log.filter(e=>e.gate===gate).map(e=>e.proposal)
        }
        const opts={strategy:policy(plans)}
        for(const e of b.checks.filter(e=>e.day===day)){
          advance(s,e.tick-1,opts)
          const {id}=e
          for(const [key,candidate] of [['real',plans[id]],['old',old[id]],['off',null]]){
            const w=structuredClone(s.w)
            const change=plans.slice()
            change[id]=candidate
            const brain=policy(change)
            step(w,w.residents.map(p=>s.people[p.id].score+brain.share(p,e.tick)),brain.route)
            const p=w.residents[id]
            if(e.type==='route')assert.equal(p.last.tick,e.tick)
            const actual=e.type==='route'?p.last.site:p.help?.tick===e.tick&&p.help.who===id?p.help.to:null
            assert.equal(actual,e[key])
          }
        }
        advance(s,day*DAY,opts)
      }
      assert.deepEqual(s,b.s)
    }
  }
})

test('custom reminders preserve wait, request only subsequent reviews and never disclose a future hint',async()=>{
  const raw=file('proposals.jsonl'),{ask}=load(raw)
  const {data:[base]}=await rebuild(raw)
  for(const day of [6,12,18]){
    let calls=0
    const d=await custom(base,day,base.available[day].at(-1),ask,(k,q)=>{
      calls++
      assert(+k.split('/')[2]>day)
      assert(!q.user.includes('另一边'))
      return {finish:'length',raw:''}
    })
    assert.equal(calls,day===6?16:day===12?8:0)
    for(const kind of ['A','B','C','D'])assert.equal(d.results[kind].wait.digest,base.results[kind].wait.digest)
    assert.deepEqual(d.results.C.cue.days.slice(0,day),base.results.C.wait.days.slice(0,day))
  }
  await assert.rejects(custom(base,3,999,ask,ask),RangeError)
})
