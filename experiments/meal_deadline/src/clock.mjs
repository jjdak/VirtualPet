import assert from 'node:assert/strict'
import {route} from '../../../game/core/residents.mjs'
import {route as planBias} from '../../hybrid_strategies/src/strategy.mjs'
import {lottery,top} from '../../plan_review/src/learning.mjs'
import {memory,forecast,prediction} from '../../local_evidence/src/evidence.mjs'
import {travel} from '../../local_evidence/src/travel.mjs'

export function notebook(){
  return {...memory(),clock:{pick:{},home:{},meals:[],trips:[],open:null,due:[]}}
}
export const nextMeal=t=>Math.ceil(t/80)*80
const targets=['pick','home']
export function estimate(table,cell,slack){
  const key=cell*3+(slack<0?0:slack<5?1:2)
  const [hits,n]=table[key]??[0,0]
  const fixed=slack<0?0:.5
  return {key,n,hits,fixed,prob:slack<0?0:(hits+2)/(n+4)}
}

export function assess(m,row,p,t,back){
  const personal=prediction(m,row,t)
  // The departure tick is also a movement tick. Even a zero-step visit
  // enters pick mode before the first harvest countdown.
  const toFruit=Math.max(1,row.steps)+p.skill
  const cost=toFruit+back
  const left=nextMeal(t)-t+1
  return {site:row.site,steps:row.steps,back,cost,chance:personal.chance,
    pick:estimate(m.clock.pick,personal.cell,left-toFruit),
    home:estimate(m.clock.home,personal.cell,left-cost)}
}

// Supplemental no-model control only. Keep both estimates for the
// preregistered run, including any violations of home <= pick.
export function ordered(info){
  if(info.home.prob<=info.pick.prob)return info
  const prob=(info.home.prob+info.pick.prob)/2
  return {...info,pick:{...info.pick,prob},home:{...info.home,prob}}
}

export function bonus(info,p,policy){
  if(policy==='off')return 0
  const key=policy==='fixed'?'fixed':'prob'
  const pickWeight=p.bag===0 ? .75 : .25
  const urgency=p.bag===0?32+12*p.miss:16
  return Math.round(urgency*(pickWeight*info.pick[key]+(1-pickWeight)*info.home[key]))
}

// Evaluate the previous choice at this exact decision, without letting a
// hypothetical outcome enter memory. Both rankings reuse the same draw.
function oldChoice(w,p,m,rows,plan){
  const base=top(rows),suggestion=top(rows,planBias(plan,p,rows,w.tick))
  if(base===suggestion)return base
  const info=i=>prediction(m,rows.find(x=>x.site===i),w.tick)
  const {trust}=forecast(m,info(suggestion),info(base))
  return lottery(w.map.seed,p.id,m.trips.length)<trust?suggestion:base
}

function close(c,r,t){
  if(!r.spared){
    for(const key of targets){
      const x=r.choice[key]
      const pair=c[key][x.key]??=[0,0]
      pair[0]+=Number(r[key]!=null)
      pair[1]++
    }
  }
  r.closed=t
  c.open=null
}

export function settle(c,p,t,camp){
  const r=c.open
  if(r){
    const out=p.outings[r.index]
    if(out.spared)r.spared=true
    if(out.got===false)r.empty=true
    if(out.got===true&&r.pick==null)r.pick=t
    // At a meal tick a newly picked unit may already have been eaten.
    // Before that first meal a donor must hold >=2 units, so cannot give
    // away their last unit. No deposits occur until after arrival.
    if(r.pick!=null&&p.pos===camp)r.home=t
    if(r.spared||out.got===false||r.home!=null||t===r.deadline)close(c,r,t)
  }
  if(t%80===0&&c.due.length){
    for(const trip of c.due){
      assert.equal(trip.deadline,t)
      trip.fed=p.missed===trip.missed
      if(trip.fed)trip.via=p.job.draws>trip.draws?'公粮':'随身食物'
    }
    c.due=[]
  }
}

export function runClock(branch,until,policy='learn',skip=null){
  const pending=new Map()
  travel(branch,until,null,null,{
    rank(w,p,rows,m){
      const t=w.tick
      const old=oldChoice(w,p,m,rows,branch.plans[p.id])
      const options=rows.map(row=>{
        const back=route(w,w.map.fruit[row.site],w.map.camp).length-1
        assert(back>=0)
        const original=assess(m,row,p,t,back)
        const x=policy==='ordered'?ordered(original):original
        const extra=skip?.id===p.id&&skip.tick===t?0:bonus(x,p,policy)
        row.score+=extra
        return {...x,extra}
      })
      pending.set(p.id,{tick:t,deadline:nextMeal(t),bag:p.bag,miss:p.miss,
        draws:p.job.draws,missed:p.missed,index:p.outings.length,prior:options.find(x=>x.site===old),options})
    },
    after(w,mem){
      for(const [id,start] of pending){
        const p=w.residents[id]
        if(p.last?.tick!==w.tick)continue
        const {options,...record}=start
        record.choice=options.find(x=>x.site===p.last.site)
        const c=mem[id].clock
        assert.equal(c.open,null)
        c.trips.push(record)
        c.due.push(record)
        c.open=record
      }
      pending.clear()
      for(const p of w.residents){
        const c=mem[p.id].clock
        settle(c,p,w.tick,w.map.camp)
        // Keep one observation per actual meal, including the fourth miss.
        if(w.tick%80===0&&p.meals+p.missed===w.tick/80)c.meals.push(Number(!p.miss))
      }
    }
  })
}
