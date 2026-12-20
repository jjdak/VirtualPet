import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {join} from 'node:path'
import {config,tables,island,key} from './trial.mjs'

const count=(arr,match)=>arr.filter(match).length
const sum=(arr,get)=>arr.reduce((n,r)=>n+get(r),0)
const acted=d=>d.flips.some(e=>e.directed)

export function assess(line){
  const {days}=line
  const formed=days[0].action==='start'
  const held=formed && days.length===3 && days.every(d=>d.adopted===days[0].adopted && d.alive)
  let active=0,persistent=false,revised=false,revisionEffect=false
  for(const d of days){
    if(d.action!=='continue')active=0
    if(acted(d))active++
    if(active>=2)persistent=true
    if(d.action==='revise')revised=true
    if(revised && acted(d) && ['continue','revise'].includes(d.action))revisionEffect=true
    if(d.adopted==='none')revised=false
  }
  return {formed,held,persistent,heldAndActed:held && persistent,
    revised:days.some(d=>d.action==='revise'),revisionEffect,
    dropped:days.some(d=>d.action==='drop'),rejected:days.some(d=>d.action==='reject'),
    acted:days.some(acted),noChance:days.every(d=>!d.chances),
    fullCycle:formed && persistent && revisionEffect}
}

export function compare(lines,base){
  const days=lines.flatMap(l=>l.days),flags=lines.map(assess)
  const active=days.filter(d=>d.adopted!=='none')
  const result={episodes:lines.length}
  for(const k of Object.keys(flags[0]??{}))result[k]=count(flags,f=>f[k])
  result.initial=Object.fromEntries(['none','keep','give'].map(k=>[k,count(lines,r=>r.days[0].adopted===k)]))
  result.dayCounts=Object.fromEntries(['start','continue','revise','drop','reject','idle','dead'].map(k=>[k,count(days,d=>d.action===k)]))
  result.activeDays=active.length
  result.metDays=count(active,d=>d.met)
  result.noChanceDays=count(active,d=>!d.chances)
  result.changedDays=count(active,acted)
  result.affected=sum(active,d=>count(d.flips,e=>e.directed))
  result.otherFlips=sum(active,d=>count(d.flips,e=>!e.directed))
  result.net={}
  for(const k of ['miss','peerMiss','dead','peerDead','gifts','stored']){
    const diff=lines.map((r,i)=>r.net[k]-base[i].net[k])
    result.net[k]={total:sum(lines,r=>r.net[k]),less:count(diff,d=>d<0),more:count(diff,d=>d>0)}
  }
  result.differentFinal=count(lines,(r,i)=>r.final!==base[i].final)
  return result
}

export function diagnostics({main,reverse}){
  const keys=Object.keys(main)
  const valid=keys.filter(k=>main[k]!=='invalid')
  const test=(old,a,b)=>main[key(old,a,b)]
  const swap=[0,2,1,3]
  const changed=(fn,condition)=> {
    const eligible=valid.filter(k=>{
      const [old,s]=k.split(':'),[a,b]=[...s].map(Number)
      return condition(a,b) && fn(old,a,b)!=='invalid'
    })
    return [count(eligible,k=>{
      const [old,s]=k.split(':')
      return main[k]!==fn(old,...[...s].map(Number))
    }),eligible.length]
  }
  return {valid:valid.length,reverseValid:count(keys,k=>reverse[k]!=='invalid'),
    stable:count(valid,k=>main[k]===reverse[k]),
    deleteChanged:changed(old=>test(old,0,0),(a,b)=>a+b>0),
    swapChanged:changed((o,a,b)=>test(o,swap[a],swap[b]),(a,b)=>swap[a]!==a||swap[b]!==b),
    reverseDayChanged:changed((o,a,b)=>test(o,b,a),(a,b)=>a!==b)}
}

export function report(rows,policy){
  const out={digest:createHash('sha256').update(JSON.stringify(rows)).digest('hex'),
    skipped:rows.filter(r=>r.skip).map(r=>r.seed),diagnostics:diagnostics(policy)}
  for(const mode of ['wait','hint']){
    const worlds=rows.filter(r=>r.worlds?.[mode]).map(r=>r.worlds[mode])
    const lines=k=>worlds.map(w=>w[k])
    out[mode]={}
    for(const line of ['A','B','C'])out[mode][line]=compare(lines(line),lines('A'))
    out[mode].modelVsRule=compare(lines('C'),lines('B'))
  }
  const pairs=rows.filter(r=>r.worlds?.hint)
  out.cue={}
  for(const line of ['A','B','C']){
    const plan=r=>r.days.map(d=>d.adopted).join(',')
    out.cue[line]={
      goalDiff:count(pairs,r=>plan(r.worlds.hint[line])!==plan(r.worlds.wait[line])),
      netDiff:count(pairs,r=>JSON.stringify(r.worlds.hint[line].net)!==JSON.stringify(r.worlds.wait[line].net))}
  }
  return out
}

export function runAll(model){
  const policy=tables(model),rows=[]
  for(let seed=config.first;seed<=config.last;seed++)rows.push(island(seed,policy.main))
  return {stats:report(rows,policy),rows}
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const [, , input, dest]=process.argv
  if(!dest)throw Error('usage: node report.mjs model.json NEW_DIRECTORY')
  mkdirSync(dest)
  const {stats,rows}=runAll(JSON.parse(readFileSync(input)))
  writeFileSync(join(dest,'summary.json'),JSON.stringify(stats,null,2)+'\n')
  writeFileSync(join(dest,'trials.jsonl'),rows.map(r=>JSON.stringify(r)).join('\n')+'\n')
}
