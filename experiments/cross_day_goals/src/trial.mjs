import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {start,illuminate} from '../../../game/core/parallel.mjs'
import {step,found,DAY} from '../../../game/core/residents.mjs'
import {distance} from '../../../game/core/routes.mjs'
import {VERSION} from '../../../game/core/winter.mjs'

export const config=JSON.parse(readFileSync(new URL('../protocols/policy.json',import.meta.url)))
const tag=w=>createHash('sha256').update(JSON.stringify(w)).digest('hex').slice(0,16)
const bit={keep:1,give:2}
const experience=(p,before)=>Number(p.missed>before.missed)+2*Number(p.received>before.received)
const snapshot=p=>({missed:p.missed,received:p.received,given:p.given,stored:p.job.deposits})
export const key=(old,a,b)=>old+':'+a+b

export function tables(model){
  const out={main:{},reverse:{}}
  for(const r of model.policy){
    if(!/^(none|give|keep):[0-3][0-3]$/.test(r.key) || r.key in out[r.order])throw Error('bad key')
    out[r.order][r.key]=r.finish==='stop' ?
      Object.keys(config.labels).find(k=>config.labels[k]===r.raw)??'invalid':'invalid'
  }
  for(const t of Object.values(out))if(Object.keys(t).length!==48)throw Error('incomplete table')
  return out
}

export function rule(old,a,b){
  const relevant=old==='none'?a&b:b
  return relevant&1?'keep':relevant&2?'give':old
}

export function goal(line,old,a,b,table){
  const proposal=line==='A'?'none':line==='B'?rule(old,a,b):table[key(old,a,b)]
  const evidence=old==='none'?a&b:b
  const rejection=proposal==='invalid'?'format':
    proposal!=='none' && proposal!==old && !(evidence&bit[proposal])?'unsupported':null
  const adopted=rejection?'none':proposal
  const action=rejection?'reject':adopted===old?(old==='none'?'idle':'continue'):
    old==='none'?'start':adopted==='none'?'drop':'revise'
  return {proposal,adopted,action,rejection}
}

// Keep the initial condition independent of policy and player intervention.
export function enroll(seed){
  const pair=start(seed,VERSION),w=pair.main
  let prev=w.residents.map(()=>0)
  for(let d=1;d<=21 && !w.end;d++){
    const before=w.residents.map(snapshot)
    for(let j=0;j<DAY;j++)step(w)
    const today=w.residents.map((p,i)=>experience(p,before[i]))
    for(let k=0;k<8;k++){
      const id=(seed+k)%8
      if(w.residents[id].alive && (prev[id]&today[id]))
        return {pair,id,initial:[prev[id],today[id]]}
    }
    prev=today
  }
  return null
}

export function chance(w,p){
  if(!p.alive || p.bag!==2 || (p.mode==='pick' && p.wait===1))return false
  const camp=p.pos===w.map.camp && ['rest','choose','return'].includes(p.mode)
    && !p.job.offered && w.basket<w.winter.capacity
  return camp || w.residents.some(q=>q.alive && !q.bag && distance(p.pos,q.pos)<=1)
}
function allocation(p,before){
  if(p.given>before.given)return 'gift'
  if(p.job.deposits>before.stored)return 'store'
  return 'retain'
}

// Apply a bounded preference for one choice, never a persistent change to personality.
// A same-tick twin has identical state including counters and the seeded random draws.
export function decideStep(w,id,intent){
  const p=w.residents[id]
  if(!chance(w,p)){step(w);return null}
  const before=snapshot(p),base=p.generosity
  const twin=intent==='none'?null:structuredClone(w)
  const sign=intent==='give'?1:intent==='keep'?-1:0
  p.generosity=Math.min(100,Math.max(0,base+config.delta*sign))
  try{step(w)}finally{p.generosity=base}
  if(twin)step(twin)
  const actual=allocation(p,before)
  const plain=twin?allocation(twin.residents[id],before):actual
  const directed=intent==='give'?plain==='retain' && actual!=='retain':
    intent==='keep' && plain!=='retain' && actual==='retain'
  return {tick:w.tick,plain,actual,directed}
}

const total=(w,id)=>{
  const others=w.residents.filter(p=>p.id!==id)
  const p=w.residents[id]
  return {miss:p.missed,dead:+!p.alive,peerMiss:others.reduce((a,r)=>a+r.missed,0),
    peerDead:others.filter(r=>!r.alive).length,gifts:p.given,stored:p.job.deposits}
}

export function run(w,id,initial,line,table){
  const origin=total(w,id),days=[]
  let old='none',[a,b]=initial
  for(let day=1;day<=3;day++){
    const p=w.residents[id],before=snapshot(p)
    const review=p.alive?goal(line,old,a,b,table):
      {proposal:null,adopted:'none',action:'dead',rejection:null}
    const intent=review.adopted
    let chances=0
    const flips=[]
    for(let j=0;j<DAY && !w.end;j++){
      const e=decideStep(w,id,intent)
      if(e)chances++
      if(e && e.actual!==e.plain)flips.push(e)
    }
    const daily=Object.fromEntries(Object.entries(snapshot(p)).map(([k,v])=>[k,v-before[k]]))
    const met=intent==='none'?null:p.alive && (intent==='keep'?daily.missed===0:daily.given+daily.stored>0)
    days.push({input:p.alive||review.action!=='dead'?key(old,a,b):null,...review,
      chances,flips,...daily,met,alive:p.alive})
    old=intent;a=b;b=experience(p,before)
    if(w.end)break
  }
  const net=Object.fromEntries(Object.entries(total(w,id)).map(([k,v])=>[k,v-origin[k]]))
  return {days,net,final:tag(w)}
}

export function island(seed,table){
  const startState=enroll(seed)
  if(!startState)return {seed,skip:true}
  const {pair,id,initial}=startState
  const row={seed,id,initial,tick:pair.main.tick,worlds:{}}
  for(const mode of ['wait','hint']){
    if(mode==='hint'){
      const site=found(pair.main).find(i=>illuminate(pair,0,i))
      if(site===undefined)continue
      row.site=site
    }
    const w=pair.main
    const lines={origin:tag(w)}
    for(const line of ['A','B','C'])lines[line]=run(structuredClone(w),id,initial,line,table)
    row.worlds[mode]=lines
  }
  return row
}
