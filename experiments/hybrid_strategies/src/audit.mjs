import assert from 'node:assert/strict'
import {step,DAY} from '../../../game/core/residents.mjs'
import {distance} from '../../../game/core/routes.mjs'
import {draw} from '../../learned_preferences/src/world.mjs'
import {advance} from '../../choice_outcomes/src/trial.mjs'
import {route,share} from './strategy.mjs'

// Recalculate individual choices while keeping the actor's learned meal bias.
// For route choices G3 only consults these scores after the exploration test.
// For gifts even an eligible donor can lose to another. Run the actual step.
function best(rows,delta){
  let top=-Infinity,site=null
  rows.forEach((r,i)=>{
    const v=r.score+(delta?.[i]??0)
    if(v>top||v===top&&r.site<site){top=v;site=r.site}
  })
  return site
}
const donated=(p,t)=>p.help?.tick===t&&p.help.who===p.id?p.help.to:null

function giftChecks(branch,t){
  const {s:{w,people},plans,prev}=branch
  const bias=w.residents.map(p=>people[p.id].score+share(plans[p.id],p,t))
  const out=[]
  for(const p of w.residents){
    if(!p.alive||p.bag<2)continue
    const id=p.id,base=people[id].score
    const cache=new Map()
    const probe=b=>{
      if(b===bias[id])return undefined
      if(cache.has(b))return cache.get(b)
      const critical=w.residents.some(q=>{
        if(!q.alive||q.bag||distance(p.pos,q.pos)>1)return false
        const value=draw(w.map.seed,id,q.id,t)-50-Math.min(25,p.bonds[q.id]*8)-q.miss*20
        return (value<=b)!==(value<=bias[id])
      })
      if(!critical)return undefined
      const clone=structuredClone(w)
      const offsets=bias.slice()
      offsets[id]=b
      step(clone,offsets)
      const result=donated(clone.residents[id],t)
      cache.set(b,result)
      return result
    }
    const off=probe(base),old=probe(base+share(prev[id],p,t))
    if(off!==undefined||old!==undefined)out.push({id,off,old})
  }
  return out
}

export function auditDay(branch,day,options){
  const {s,plans,prev,checks,when:gate}=branch
  const {w}=s
  const routes=[]
  const wrap={...options.strategy,route(p,rows,t){
    const id=p.id
    const off=best(rows),old=best(rows,route(prev[id],p,rows,t))
    options.strategy.route(p,rows,t)
    const real=best(rows)
    if(real!==off||real!==old)routes.push({id,real,off,old})
  }}
  while(w.tick<day*DAY&&!w.end){
    const tick=w.tick+1
    const gifts=giftChecks(branch,tick)
    routes.length=0
    advance(s,tick,{...options,strategy:wrap})
    const blocked=new Map()
    for(const {id,off,old} of gifts){
      const real=donated(w.residents[id],tick)
      const shadow={off:off===undefined?real:off,old:old===undefined?real:old}
      if(shadow.off===real&&shadow.old===real)continue
      checks.push({tick,gate,day,id,type:'gift',real,...shadow})
      blocked.set(id,shadow)
    }
    for(const {id,real,off,old} of routes){
      const p=w.residents[id]
      if(p.last?.tick!==tick)continue // exploration can supersede a ranked destination
      assert.equal(p.last.site,real)
      const gifts=blocked.get(id)
      // If that alternative would give, it would not set out at all this tick.
      const absent=gifts?.off!=null?null:off
      const earlier=gifts?.old!=null?null:old
      if(absent!==null&&earlier!==null&&(real!==absent||real!==earlier))checks.push({tick,gate,day,id,type:'route',real,off:absent,old:earlier})
    }
  }
}

export function metrics(branch,id){
  const log=branch.log.filter(x=>x.id===id)
  const active=log.map(({gate,proposal},i)=>{
    const changes=branch.checks.filter(e=>e.gate===gate&&e.id===id)
    const effective=changes.filter(e=>e.real!==e.off)
    const days=new Set(effective.map(e=>e.day))
    const previous=log[i-1]?.proposal
    const revised=Boolean(previous?.valid&&proposal.valid&&previous.key!==proposal.key)
    return {gate,valid:proposal.valid,active:proposal.rules.length>0,revised,
      effective:effective.length,days:days.size,
      mixed:days.size>=2&&new Set(effective.map(e=>e.type)).size===2,
      versusOld:revised?changes.filter(e=>e.real!==e.old).length:0,
      distinct:revised?effective.filter(e=>e.real!==e.old).length:0}
  })
  const change=active.some((g,i)=>g.revised&&g.active&&active[i-1].active&&
    active[i-1].effective&&g.effective&&g.distinct)
  return {active,change,persist:active.some(g=>g.days>=2),mixed:active.some(g=>g.mixed)}
}
