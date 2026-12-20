// A slice ends at the second incident. It never contains future or peer data.
import {start,advance} from '../../../game/core/parallel.mjs'
import {VERSION} from '../../../game/core/winter.mjs'

export function histories(seed) {
  const pair=start(seed,VERSION), w=pair.main
  const history=w.residents.map(()=>[])
  const first={}
  while(!w.end && !(first.food && first.space)){
    const before=w.residents.map(p=>[p.missed,p.job.refused])
    advance(pair)
    for(const p of w.residents){
      const [missed,refused]=before[p.id]
      const recent=history[p.id]
      if(p.job.refused>refused)recent.push({tick:w.tick,kind:'space'})
      if(p.missed>missed)recent.push({tick:w.tick,kind:'food'})
      if(!p.alive || recent.length<2 || recent.at(-1).tick!==w.tick)continue
      const [a,b]=recent.slice(-2)
      if(a.kind!==b.kind || (a.kind==='space' && w.winter.built))continue
      first[a.kind]??={seed,who:p.id,ticks:[a.tick,b.tick]}
    }
  }
  return first
}
