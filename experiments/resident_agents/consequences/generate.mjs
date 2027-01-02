import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads'
import {availableParallelism} from 'node:os'
import {seeds} from '../survival/study.mjs'
import {inspect} from './forks.mjs'

if(!isMainThread){
  parentPort.postMessage(inspect(workerData))
}else{
  const pending=[...seeds],data=[]
  async function next(){
    while(pending.length){
      const seed=pending.shift()
      const island=await new Promise((resolve,reject)=>{
        const worker=new Worker(new URL(import.meta.url),{workerData:seed})
        worker.once('message',resolve)
        worker.once('error',reject)
      })
      console.error(seed,island.cases.length)
      data.push(island)
    }
  }
  await Promise.all(Array.from({length:Math.min(4,availableParallelism())},next))
  console.log(JSON.stringify(data.sort((a,b)=>a.seed-b.seed)))
}
