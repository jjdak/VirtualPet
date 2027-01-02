import test from 'node:test'
import assert from 'node:assert/strict'
import {field,passable} from '../core/routes.mjs'
import {openIsland,intention,turn,saveGame,loadGame,duties,preview,undo,seasonEnd,resume} from '../core/lanterns.mjs'
import {advanceTime,arrive,depart,restoreSession,checkpoint} from '../web/lanterns/day.mjs'
import {checkFood,route} from '../core/residents.mjs'
import {packet,mergePackets} from '../core/learning/islands.mjs'
import {initialPrior} from '../core/learning/store-prior.mjs'

test('one meal has a continuous clock across pauses and speed changes',()=>{
  for(const minutes of [3,6,10]){
    const trip={phase:0,visual:0}
    assert.equal(advanceTime(trip,minutes*15000,minutes,1),false)
    assert.equal(trip.phase,.5)
    assert.equal(advanceTime(trip,0,minutes,64),false)
    assert.equal(advanceTime(trip,minutes*15000/8,minutes,8),true)
  }
})
test('projections do not spend light, write experience or reveal results before landing',()=>{
  for(const mode of [false,true,'isles']){
    const g=openIsland(2606,undefined,mode)
    turn(g)
    const before=structuredClone(g)
    const act={kind:'direct',task:'forage',site:5,id:0}
    const trip=depart(g,act)
    assert.deepEqual(before,g)
    advanceTime(trip,10500,6,4)
    const midway=checkpoint(g,trip,0)
    const copy=restoreSession(midway)
    const {trip:flight}=copy.pending
    delete copy.pending
    assert.equal(flight.phase,trip.phase)
    assert.deepEqual(copy,g)
    arrive(copy,flight);turn(g,act)
    assert.deepEqual(copy,g)
    assert.deepEqual(undo(g),before)
    assert.deepEqual(loadGame(saveGame(g)),g)
    assert.throws(()=>arrive(copy,flight))
    assert.throws(()=>restoreSession(JSON.stringify({...JSON.parse(midway),journey:{phase:1.2,id:0}})))
  }
})
test('a suggestion can be declined and a one-trip instruction does not bind the next choice',()=>{
  const g=openIsland();turn(g)
  const guide=depart(g,{kind:'guide',site:1,id:0})
  const direct=depart(g,{kind:'direct',task:'forage',site:1,id:0})
  assert.equal(guide.row.main.residents[0].site,0)
  assert.equal(direct.row.main.residents[0].site,1)
  assert.equal(direct.row.main.residents[0].got,2)
  assert.deepEqual(guide.row.other,direct.row.other)
  arrive(g,direct)
  const next=intention(g,0)
  assert.equal(turn(g).main.residents[0].site,next.site)
  assert.throws(()=>preview(g,{kind:'direct',task:'forage',site:5,id:1}))
})
test('only feasible work can be requested and resources are conserved',()=>{
  const g=openIsland(2606,undefined,'isles'),w=g.main.sim.w
  const options=duties(g,0)
  assert.equal(options.some(a=>a.task==='build'),false)
  assert.throws(()=>preview(g,{kind:'direct',task:'build',id:0,target:0}))
  assert.throws(()=>preview(g,{kind:'direct',task:'stay',id:0,to:0}))
  assert.throws(()=>preview(g,{kind:'direct',task:'forage',id:0,site:6}))
  for(const act of options){
    const t=depart(g,{...act,target:-999}),a=t.row.main.residents[0]
    assert.equal(a.target,act.target)
    assert.equal(a.manual,true)
    assert.equal(a.task,act.task)
    if(act.to!=null){assert.equal(a.give,act.to);assert.equal(t.row.main.residents[act.to].from,0)}
    checkFood(t.view.main.sim.w)
    assert.deepEqual(t.row,loadGame(saveGame(t.view)).log.at(-1))
  }
  w.village.timber=2;w.village.cut=2
  const build=duties(g,0).find(a=>a.task==='build')
  const t=depart(g,build)
  assert.equal(t.row.main.residents[0].task,'build')
  assert(t.view.main.sim.w.village.used>=2)
})
test('four shores stay connected at both water levels, including the far groves',()=>{
  for(let seed=0;seed<64;seed++){
    const {map,village}=openIsland(seed,undefined,'isles').main.sim.w
    assert.equal(map.tiles.length,128*128)
    assert.equal(map.piers.length,4)
    assert(map.piers.every(p=>p.cells.length>0))
    for(const flood of [false,true]){
      const d=field(map,map.camp,{flood})
      for(const i of [...map.wood,...map.fruit,...village.houses.map(h=>h.cell),...village.plots.map(h=>h.cell)])assert(d[i]>0)
      assert(d[map.fruit[5]]>64)
    }
  }
})
test('a warm single-island navigator cannot teleport residents on a wider map',()=>{
  const w=openIsland(2606).main.sim.w
  route(w,w.map.camp,w.map.fruit[0])
  w.map=openIsland(2606,undefined,'isles').main.sim.w.map
  const {map}=w
  const path=route(w,map.camp,map.fruit[0])
  assert.deepEqual(path,[3357,3229,3101,2973,2845,2717,2589,2590,2591])
  assert(!path.some(i=>i%128>=64))
})

test('every route from every home stays on adjacent legal cells and crosses on a pier',()=>{
  for(let seed=2600;seed<2632;seed++){
    const w=openIsland(seed,undefined,'isles').main.sim.w
    const {map:m,village:v}=w,n=m.side
    const homes=[m.camp,...v.houses.map(h=>h.cell)]
    const targets=[...m.fruit,...m.wood,...homes,...v.plots.map(h=>h.cell)]
    const island=i=>Number(i%n>=n/2)+2*Number(i>=n*n/2)
    const deck=new Set(m.piers.flatMap(p=>p.cells))
    for(const flood of [false,true])for(const home of homes){
      const d=field(m,home,{flood})
      for(const target of targets){
        const path=route(w,home,target,{flood})
        assert.equal(path[0],home)
        assert.equal(path.at(-1),target)
        assert.equal(path.length-1,d[target])
        for(const [j,i] of path.entries()){
          assert(passable(m,i,{flood}))
          if(!j)continue
          const a=path[j-1]
          assert.equal(Math.abs(a%n-i%n)+Math.abs(Math.floor(a/n)-Math.floor(i/n)),1)
          if(island(a)!==island(i))assert(deck.has(i)||deck.has(a))
        }
      }
    }
  }
})

test('multi-year crossings retain fork identity and cannot contaminate village training',()=>{
  const g=openIsland(2606,undefined,'isles')
  for(let year=0;year<4&&!g.main.sim.w.end;year++){
    if(g.review)resume(g)
    const p=g.main.sim.w.residents.find(r=>r.alive&&r.age>=2)
    if(p)turn(g,{kind:'direct',task:'forage',site:5,id:p.id})
    while(!g.review)seasonEnd(g)
  }
  assert(g.log.some(r=>r.main.residents.some(e=>e?.distance>64)))
  assert.equal(packet(g).cohort,'isles-store-1')
  assert.throws(()=>mergePackets(initialPrior(),true,[packet(g),packet(g)]),/混用/)
  assert.deepEqual(loadGame(saveGame(g)),g)
})
