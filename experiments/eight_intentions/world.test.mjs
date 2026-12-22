import test from 'node:test'
import assert from 'node:assert/strict'
import {start,parse,play,observe} from './world.mjs'
import {run,prompt,replay} from './run.mjs'
import {summary} from './stats.mjs'

const idle='无事|无|休'
const group=(...acts)=>Array.from({length:8},(_,i)=>acts[i]??idle)
test('grammar does not rescue a missing intent or run unknown actions',()=>{
  for(const raw of ['存1|采1','打算|给9|采2','打算|存|采7','打算|存|采1|再采','打算|存|跳','打算|存|木4',{},null])
    assert.equal(parse(raw),null)
  const w=start()
  const [bad,self,store]=play(w,group('存1|采1','试试|给2|休','积攒|存|休'))
  assert.equal(bad.result,'指令无效')
  assert.equal(bad.food,1)
  assert.equal(self.paid,false)
  assert.equal(store.paid,true)
  assert.equal(w.basket,1)
  assert.equal(w.tick,80)
})
test('busy residents cannot double harvest or invoke automatic sharing',()=>{
  const w=start(),events=play(w,Array(8).fill('采果|无|采2'))
  const n=events.reduce((s,e)=>s+e.got,0)
  assert(n===3||n===4)
  assert(events.some(e=>e.result==='扑空'))
  assert.equal(w.shares,0)
  assert.equal(w.eaten,8)
  assert(w.residents.every(p=>p.pos===w.map.camp&&p.diary.length===1))
})
test('voluntary gift and receiver feedback are local, other people have no diary access',()=>{
  const w=start(),rows=play(w,group('帮忙|给2|休'))
  assert.deepEqual(rows[1].gifts,[1])
  assert.equal(rows[1].food,2)
  assert.equal(rows[0].food,0)
  const v=observe(w,w.residents[2])
  assert(!JSON.stringify(v).includes('帮忙'))
  assert(!('stock' in v))
  v.history[0][0]='mutated'
  assert.equal(w.residents[2].diary[0].intent,'无事')
})
test('same wood supply has a capacity and construction consumes it once',()=>{
  const w=start()
  play(w,Array.from({length:8},(_,i)=>'木头|无|木'+(i%3+1)))
  assert.equal(w.winter.stock,8)
  play(w,Array(8).fill('建仓|无|建'))
  assert.equal(w.winter.capacity,72)
  assert.equal(w.winter.consumed,8)
  assert.equal(w.winter.work,48)
})
test('cue reaches only selected resident once and subsequent feedback stays in its own branch',async()=>{
  const calls=[]
  const mock=async rows=>rows.map(m=>{
    const text=m[1].content
    if(text.includes('微光'))calls.push(text)
    if(text.includes('收到一束微光'))return '去看|无|采6'
    return '留下|无|休'
  })
  const result=await run(mock)
  assert.equal(calls.length,1)
  assert.deepEqual(result.tracks.wait.slice(0,4),result.tracks.light.slice(0,4))
  assert.equal(result.tracks.wait[4][0].act,'休')
  assert.equal(result.tracks.light[4][0].got,2)
  assert.equal(result.tracks.wait[5][0].alive,false)
  assert.equal(result.tracks.light[5][0].alive,true)
  assert.equal(result.tracks.wait.length,6)
  assert.notDeepEqual(summary(result).wait,summary(result).light)
  await assert.rejects(run(mock,{id:8,site:0}))
  await assert.rejects(replay({answers:{}}))
})
test('prompt diagnostics preserve material state and use three turns at most',()=>{
  const w=start()
  for(let i=0;i<4;i++)play(w,group('记'+i+'|无|采1'))
  const v=observe(w,w.residents[0])
  assert.equal(v.history.length,3)
  assert.equal(v.history[0][0],'记1')
  assert.equal(prompt(v)[1].content,prompt(v,true)[1].content)
  assert.notEqual(prompt(v)[0].content,prompt(v,true)[0].content)
})
