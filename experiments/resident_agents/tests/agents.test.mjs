import test from 'node:test'
import assert from 'node:assert/strict'
import {createAgent,profile,record,restore,recall,perceive} from '../resident.mjs'
import {run,birth,sense,intention} from '../session.mjs'
import {isolate,summary} from '../analysis.mjs'
import {replay} from '../run.mjs'
const event=(fields={})=>({intent:'去果地',transfer:'无',act:'采1',feedback:'采到1份',miss:0,gifts:[],paid:false,got:1,...fields})
function resident(i=0){return createAgent(701,i)}

test('stable traits, separate records, detached restoration and identity validation',()=>{
  const a=resident(),b=resident(1)
  assert.deepEqual(a,resident())
  assert.notDeepEqual(a.traits,b.traits)
  const origin=event({gifts:[2]})
  record(a,1,origin)
  origin.gifts.push(4)
  const restored=restore(JSON.stringify(a),0)
  assert.deepEqual(restored,a)
  restored.episodes[0].gifts.push(8)
  assert.deepEqual(a.episodes[0].gifts,[2])
  assert.deepEqual(b.episodes,[])
  assert.throws(()=>restore(JSON.stringify(a),1))
  assert.throws(()=>restore(JSON.stringify({...a,traits:[101]}),0))
  assert.throws(()=>record(a,1,origin))
  assert.throws(()=>recall(a,{round:1}))
})

test('important experiences last longer and recall does not rewrite facts',()=>{
  const a=resident(),b=resident()
  record(a,1,event())
  record(b,1,event({miss:1,got:0,feedback:'扑空，漏餐'}))
  const state=structuredClone(b),view={id:1,round:5,food:0,light:null}
  assert.equal(recall(a,view)[0].state,'faded')
  assert.equal(recall(b,view)[0].state,'recalled')
  assert.equal(recall(a,view,false)[0].state,'recalled')
  assert.equal(recall(b,{...view,round:10})[0].state,'faded')
  assert.deepEqual(b,state)
})

test('only three selected facts reach the model, never a hidden episode or other ledger',()=>{
  const s=birth()
  for(let i=1;i<=4;i++)record(s.agents[0],i,event({feedback:'秘密'+i}))
  record(s.agents[1],1,event({intent:'另一个人的目标'}))
  s.world.tick=320
  const v=sense(s)[0]
  assert(v.mind.facts.length<=3)
  assert(!('history' in v.v))
  assert.doesNotMatch(JSON.stringify(intention(v)),/秘密1|另一个人的目标|ledger|strength/)
  assert.equal(perceive(v.v,s.agents[0],{decay:false}).ledger[0].state,'shelved')
  assert.throws(()=>perceive(v.v,s.agents[1]))
  assert.equal(profile(s.agents[0],true).split('、').reverse().join('、'),v.mind.traits)
})

test('actor-only intervention forks both histories without polluting the other baseline',async()=>{
  const result=await run(async (ms,stage)=>ms.map(([sys,q],i)=>{
    if(stage==='intent')return q.content.includes('微光提示')?'跟着微光':'去觅食'
    return q.content.includes('跟着微光')?'无|采6':'无|采'+(1+i%6)
  }))
  assert.deepEqual(result.tracks.wait.slice(0,4),result.tracks.light.slice(0,4))
  assert.equal(result.tracks.light[4].events[0].act,'采6')
  assert.equal(result.tracks.wait[4].events[0].act,'采1')
  assert.deepEqual(summary(result).divergence[4],[1])
  const s=structuredClone(result)
  isolate(result)
  assert.deepEqual(result,s)
  result.agents.light[1].episodes.length=0
  assert.equal(result.agents.wait[1].episodes.length,10)
  await assert.rejects(replay({version:'resident-a1',decoder:'intent',answers:{}}))
  await assert.rejects(run(async()=>[]))
  await assert.rejects(run(async()=>[],{id:9,site:1}))
})

test('recorded 4B answers reconstruct both timelines, every private archive and matched results',async()=>{
  const {readFileSync}=await import('node:fs')
  const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url)))
  const result=await replay(read('../a1.json'))
  assert.deepEqual(summary(result),read('../../../docs/game/a1/study.json'))
  for(const [key,agents] of Object.entries(result.agents)){
    assert.equal(agents.length,8)
    agents.forEach((a,i)=>{
      assert.deepEqual(restore(JSON.stringify(a),i),a)
      assert.deepEqual(a.episodes.map(e=>e.feedback),result.tracks[key].map(t=>t.events[i].feedback))
    })
  }
})
