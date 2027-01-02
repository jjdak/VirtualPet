import {isDeepStrictEqual as equal} from 'node:util'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {names,places} from '../../../game/core/residents.mjs'
import {FORK} from '../../eight_intentions/world.mjs'
import {start,advance,year} from './world.mjs'
import {run,seeds,years,impact} from './study.mjs'

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
const compact=trace=>trace.map(({metrics:m,readout})=>{
  const living=readout.flatMap((p,i)=>p?[i]:[])
  if(living.length!==m.alive)throw Error('人数不一致')
  return [m.stock,m.private,m.winterDraws,m.winterMissed,m.alive,m.fed,m.paid,m.winterDeaths,living]
})
function detail(row){
  const e=row.residents[0]
  return {p:e.p,requested:e.requested,paid:e.paid,bag:e.bag,site:e.site,got:e.got,stock:row.stock}
}
export function cases(seed){
  const baseline=start(seed)
  const wait=run(structuredClone(baseline),years)
  const options=[]
  for(let t=0;t<year;t++){
    const row=wait[0].rows[t]
    const e=row?.residents[0]
    if(e?.p!=null||t===FORK){
      const kindList=e?.p==null?[]:['store']
      if(t===FORK)kindList.push('route')
      for(const kind of kindList){
        const reminder={kind,t}
        const alt=advance(structuredClone(baseline),{reminder})
        const item={kind,t,before:detail(row),after:detail(alt)}
        // Even when the sampled action agrees, a changed probability can
        // change a later gradient. Always simulate through the end.
        const other=run(start(seed),years,{reminder})
        item.impact=impact(wait,other,t)
        if(!equal(row.residents.slice(1).map(x=>x&&[x.requested,x.site]),alt.residents.slice(1).map(x=>x&&[x.requested,x.site]))||
          !equal(other[0].rows.slice(0,t),wait[0].rows.slice(0,t))||!equal(alt,other[0].rows[t]))throw Error('提醒分叉不一致')
        item.years=compact(other)
        for(let y=0;y<years&&!item.peer;y++)for(let r=0;r<year&&!item.peer;r++){
          const a=wait[y].rows[r],b=other[y].rows[r]
          const id=a?.residents.findIndex((x,i)=>{
            const z=b?.residents[i]
            return i>0&&x&&z&&(x.site!==z.site||x.requested!==z.requested)
          })
          if(id>0)item.peer={id,time:y*year+r}
        }
        options.push(item)
      }
    }
    advance(baseline)
  }
  return {seed,wait:compact(wait),options}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const {standard,large}=JSON.parse(read('../../../docs/game/a23/study.json'))
  const islands=seeds.map((seed,i)=>{
    const result=cases(seed)
    const ref=standard.islands[i]
    for(const kind of ['store','route']){
      const item=result.options.find(x=>x.kind===kind)
      if(!equal(item.impact,ref[kind]))throw Error('与预注册干预不一致')
    }
    return result
  })
  const payload={islands,names,places,standard:standard.summary,large:large.summary}
  if(process.argv[2]==='data')console.log(JSON.stringify(payload))
  else console.log(read('view.html').replace('/*DATA*/',()=>JSON.stringify(payload).replaceAll('<','\\u003c')))
}
