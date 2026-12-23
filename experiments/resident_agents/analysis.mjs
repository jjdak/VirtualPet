import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {start,play,FORK} from '../eight_intentions/world.mjs'
import {describe} from '../eight_intentions/stats.mjs'
import {replay} from './run.mjs'

const order=e=>e?.act?[e.intent,e.transfer,e.act].join('|'):null
export const changed=(a,b)=>a?.act!==b?.act||a?.transfer!==b?.transfer
const outcome=e=>[e.got,e.food,e.miss,e.paid,e.gifts.join(',')].join('/')
// Recompute the fifth meal with only one person's answer replaced. The model
// never sees these outcomes. Everyone else still competes for the same food.
export function isolate(result){
  const w=start(),wait=result.tracks.wait
  for(let t=0;t<FORK;t++)play(w,wait[t].events.map(order))
  const reference=wait[FORK].events
  const orders=reference.map(order)
  const check=play(structuredClone(w),orders)
  if(JSON.stringify(check)!==JSON.stringify(reference))throw Error('第五餐现场无法复现')
  const individual={}
  for(const [k,probe] of Object.entries(result.probes)){
    individual[k]=probe.events.map((event,id)=>{
      if(!event||!changed(event,reference[id]))return reference[id]
      const alt=orders.slice()
      alt[id]=order(event)
      return play(structuredClone(w),alt)[id]
    })
  }
  return individual
}
export function summary(result){
  const {wait,light}=result.tracks
  const baseline=wait[FORK].events
  const isolated=isolate(result),probes={}
  for(const [k,{events,affected}] of Object.entries(result.probes)){
    const ids=fn=>events.flatMap((e,i)=>e&&fn(e,baseline[i],i)?[i+1]:[])
    probes[k]={
      input:ids((e,b,i)=>affected[i]),intent:ids((e,b)=>e.intent!==b.intent),
      command:ids(changed),trip:ids((e,b)=>e.act!==b.act),verb:ids((e,b)=>e.act[0]!==b.act[0]),
      outcome:ids((e,b,i)=>outcome(isolated[k][i])!==outcome(b))}
  }
  function analyze(track){
    const states=track.flatMap(r=>r.views.flatMap(x=>x?.mind.ledger??[]))
    const ids=state=>states.filter(r=>r.state===state).length
    const rows=track.map(r=>r.events)
    return {...describe(rows),recallSlots:{recalled:ids('recalled'),shelved:ids('shelved'),faded:ids('faded')},
      routes:Array.from({length:6},(_,i)=>rows.flat().filter(e=>e?.act==='采'+(i+1)).length)}
  }
  return {wait:analyze(wait),light:analyze(light),probes,
    divergence:wait.map((r,t)=>r.events.flatMap((e,i)=>changed(e,light[t].events[i])?[i+1]:[]))}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  console.log(JSON.stringify(summary(await replay(JSON.parse(readFileSync(process.argv[2])))),null,2))
