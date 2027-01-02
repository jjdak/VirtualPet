import {Worker,isMainThread,workerData,parentPort} from 'node:worker_threads'
import {readFileSync} from 'node:fs'
import {initialPrior,copyPrior} from '../../../game/core/learning/store-prior.mjs'
import {openIsland,saveGame} from '../../../game/core/lanterns.mjs'
import {simulate,aggregate} from './pool.mjs'

if(!isMainThread){
  const {tasks,prior,training}=workerData
  parentPort.postMessage(tasks.map(seed=>[seed,simulate(seed,prior,training)]))
}else if(process.argv[2]==='sample'){
  const prior=copyPrior(JSON.parse(readFileSync(process.argv[3],'utf8')))
  console.log(saveGame(openIsland(2901,prior)))
}else{
  const parallel=Number(process.argv[2]??4)
  if(!Number.isInteger(parallel)||parallel<1||parallel>16)throw Error('指定 1～16 个工作线程')
  const seeds=(start,n)=>Array.from({length:n},(_,i)=>start+i)
  async function batch(ids,prior,training){
    const groups=Array.from({length:parallel},(_,i)=>ids.filter((_,j)=>j%parallel===i))
    const out=await Promise.all(groups.map(tasks=>new Promise((resolve,reject)=>{
      const worker=new Worker(new URL(import.meta.url),{workerData:{tasks,prior,training}})
      worker.once('message',resolve)
      worker.once('error',reject)
      worker.once('exit',code=>{if(code)reject(Error('工作线程退出 '+code))})
    })))
    return out.flat().sort((a,b)=>a[0]-b[0]).map(pair=>pair[1])
  }
  const checkpoints=[initialPrior()]
  for(let round=0;round<3;round++){
    const prior=checkpoints.at(-1)
    checkpoints.push(aggregate(prior,await batch(seeds(2701+16*round,16),prior,true)))
  }
  const heldOut=seeds(2801,32)
  const results=[]
  for(const prior of checkpoints){
    const rows=await batch(heldOut,prior,false)
    const total=k=>rows.reduce((n,r)=>n+r[k],0)
    const cmp=k=>[1,0,-1].map(sign=>rows.filter((r,i)=>Math.sign(r[k]-(results[0]?.rows[i]??r)[k])===sign).length)
    results.push({prior,first:total('first'),alive:total('alive'),fed:total('fed'),stored:total('stored'),
      survivalWDL:cmp('alive'),mealsWDL:cmp('fed'),minDistinct:Math.min(...rows.map(r=>r.distinct)),rows})
  }
  const summary={heldOut,results:results.map(({rows,...rest})=>rest),
    byIsland:heldOut.map((seed,i)=>[seed,...results.map(r=>r.rows[i].alive),...results.map(r=>r.rows[i].fed)])}
  console.log(JSON.stringify(summary,null,2))
}
