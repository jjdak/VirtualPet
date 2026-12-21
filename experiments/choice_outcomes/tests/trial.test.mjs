import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {trial,state,advance,learn,stranger} from '../src/trial.mjs'
import {examples,archive} from '../src/study.mjs'
import {step,DAY,YEAR} from '../../../game/core/residents.mjs'
import {create} from '../../learned_preferences/src/world.mjs'

test('only contrasting, settled evidence counts, symmetric with no name or reciprocity reward',()=>{
  const row=(give,self,cell=0)=>({give,self,cell,end:320})
  const a=row(1,3), b=row(0,0)
  assert.equal(learn([a]).score,0)
  assert.equal(learn([a,{...b,end:null}]).score,0)
  assert.equal(learn([a,{...b,cell:1}]).score,0)
  assert.equal(learn([a,b]).score,6)
  assert.equal(learn([{...a,returned:2,to:2},{...b,to:4}]).score,6)
  assert.equal(learn([row(0,3),row(1,0)]).score,-6)
})

test('zero feedback remains equivalent to unmodified G3 for the full year',()=>{
  for(const seed of [3001,3040,3198]){
    const a=create(seed)
    while(!a.end)step(a)
    assert.deepEqual(advance(state(seed),YEAR,{learned:false}).w,a)
  }
})

test('no learning from pending meals or audit. Reversing a decision cannot rewrite the real island',()=>{
  const s=advance(state(3070),1439,{audit:true})
  const a=s.people[6]
  assert.equal(a.rows[0].other.self,2)
  assert.equal(a.active.end,undefined)
  assert.equal(a.score,0)
  advance(s,1440,{audit:true})
  assert.equal(a.score,2)
  const plain=advance(state(3070),YEAR)
  advance(s,YEAR,{audit:true})
  assert.deepEqual(s.w,plain.w)
  for(const person of s.people)for(const r of person.rows)delete r.other
  assert.deepEqual(s.people,plain.people)
})

test('a ninth person never supplies training data, and the probe cannot leave a bond',()=>{
  const w=create(3070),before=structuredClone(w)
  assert.equal(stranger(w,6,0),0)
  assert.equal(stranger(w,6,1),1)
  assert.deepEqual(w,before)
  const a=trial(3070).wait[6]
  assert(a.rows.every(r=>r.to!==8))
  assert.deepEqual(a.gifts,[0,1,1,1])
  assert.equal(learn(a.rows.slice(1)).score,0)
})

test('a cue starts at the chosen dusk. A new branch never rewrites wait or the earlier records',()=>{
  const first=trial(3026)
  const late=trial(3026,12)
  assert.deepEqual(first.wait,late.wait)
  assert.deepEqual(first.wait[0].points,[0,0,0,0])
  assert.deepEqual(first.cue[0].points,[0,-1,-2,-3])
  for(const p of late.wait)assert.deepEqual(p.points.slice(0,2),late.cue[p.id].points.slice(0,2))
  assert.deepEqual(late,trial(3026,12,late.target))
  assert.throws(()=>trial(3000),RangeError)
  assert.throws(()=>trial(3026,2),RangeError)
  assert.throws(()=>trial(3026,1,99),RangeError)
})

test('feedback actually affects subsequent choices and repeated ticks share a draw',()=>{
  const d=trial(3198)
  assert.equal(d.wait[7].flips,11)
  assert.equal(d.wait[7].switchedWindows,1)
  // A temporary difference can wash out before winter ends.
  assert.deepEqual(d.wait.map(p=>[p.given,p.missed,+p.alive]),d.control)
  const other=trial(3040)
  assert.equal(other.wait[4].flips,1)
  assert.equal(other.wait[4].given,3)
  assert.equal(other.control[4][0],2)
})

test('200 paired islands reproduce the full audit digest and both archive files',()=>{
  const data=Array.from({length:200},(_,i)=>trial(3001+i))
  for(const d of data)for(const p of [...d.wait,...d.cue]){
    let last=0
    for(const r of p.rows){
      assert(r.tick>last)
      assert.equal(r.score,learn(p.rows.filter(x=>x.end<r.tick)).score)
      if(r.end)assert.equal(r.end,80*(Math.ceil(r.tick/80)+2))
      else assert(r.tick>YEAR-160)
      last=r.end
    }
    p.points.forEach((score,i)=>{
      if(score===null)return
      assert.equal(score,learn(p.rows.filter(r=>r.end<=6*(i+1)*DAY)).score)
      assert.equal(p.gifts[i],+(50+score>=p.roll))
    })
  }
  const read=name=>readFileSync(new URL('../results/v1/'+name,import.meta.url),'utf8')
  assert.deepEqual(archive(data),JSON.parse(read('summary.json')))
  assert.equal(examples(data),read('examples.js'))
})
