import assert from 'node:assert/strict'
import {advance} from '../../choice_outcomes/src/trial.mjs'
import {share,route} from '../../hybrid_strategies/src/strategy.mjs'
import {lottery,top} from '../../plan_review/src/learning.mjs'
import {learn,observe,prediction,forecast} from './evidence.mjs'

// Local tie signal: the other person must be on the same tile attempting
// this very harvest. A distant event or a reported sighting cannot qualify.
export function race(p,live,t){
  const visit=p.lastVisit
  if(visit?.tick!==t)return
  return live.find(q=>q.id!==p.id&&q.pos===p.pos&&q.lastVisit?.tick===t&&
    q.lastVisit.site===visit.site&&q.lastVisit.type!==visit.type)?.id
}

function settle(m,p,t,live){
  const r=m.active
  if(!r)return
  const out=p.outings[r.index]
  if(out.got!==null){
    r.result=+out.got
    r.peer=race(p,live,t)
    // Retain ordinary encounters for the player only. No feedback to the model.
    if(r.peer!=null&&r.plan===r.base)m.encounters.push({tick:t,site:r.site,peer:r.peer,result:r.result})
    learn(m,r)
  }else if(out.spared)r.missing='留果'
  else if(!p.alive)r.missing='离世'
  else if(!['go','pick'].includes(p.mode))r.missing='中止'
  else{observe(r,p,t);return}
  r.end=t
  m.active=null
}

export function travel(branch,until,force=null,stopAt=null,hooks=null){
  const {s,plans,mem,gate}=branch
  const {w}=s
  const decisions=[]
  const strategy={
    share:(p,t)=>share(plans[p.id],p,t),
    route(p,rows,tick){
      if(!rows.length)return
      hooks?.rank(w,p,rows,mem[p.id])
      const id=p.id,m=mem[id],base=top(rows),delta=route(plans[id],p,rows,tick)
      const plan=top(rows,delta)
      const info=site=>prediction(m,rows.find(r=>r.site===site),tick)
      const planInfo=info(plan),baseInfo=info(base)
      const pred=forecast(m,planInfo,baseInfo),draw=lottery(w.map.seed,id,m.trips.length)
      const use=force?.id===id&&force.tick===tick?force.use:draw<pred.trust
      decisions.push({id,gate,tick,plan,base,planInfo,baseInfo,use,draw,...pred,index:p.outings.length,
        site:use?plan:base,cell:(use?planInfo:baseInfo).cell})
      if(use)rows.forEach((r,i)=>r.score+=delta[i])
    }
  }
  while(!w.end&&w.tick<until){
    decisions.length=0
    advance(s,w.tick+1,{strategy})
    for(const r of decisions){
      const p=w.residents[r.id],m=mem[r.id]
      if(p.last?.tick!==w.tick)continue
      assert.equal(p.last.site,r.site)
      assert.equal(m.active,null)
      if(r.plan!==r.base)m.trips.push(r)
      m.active=r
    }
    for(const p of w.residents)settle(mem[p.id],p,w.tick,w.residents)
    hooks?.after(w,mem)
    if(stopAt&&stopAt())return
  }
}
