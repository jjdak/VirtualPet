import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {replay} from '../reflection/run.mjs'
import {modify,withNotes,rebuild,notebook,trial} from '../reflection/trial.mjs'
import {isolate,alignment,summary} from '../reflection/analysis.mjs'
import {sense,intention} from '../session.mjs'
const read=file=>JSON.parse(readFileSync(new URL(file,import.meta.url)))
const data=read('../reflection/a2.json')
const result=await replay(data)

test('two personal meals only, notes before the cue, no observation of future or sibling state',()=>{
  const state=rebuild(result.prior)
  const a=state.agents[0]
  a.episodes[1].intent='旧事秘密'
  state.agents[1].episodes[3].intent='他人秘密'
  const note=notebook(a,4)[1].content
  assert.doesNotMatch(note,/秘密|微光/)
  assert.match(note,/第3餐.*\n第4餐/)
  assert.throws(()=>notebook(a,5))
  assert.throws(()=>notebook(a,6))
  const before=sense(state)
  const views=withNotes(before,['唯一的随记'])
  assert.match(intention(views[0])[1].content,/唯一的随记/)
  assert.doesNotMatch(intention(views[1])[1].content,/唯一的随记/)
  assert.deepEqual(before,sense(state))
  const lit=withNotes(sense(state,result.prior.hint),['唯一的随记'])
  assert.deepEqual(lit.slice(1),views.slice(1))
  assert.match(intention(lit[0])[1].content,/微光.*唯一的随记/)
  assert.deepEqual(result.tracks.light[0].notes,result.tracks.wait[0].notes)
  for(const rows of Object.values(result.tracks)){
    assert.equal(rows.length,6)
    rows.forEach(({notes},i)=>i%2?assert.equal(notes,null):assert.equal(notes.length,8))
  }
})

test('the probes change only their stated channels and replay A1 joint substitution exactly',()=>{
  const state=rebuild(result.prior),v=sense(state)
  assert.deepEqual(modify(v,'both'),modify(modify(v,'plan'),'facts'))
  for(const [i,{mind}] of v.entries()){
    const other=v[(i+1)%8].mind
    assert.deepEqual(modify(v,'plan')[i].mind,{...mind,goal:other.goal})
    assert.deepEqual(modify(v,'facts')[i].mind,{...mind,facts:other.facts})
    assert.deepEqual(modify(v,'repeat')[i].mind,{...mind,note:mind.facts.at(-1)})
    const masked=modify(v,'masked')[i].mind.facts
    assert(masked.every((s,j)=>s.endsWith('结果未显示')&&mind.facts[j].startsWith(s.split('结果未显示')[0])))
  }
  assert.deepEqual(v,sense(state))
  const a=structuredClone(result)
  const s=summary(result)
  assert.deepEqual(s.probes.both.command,[1,4,5,6,7])
  assert.deepEqual(s.probes.both.outcome,[4,5,7])
  assert.deepEqual(s,read('../../../docs/game/a2/study.json'))
  for(const rows of Object.values(isolate(result)))for(const p of rows)if(!p.command)assert(!p.outcome)
  assert.deepEqual(result,a)
})

test('mismatches, unclear plans and no movement are distinct',()=>{
  for(const [intent,act,expected] of [['探林1取木','采1','conflict'],['木材不够，留营','休','match'],
    ['去果地2，存1','采6','match'],['取林3木，扩仓，留营','休','unclear'],['存公仓','休','unclear']])
    assert.equal(alignment({intent,act}),expected)
})

test('failed reflection, damaged snapshots and invalid responses are rejected',async()=>{
  const prior=structuredClone(result.prior)
  prior.tracks.wait[2].events[0].feedback='伪造'
  assert.throws(()=>rebuild(prior))
  await assert.rejects(trial(read('../a1.json'),async()=>[]),/复盘回答异常/)
  await assert.rejects(replay({...data,revision:'old'}),/模型不一致/)
  await assert.rejects(replay({...data,answers:{}}),/缺少/)
  await assert.rejects(replay({...data,answers:{...data.answers,extra:'extra'}}),/多余/)
})

test('Shancha follow-up reconstructs all information combinations and both original decisions',async()=>{
  const {verify,caseViews,hybrid}=await import('../reflection/indirect.mjs')
  const extra=read('../reflection/indirect.json')
  const study=await verify(extra)
  assert.deepEqual(study,read('../../../docs/game/a2/indirect.json'))
  const [a,b]=caseViews(result)
  assert.equal(new Set(Array.from({length:16},(_,i)=>JSON.stringify(intention(hybrid(a,b,i))))).size,16)
  assert.deepEqual(intention(hybrid(a,b,0)),intention(a))
  assert.deepEqual(intention(hybrid(a,b,15)),intention(b))
  assert.deepEqual(a.mind.facts.slice(0,-1),b.mind.facts.slice(0,-1))
  assert.deepEqual(study.harvest,[[2,0],[2,0],[2,0],[2,1]])
  for(let i=0;i<16;i++)assert.equal(study.commands[i],i&2||(i&12)===12?'存|采3':'存|采6')
  await assert.rejects(verify({...extra,answers:{}}))
})
