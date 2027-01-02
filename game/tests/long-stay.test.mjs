import test from 'node:test'
import assert from 'node:assert/strict'
import {openIsland,turn,saveGame,loadGame,undo,restartSeason,contrast,seasonEnd,resume,intention} from '../core/lanterns.mjs'
import {checkFood,route} from '../core/residents.mjs'
import {related} from '../core/generations/population.mjs'
import {habit} from '../web/lanterns/memories.mjs'
import {homes} from '../core/village.mjs'

test('the old island still reproduces the reminder and the third-person harvest',()=>{
  const g=openIsland()
  turn(g)
  let r=turn(g,{kind:'guide',id:0,site:4})
  assert.deepEqual([r.main,r.other].map(a=>[a.residents[0].got,a.residents[7].got]),[[2,0],[0,2]])
  for(let n=0;n<5;n++)r=turn(g)
  assert.deepEqual([r.main,r.other].map(a=>[a.residents[5].site,a.residents[5].got]),[[0,0],[0,2]])
  assert.match(habit(g.log.map(a=>a.main.residents[0])),/此前.*最近/)
})

test('long stay keeps old saves separate, replays divergent families and does not train on a preview',()=>{
  const g=openIsland(2606,undefined,true)
  turn(g)
  const origin=structuredClone(g)
  for(let i=0;i<8;i++)intention(g,i)
  assert.deepEqual(g,origin)
  turn(g,{kind:'guide',id:0,site:4});turn(origin)
  assert.deepEqual(g.other,origin.main)
  for(let i=0;i<12&&!g.main.sim.w.end;i++){
    if(g.review)resume(g)
    seasonEnd(g)
  }
  assert.deepEqual(loadGame(saveGame(g)),g)
  assert.notEqual(JSON.parse(saveGame(g)).version,JSON.parse(saveGame(openIsland())).version)
  assert.equal(undo(g).t,1)
  assert.equal(restartSeason(g).village,true)
  const d=contrast(g)
  assert.equal(d.people.length,new Set([g.main,g.other].flatMap(s=>s.sim.w.residents.map(p=>p.key))).size)
  assert.equal(d.people.reduce((s,p)=>s+p.meals,0),d.fed)
})

test('harvest, labour, trust, child care and succession use individual records and finite resources',()=>{
  const g=openIsland(2606,undefined,true),w=g.main.sim.w
  assert(w.residents.every(p=>!Object.keys(p.trust).length))
  const events=[],planted=[],found=new Set()
  for(let i=0;i<480&&!w.end;i++){
    if(g.review)resume(g)
    const r=turn(g).main
    checkFood(w)
    for(const [j,e] of r.residents.entries()){
      if(!e)continue
      assert(route(w,e.home,e.target,w.water).length>0)
      assert(e.bag>=0&&e.bag<=4)
      if(e.give!=null){
        assert.equal(r.residents[e.give].from,j)
        assert.equal(e.home,r.residents[e.give].home)
        assert(e.before>=2&&!e.paid)
      }
      if(e.partner!=null){
        const q=r.residents[e.partner]
        assert.equal(q.partner,j);assert.equal(q.site,e.site)
      }
      if(e.task==='move')assert(homes(w).includes(e.target))
      if(e.task==='plant'&&e.done)planted.push([j,i+12])
      if(e.task!=='forage')assert.equal(e.got,0)
      if(e.child&&e.site!=null)found.add(j)
    }
    for(const e of r.news){
      events.push(e.type)
      if(e.type==='crop')assert(planted.some(([j,t])=>j===e.id&&i===t))
      if(e.type==='birth'){
        const child=w.residents[e.id]
        assert(!related(w,...child.parents.map(j=>w.residents[j])))
        assert.notEqual(g.main.people[child.id].store.weights,g.main.people[child.parents[0]].store.weights)
        assert.equal(Object.keys(child.trust).length,0)
      }
    }
    assert.equal(w.village.used+w.village.timber,w.village.cut)
  }
  for(const kind of ['gift','pair','move','house','birth','lesson','crop','hunger'])assert(events.includes(kind),kind)
  assert(found.size>0)
})

import {packet,mergePackets,runIsland} from '../core/learning/islands.mjs'
import {initialPrior} from '../core/learning/store-prior.mjs'

test('learning updates are opt-in, bounded, cohort-specific, and independent of completion order',()=>{
  const base=initialPrior(),g=openIsland(2606,base,true)
  assert.throws(()=>packet(g))
  for(let i=0;i<48;i++)turn(g)
  const before=structuredClone(g)
  const a=packet(g),b=runIsland({seed:2614,base,village:true,years:1}).update
  assert.deepEqual(Object.keys(a),['cohort','base','delta'])
  assert.deepEqual(a,runIsland({seed:2606,base,village:true,years:1}).update)
  const candidate=mergePackets(base,true,[a,b])
  assert.equal(candidate.round,1)
  assert.deepEqual(mergePackets(base,true,[b,a]),candidate)
  assert.throws(()=>mergePackets(base,true,[b,b]))
  assert.throws(()=>mergePackets(base,false,[a,b]))
  assert.throws(()=>mergePackets(candidate,true,[a,b]))
  for(const delta of [[1],Array(9).fill(NaN),Array(9).fill(2),Array(9).fill('1')])
    assert.throws(()=>mergePackets(base,true,[a,{...b,delta}]))
  assert.deepEqual(g,before)
  const next=openIsland(2606,candidate,true)
  assert.deepEqual(next.main.people[0].store.weights,candidate.weights)
  assert.notEqual(next.main.people[0].store.weights,next.main.people[1].store.weights)
  turn(next,{kind:'rain',site:0})
  assert.deepEqual(loadGame(saveGame(next)),next)
  assert.deepEqual(undo(next),openIsland(2606,candidate,true))
})

test('annual village chronicles reproduce both branches over three winters',()=>{
  const g=openIsland(2614,undefined,true)
  turn(g,{kind:'guide',id:0,site:2})
  for(let i=0;i<12&&!g.main.sim.w.end;i++){
    if(g.review)resume(g)
    seasonEnd(g)
    checkFood(g.main.sim.w);checkFood(g.other.sim.w)
  }
  assert.equal(contrast(g).fed,g.main.sim.w.eaten-g.other.sim.w.eaten)
  assert.deepEqual(loadGame(saveGame(g)),g)
})
