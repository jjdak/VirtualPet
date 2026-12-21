import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {hash} from '../../plan_review/src/calls.mjs'
import {unpack} from '../../plan_review/src/report.mjs'
import {bank,seeds,modes,trial} from './trial.mjs'
import {total,outcome,study} from './control.mjs'
import {audit} from './audit.mjs'

const changed=r=>r.choice.site!==r.prior.site
export async function compare(seed,ask,{day=12,site=null}={}){
  const worlds={},available={}
  let target
  for(const mode of modes){
    const reviewer=mode==='C'?audit(day):null
    const run=await trial(seed,mode,ask,{day,site,beforeDay:reviewer?.beforeDay})
    target??=run.target
    assert.equal(target,run.target)
    for(const [k,ids] of Object.entries(run.wait.sites)){
      available[k]=available[k]?.filter(i=>ids.includes(i))??ids
    }
    worlds[mode]={}
    for(const arm of ['wait','cue']){
      const b=run[arm]
      const out=worlds[mode][arm]={digest:hash(b.s),end:b.days.at(-1),counts:outcome(b.s.w)}
      if(mode==='A')continue
      out.people=b.mem.map(({clock},id)=>clock.trips.map(r=>{
        assert.equal(typeof r.fed,'boolean')
        assert(r.closed<=r.deadline)
        return reviewer&&changed(r)?{...r,other:reviewer.replay(id,r,arm)}:r
      }))
      if(mode==='C'){
        out.log=b.log
        out.meals=b.mem.map(m=>m.clock.meals)
      }
    }
  }
  return {seed,day,target,worlds,available}
}

function accuracy(rows,key){
  const hit=r=>Number(r[key]!=null)
  const error=fn=>rows.length?+(rows.reduce((s,r)=>s+(fn(r.choice)-hit(r))**2,0)/rows.length).toFixed(6):null
  return {hits:rows.filter(hit).length,learned:error(x=>x[key].prob),
    fixed:error(x=>x[key].fixed),noDeadline:error(x=>x.chance)}
}

export function metrics(trips){
  const rows=trips.filter(r=>!r.spared)
  const choices=trips.filter(changed)
  const a=choices.filter(r=>r.other)
  const different=k=>{
    const gain=a.filter(r=>r[k]&&!r.other[k]).length
    const loss=a.filter(r=>!r[k]&&r.other[k]).length
    return {gain,loss,tie:a.length-gain-loss}
  }
  return {departures:trips.length,valid:rows.length,spared:trips.length-rows.length,
    pick:accuracy(rows,'pick'),home:accuracy(rows,'home'),
    inconsistent:rows.filter(r=>r.choice.home.prob>r.choice.pick.prob).length,
    switches:choices.length,ateAfterSwitch:choices.filter(r=>r.fed).length,
    audited:a.length,meal:different('fed'),brought:different('home'),picked:different('pick'),
    gainsViaBasket:a.filter(r=>!r.other.fed&&r.via==='公粮').length,
    lossesViaBasket:a.filter(r=>!r.fed&&r.other.via==='公粮').length,
    shorter:a.filter(r=>r.choice.cost<r.prior.cost).length,
    empty:a.filter(r=>!r.bag).length,alreadyHungry:a.filter(r=>r.miss).length}
}

export function summarize(data,arm){
  const totals=Object.fromEntries(modes.map(k=>[k,total(data.map(d=>d.worlds[k][arm].counts))]))
  const rows=k=>data.flatMap(d=>d.worlds[k][arm].people.flat())
  return {totals,previous:metrics(rows('B')),local:metrics(rows('C'))}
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
    wait:summarize(data,'wait'),cue:summarize(data,'cue'),development:summarize(data.slice(0,-1),'wait'),
    byIsland:data.map(d=>({seed:d.seed,target:d.target,wait:summarize([d],'wait'),
      cue:summarize([d],'cue'),changedPeople:d.worlds.C.wait.end.flatMap((row,id)=>
        row.some((v,j)=>v!==d.worlds.C.cue.end[id][j])?[id]:[])})),
    noModel:study(),digest:hash(data)}
  return {summary,data}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const {summary,data}=await rebuild(readFileSync(process.argv[2],'utf8'))
  mkdirSync(process.argv[3],{recursive:true})
  writeFileSync(process.argv[3]+'/summary.json',JSON.stringify(summary,null,2)+'\n')
  if(process.argv[4])writeFileSync(process.argv[4],JSON.stringify(data)+'\n')
}
