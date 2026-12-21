import assert from 'node:assert/strict'
import {advance} from '../../choice_outcomes/src/trial.mjs'
import {share,route} from '../../hybrid_strategies/src/strategy.mjs'

export function memory(){
  return {plan:[0,0],base:[0,0],trips:[],pending:null}
}
export const rate=([got,n])=>(got+1)/(n+2)
export function forecast({plan,base}){
  const p=rate(plan),b=rate(base)
  const pooled=rate([plan[0]+base[0],plan[1]+base[1]])
  return {p,b,pooled,trust:Math.max(.1,Math.min(.9,.5+(p-b)))}
}
export function feedback(m){
  return '我过去遇到选路分歧时，按计划采到/尝试 '+m.plan.join('/')+'，按原路 '+m.base.join('/')+
    '。0/0 表示没有证据。只见过自己走的路，请据此检验并调整目标。'
}
// Draw by personal conflict number. A new hint cannot shift another person's stream.
export function lottery(seed,id,n){
  let x=seed^Math.imul(id+31,0x9e3779b1)^Math.imul(n+11,0x85ebca6b)
  x=Math.imul(x^x>>>16,0x7feb352d)
  x=Math.imul(x^x>>>15,0x846ca68b)
  return ((x^x>>>16)>>>0)/4294967296
}

export function top(rows,add){
  let best=-Infinity,site=null
  rows.forEach((r,i)=>{
    const v=r.score+(add?.[i]??0)
    if(v>best||v===best&&r.site<site){site=r.site;best=v}
  })
  return site
}

export function settle(m,p,t){
  const r=m.pending
  if(!r)return
  const out=p.outings[r.index]
  if(out.got!==null){
    r.result=+out.got
    const counts=m[r.use?'plan':'base']
    counts[0]+=r.result
    counts[1]++
  }else if(out.spared)r.missing='留果'
  else if(!p.alive)r.missing='离世'
  else if(!['go','pick'].includes(p.mode)||p.outings.length>r.index+1)r.missing='中止'
  else return
  r.end=t
  r.after=forecast(m).trust
  m.pending=null
}

export function travel(branch,until,force=null,stopAt=null){
  const {s,plans,previous,mem,gate}=branch
  const {w}=s
  const decisions=[]
  const strategy={
    share:(p,t)=>share(plans[p.id],p,t),
    route(p,rows,tick){
      const id=p.id,m=mem[id],base=top(rows)
      const delta=route(plans[id],p,rows,tick)
      const plan=top(rows,delta)
      const old=top(rows,route(previous[id],p,rows,tick))
      const pred=forecast(m),draw=lottery(w.map.seed,id,m.trips.length)
      const use=force?.id===id&&force.tick===tick?force.use:draw<pred.trust
      if(base!==plan)decisions.push({id,gate,tick,plan,base,old,use,draw,...pred,index:p.outings.length})
      if(use)rows.forEach((r,i)=>r.score+=delta[i])
    }
  }
  while(!w.end&&w.tick<until){
    decisions.length=0
    advance(s,w.tick+1,{strategy})
    for(const r of decisions){
      const p=w.residents[r.id],m=mem[r.id]
      if(p.last?.tick!==w.tick)continue
      assert.equal(p.last.site,r.use?r.plan:r.base)
      assert.equal(m.pending,null)
      m.trips.push(r)
      m.pending=r
    }
    for(const p of w.residents)settle(mem[p.id],p,w.tick)
    if(stopAt&&stopAt())return
  }
}
