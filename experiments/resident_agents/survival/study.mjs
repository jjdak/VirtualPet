import {pathToFileURL} from 'node:url'
import {start,modes,year,seasons,holdings,readSeason,advance} from './world.mjs'
import {FORK} from '../../eight_intentions/world.mjs'

export const seeds=Array.from({length:16},(_,i)=>2301+i)
export const years=10
const round=x=>Math.round(x*1e5)/1e5 + 0 // Normalize -0 for lossless JSON comparison.
const sum=xs=>xs.reduce((a,b)=>a+b,0)
const avg=xs=>xs.length?round(sum(xs)/xs.length):null
const total=(rows,key)=>sum(rows.map(r=>r[key]))
const average=rows=>Object.fromEntries(Object.keys(rows[0]).map(key=>[key,avg(rows.map(r=>r[key]).filter(Number.isFinite))]))
const present=rows=>rows.flatMap(r=>r?.residents.filter(Boolean)??[])
const count=(events,f)=>events.reduce((n,e)=>n+Number(f(e)),0)
export function tally(rows){
  const events=present(rows)
  const opportunities=count(events,e=>e.p!==null)
  const requests=count(events,e=>e.requested)
  const missed=count(events,e=>e.miss>0)
  return {opportunities,requests,paid:count(events,e=>e.paid),rate:opportunities?round(requests/opportunities):null,
    drew:count(events,e=>e.drew),missed,fed:events.length-missed,skipped:count(events,e=>e.eat===false),
    eatChoices:count(events,e=>e.eat!==null),fruit:count(events,e=>e.got)}
}
function annual(s,settings){
  const rows=[],before=holdings(s)
  let winter
  for(let j=0;j<year;j++){
    if(j===3*seasons)winter=holdings(s)
    rows.push(advance(s,settings))
  }
  const autumn=tally(rows.slice(2*seasons,3*seasons))
  const earlier=tally(rows.slice(0,2*seasons))
  const cold=tally(rows.slice(3*seasons))
  const end=holdings(s)
  return {rows,metrics:{...tally(rows),initial:before.alive,pre:winter.alive,stock:winter.stock,private:winter.private,lost:winter.lost,
    alive:end.alive,winterDeaths:winter.alive-end.alive,winterDraws:cold.drew,winterFed:cold.fed,winterMissed:cold.missed,
    autumn:autumn.rate,earlier:earlier.rate,fallOpportunities:autumn.opportunities,fallRequests:autumn.requests,
    priorOpportunities:earlier.opportunities,priorRequests:earlier.requests},readout:readSeason(s),intake:readSeason(s,'eat')}
}
export function run(s,n,settings={}){
  const trace=[]
  for(let i=0;i<n;i++)trace.push(annual(s,settings))
  return trace
}
const fields=['fed','missed','fruit','paid','opportunities','requests','drew','winterDeaths','winterFed','winterMissed','winterDraws',
  'skipped','eatChoices','fallOpportunities','fallRequests','priorOpportunities','priorRequests']
