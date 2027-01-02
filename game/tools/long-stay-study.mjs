// Three-year paired validation uses unseen seeds; the 60-year life study
// uses a third set. Two worker threads, stable assignment, no user saves.
import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'
import {initialPrior} from '../core/learning/store-prior.mjs'
import {mergePackets,runIsland,totals} from '../core/learning/islands.mjs'

if(!isMainThread){
  parentPort.postMessage(workerData.map(job=>runIsland(job)))
}else{
  async function run(jobs){
    const [even,odd]=await Promise.all([0,1].map(j=>new Promise((resolve,reject)=>{
      const worker=new Worker(new URL(import.meta.url),{workerData:jobs.filter((_,i)=>i%2===j)})
      worker.once('message',resolve);worker.once('error',reject)
    })))
    return jobs.map((_,i)=>[even,odd][i%2][i>>1])
  }
  const jobs=(seed,n,base,years=3)=>Array.from({length:n},(_,i)=>({base,seed:seed+i,years,village:true}))
  const baseline=initialPrior()
  let base=baseline
  const checkpoints=[]
  for(let i=0;i<3;i++){
    const training=await run(jobs(48000+i*16,16,base))
    base=mergePackets(base,true,training.map(r=>r.update))
    checkpoints.push(base)
  }
  const measures=['seed','alive','fed','missed','turns']
  const tests=[]
  for(const prior of [baseline,...checkpoints]){
    const rows=await run(jobs(49000,32,prior))
    tests.push({round:prior.round,...totals(rows),rows:rows.map(r=>measures.map(k=>r[k]))})
  }
  const long=await run(jobs(50000,24,baseline,60))
  const life=long.map(({update,...stats})=>stats)
  console.log(JSON.stringify({trainStarts:[48000,48016,48032],trainCount:16,validationYears:3,
    measures,checkpoints,tests,lifeYears:60,life},null,2))
}
