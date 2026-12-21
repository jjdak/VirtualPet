import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {names} from '../../../game/core/residents.mjs'
import {island} from './island.mjs'
import {replay} from './generate.mjs'
import {seeds,menu,reflect} from './strategy.mjs'
import {auditDay,metrics} from './audit.mjs'

export function load(raw){
  const [header,...rows]=raw.trim().split('\n').map(JSON.parse)
  assert.equal(header.system,menu(false))
  assert.equal(header.reverse,menu(true))
  assert.equal(header.reflect,reflect)
  for(const {reply:r} of rows){
    if(!r.raw)continue
    assert.deepEqual(JSON.parse(r.raw),{...JSON.parse(r.diary),规则:JSON.parse(r.clauses)})
  }
  return {header,rows,ask:replay(rows)}
}

export const kinds=['A','B','C','D']
export const arms=['wait','cue']
export async function compare(seed,ask,{day=6,site=null,custom=false}={}){
  const results={}
  let choices
  const available={}
  for(const kind of kinds){
    const run=await island(seed,kind,ask,{day,site,probes:kind==='C'&&!custom,check:auditDay})
    choices=choices?choices.filter(x=>run.choices.includes(x)):run.choices
    for(const [at,ids] of Object.entries(run.wait.available)){
      available[at]=available[at]?.filter(i=>ids.includes(i))??ids
    }
    const result=results[kind]={}
    for(const arm of arms){
      const b=run[arm]
      result[arm]={end:b.days.at(-1),digest:createHash('sha256').update(JSON.stringify(b.s)).digest('hex')}
      if(kind==='C'){
        Object.assign(result[arm],{log:b.log,checks:b.checks,days:b.days,
          metrics:names.map((_,id)=>metrics(b,id))})
      }
    }
  }
  if(!choices.length)throw Error('没有共同可达果地')
  return {seed,day,site:site??choices[0],choices,available,results}
}

const count=(items,f)=>items.filter(f).length
function summary(data,arm){
  const totals={}
  for(const k of kinds){
    const rows=data.flatMap(d=>d.results[k][arm].end)
    const sum=i=>rows.reduce((n,p)=>n+p[i],0)
    totals[k]={alive:sum(6),missed:sum(1),given:sum(2),picked:sum(4),deposited:sum(5)}
  }
  const all=data.map(d=>d.results.C[arm])
  const people=all.flatMap(b=>b.metrics)
  const active=people.flatMap(p=>p.active)
  const local=all.flatMap(b=>b.checks.filter(e=>e.real!==e.off))
  return {totals,plans:active.length,valid:count(active,p=>p.valid),nonEmpty:count(active,p=>p.active),
    revisions:count(active,p=>p.revised),revisedVsOld:count(active,p=>p.versusOld),
    executed:count(people,p=>p.active.some(x=>x.effective)),persist:count(people,p=>p.persist),
    changed:count(people,p=>p.change),mixed:count(people,p=>p.mixed),
    routeSteps:count(local,e=>e.type==='route'),giftSteps:count(local,e=>e.type==='gift')}
}
export function summarize(data,rows,header){
  const main=rows.filter(r=>r.key.endsWith('/main'))
  const times=rows.map(r=>r.reply.ms).sort((a,b)=>a-b)
  const controls=data.flatMap(d=>d.results.C.wait.log.filter(e=>e.blind))
  const cue=data.flatMap(d=>d.results.C.wait.log.flatMap((e,i)=>{
    const other=d.results.C.cue.log[i]
    return e.gate>6&&other&&e.proposal.valid&&other.proposal.valid?[e.proposal.key!==other.proposal.key]:[]
  }))
  const delta=mode=>controls.filter(e=>e.proposal.valid&&e[mode].valid).map(e=>e.proposal.key!==e[mode].key)
  const test=items=>({n:items.length,changed:items.filter(Boolean).length})
  const accepted=main.map(x=>JSON.parse(x.reply.raw||'{}')).filter(x=>x.规则)
  return {model:header.meta,requests:times.length,main:main.length,
    medianMs:times[Math.floor(times.length/2)],p95Ms:times[Math.ceil(times.length*.95)-1],
    peakMB:Math.max(...rows.map(r=>r.reply.peakMB)),generationSeconds:times.reduce((a,b)=>a+b,0)/1000,
    outputsWithNegative:count(accepted,x=>x.规则.some(r=>r[2]<0)),
    wait:summary(data,'wait'),cue:summary(data,'cue'),fractionalControls:{
      hideRecent:test(delta('blind')),reverseMenu:test(delta('order')),cuePlan:test(cue)},
    byIsland:data.map(d=>({seed:d.seed,site:d.site,wait:summary([d],'wait'),cue:summary([d],'cue')}))}
}

export async function rebuild(text){
  const {header,rows,ask}=load(text)
  const used=new Set(),data=[]
  for(const seed of seeds)data.push(await compare(seed,(k,q)=>{used.add(k);return ask(k,q)}))
  assert.equal(used.size,rows.length)
  return {data,summary:summarize(data,rows,header)}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const {data,summary}=await rebuild(readFileSync(process.argv[2],'utf8'))
  mkdirSync(process.argv[3],{recursive:true})
  writeFileSync(process.argv[3]+'/summary.json',JSON.stringify(summary,null,2)+'\n')
  if(process.argv[4])writeFileSync(process.argv[4],JSON.stringify(data)+'\n')
}
