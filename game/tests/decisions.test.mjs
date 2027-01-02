import test from 'node:test'
import assert from 'node:assert/strict'
import {openIsland,turn,resume,saveGame,seasonEnd} from '../core/lanterns.mjs'
import {supply,situation,harvest,returnToSpring,resultOf} from '../web/lanterns/decisions.mjs'
import {advanceScene,depart,restoreSession,checkpoint} from '../web/lanterns/day.mjs'

test('departure forecast matches all six harvests, including dawn, without mutating the world',()=>{
  for(const mode of [false,true,'isles']){
    const g=openIsland(2606,undefined,mode)
    for(let t=0;t<48&&!g.review;t++){
      const w=g.main.sim.w,before=structuredClone(w)
      const s=situation(g)
      const rain=s?.options.find(a=>a.kind==='rain')
      const fruit=supply(g,rain)
      assert.deepEqual(w,before)
      const row=turn(g,rain)
      assert.deepEqual(fruit,w.stock.map((v,i)=>v+harvest(row.main,i)))
      if(rain)assert.equal(fruit[rain.site],s.stock[rain.site]+rain.gain)
    }
  }
})
test('a real choice can add one fruit or be declined, waiting spends no light',()=>{
  const fresh=()=>openIsland(2606,undefined,'isles')
  const g=fresh(),s=situation(g)
  assert.deepEqual(s.ids,[2,4]);assert.equal(s.stock[s.site],3)
  const [guide,rain]=s.options
  const a=turn(fresh(),guide),b=turn(fresh(),rain),c=turn(g)
  assert.equal(a.main.residents[s.id].site,s.site)
  assert.deepEqual(c.main,b.other)
  assert.equal(g.commands.length,0)
  assert.equal(harvest(b.main,s.site)-harvest(b.other,s.site),1)
  assert.match(resultOf(b,s.id,g.main.sim.w.residents.map(p=>p.name)),/小苔多采 1 份/)
})
test('single-trip stops survive reload and spring recovery replays earlier commands only',()=>{
  const g=openIsland(2606,undefined,'isles'),s=situation(g)
  const trip=Object.assign(depart(g,null,.37),{single:true,quick:false})
  const restored=restoreSession(checkpoint(g,trip,s.id)).pending
  assert(restored.trip.single&&!restored.trip.quick)
  assert.equal(restored.trip.phase,.37)
  turn(g,s.options[0]);while(!g.review)seasonEnd(g)
  assert.equal(returnToSpring(g).t,0)
  resume(g)
  const spring=saveGame(g)
  turn(g,{kind:'rain',site:g.main.sim.w.stock.indexOf(Math.min(...g.main.sim.w.stock))})
  assert.equal(saveGame(returnToSpring(g)),spring)
})

test('the short cut follows the nearby picker and keeps other residents on the same clock',()=>{
  const g=openIsland(2606,undefined,'isles'),s=situation(g)
  const trip=depart(g,s.options[1])
  const event=structuredClone(trip.row)
  for(let i=1;i<=90;i++){
    const prev=trip.phase
    assert.equal(advanceScene(trip,100,s.id),i===90)
    assert(trip.phase>prev)
    if(i===60)assert(trip.phase<trip.cut)
  }
  assert.deepEqual(trip.row,event)
  assert.equal(g.t,0)
})
