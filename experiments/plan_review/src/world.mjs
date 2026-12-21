import assert from 'node:assert/strict'
import {DAY,found,route as path} from '../../../game/core/residents.mjs'
import {illuminate} from '../../../game/core/parallel.mjs'
import {state,advance} from '../../choice_outcomes/src/trial.mjs'
import {gates,facts,question,snapshot,parse} from '../../hybrid_strategies/src/strategy.mjs'
import {policy} from '../../hybrid_strategies/src/island.mjs'
import {memory,feedback,travel} from './learning.mjs'

export const seeds=[3301,3302,3303,3401]
export const modes=['A','B','C']
export const arms=['wait','cue']
const options=w=>found(w).filter(i=>w.residents[0].alive&&path(w,w.residents[0].pos,w.map.fruit[i]).length)

async function review(b,d,ask,arm,ablate,describe){
  const {s,gate,last,plans,mem}=b
  const next=[]
  for(const p of s.w.residents){
    if(!p.alive)continue
    const id=p.id,info=facts(s,id,gate,last[id])
    const hasReport=b.mode==='C'&&d>4
    const report=hasReport?describe(mem[id]):''
    const read=async extra=>{
      const q=question(d,{...info,text:info.text+extra},plans[id])
      const key=[s.w.map.seed,b.mode,arm,d,id,hasReport&&!extra?'blind':'main'].join('/')
      const reply=await ask(key,q)
      return {...parse(reply,info.sites),raw:reply.raw}
    }
    const proposal=await read(report)
    const event={id,d,info:info.text,report,proposal}
    if(ablate&&hasReport&&arm==='wait'&&s.w.map.seed===3301&&d===16)event.blind=await read('')
    next[id]=proposal
    b.log.push(event)
  }
  b.gate=d;b.previous=plans;b.plans=next
  b.last=s.people.map((_,id)=>snapshot(s,id))
}

export async function simulate(seed,mode,ask,{day=12,site=null,ablate=true,beforeDay=null,experiment={}}={}){
  if(!(experiment.seeds??seeds).includes(seed)||!modes.includes(mode)||![6,12,18].includes(day))throw RangeError('无效岛屿、组别或时刻')
  const s=state(seed)
  const root={mode,s,gate:0,previous:[],plans:[],log:[],mem:s.people.map(experiment.memory??memory),
    days:[],sites:{},last:s.people.map((_,id)=>snapshot(s,id))}
  async function until(b,arm,end){
    for(let d=b.days.length+1;d<=end;d++){
      if(mode!=='A'&&gates.includes(d-1))await review(b,d-1,ask,arm,ablate,experiment.feedback??feedback)
      const {s}=b
      if(mode==='C'){
        beforeDay?.(b,d,arm)
        const move=experiment.travel??travel
        move(b,d*DAY)
      }else advance(s,d*DAY,{strategy:b.plans.length?policy(b.plans):null})
      assert.equal(s.w.tick,d*DAY)
      b.days.push(s.w.residents.map(p=>[p.picked,p.missed,p.given,+p.alive]))
      if([6,12,18].includes(d))b.sites[d]=options(s.w)
    }
  }
  await until(root,'both',day)
  const target=site??root.sites[day][0]
  if(!root.sites[day].includes(target))throw RangeError('未找到可达果地')
  const wait=structuredClone(root)
  const pair={main:s.w,commands:[],fork:null,first:null,other:null}
  assert(illuminate(pair,0,target))
  await until(wait,'wait',24)
  await until(root,'cue',24)
  return {seed,mode,day,target,wait,cue:root}
}
