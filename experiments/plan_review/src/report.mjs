import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {simulate,seeds,arms,modes} from './world.mjs'
import {cache,hash} from './calls.mjs'
import {recorder,metrics} from './audit.mjs'
import assert from 'node:assert/strict'

export async function compare(seed,ask,{day=12,site=null,ablate=true}={}){
  const available={},worlds={}
  const audit=recorder(day)
  let target
  for(const mode of modes){
    const run=await simulate(seed,mode,ask,{day,site,ablate,beforeDay:audit.beforeDay})
    if(target===undefined)target=run.target
    assert.equal(run.target,target)
    for(const [key,options] of Object.entries(run.wait.sites)){
      available[key]=available[key]?.filter(i=>options.includes(i))??options
    }
    const world=worlds[mode]={}
    for(const arm of arms){
      const b=run[arm]
      world[arm]={digest:hash(b.s),end:b.days.at(-1)}
      if(mode==='C'){
        const people=b.mem.map(m=>({plan:m.plan,base:m.base,trips:m.trips.map(r=>({...r,...audit.check(r,arm)}))}))
        Object.assign(world[arm],{people,log:b.log,days:b.days})
      }
    }
  }
  return {seed,day,target,available,worlds}
}

function summarize(data,arm){
  const totals={}
  for(const mode of modes){
    const rows=data.flatMap(d=>d.worlds[mode][arm].end)
    const sum=i=>rows.reduce((x,r)=>x+r[i],0)
    totals[mode]={alive:sum(3),missed:sum(1),picked:sum(0),given:sum(2)}
  }
  const people=data.flatMap(d=>d.worlds.C[arm].people)
  const report=data.flatMap(d=>d.worlds.C[arm].log.filter(e=>e.report))
  const controls=report.filter(e=>e.blind&&e.proposal.valid&&e.blind.valid)
  return {totals,metrics:metrics(people),reports:report.length,
    valid:report.filter(e=>e.proposal.valid).length,
    blind:[controls.filter(e=>e.proposal.key!==e.blind.key).length,controls.length]}
}
export function unpack(raw){
  const [head,...rows]=raw.trim().split('\n').map(JSON.parse)
  for(const {reply} of rows)if(reply.raw){
    assert.deepEqual(JSON.parse(reply.raw),{...JSON.parse(reply.diary),规则:JSON.parse(reply.clauses)})
  }
  return {meta:head.meta,rows}
}
// Additional replay: only suppress the personal record in the last review,
// retaining the local route selector and memory in both arms.
export async function blindReplay(ask,base){
  const without=(k,q)=>{
    if(!k.startsWith('3301/C/wait/16/'))return ask(k,q)
    const pos=q.user.indexOf('我过去遇到选路分歧时')
    assert(pos>0)
    return ask(k,{...q,user:q.user.slice(0,pos)})
  }
  const {wait}=await simulate(3301,'C',without,{ablate:false})
  const seen=base.worlds.C.wait
  assert.deepEqual(wait.days.slice(0,16),seen.days.slice(0,16))
  for(const event of seen.log.filter(e=>e.blind)){
    assert.deepEqual(event.blind,wait.log.find(x=>x.id===event.id&&x.d===16).proposal)
  }
  const totals=rows=>[0,1,2,3].map(i=>rows.reduce((v,r)=>v+r[i],0))
  return {withReport:totals(seen.end),withoutReport:totals(wait.days.at(-1))}
}

export async function rebuild(raw){
  const {meta,rows}=unpack(raw)
  const {ask,used}=cache(rows)
  const data=[]
  for(const seed of seeds)data.push(await compare(seed,ask))
  for(const r of rows)assert(used.has(r.digest))
  const times=rows.map(r=>r.reply.ms).sort((a,b)=>a-b)
  const summary={meta,newCalls:rows.length,cacheInputs:used.size-rows.length,
    median:times[Math.floor(times.length/2)],peakMB:Math.max(...rows.map(r=>r.reply.peakMB)),
    wait:summarize(data,'wait'),cue:summarize(data,'cue'),development:summarize(data.slice(0,3),'wait'),
    byIsland:data.map(d=>({seed:d.seed,target:d.target,wait:summarize([d],'wait'),cue:summarize([d],'cue'),
      changedAfterCue:d.worlds.C.cue.log.filter((e,i)=>e.proposal.key!==d.worlds.C.wait.log[i].proposal.key).map(e=>e.id)})),
    extraBlindReplay:await blindReplay(ask,data[0]),digest:hash(data)}
  return {summary,data}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const {summary,data}=await rebuild(readFileSync(process.argv[2],'utf8'))
  mkdirSync(process.argv[3],{recursive:true})
  writeFileSync(process.argv[3]+'/summary.json',JSON.stringify(summary,null,2)+'\n')
  if(process.argv[4])writeFileSync(process.argv[4],JSON.stringify(data)+'\n')
}
