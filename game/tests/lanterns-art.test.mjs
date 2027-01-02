import test from 'node:test'
import assert from 'node:assert/strict'
import {journey,orchardPlaces,timeAt} from '../web/lanterns/journey.mjs'
import {openIsland,turn,saveGame} from '../core/lanterns.mjs'
import {campSpots} from '../web/lanterns/map.mjs'
import {N,SEA,CLIFF} from '../core/routes.mjs'

test('camp portraits have distinct dry standing places across island layouts',()=>{
  for(let seed=2560;seed<2688;seed++){
    const map=openIsland(seed).main.sim.w.map
    const spots=campSpots(map)
    assert.equal(spots.length,8)
    assert.deepEqual(campSpots(map),spots)
    for(const [i,[u,v]] of spots.entries()){
      for(const dx of [-.31,.31])for(const dy of [-.15,.15]){
        const tile=map.tiles[map.camp+Math.round(u+dx)+N*Math.round(v+dy)]
        assert(tile>SEA&&tile<CLIFF,`island ${seed}, resident ${i} on water or cliff`)
      }
      for(const [a,b] of spots.slice(0,i)){
        assert(Math.hypot(u-a,v-b)>1.5,`island ${seed}, resident ${i} too close`)
      }
    }
  }
})

test('the same tree yields two fruit then none, and a deposit precedes the second trip',()=>{
  const g=openIsland()
  turn(g)
  const first=g.log[0].main.residents[0]
  turn(g)
  const next=g.log[1].main.residents[0]
  const before=saveGame(g)
  assert.deepEqual([first.site,first.got,next.site,next.got],[0,2,0,0])
  assert.equal(journey(first,8,-3).action,'ready')
  assert.equal(journey(next,8,-3).action,'deposit')
  assert.equal(journey({...next,paid:false},8,-3).action,'ready')
  assert.equal(journey(first,8,9).action,'gather')
  assert.equal(journey(next,8,9).action,'look')
  assert.equal(journey(first,8,14).load,2)
  assert.equal(journey(next,8,14).load,0)
  assert.equal(journey(first,8,23).action,'unload')
  assert.equal(journey(next,8,23).action,'rest')
  assert.equal(saveGame(g),before)
})

test('a single clock preserves route order and stays in bounds on short and long days',()=>{
  for(let longest=1;longest<=36;longest++)for(let d=1;d<=longest;d++){
    const e={got:1}
    assert.equal(journey(e,d,timeAt(0,longest)).pos,0)
    assert.equal(journey(e,d,timeAt(1,longest)).action,'rest')
    for(let n=0;n<=100;n++){
      const t=timeAt(n/100,longest)
      const m=journey(e,d,t)
      assert(m.pos>=0&&m.pos<=d)
      if(t>=0&&t<d)assert.equal(m.action,'walk')
      if(t>=d&&t<d+6)assert.equal(m.pos,d)
      if(t>=2*d+6)assert.equal(m.pos,0)
    }
  }
})

test('even eight visitors at the same orchard keep their feet on land',()=>{
  for(let seed=2560;seed<2688;seed++){
    const map=openIsland(seed).main.sim.w.map
    map.fruit.forEach((cell,site)=>{
      const places=orchardPlaces(map,Array(8).fill({site}))
      for(const [x,y] of places){
        const tile=map.tiles[cell+Math.round(x)+N*Math.round(y)]
        assert(tile>SEA&&tile<CLIFF)
      }
    })
  }
})
