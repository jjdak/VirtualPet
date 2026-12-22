import {YEAR} from '../residents.mjs'
import {phase} from './ferry.mjs'

// Descriptive only. A trip belongs to the camp it left, even after a move.
function patterns(history){
  const byCamp=[new Map(),new Map()]
  for(const e of history){
    const camp=byCamp[e.side]
    if(!camp.has(e.person))camp.set(e.person,{id:e.from,person:e.person,years:new Set(),runs:[],loads:0,sent:0,visits:0})
    const row=camp.get(e.person)
    row.years.add(Math.ceil(e.tick/YEAR))
    row.runs.push(e.tick)
    row.loads+=e.cargo
    row.sent+=Number(e.sent)
    row.visits+=Number(!e.cargo&&e.met)
    const four=row.runs.slice(-4)
    if(!row.routine&&four.length===4&&e.tick-four[0]>=3*YEAR&&four.every(t=>phase(t)===phase(e.tick)))
      row.routine={slot:phase(e.tick),tick:e.tick}
  }
  const roles=[],regular=[]
  for(const [side,camp] of byCamp.entries()){
    const eligible=[...camp.values()].filter(p=>p.runs.length>=3)
    for(const a of eligible){
      if(a.routine)regular.push({side,...a})
      if(!a.sent||a.loads*5<a.runs.length*3)continue
      for(const b of eligible){
        if(a===b||!b.visits||(b.runs.length-b.loads)*5<b.runs.length*3)continue
        const common=[...a.years].filter(y=>b.years.has(y))
        if(common.length>=2)roles.push({side,carrier:a.id,visitor:b.id,common})
      }
    }
  }
  return {roles,regular}
}
export function routines(history){
  const full=patterns(history)
  const first=patterns(history.filter(e=>e.tick<=30*YEAR)).roles
  const second=patterns(history.filter(e=>e.tick>30*YEAR&&e.tick<=60*YEAR)).roles
  return {...full,first,retained:first.filter(a=>second.some(b=>a.side===b.side&&a.carrier===b.carrier&&a.visitor===b.visitor))}
}
