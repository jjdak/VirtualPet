import test from 'node:test'
import assert from 'node:assert/strict'
import {openIsland} from '../core/lanterns.mjs'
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
