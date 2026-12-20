// Pack only what the local, offline reader displays. The full ledger is reproducible.
import {readFileSync,writeFileSync} from 'node:fs'
import {assess} from './report.mjs'
import {names,places,DAY} from '../../../game/core/residents.mjs'

const rows=readFileSync(process.argv[2],'utf8').trim().split('\n').map(s=>JSON.parse(s))
function pack(set){
  if(!set)return null
  return ['A','B','C'].map(k=>{
    const {net,days}=set[k]
    const flags=assess(set[k])
    const tags=['persistent','revisionEffect','revised','held','noChance','rejected'].filter(x=>flags[x])
    return {net,tags,days:days.map(d=>[d.input,d.proposal,d.adopted,d.action,d.chances,d.missed,
      d.received,d.given,d.stored,d.met,d.alive,d.flips.map(e=>[e.tick,e.plain,e.actual,e.directed])])}
  })
}
const data=rows.filter(r=>!r.skip).map(r=>({seed:r.seed,who:names[r.id],site:places[r.site],
  day:r.tick/DAY,wait:pack(r.worlds.wait),hint:pack(r.worlds.hint)}))
writeFileSync(process.argv[3],'const islands = [\n'+data.map(r=>JSON.stringify(r)).join(',\n')+'\n]\n',{flag:'wx'})
