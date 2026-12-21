import assert from 'node:assert/strict'
import {DAY} from '../../../game/core/residents.mjs'
import {runClock} from './clock.mjs'

// Extra diagnostic. Hold all earlier experiences fixed and remove the
// time adjustment for this resident at one departure only. No new reviews
// fall strictly between departure and the corresponding meal.
export function audit(day){
  const starts=new Map()
  function beforeDay({s,plans,gate,mem},d,arm){
    // A day boundary is a meal boundary. Old playback rows are display only.
    const small=mem.map(m=>{
      assert(!m.clock.open&&!m.clock.due.length)
      return {...m,clock:{...m.clock,trips:[]}}
    })
    starts.set(arm+d,structuredClone({s,plans,gate,mem:small}))
  }
  function replay(id,r,arm,inspect=null){
    const d=Math.ceil(r.tick/DAY)
    const branch=structuredClone(starts.get((d<=day?'both':arm)+d))
    runClock(branch,r.deadline,'learn',{id,tick:r.tick})
    const alt=branch.mem[id].clock.trips.find(x=>x.tick===r.tick)
    assert(alt&&alt.choice.site===r.prior.site)
    for(const k of ['deadline','miss','bag','index','missed'])assert.equal(alt[k],r[k])
    assert.equal(alt.choice.home.prob,r.prior.home.prob)
    assert.equal(typeof alt.fed,'boolean')
    inspect?.(branch.s.w)
    return {pick:alt.pick,home:alt.home,fed:alt.fed,via:alt.via,empty:alt.empty,spared:alt.spared}
  }
  return {beforeDay,replay}
}
