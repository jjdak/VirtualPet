// Optional live intervention. Separately fork G3 at the selected dusk. Never
// overwrite the archived protocol or queue more than one intervention.
import {found,step,route,DAY,places} from '../../../game/core/residents.mjs'
import {illuminate} from '../../../game/core/parallel.mjs'
import {create,finish,observe} from './world.mjs'

export function intervene(seed,land,day,site=null){
  if(!Number.isInteger(seed)||seed<1701||(seed>1800&&seed!==2089)||![0,1].includes(land)||![1,6,12].includes(day))
    throw RangeError('请选择已收录的岛屿与时刻')
  const w=create(seed,seed+land*100)
  const tapes=Array(8).fill('')
  const collect=(world,mem,until)=>{
    while(!world.end && world.tick<until){
      step(world)
      if(world.tick%(DAY/2)===0)observe(world,mem)
    }
  }
  collect(w,tapes,day*DAY)
  const p=w.residents[0]
  const sites=p.alive?found(w).filter(i=>route(w,p.pos,w.map.fruit[i]).length):[]
  if(site!==null && !sites.includes(site))throw RangeError('此刻无法提示这个地点')
  const target=site??sites[0]
  const options=sites.map(i=>[i,places[i]])
  if(target===undefined)return {options}
  const pair={main:w,other:null,commands:[],fork:null,first:null}
  if(!illuminate(pair,0,target))throw Error('引光失败')
  const result={options,target}
  for(const [arm,world] of [['wait',pair.other],['hint',pair.main]]){
    const mem=tapes.slice()
    collect(world,mem,18*DAY)
    result[arm]={mem,year:finish({w:world})}
  }
  return result
}
