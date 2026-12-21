import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {seeds,modes,trial,bank} from './trial.mjs'
import {labels} from './evidence.mjs'
import {travel} from './travel.mjs'
import {recorder} from '../../plan_review/src/audit.mjs'
import {hash} from '../../plan_review/src/calls.mjs'
import {unpack} from '../../plan_review/src/report.mjs'

export async function compare(seed,ask,{day=12,site=null}={}){
  const available={},worlds={}
  let target
  for(const mode of modes){
    const audit=recorder(day,mode==='C'?travel:undefined)
    const run=await trial(seed,mode,ask,{day,site,beforeDay:audit.beforeDay})
    target??=run.target
    assert.equal(run.target,target)
    for(const [key,ids] of Object.entries(run.wait.sites)){
      available[key]=available[key]?.filter(i=>ids.includes(i))??ids
    }
    worlds[mode]={}
    for(const arm of ['wait','cue']){
      const b=run[arm]
      const out=worlds[mode][arm]={digest:hash(b.s),end:b.days.at(-1)}
      if(mode==='A')continue
      out.people=b.mem.map(m=>({plan:m.plan,base:m.base,encounters:m.encounters,trips:m.trips.map(r=>({...r,...audit.check(r,arm)}))}))
      out.log=b.log
      out.days=b.days
    }
  }
  return {seed,day,target,available,worlds}
}

const count=(items,fn)=>items.filter(fn).length
const chosen=r=>r.use?r.p:r.b
const direction=r=>r.reason==='可能选对'||r.reason==='可能误判'
const balance=trips=>({n:trips.length,better:count(trips,r=>r.result>r.other),
  worse:count(trips,r=>r.result<r.other),equal:count(trips,r=>r.result===r.other)})
const brier=(rows,get)=>rows.length?+(rows.reduce((sum,r)=>sum+(get(r)-r.result)**2,0)/rows.length).toFixed(5):null

export function metrics(people,local){
  const all=people.flatMap(p=>p.trips)
  const valid=all.filter(r=>r.result!=null)
  const paired=valid.filter(r=>r.other!=null)
  const stat={disputes:all.length,valid:valid.length,missing:all.length-valid.length,
    brier:brier(valid,chosen),paired:balance(paired)}
  if(!local)return stat
  const verdicts=paired.filter(direction)
  const changes=paired.filter(r=>r.use!==(r.draw<r.old.trust))
  const independent=paired.filter(r=>r.use!==(r.draw<Math.min(.9,Math.max(.1,.5+r.gap))))
  return {...stat,oldOnSame:brier(valid,r=>chosen(r.old)),pooled:brier(valid,r=>r.pooled),
    half:brier(valid,()=>.5),categories:Object.fromEntries(labels.map(label=>[label,{
      total:count(valid,r=>r.reason===label),...balance(paired.filter(r=>r.reason===label))}])),
    directional:verdicts.length,correct:count(verdicts,r=>r.result!==r.other),
    noVerdict:balance(paired.filter(r=>!direction(r))),peopleUpdated:count(people,p=>p.plan[1]+p.base[1]),
    changedFromOld:balance(changes),changedFromContextOnly:balance(independent),
    harvested:count(paired,r=>r.result),oldHarvested:count(paired,r=>(r.draw<r.old.trust)===r.use?r.result:r.other),
    reportChanges:count(all,r=>r.end&&r.priorGap!==r.nextGap&&r.result!=null)}
}
export function summarize(data,arm){
  const totals={}
  for(const mode of modes){
    const rows=data.flatMap(d=>d.worlds[mode][arm].end)
    const sum=i=>rows.reduce((s,r)=>s+r[i],0)
    totals[mode]={alive:sum(3),missed:sum(1),picked:sum(0),given:sum(2)}
  }
  const stats=k=>metrics(data.flatMap(d=>d.worlds[k][arm].people),k==='C')
  return {totals,previous:stats('B'),local:stats('C')}
}

export async function rebuild(raw){
  const {meta,rows}=unpack(raw)
  const {ask,used}=bank(rows)
  const data=[]
  for(const seed of seeds)data.push(await compare(seed,ask))
  for(const r of rows)assert(used.has(r.digest))
  const times=rows.map(r=>r.reply.ms).sort((a,b)=>a-b)
  const summary={meta,newCalls:rows.length,cacheInputs:used.size-rows.length,
    medianMs:times[Math.floor(times.length/2)],peakMB:Math.max(...rows.map(r=>r.reply.peakMB)),
    wait:summarize(data,'wait'),cue:summarize(data,'cue'),development:summarize(data.slice(0,4),'wait'),
    byIsland:data.map(d=>({seed:d.seed,target:d.target,wait:summarize([d],'wait'),cue:summarize([d],'cue'),
      changedAfterCue:d.worlds.C.cue.log.filter(e=>{
        const other=d.worlds.C.wait.log.find(x=>x.d===e.d&&x.id===e.id)
        return other&&other.proposal.key!==e.proposal.key
      }).map(e=>e.id)})),
    digest:hash(data)}
  return {summary,data}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const {summary,data}=await rebuild(readFileSync(process.argv[2],'utf8'))
  mkdirSync(process.argv[3],{recursive:true})
  writeFileSync(process.argv[3]+'/summary.json',JSON.stringify(summary,null,2)+'\n')
  if(process.argv[4])writeFileSync(process.argv[4],JSON.stringify(data)+'\n')
}
