import test from 'node:test'
import assert from 'node:assert/strict'
import {YEAR} from '../core/residents.mjs'
import {forecast,office,phase,selectBoat,signals,finishBoat} from '../core/crossing/ferry.mjs'
import {routines} from '../core/crossing/routines.mjs'
import {create,advance,seek,light,heldMeal,recipe,replay,rewind} from '../core/crossing/timeline.mjs'

const candidate=(from,cargo,margin)=>({side:0,from,person:'a'+from,to:0,cargo,margin,tick:8})
const setup=()=>({mode:'practice',tick:8,ferry:office(),calls:{history:[],season:0},
  camps:[{residents:[{},{}]},{residents:[{}]}]})

test('cold start, empty trip and later distress update only subsequent decisions',()=>{
  assert.deepEqual([1,320,321,640,641,960,961].map(phase),[0,0,1,1,2,2,0])
  const r=setup(),q={age:20,id:0,identity:'q'},at=[[],[q]]
  signals(r,at,()=>false)
  const trip=selectBoat(r,[candidate(0,0,10)])
  assert.equal(trip.plan.adjust,0)
  trip.met=false
  finishBoat(r,trip)
  r.calls.history.push(trip)
  const scores=()=>forecast(r.ferry.people.a0,0,0)
  assert.equal(scores().scores[0],-6)
  assert.equal(scores().wait,true)
  for(const t of [24,40]){r.tick=t;signals(r,at,()=>true)}
  assert.equal(scores().scores[0],-18)
  assert.equal(trip.late.tick,24)
  assert.equal(trip.plan.late,0)
  assert.equal(forecast(r.ferry.people.a0,1,0).wait,false)
  assert.equal(selectBoat(r,[candidate(0,0,12)]),undefined)
  r.tick=968;signals(r,at,()=>true)
  assert.equal(r.ferry.unused,1)
  assert.equal(r.ferry.held,null)
  assert.equal(scores().late,1)
})

test('own experience follows the traveller, shared experience stays in camp, fixed rule reserves seats',()=>{
  const r=setup()
  finishBoat(r,{...candidate(1,1,2),met:true,sent:true})
  const choose=side=>selectBoat(r,[candidate(0,1,10),candidate(1,1,3)].map(e=>({...e,side,tick:YEAR+8})))
  assert.equal(choose(1).replaced.from,0)
  assert.equal(choose(0).from,1)
  r.mode='pooled'
  assert.equal(choose(0).from,0)
  assert.equal(choose(1).plan.sample,0)
  r.mode='reserve'
  assert.equal(selectBoat(r,[candidate(0,0,35)]),undefined)
  const e=selectBoat(r,[{...candidate(0,0,35),tick:648},{...candidate(1,1,1),tick:648}])
  assert.equal(e.held.tick,8)
  assert.equal(e.replaced.from,0)
  assert.equal(e.from,1)
})

test('a repeated time slot does not imply a role or a lasting partnership',()=>{
  const years=start=>Array.from({length:4},(_,i)=>[1,0].map(cargo=>({
    tick:YEAR*(start+i)+(cargo?8:968),person:'a'+cargo,side:0,from:cargo,cargo,sent:!!cargo,met:true
  }))).flat()
  const h=years(0),early=routines(h)
  assert.equal(early.regular.length,2)
  assert.equal(early.roles.length,1)
  assert.equal(early.retained.length,0)
  assert.equal(routines([...h,...years(30)]).retained.length,1)
  assert.equal(routines([...h,...years(30).map(e=>({...e,side:1}))]).retained.length,0)
  assert.equal(routines(h.map(e=>({...e,sent:false}))).roles.length,0)
  assert.equal(routines(h.map(e=>({...e,tick:e.tick+e.cargo*5*YEAR}))).roles.length,0)
})

test('leave now fork identifies the same diner, does not advance the world and respects player actions',()=>{
  const p=advance(create(513,'practice'),160)
  assert.equal(seek(p,'main','defer').event,'留船后送达')
  const before=structuredClone(p)
  assert.deepEqual(heldMeal(p,'main'),{held:87416,sent:87548,meal:87680,wait:'ate',noWait:'miss'})
  assert.deepEqual(p,before)
  const sailing=replay({...recipe(p),tick:87548})
  assert(sailing.main.calls.active.sent)
  assert.deepEqual(advance(sailing,3),before)
  p.commands.push({tick:87530,side:1,id:0,site:0})
  assert.equal(heldMeal(p,'main'),null)
})

test('player cue forks independent ferry records, replays and rewinds',()=>{
  const p=advance(create(14,'practice'),160),initial=structuredClone(p)
  assert(light(p,0,0,0))
  assert.notEqual(p.main.ferry,p.other.ferry)
  assert.equal(seek(p,'main','reassign').event,'换人出发')
  assert.deepEqual(p.other,advance(initial,p.tick-160).main)
  assert.deepEqual(replay(recipe(p)),p)
  assert.deepEqual(rewind(p),advance(create(14,'practice'),160))
})
