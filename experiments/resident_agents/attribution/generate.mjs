import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {availableParallelism} from 'node:os'
import {writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {variants} from '../survival/world.mjs'
import {inspect} from '../consequences/forks.mjs'

if(!isMainThread){
  const {seed,variant,dir}=workerData
  const result=inspect(seed,variant,true)
  writeFileSync(join(dir,seed+'-'+variant+'.json'),JSON.stringify(result))
  parentPort.postMessage(result.cases.length)
}else{
  const dir=process.argv[2]
  if(!dir)throw Error('请指定本机临时输出目录')
  mkdirSync(dir,{recursive:true})
  const jobs=Array.from({length:16},(_,i)=>variants.map(variant=>({seed:2501+i,variant,dir}))).flat()
  async function next(){
    while(jobs.length){
      const job=jobs.shift()
      const n=await new Promise((resolve,reject)=>{
        const worker=new Worker(new URL(import.meta.url),{workerData:job})
        worker.once('message',resolve)
        worker.once('error',reject)
      })
      console.error(job.seed,job.variant,n)
    }
  }
  await Promise.all(Array.from({length:Math.min(6,availableParallelism())},next))
}