function totals(series){
  const r=Object.fromEntries(fields.map(k=>[k,total(series,k)]))
  const {alive}=series.at(-1)
  return {...r,alive,meanStock:avg(series.map(v=>v.stock)),meanPrivate:avg(series.map(v=>v.private)),lost:avg(series.map(v=>v.lost))}
}
function probes(trace){
  // Compare the very same final survivors, even at the first checkpoint.
  return trace.at(-1).readout.flatMap((last,id)=>last?[{id,first:trace[0].readout[id],last,eatFirst:trace[0].intake[id],eatLast:trace.at(-1).intake[id]}]:[])
}
function summarize(records){
  const all=records.flatMap(r=>r.probes)
  const personal=key=>{
    const bySeason=[0,1,2,3].map(j=>avg(all.map(p=>p[key][j])))
    const gap=all.map(p=>p[key][2]-(p[key][0]+p[key][1])/2)
    return {bySeason,autumnGap:avg(gap),positive:gap.filter(x=>x>0).length}
  }
  const totals=average(records.map(r=>r.total))
  return {totals,annual:Array.from({length:years},(_,i)=>average(records.map(r=>r.annual[i]))),
    survivors:all.length,eatFirst:avg(all.map(p=>avg(p.eatFirst))),eatLast:avg(all.map(p=>avg(p.eatLast))),first:personal('first'),last:personal('last'),
    repeated:all.filter(p=>[p.first,p.last].every(x=>x[2]>(x[0]+x[1])/2)).length}
}
const compact=trace=>{
  const annual=trace.map(x=>x.metrics)
  return {annual,total:totals(annual),probes:probes(trace)}
}
function paired(a,b){
  const result={}
  for(const field of ['fed','alive','winterFed','winterDeaths','paid','meanStock','meanPrivate']){
    const d=a.map((r,i)=>r.total[field]-b[i].total[field])
    result[field]={difference:avg(d),more:d.filter(x=>x>0).length,equal:d.filter(x=>x===0).length,less:d.filter(x=>x<0).length}
  }
  return result
}
export function impact(wait,other,t){
  const row=wait[0].rows[t],alt=other[0].rows[t]
  const a=row.residents[0],b=alt.residents[0]
  let others=false,first=null
  for(let y=0;y<wait.length;y++)for(let n=0;n<year;n++){
    for(let i=0;i<8;i++){
      const l=wait[y].rows[n]?.residents[i],r=other[y].rows[n]?.residents[i]
      if(l&&r&&(l.requested!==r.requested||l.site!==r.site)){
        if(first===null)first=y*year+n
        if(i!==0)others=true
      }
    }
  }
  const A=totals(wait.map(r=>r.metrics)),B=totals(other.map(r=>r.metrics))
  return {changed:a.requested!==b.requested||a.site!==b.site,others,first,fed:B.fed-A.fed,alive:B.alive-A.alive,
    stock:other[0].metrics.stock-wait[0].metrics.stock}
}
export function island(seed,large=false){
  const result={seed},s=start(seed,'delayed',large)
  const first=run(s,1)
  const frozen=first.concat(run(structuredClone(s),years-1,{freeze:true}))
  const active=first.concat(run(s,years-1))
  result.delayed=compact(active)
  result.frozen=compact(frozen)
  for(const kind of modes)if(kind!=='delayed'&&(!large||kind!=='ration'))result[kind]=compact(run(start(seed,kind,large),years))
  if(large)return result
  for(const [kind,t] of [['store',0],['route',FORK]]){
    const other=run(start(seed),years,{reminder:{kind,t}})
    result[kind]=impact(active,other,t)
  }
  return result
}
function studyGroup(large){
  const rows=seeds.map(seed=>island(seed,large))
  const groups=[...modes,'frozen'].filter(k=>!large||k!=='ration')
  const summary={},vs={},cues={}
  for(const kind of groups){
    const group=rows.map(r=>r[kind])
    const report=summarize(group)
    if(kind!=='ration'){delete report.eatFirst;delete report.eatLast}
    if(kind==='always'){
      delete report.first;delete report.last;delete report.repeated
    }
    summary[kind]=report
    if(kind!=='delayed')vs[kind]=paired(rows.map(r=>r.delayed),group)
  }
  if(!large)for(const kind of ['store','route']){
    const a=rows.map(r=>r[kind])
    cues[kind]={changed:count(a,x=>x.changed),others:count(a,x=>x.others),alive:avg(a.map(r=>r.alive)),fed:avg(a.map(r=>r.fed))}
  }
  const islands=rows.map(r=>{
    const row=large?{seed:r.seed}:{seed:r.seed,store:r.store,route:r.route}
    for(const kind of groups)row[kind]=r[kind].total
    return row
  })
  return {summary,vs,cues,islands}
}
export function study(){
  return {standard:studyGroup(false),large:studyGroup(true)}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  console.log(JSON.stringify(study()))
