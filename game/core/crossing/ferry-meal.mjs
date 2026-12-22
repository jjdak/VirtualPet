import {DAY} from '../residents.mjs'
import {progress,ended} from './region.mjs'

const until=(r,t)=>{while(r.tick<t&&!ended(r))progress(r)}

// Start one step before the original wait. Hold all other rules and draws
// fixed. Only the first boat decision uses the old first-ready queue.
export function compareDeparture(before,e){
  const h=e.held
  if(!h||h.cargo||!e.sent||before.tick!==h.tick-1)throw Error('这趟没有可复核的留船记录')
  const now=structuredClone(before),actual=structuredClone(before)
  now.mode='ties'
  progress(now)
  now.mode=before.mode
  const ship=now.calls.active
  if(!ship||ship.tick!==h.tick||ship.from!==h.from||ship.side!==h.side||ship.to!==h.to||ship.cargo)
    throw Error('未能复现最初的探访请求')
  until(actual,e.tick+7)
  const gift=actual.calls.history.at(-1)
  if(!gift?.sent||gift.tick!==e.tick||gift.target!==e.target||gift.person!==e.person)
    throw Error('未能复现这次交付')
  while(typeof gift.recipient==='object'){
    if(ended(actual)||actual.tick>=e.tick+DAY)throw Error('未能定位下一餐')
    progress(actual)
  }
  until(now,actual.tick)
  const q=now.camps.flatMap(w=>w.residents).find(p=>p.identity===e.target&&!p.departed)
  if(!q)throw Error('另一个世界没有对应的收粮人')
  return {held:h.tick,sent:e.tick+4,meal:actual.tick,wait:gift.recipient,noWait:q.died?'died':q.miss?'miss':'ate'}
}
