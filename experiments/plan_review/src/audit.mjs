import {DAY,YEAR} from '../../../game/core/residents.mjs'
import {travel} from './learning.mjs'
import assert from 'node:assert/strict'

// Check the counterfactual only after both real worlds have finished. Never
// append it to the resident's own ledger or call the model on an imagined trip.
export function recorder(day,move=travel){
  const starts=new Map()
  function beforeDay(branch,d,arm){
    if(d<5)return
    const {s,plans,previous,mem,gate}=branch
    starts.set(arm+d,structuredClone({s,plans,previous,mem,gate}))
  }
  function check(trip,arm){
    const {tick,id}=trip,d=Math.ceil(tick/DAY)
    const fork=structuredClone(starts.get((d<=day?'both':arm)+d))
    const limit=Math.min(...[day*DAY,10*DAY,16*DAY,YEAR].filter(t=>t>=tick))
    move(fork,tick-1)
    const index=fork.mem[id].trips.length
    const alternative=()=>fork.mem[id].trips[index]
    move(fork,limit,{id,tick,use:!trip.use},()=>Boolean(alternative()?.end))
    const other=alternative()
    for(const k of ['tick','id','plan','base','p','b','draw','trust'])assert.equal(other[k],trip[k])
    assert.notEqual(other.use,trip.use)
    if(trip.end>limit||!trip.end||!other.end)return {unpaired:'跨过结算边界'}
    if(trip.result==null||other.result==null)return {unpaired:'未配对（'+(trip.missing||other.missing)+'）'}
    return {other:other.result,otherEnd:other.end}
  }
  return {beforeDay,check}
}

export function metrics(people){
  const all=people.flatMap(p=>p.trips),valid=all.filter(r=>r.result!=null)
  const matched=valid.filter(r=>r.other!=null)
  const proposal=r=>r.use?r.result:r.other,base=r=>r.use?r.other:r.result
  const half=r=>r.draw<.5
  const n=(xs,test)=>xs.filter(test).length
  function error(rows,fn){
    return rows.length?+(rows.reduce((s,r)=>s+(fn(r)-r.result)**2,0)/rows.length).toFixed(4):null
  }
  function accuracy(rows){
    return {n:rows.length,source:error(rows,r=>r.use?r.p:r.b),half:error(rows,()=>.5),pooled:error(rows,r=>r.pooled)}
  }
  const switched=matched.filter(r=>half(r)!==r.use)
  const crossed=p=>{
    const values=p.trips.map(r=>r.after).filter(x=>x!=null)
    return values.some(v=>v<.5)&&values.some(v=>v>.5)
  }
  return {people:people.length,withDispute:n(people,p=>p.trips.length),bothTried:n(people,p=>p.plan[1]&&p.base[1]),
    movedUp:n(people,p=>p.trips.some(r=>r.after>r.trust)),movedDown:n(people,p=>p.trips.some(r=>r.after<r.trust)),
    crossed:n(people,crossed),disputes:all.length,incomplete:all.length-valid.length,
    adopted:n(all,r=>r.use),changedFromCoin:n(all,r=>r.use!==half(r)),
    observedPlan:[n(valid,r=>r.use&&r.result),n(valid,r=>r.use)],
    observedBase:[n(valid,r=>!r.use&&r.result),n(valid,r=>!r.use)],
    brier:accuracy(valid),early:accuracy(valid.filter(r=>r.tick<=10*DAY)),later:accuracy(valid.filter(r=>r.tick>10*DAY)),
    planOnly:accuracy(valid.filter(r=>r.use)),baseOnly:accuracy(valid.filter(r=>!r.use)),
    matched:matched.length,actual:n(matched,r=>r.result),plan:n(matched,proposal),base:n(matched,base),
    coin:n(matched,r=>half(r)?proposal(r):base(r)),switched:switched.length,
    gained:n(switched,r=>r.result>r.other),lost:n(switched,r=>r.result<r.other),
    newPlanRoute:n(all,r=>r.gate>4&&r.use&&r.plan!==r.old)}
}
