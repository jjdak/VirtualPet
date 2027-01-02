// First observable differences on any island, using natural policy decisions.
import {start,advance,variants} from '../survival/world.mjs'
import {names} from '../../../game/core/residents.mjs'
import {end} from '../consequences/forks.mjs'
const seed=Number(process.argv[2])
const worlds=variants.map(v=>start(seed,'delayed',false,v))
const records=Object.fromEntries(variants.map(v=>[v,{}]))
for(let t=0;t<end;t++){
  const steps=worlds.map(s=>advance(s))
  for(const [j,step] of steps.entries())for(const [id,e] of (step?.residents??[]).entries()){
    const a=steps[0]?.residents[id]
    if(!e||!a)continue
    for(const key of ['p','requested','paid','site','miss','alive']){
      if(e[key]!==a[key])records[variants[j]][key]??={meal:t+1,name:names[id],original:a[key],alternative:e[key]}
    }
  }
}
console.log(JSON.stringify({seed,records},null,2))
