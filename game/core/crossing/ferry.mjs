import {YEAR} from '../residents.mjs'

export const ferryModes=['reserve','pooled','practice']
const season=YEAR/4
export const phase=t=>Math.floor(((t-1)%season)/(season/3))
const blank=()=>({n:0,success:0,late:0,miss:0})
const book=()=>Array.from({length:6},blank)
export const office=()=>({local:[book(),book()],people:{},season:-1,seen:new Set(),held:null,unused:0})

// A cell represents one purpose at one time of the season. Three neutral
// observations keep the first outcome from becoming an absolute rule.
function value(cell,cargo){
  const {n,success,late}=cell
  return Math.round(24*((cargo?3:2)*success-n-2*late)/(n+3))
}
export function forecast(rows,cargo,slot){
  const cells=rows?.slice(3*cargo,3*cargo+3)??Array.from({length:3},blank)
  const scores=cells.map(cell=>value(cell,cargo))
  const total=blank()
  for(const c of cells)for(const k in total)total[k]+=c[k]
  const adjust=scores[slot]+Math.round(value(total,cargo)/2)
  const wait=scores.slice(slot+1).some(score=>score>scores[slot]+3)
  return {slot,scores,adjust,wait,...cells[slot],sample:total.n}
}
function rate(r,e){
  const slot=phase(e.tick)
  if(r.mode==='reserve')return {slot,adjust:e.cargo*200,wait:!e.cargo&&slot<2}
  if(r.mode==='ties')return {slot,adjust:0,wait:false}
  const rows=r.mode==='pooled'?r.ferry.local[e.side]:r.ferry.people[e.person]
  return forecast(rows,e.cargo,slot)
}
const snapshot=e=>({tick:e.tick,side:e.side,from:e.from,to:e.to,cargo:e.cargo,margin:e.margin,plan:e.plan})
// The unmodified winner and the scheduled winner see exactly the same people
// and the same willingness draws. No candidate is made willing by scheduling.
export function selectBoat(r,candidates){
  if(!candidates.length)return
  let original,chosen
  for(const e of candidates){
    e.plan=rate(r,e)
    if(!original||original.margin<e.margin)original=e
    if(e.plan.wait)continue
    if(!chosen||chosen.margin+chosen.plan.adjust<e.margin+e.plan.adjust)chosen=e
  }
  const f=r.ferry
  if(!chosen){
    f.held??=snapshot(original)
    return
  }
  if(chosen!==original)chosen.replaced=snapshot(original)
  if(f.held)chosen.held=f.held
  f.held=null
  return chosen
}

function cells(r,e){
  const f=r.ferry,index=3*e.cargo+phase(e.tick)
  const rows=f.people[e.person]??=book()
  return [rows[index],f.local[e.side][index]]
}
// Only new named dock signals observed after a social departure count.
// The first such signal from the destination is entered when it becomes public.
export function signals(r,at,needs){
  const f=r.ferry,s=Math.floor((r.tick-1)/season)
  if(f.season!==s){
    if(f.held)f.unused++
    f.season=s;f.seen.clear();f.held=null
  }
  const last=r.calls.history.at(-1)
  for(const [side,people] of at.entries())for(const q of people){
    if(q.errand||q.age<5||f.seen.has(q.identity)||!needs(r.camps[side],q))continue
    f.seen.add(q.identity)
    if(!last||r.calls.season!==s||last.cargo||last.side===side||last.late)continue
    last.late={tick:r.tick,id:q.id}
    for(const c of cells(r,last))c.late++
  }
}

export function finishBoat(r,e){
  for(const c of cells(r,e)){
    c.n++
    c.success+=Number(e.cargo?e.sent:e.met)
    c.miss+=Number(!e.met)
  }
  for(const [role,p] of [['sender',r.camps[e.side].residents[e.from]],['recipient',r.camps[1-e.side].residents[e.to]]]){
    if(role==='recipient'&&!e.sent)continue
    e[role]={meals:p.meals,missed:p.missed}
  }
}

// No return overlaps the next meal; two consecutive seasons can have trips
// close together. Match by identity even if the diner has since migrated.
export function nextMeal(r){
  for(const e of r.calls.history.slice(-2)){
    if(r.tick-e.tick>YEAR/24)continue
    for(const [role,id] of [['sender',e.person],['recipient',e.target]]){
      const initial=e[role]
      if(!initial||typeof initial!=='object')continue
      const p=r.camps[0].residents.find(p=>p.identity===id&&!p.departed)??
        r.camps[1].residents.find(p=>p.identity===id&&!p.departed)
      if(p.meals>initial.meals)e[role]='ate'
      else if(p.missed>initial.missed)e[role]='miss'
      else if(p.died)e[role]='died'
    }
  }
}
