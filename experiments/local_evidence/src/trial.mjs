import {readFileSync,openSync,writeSync,closeSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {simulate} from '../../plan_review/src/world.mjs'
import {cache} from '../../plan_review/src/calls.mjs'
import {unpack} from '../../plan_review/src/report.mjs'
import {worker} from '../../hybrid_strategies/src/generate.mjs'
import {memory,feedback} from './evidence.mjs'
import {travel} from './travel.mjs'

export const seeds=[3301,3302,3303,3401,3501]
export const modes=['A','B','C']
export const original=unpack(readFileSync(new URL('../../plan_review/results/v1/proposals.jsonl',import.meta.url),'utf8')).rows
export const bank=(rows=[],infer=null)=>cache([...original,...rows],infer)

export function trial(seed,mode,ask,opts={}){
  if(!modes.includes(mode))throw RangeError('未知组别')
  const experiment=mode==='C'?{seeds,memory,travel,feedback}:{seeds}
  return simulate(seed,mode==='A'?'A':'C',ask,{...opts,ablate:false,experiment})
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
