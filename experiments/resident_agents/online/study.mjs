import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {isDeepStrictEqual as equal} from 'node:util'
import {replay as first} from '../run.mjs'
import {replay as archived} from '../calibration/run.mjs'
import {rebuild,branches} from '../reflection/trial.mjs'
import {playRound} from '../../eight_intentions/world.mjs'
import {begin,commands,run,year} from './world.mjs'
import {kinds,predict} from './policy.mjs'

export const seeds=Array.from({length:16},(_,i)=>2201+i)
export const schedules=['dawn','noon']
const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url)))
const round=n=>Math.round(n*1e5)/1e5
function mean(xs){return xs.length?round(xs.reduce((a,b)=>a+b,0)/xs.length):null}
const average=rows=>Object.fromEntries(Object.keys(rows[0]).map(k=>[k,mean(rows.map(r=>r[k]).filter(Number.isFinite))]))
export function metrics(rows){
  const events=rows.flat().filter(Boolean)
  const error=rows=>mean(rows.flat().filter(Boolean).map(e=>(e.probability-Number(e.got>0))**2))
  const hits=slot=>mean(rows.filter((_,i)=>i%2===slot).flat().filter(Boolean).map(e=>Number(e.got>0)))
  const missed=events.filter(e=>e.miss).length
  return {fruit:events.reduce((n,e)=>n+e.got,0),trips:events.length,missed,fed:events.length-missed,
    alive:rows.at(-1).filter(e=>e?.alive).length,empty:events.filter(e=>!e.got).length,
    diversity:mean(rows.map(row=>new Set(row.filter(Boolean).map(e=>e.site)).size)),brier:error(rows),
    early:error(rows.slice(0,12)),last:error(rows.slice(-12)),am:hits(0),pm:hits(1)}
}
function pair(a,b){
  const delta=a.map((n,i)=>n-b[i])
  return {diff:mean(delta),more:delta.filter(d=>d>0).length,same:delta.filter(d=>!d).length,less:delta.filter(d=>d<0).length}
}
const cueEffects=(a,b)=>a.map((row,t)=>row.flatMap((e,i)=>e?.site!==b[t][i]?.site?[i+1]:[]))
export async function short(collect){
  const prior=await first(read('../a1.json')),initial=rebuild(prior).world
  const history=(await archived(read('../calibration/answers.json'))).groups.direct
  const data={},examples={model:{}}
  for(const k of branches){
    const world=structuredClone(initial)
    const rows=history[k].map(({events,records})=>{
      const sites=events.map(e=>Number(e.act[1])-1)
      const actual=playRound(world,commands(world,sites))
      return events.map((e,i)=>{
        if(!e.act.startsWith('采')||['transfer','act','food','got','miss','paid','alive'].some(f=>e[f]!==actual[i][f]))throw Error('4B 轨迹与存粮规则不一致')
        return {site:sites[i],got:e.got,miss:e.miss>0,alive:e.alive,probability:({低:.25,中:.5,高:.75})[records[i].estimate]}
      })
    })
    examples.model[k]=rows
  }
  data.model={wait:metrics(examples.model.wait),light:metrics(examples.model.light),
    changes:cueEffects(examples.model.wait,examples.model.light)}
  const runs={}
  for(const kind of kinds){
    runs[kind]=[]
    for(let seed=1;seed<=64;seed++){
      const state=begin(kind,seed,initial)
      const wait=run(structuredClone(state),6),light=run(state,6,{light:true})
      const diff=cueEffects(wait,light)
      runs[kind].push({wait:metrics(wait),light:metrics(light),changed:diff[0].includes(1),others:diff.some(row=>row.some(i=>i!==1))})
      if(seed===1)examples[kind]={wait,light}
      collect?.({seed,kind,wait,light})
    }
    const group=runs[kind]
    data[kind]={wait:average(group.map(r=>r.wait)),light:average(group.map(r=>r.light)),
      changed:group.filter(r=>r.changed).length,others:group.filter(r=>r.others).length}
    if(kind!=='random')data[kind].vsRandom=pair(group.map(r=>r.wait.fruit),runs.random.map(r=>r.wait.fruit))
  }
  return {data,examples}
}
export function longIsland(seed,delay=0){
  const data={},traces={}
  for(const kind of kinds){
    const s=begin(kind,seed)
    const firstYear=run(s,year+delay)
    data[kind]={first:metrics(firstYear)}
    traces[kind]={first:firstYear}
    for(const schedule of schedules){
      const setting={late:schedule==='noon'}
      const active=run(structuredClone(s),year-delay,setting)
      const frozen=kind==='random'?active:run(structuredClone(s),year-delay,{...setting,frozen:true})
      if(!equal(active[0],frozen[0]))throw Error('分叉首餐不一致')
      // Score a snapshot on the active residents' *same* visits, never on
      // counterfactual harvests. Both checkpoints occur before a dawn.
      const errors=[]
      for(const [t,row] of active.entries())row.forEach((e,i)=>{
        if(e)errors.push((predict(s.models[i],t%2)[e.site]-Number(e.got>0))**2)
      })
      for(const [label,rows] of [[schedule,active],[schedule+'Frozen',frozen]]){
        if(kind==='random'&&label!==schedule)continue
        data[kind][label]=metrics(rows)
        data[kind][label].immediate=rows[0].filter(e=>e&&!e.alive).length
        if(label===schedule)data[kind][label].snapshotError=mean(errors)
        traces[kind][label]=rows
      }
    }
  }
  return {data,traces}
}
export function aggregate(islands){
  const stats={}
  for(const kind of kinds){
    const rows=islands.map(d=>d[kind])
    stats[kind]={}
    for(const arm of Object.keys(rows[0])){
      stats[kind][arm]=average(rows.map(row=>row[arm]))
      if(kind==='random'||!schedules.includes(arm))continue
      const comparisons={}
      for(const field of ['fruit','fed','alive','brier']){
        const current=rows.map(r=>r[arm][field])
        const compare=xs=>{
          const valid=current.map((v,i)=>[v,xs[i]]).filter(a=>a.every(Number.isFinite))
          return pair(valid.map(a=>a[0]),valid.map(a=>a[1]))
        }
        comparisons[field]={random:compare(islands.map(d=>d.random[arm][field])),
          frozen:compare(rows.map(r=>r[arm+'Frozen'][field]))}
      }
      stats[kind][arm].paired=comparisons
    }
  }
  return stats
}
export async function study(){
  const {data}=await short()
  const islands=seeds.map(seed=>({seed,...longIsland(seed).data}))
  const spring=seeds.map(seed=>({seed,...longIsland(seed,12).data}))
  return {short:data,summary:aggregate(islands),islands,postHoc:aggregate(spring),spring}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  console.log(JSON.stringify(await study()))
