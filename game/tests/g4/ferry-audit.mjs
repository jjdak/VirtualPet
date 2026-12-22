// Post-study diagnostics. Match the same recipient, even if their local
// index changes. Only the first held decision uses the original queue.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Worker,parentPort,workerData} from 'node:worker_threads'
import {compareDeparture} from '../../core/crossing/ferry-meal.mjs'
import {YEAR} from '../../core/residents.mjs'
import {region,progress,ended} from '../../core/crossing/region.mjs'
import {routines} from '../../core/crossing/routines.mjs'

const {rows}=JSON.parse(readFileSync(new URL('../../../docs/game/g4/ferry/study.json',import.meta.url)))
const runTo=(r,end)=>{while(r.tick<end&&!ended(r))progress(r)}
function overlap(r,role){
  const camp=r.camps[role.side]
  const people=[role.carrier,role.visitor].map(id=>camp.residents[id])
  const outings=people.map(p=>r.calls.history.filter(e=>e.side===role.side&&e.person===p.identity&&e.tick>30*YEAR))
  const years=outings.map(h=>new Set(h.map(e=>Math.ceil(e.tick/YEAR))))
  return {bothPresent:people.every(p=>(p.departed??p.died??Infinity)>30*YEAR),
    runs:outings.map(h=>h.length),common:[...years[0]].filter(y=>years[1].has(y)).length}
}
function trace({seed,practice}){
  const final=region(seed,'practice')
  runTo(final,60*YEAR)
  const {first}=routines(final.calls.history)
  assert.equal(first.length,practice.first)
  const roles=first.map(a=>overlap(final,a))
  const delayed=final.calls.history.filter(e=>e.held&&!e.held.cargo&&e.sent)
  assert.equal(delayed.length,practice.waitToSend)
  const actual=region(seed,'practice')
  const meals=delayed.map(e=>{
    runTo(actual,e.held.tick-1)
    return compareDeparture(actual,e)
  })
  return {seed,roles,meals}
}
if(workerData?.audit){
  parentPort.postMessage(rows.filter(r=>r.seed%4===workerData.id).map(trace))
}else{
  const groups=await Promise.all([0,1,2,3].map(id=>new Promise((resolve,reject)=>{
    const w=new Worker(new URL(import.meta.url),{workerData:{audit:true,id}})
    w.on('message',resolve)
    w.on('error',reject)
    w.on('exit',code=>{if(code)reject(Error('worker '+code))})
  })))
  const list=groups.flat().sort((a,b)=>a.seed-b.seed)
  assert.equal(list.length,16)
  console.log('[\n'+list.map(r=>'  '+JSON.stringify(r)).join(',\n')+'\n]')
}
