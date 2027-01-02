import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'
import {trial,choose,menu,possible,request} from '../calibration/trial.mjs'
import {audit,analyze} from '../calibration/analysis.mjs'
import {replay} from '../calibration/run.mjs'
import {birth,sense,apply} from '../session.mjs'

const read=path=>JSON.parse(readFileSync(new URL(path,import.meta.url)))
const [first]=sense(birth())
const initial=first.v
test('available combinations respect pre-trip resources without predicting depletion',()=>{
  const v={...initial,food:0}
  assert(menu(v).every(s=>s.startsWith('无|')))
  assert(menu(v,true).includes('存|采1|高'))
  assert(!menu(v).includes('存|采1|高'))
  assert(menu(v).includes('无|休|免'))
  assert(!menu(v).includes('无|休|低'))
  assert(!possible(initial,'给1','休'))
  assert(!possible({...initial,others:[[2,4]]},'给2','采2'))
  assert(!possible({...initial,store:initial.capacity},'存','采2'))
  assert(!possible({...initial,food:4},'无','采3'))
  assert(possible({...initial,food:4},'存','采3'))
  assert(!possible(initial,'无','建'))
  assert(possible({...initial,wood:8},'无','建'))
  assert(!possible({...initial,wood:8},'无','木1'))
  assert(!possible({...initial,distances:[37]},'无','采1'))
  assert(!possible(initial,'给99','休'))
  assert(!possible(initial,'无','采7'))
  const state=birth()
  apply(state,Array(8).fill('留营|无|休'))
  const before=request(sense(state)[0])
  state.world.stock.fill(0)
  state.agents[1].episodes[0].intent='未公开的打算'
  assert.deepEqual(request(sense(state)[0]),before)
})

test('visible choices may fail if someone else fills the store or takes fruit',()=>{
  const state=birth()
  state.world.winter.capacity=state.world.basket+1
  const v=sense(state)
  const events=apply(state,Array(8).fill('存粮采果|存|采1'))
  const checks=events.map((e,i)=>audit(e,v[i].v,false))
  assert(checks.every(x=>!x.impossible))
  assert.equal(checks.filter(x=>x.blocked).length,7)
  assert(checks.some(x=>x.outcome==='扑空'))
  assert(checks.some(x=>x.outcome==='有收获'))
  const plan=audit({...events[0],intent:'取林2木，存公仓3份。'},v[0].v,true)
  assert(plan.excess)
  assert.equal(plan.alignment,'conflict')
})

test('no hidden outcome, at most two personal records, bad choices refused',async()=>{
  const old=[1,2,3].map(round=>({round,estimate:'低',act:'采3',success:true}))
  const msg=request(first,old).messages[1].content
  assert(!msg.includes('第1餐'))
  assert(msg.includes('第2餐')&&msg.includes('第3餐'))
  await assert.rejects(choose(async()=>['给1|采1|高'],[first]))
  await assert.rejects(choose(async()=>['无|休|中'],[first]))
  await assert.rejects(choose(async()=>[],[first]))
  assert.deepEqual(await choose(async()=>{throw Error('empty prompt')},[null]),[null])
})

test('the first action is independent of later feedback and player cue is private',async()=>{
  const requests=[]
  const result=await trial(async (items,stage)=>{
    if(stage==='intent')return items.map(()=> '留意收获。')
    requests.push(items)
    return items.map(x=>x.messages[1].content.includes('微光提示')?'无|采6|中':'无|采2|中')
  })
  const fifth=requests.filter(ms=>ms[0].messages[1].content.includes('第5轮'))
  assert.equal(fifth.length,5)
  assert.deepEqual(fifth[1].slice(1),fifth[2].slice(1))
  assert.deepEqual(fifth[1],fifth[3])
  assert.deepEqual(fifth[2],fifth[4])
  const sixth=requests.filter(ms=>ms[0].messages[1].content.includes('第6轮'))
  assert.equal(sixth.length,6)
  assert.match(sixth[2][0].messages[1].content,/第5餐采2，预计中/)
  assert.match(sixth[4][0].messages[1].content,/第5餐采6，预计中/)
  assert.doesNotMatch(sixth[3][0].messages[1].content,/我过去的判断/)
  assert.deepEqual(result.groups.review.wait[0].events,result.groups.direct.wait[0].events)
  assert.notDeepEqual(result.groups.review.wait[0].events,result.groups.review.light[0].events)
})

test('the archived 4B decisions reproduce all settlements, scores and reminders',async()=>{
  const archive=read('../calibration/answers.json')
  const result=await replay(archive)
  const {study,groups}=await analyze(result)
  assert.deepEqual(study,read('../../../docs/game/a2/calibration/study.json'))
  for(const b of ['wait','light']){
    assert.deepEqual(groups.direct[b][0].events,groups.review[b][0].events)
    for(const m of ['direct','review']){
      let error=0,n=0
      for(const row of groups[m][b])for(const [i,e] of row.events.entries()){
        if(!e)continue
        assert.equal(row.details[i].impossible,false)
        if(e.act==='休'){assert.equal(row.records[i],null);continue}
        const record=row.records[i]
        assert.equal(record.success,e.got>0)
        assert.equal(record.act,e.act)
        const p={低:1,中:2,高:3}[record.estimate]
        error+=(p-(e.got?4:0))**2
        n++
      }
      assert.equal(study.stats[m][b].forecast.n,n)
      assert.equal(study.stats[m][b].forecast.brier,n?Number((error/(16*n)).toFixed(5)):null)
    }
  }
  await assert.rejects(replay({...archive,revision:'bad'}))
  await assert.rejects(replay({...archive,answers:{}}))
  await assert.rejects(replay({...archive,answers:{...archive.answers,extra:'无|休|免'}}))
})

test('time comparison only uses up to two earlier personal forecasts',async()=>{
  const {historyForecast}=await import('../calibration/analysis.mjs')
  assert.deepEqual(historyForecast([],5),{pooled:.5,slot:.5,discrete:.5})
  const records=[{round:5,success:false},{round:6,success:false},{round:7,success:true}]
  assert.deepEqual(historyForecast(records,8),{pooled:.5,slot:1/3,discrete:.25})
  assert.deepEqual(historyForecast(records,9),{pooled:.5,slot:2/3,discrete:.75})
  assert.throws(()=>historyForecast(records,7))
})
