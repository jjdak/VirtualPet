// Secondary checks only. Use real evidence in the guard even when blinding the proposer.
import {readFileSync} from 'node:fs'
import {tables,config,island} from './trial.mjs'
import {assess} from './report.mjs'
const {main,reverse}=tables(JSON.parse(readFileSync(process.argv[2])))
const blind=Object.fromEntries(Object.keys(main).map(k=>[k,main[k.slice(0,-2)+'00']]))
const runs={primary:[],noEvents:[],reversed:[]}
for(let seed=config.first;seed<=config.last;seed++){
  for(const [name,table] of Object.entries({primary:main,noEvents:blind,reversed:reverse})){
    const row=island(seed,table)
    if(!row.skip)runs[name].push(row.worlds.wait.C)
  }
}
const plan=r=>r.days.map(d=>d.adopted).join(',')
const affected=r=>r.days.filter(d=>d.flips.some(e=>e.directed)).map(d=>d.adopted)
const stats={}
for(const [k,rows] of Object.entries(runs)){
  const revised=rows.filter(r=>assess(r).revised)
  const count=fn=>rows.filter(fn).length
  stats[k]={formed:count(r=>assess(r).formed),revised:revised.length,
    opportunityAfterRevision:revised.filter(r=>r.days.slice(r.days.findIndex(d=>d.action==='revise')).some(d=>d.chances)).length,
    acted:count(r=>affected(r).length),persistent:count(r=>assess(r).persistent),
    revisionEffect:count(r=>assess(r).revisionEffect),
    plansChangedVsMain:count((r,i)=>plan(r)!==plan(runs.primary[i])),
    netChangedVsMain:count((r,i)=>JSON.stringify(r.net)!==JSON.stringify(runs.primary[i].net)),
    samePersistentAsMain:count((r,i)=>assess(r).persistent && assess(runs.primary[i]).persistent &&
      JSON.stringify(r)===JSON.stringify(runs.primary[i]))}
}
console.log(JSON.stringify(stats,null,2))
