import {readFileSync,openSync,writeSync,closeSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {simulate} from '../../plan_review/src/world.mjs'
import {unpack} from '../../plan_review/src/report.mjs'
import {seeds as oldSeeds,bank as cache} from '../../local_evidence/src/trial.mjs'
import {feedback} from '../../local_evidence/src/evidence.mjs'
import {worker} from '../../hybrid_strategies/src/generate.mjs'
import {notebook,runClock} from './clock.mjs'

export const seeds=[...oldSeeds,3601]
export const modes=['A','B','C']
const prior=unpack(readFileSync(new URL('../../local_evidence/results/v1/proposals.jsonl',import.meta.url),'utf8')).rows
export const bank=(rows=[],infer=null)=>cache([...prior,...rows],infer)
export function trial(seed,mode,ask,opts={}){
  if(!modes.includes(mode))throw RangeError('未知组别')
  const travel=(branch,end)=>runClock(branch,end,mode==='B'?'off':'learn')
  return simulate(seed,mode==='A'?'A':'C',ask,{...opts,ablate:false,experiment:{seeds,memory:notebook,travel,feedback}})
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const fd=openSync(process.argv[2],'wx')
  const save=x=>writeSync(fd,JSON.stringify(x)+'\n')
  try{
    await worker(async(meta,infer)=>{
      save({meta})
      let n=0
      const {ask}=bank([],async(entry,q)=>{
        const reply=await infer(q)
        save({...entry,reply})
        console.log(++n,entry.key,reply.ms,reply.finish)
        return reply
      })
      for(const seed of seeds){
        const targets=[]
        for(const mode of modes)targets.push((await trial(seed,mode,ask)).target)
        if(new Set(targets).size>1)throw Error('提示地点不一致')
        console.log('done',seed)
      }
    })
  }finally{closeSync(fd)}
}
