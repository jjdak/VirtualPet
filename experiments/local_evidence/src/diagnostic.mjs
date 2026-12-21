// Post-hoc checks only. Run the frozen archive again, without changing actions.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {unpack} from '../../plan_review/src/report.mjs'
import {simulate} from '../../plan_review/src/world.mjs'
import {hash} from '../../plan_review/src/calls.mjs'
import {memory,feedback} from './evidence.mjs'
import {race,travel} from './travel.mjs'
import {seeds,modes,bank,trial} from './trial.mjs'

const read=name=>readFileSync(new URL('../results/v1/'+name,import.meta.url),'utf8')
const {ask}=bank(unpack(read('proposals.jsonl')).rows)
const meals={},observations=[]
for(const mode of modes){
  let eaten=0,missed=0
  for(const seed of seeds){
    const {wait}=await trial(seed,mode,ask)
    eaten+=wait.s.w.eaten
    for(const p of wait.s.w.residents)missed+=p.missed
    if(mode!=='C')continue
    let arm,attempts=0,split=0,coincident=0,disputes=0
    function inspect(b,until){
      const {w}=b.s
      travel(b,until,null,()=>{
        if(arm==='cue')return
        for(const p of w.residents){
          if(p.lastVisit?.tick!==w.tick)continue
          attempts++
          const peers=w.residents.filter(q=>q.id!==p.id&&p.pos===q.pos&&q.lastVisit?.tick===w.tick&&
            q.lastVisit.site===p.lastVisit.site)
          if(peers.length)coincident++
          if(race(p,peers,w.tick)==null)continue
          split++
          if(b.mem[p.id].trips.at(-1)?.end===w.tick)disputes++
        }
      })
    }
    const again=await simulate(seed,'C',ask,{ablate:false,experiment:{seeds,memory,feedback,travel:inspect},
      beforeDay:(_,d,key)=>{arm=key}})
    assert.equal(hash(wait),hash(again.wait))
    assert.equal(attempts,wait.mem.reduce((sum,m)=>sum+m.all[1],0))
    observations.push({seed,attempts,coincident,split,disputes})
  }
  meals[mode]={eaten,missed,missRate:missed/(missed+eaten)}
}
console.log(JSON.stringify({meals,observations},null,2))
