import {readFileSync,openSync,writeSync,closeSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {worker} from '../../hybrid_strategies/src/generate.mjs'
import {load} from '../../hybrid_strategies/src/report.mjs'
import {simulate,seeds,modes} from './world.mjs'

const prior=load(readFileSync(new URL('../../hybrid_strategies/results/v1/proposals.jsonl',import.meta.url),'utf8'))
export const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex')
export function cache(rows=[],infer=null){
  const old=new Map(prior.rows.map(row=>[row.digest,row]))
  const local=new Map(rows.map(row=>[row.digest,row]))
  if(rows.length!==local.size)throw Error('重复提案')
  const used=new Set()
  const ask=async(key,q)=>{
    const digest=hash(q)
    let row=local.get(digest)??old.get(digest)
    if(!row){
      if(!infer)throw Error('缺少相同输入的提案 '+key)
      const reply=await infer({key,digest,user:q.user},q)
      row={reply,user:q.user}
      local.set(digest,row)
    }
    if(q.user!==row.user)throw Error('输入变化')
    used.add(digest)
    return row.reply
  }
  return {ask,used}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const fd=openSync(process.argv[2],'wx')
  const save=x=>writeSync(fd,JSON.stringify(x)+'\n')
  try{
    await worker(async(meta,ask)=>{
      save({meta})
      let count=0
      const bank=cache([],async (entry,q)=>{
        const reply=await ask(q)
        save({...entry,reply})
        console.log(++count,entry.key,reply.ms,reply.finish)
        return reply
      })
      for(const seed of seeds){
        const worlds=[]
        for(const mode of modes)worlds.push(await simulate(seed,mode,bank.ask))
        if(new Set(worlds.map(x=>x.target)).size!==1)throw Error('引光地点不一致')
        console.log('done',seed)
      }
    })
  }finally{closeSync(fd)}
}
