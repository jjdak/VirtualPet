// Policy work only. Separately time a full-rate population and a staggered
// schedule with one eighth of it awake per tick, never duplicating feedback.
import {create,choose,learn} from './policy.mjs'
import {cpus} from 'node:os'
const rows=[]
for(const count of [8,128,1024])for(const stride of [1,8]){
  const models=Array.from({length:count},(_,id)=>create('network',3301,id))
  let sum=0,t=0
  function loop(){
    for(let n=0;n<32;n++,t++){
      for(let i=t%stride;i<count;i+=stride){
        const m=models[i],turn=m.updates
        const {site}=choose(m,3301,turn)
        learn(m,turn%2,site,(site+turn)%3!==0)
        sum+=site
      }
    }
  }
  loop()
  const samples=[]
  for(let r=0;r<7;r++){
    const start=performance.now()
    loop()
    samples.push((performance.now()-start)/32)
  }
  if(models.some(m=>m.updates!==256/stride))throw Error('调度遗漏')
  rows.push({count,stride,perTick:count/stride,medianMs:+samples.sort((a,b)=>a-b)[3].toFixed(5),sum})
}
console.log(JSON.stringify({cpu:cpus()[0].model,platform:process.platform,arch:process.arch,node:process.version,rows},null,2))
