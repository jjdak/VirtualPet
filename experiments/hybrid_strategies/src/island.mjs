import {state,advance} from '../../choice_outcomes/src/trial.mjs'
import {DAY,YEAR,found,route as path} from '../../../game/core/residents.mjs'
import {illuminate} from '../../../game/core/parallel.mjs'
import {gates,parse,question,facts,snapshot,share,route} from './strategy.mjs'
import assert from 'node:assert/strict'

export function policy(plans){
  return {
    share:(p,t)=>share(plans[p.id],p,t),
    route(p,rows,t){
      const values=route(plans[p.id],p,rows,t)
      rows.forEach((r,i)=>r.score+=values[i])
    }
  }
}
export function sitesAt(seed,day=6){
  const s=advance(state(seed),day*DAY)
  return sites(s.w)
}
function sites(w){
  return found(w).filter(i=>w.residents[0].alive&&path(w,w.residents[0].pos,w.map.fruit[i]).length)
}

export async function island(seed,kind,ask,{day=6,site=null,check=null,probes=false}={}){
  const initial=state(seed)
  const first={s:initial,plans:[],prev:[],when:0,last:initial.people.map((_,id)=>snapshot(initial,id)),
    log:[],checks:[],days:[]}
  async function until(branch,end,arm){
    const {s,log,days}=branch
    for(let d=s.w.tick/DAY+1;d<=end;d++){
      const gate=d-1
      if(gates.includes(gate)&&(kind==='C'||kind==='D'&&gate===4)){
        const {plans:old,when,last}=branch
        const plans=[]
        for(const p of s.w.residents){
          if(!p.alive)continue
          const id=p.id,info=facts(s,id,when,last[id])
          const read=async mode=>{
            const input=question(gate,info,old[id],mode)
            const key=[seed,arm,gate,id,mode].join('/')
            const reply=await ask(key,input)
            return {key,raw:reply.raw,...parse(reply,info.sites)}
          }
          const proposal=await read('main')
          plans[id]=proposal
          const event={id,gate,info,proposal}
          if(probes&&seed===3301&&gate===10&&arm==='wait'){
            event.blind=await read('blind')
            event.order=await read('order')
          }
          log.push(event)
        }
        branch.prev=old
        branch.plans=plans
        branch.when=gate
        branch.last=s.people.map((_,id)=>snapshot(s,id))
      }
      const options={learned:kind!=='A',strategy:branch.plans.length?policy(branch.plans):null}
      if(check&&kind==='C'&&branch.plans.length)check(branch,d,options)
      else advance(s,d*DAY,options)
      days.push(s.w.residents.map(p=>[p.meals,p.missed,p.given,p.received,p.picked,p.delivered,+p.alive]))
    }
  }
  await until(first,day,'both')
  const choices=sites(first.s.w)
  const target=site??choices[0]
  if(!choices.includes(target))throw RangeError('不可引光的果地')
  const pair={main:first.s.w,other:null,commands:[],fork:null,first:null}
  assert(illuminate(pair,0,target))
  const wait=structuredClone(first)
  wait.s.w=pair.other
  const cue=first
  for(const [arm,branch] of Object.entries({wait,cue})){
    await until(branch,YEAR/DAY,arm)
    assert.equal(branch.s.w.tick,YEAR)
  }
  return {seed,kind,day,target,choices,wait,cue}
}
