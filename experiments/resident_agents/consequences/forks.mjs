import assert from 'node:assert/strict'
import {start,advance,save,restore,year,seasons} from '../survival/world.mjs'
import {years} from '../survival/study.mjs'
import {features,probability,rate,discount,horizon} from '../survival/policy.mjs'
import {FORK} from '../../eight_intentions/world.mjs'

export const opportunities=year*2,end=year*years
const indices=Array.from({length:8},(_,i)=>i)
const blank=()=>indices.map(()=>0)
const eaten=e=>Number(Boolean(e&&!e.miss))
const dead=e=>!e?.alive
const difference=(a,b)=>a.map((v,i)=>v-b[i])

// Cache the undisturbed trajectory, including decisions that are never sampled
// on a fork. Read each policy on the original features, after exactly 24 meals.
function natural(seed,variant){
  const s=start(seed,'delayed',false,variant),rows=[],checks=[]
  for(let t=0;t<end;t++){
    rows.push(advance(s))
    if(t>=horizon-1&&t<opportunities+horizon-1)
      checks.push(s.people.map((p,i)=>s.sim.w.residents[i].alive?[...p.store.weights]:null))
  }
  return {rows,checks}
}
export function judgment(base,t,id,x){
  const e=base.rows[t].residents[id],weights=base.checks[t][id]
  if(!weights)return {after:null,credit:null}
  // This choice's additive component in the original context's logit.
  // Other choices also move the same weights, so keep the full readout separate.
  let feedback=0
  for(let j=0;j<horizon;j++){
    const r=base.rows[t+j].residents[id]
    feedback+=(r.signal??(r.miss?-1:0))*discount**j
  }
  const credit=e.allowed===false?0:rate*(Number(e.requested)-e.p)*feedback*x.reduce((n,v)=>n+v*v,0)
  return {after:probability({weights},x),credit}
}
export function verifyFork(a,b,id){
  for(const i of indices){
    const left=a.residents[i],right=b.residents[i]
    if(!left){assert.equal(right,null);continue}
    assert.equal(left.p,right.p)
    assert.equal(left.site,right.site)
    assert.equal(left.before,right.before)
    assert.equal(right.requested,i===id?!left.requested:left.requested)
  }
}

// Deltas here are alternate minus natural. The analysis normalizes to deposit
// minus keep exactly once. Times below use one-based absolute meal numbers.
export function compare(rows,state,t,settings){
  const fed=blank(),near=blank(),waitDeath=blank(),altDeath=blank(),waitFed=blank()
  // A death before the fork belongs to the shared past of both worlds.
  for(let j=0;j<t;j++)for(const [i,e] of (rows[j]?.residents??[]).entries()){
    if(e&&!e.alive)waitDeath[i]=altDeath[i]=j+1
  }
  let firstFood=null,firstDeath=null,firstMove=null,initial
  for(let j=t;j<end;j++){
    const a=rows[j],b=advance(state,j===t?settings:undefined)
    if(j===t){
      initial=b
      if(settings.flip)verifyFork(a,b,settings.flip.id)
    }
    if(!a&&!b)break
    for(const i of indices){
      const l=a?.residents[i],r=b?.residents[i]
      const d=eaten(r)-eaten(l)
      waitFed[i]+=eaten(l)
      fed[i]+=d
      if(j<t+horizon)near[i]+=d
      if(l&&!l.alive)waitDeath[i]=j+1
      if(r&&!r.alive)altDeath[i]=j+1
      if(d&&!firstFood)firstFood=[j+1,i]
      if(dead(l)!==dead(r)&&!firstDeath)firstDeath=[j+1,i]
      if(j>t&&!firstMove&&l&&r&&(l.site!==r.site||l.requested!==r.requested))firstMove=[j+1,i]
    }
  }
  return {initial,result:{fed,near,waitFed,waitDeath,altDeath,firstFood,firstDeath,firstMove}}
}
export function inspect(seed,variant='original',fixedCues=false){
  const base=natural(seed,variant),s=start(seed,'delayed',false,variant),cases=[],cues=[]
  for(let t=0;t<opportunities;t++){
    const row=base.rows[t]
    if(!row)break
    const snap=save(s),w=s.sim.w
    for(const id of indices){
      const e=row.residents[id]
      if(e?.p==null)continue
      const p=w.residents[id]
      const x=features({slot:t%2,season:Math.floor(t%year/seasons),bag:p.bag,stock:w.basket,miss:p.miss})
      assert.equal(probability(s.people[id].store,x),e.p)
      const {initial,result}=compare(base.rows,restore(snap),t,{flip:{id,t}})
      const alt=initial.residents[id]
      const deposit=e.requested?row:initial,keep=e.requested?initial:row
      const displaced=indices.filter(i=>i!==id&&keep.residents[i]?.paid&&!deposit.residents[i].paid)
      cases.push({id,t,stock:w.basket,bag:p.bag,miss:p.miss,site:e.site,p:e.p,stored:e.requested,
        executed:e.paid||alt.paid,displaced,...judgment(base,t,id,x),...result})
    }
    if(t<year)for(const kind of ['store','route']){
      if(fixedCues&&kind==='store'&&t!==0)continue
      if(kind==='store'?row.residents[0]?.p==null:t!==FORK)continue
      const {initial,result}=compare(base.rows,restore(snap),t,{reminder:{kind,t}})
      const action=r=>{
        const e=r.residents[0]
        return {site:e.site,requested:e.requested,paid:e.paid,p:e.p}
      }
      cues.push({kind,t,before:action(row),after:action(initial),...result})
    }
    assert.deepEqual(advance(s),row)
  }
  return {seed,cases,cues}
}
export function deltas(c){
  const sign=c.stored?-1:1
  const orient=a=>a.map(v=>v*sign+0)
  const status=d=>d.map(v=>Number(!v))
  return {fed:orient(c.fed),near:orient(c.near),alive:orient(difference(status(c.altDeath),status(c.waitDeath)))}
}
