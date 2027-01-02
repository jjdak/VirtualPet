import {initializeStore} from '../../../game/core/learning/store-prior.mjs'
import {start,advance,year,holdings} from '../../../game/core/learning/world.mjs'

import {contribution,aggregate} from '../../../game/core/learning/pool.mjs'
export {contribution,aggregate}

export function simulate(seed,prior,training){
  const s=start(seed)
  initializeStore(s,prior)
  let first=0,stored=0
  for(let t=0;t<year*3&&!s.sim.w.end;t++){
    const row=advance(s)
    if(t===year-1)first=row.alive
    stored+=row.residents.filter(e=>e?.paid).length
  }
  if(training)return contribution(s,prior)
  const {alive}=holdings(s)
  return {first,alive,fed:s.sim.w.eaten,stored,distinct:new Set(s.people.map(p=>JSON.stringify(p.store.weights))).size}
}
