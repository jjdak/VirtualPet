import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {replay,start} from '../../../game/core/parallel.mjs'
import {DAY,step} from '../../../game/core/residents.mjs'
import {VERSION} from '../../../game/core/winter.mjs'
import {config,tables,goal,rule,decideStep,run} from '../src/trial.mjs'
import {assess,runAll} from '../src/report.mjs'

const input=f=>JSON.parse(readFileSync(new URL('../results/v1/'+f,import.meta.url)))
const digest=w=>createHash('sha256').update(JSON.stringify(w)).digest('hex').slice(0,16)

test('only own repeated evidence can start, only new evidence can switch',()=>{
  assert.equal(rule('none',1,2),'none')
  assert.equal(rule('none',3,3),'keep')
  assert.equal(rule('give',0,0),'give')
  assert.equal(rule('give',0,1),'keep')
  const ask=(old,a,b,x)=>goal('C',old,a,b,{[old+':'+a+b]:x})
  assert.equal(ask('none',1,1,'keep').action,'start')
  assert.equal(ask('none',1,1,'give').rejection,'unsupported')
  assert.equal(ask('give',1,0,'keep').adopted,'none')
  assert.equal(ask('give',1,1,'keep').action,'revise')
  assert.equal(ask('give',1,0,'none').action,'drop')
  assert.equal(ask('keep',1,0,'invalid').rejection,'format')
  assert.equal(ask('keep',2,0,'keep').action,'continue')
})

test('same-day repeats and an interrupted intention never count as persistence',()=>{
  const d=(action,adopted,n)=>({action,adopted,alive:true,flips:Array.from({length:n},()=>({directed:true}))})
  const first=d('start','give',3),next=d('continue','give',1)
  assert.equal(assess({days:[first]}).persistent,false)
  assert.equal(assess({days:[first,d('drop','none',0),first]}).persistent,false)
  assert.equal(assess({days:[first,d('revise','keep',1)]}).persistent,false)
  assert.equal(assess({days:[first,next,d('revise','keep',1)]}).fullCycle,true)
  assert.equal(assess({days:[first,next,d('revise','keep',0)]}).revisionEffect,false)
})

test('no intervention preserves state, death ends intent and personality is restored',()=>{
  const w=start(1550,VERSION).main,other=structuredClone(w)
  const traits=w.residents.map(p=>p.generosity)
  for(let i=0;i<500;i++){decideStep(w,0,'none');step(other)}
  assert.deepEqual(w,other)
  for(let i=0;i<500;i++)decideStep(w,0,'give')
  assert.deepEqual(w.residents.map(p=>p.generosity),traits)
  w.residents[0].alive=false
  const record=run(w,0,[2,2],'B',{})
  assert(record.days.every(d=>d.action==='dead' && d.met===null && !d.chances))
})

test('truncation, invalid proposals and incomplete policy tables fail closed',()=>{
  const model=input('raw/4B.json')
  const sample=model.policy[0]
  sample.finish='length'
  assert.equal(tables(model)[sample.order][sample.key],'invalid')
  model.policy.pop()
  assert.throws(()=>tables(model),/incomplete/)
})

test('reproduce every world, compare A with stock G3 replay and audit the daily ledgers',()=>{
  const {rows,stats}=runAll(input('raw/4B.json'))
  assert.deepEqual(stats,input('summary.json'))
  assert.equal(rows.length,config.last-config.first+1)
  for(const row of rows){
    if(row.skip)continue
    assert(row.initial[0]&row.initial[1])
    for(const [mode,lines] of Object.entries(row.worlds)){
      const commands=mode==='wait'?[]:[{tick:row.tick,who:0,site:row.site}]
      const restore=tick=>replay({version:VERSION,seed:row.seed,tick,commands}).main
      assert.equal(digest(restore(row.tick)),lines.origin)
      assert.equal(digest(restore(row.tick+DAY*3)),lines.A.final)
      for(const name of ['A','B','C']){
        const {days,net}=lines[name]
        assert.equal(days.length,3)
        assert.equal(net.miss,days.reduce((s,d)=>s+d.missed,0))
        assert.equal(net.dead,Number(!days.at(-1).alive))
        for(const [i,d] of days.entries()){
          assert(d.flips.length<=d.chances)
          if(name==='A'||d.adopted==='none')assert.equal(d.flips.length,0)
          for(const e of d.flips){
            assert.notEqual(e.plain,e.actual)
            assert(e.tick>row.tick+i*DAY && e.tick<=row.tick+(i+1)*DAY)
            if(e.directed)assert.equal(e.actual==='retain',d.adopted==='keep')
          }
          if(i && d.action!=='dead'){
            const prior=days[i-1]
            const observed=Number(prior.missed>0)+2*Number(prior.received>0)
            assert.equal(d.input,prior.adopted+':'+prior.input.at(-1)+observed)
          }
        }
      }
    }
  }
})
