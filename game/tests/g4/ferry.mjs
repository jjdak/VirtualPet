import {strict as assert} from 'node:assert'
import {Worker,parentPort,workerData} from 'node:worker_threads'
import {pathToFileURL} from 'node:url'
import {YEAR} from '../../core/residents.mjs'
import {region,ended,progress} from '../../core/crossing/region.mjs'
import {ferryModes,phase} from '../../core/crossing/ferry.mjs'
import {routines} from '../../core/crossing/routines.mjs'
import {mutual} from '../../core/crossing/visits.mjs'
import {check} from './crossing.mjs'

const arms=['ties',...ferryModes]
export function trial(seed,mode){
  const r=region(seed,mode)
  for(let y=0;y<60&&!ended(r);y++){
    for(let i=0;i<YEAR&&!ended(r);i++)progress(r)
    check(r)
  }
  const f=r.ferry,h=r.calls.history
  const count=fn=>h.filter(fn).length
  const {roles,regular,first,retained}=routines(h)
  const active=new Set(h.map(e=>e.person))
  assert.equal(h.length,new Set(h.map(e=>Math.floor((e.tick-1)/(YEAR/4)))).size)
  for(const rows of [Object.values(f.people),f.local]){
    const cells=rows.flat(),total=k=>cells.reduce((n,c)=>n+c[k],0)
    assert.equal(total('n'),h.length)
    assert.equal(total('late'),count(e=>e.late))
    assert.equal(total('success'),count(e=>e.cargo?e.sent:e.met))
    assert.equal(total('miss'),count(e=>!e.met))
  }
  for(const e of h){
    assert(!e.sent||e.cargo&&e.met)
    assert.equal(e.plan.slot,phase(e.tick))
    assert(!e.plan.wait)
    assert(!e.held||e.held.tick<e.tick&&e.held.plan.wait)
    assert(!e.late||!e.cargo&&e.late.tick>e.tick+7)
    assert(!e.replaced||e.replaced.margin>=e.margin)
    if(mode==='reserve'&&!e.cargo)assert.equal(e.plan.slot,2)
    if(mode==='ties')assert(!e.held&&!e.replaced)
    assert(['ate','miss','died'].includes(e.sender))
    if(e.sent)assert(['ate','miss','died'].includes(e.recipient))
  }
  const residents=r.camps.flatMap(w=>w.residents)
  return {trips:h.length,empty:count(e=>!e.met),loads:count(e=>e.cargo),sent:count(e=>e.sent),
    social:count(e=>!e.cargo),visits:count(e=>!e.cargo&&e.met),late:count(e=>e.late),
    held:count(e=>e.held),sameSender:count(e=>e.held&&e.held.side===e.side&&e.held.from===e.from),
    waitToSend:count(e=>e.held&&!e.held.cargo&&e.sent),unused:f.unused+Number(Boolean(f.held)),
    switched:count(e=>e.replaced),newSender:count(e=>e.replaced&&(e.side!==e.replaced.side||e.from!==e.replaced.from)),
    newTask:count(e=>e.replaced&&e.cargo!==e.replaced.cargo),
    favorCargo:count(e=>e.replaced&&!e.replaced.cargo&&e.cargo),early:count(e=>phase(e.tick)===0),last:count(e=>phase(e.tick)===2),
    senders:active.size,habit:new Set(regular.map(a=>a.person)).size,habitIsland:Number(regular.length>0),
    roleCamps:new Set(roles.map(a=>a.side)).size,roleIsland:Number(roles.length>0),
    pairs:roles.length,first:first.length,retained:retained.length,lasting:Number(mutual(h).lasting),
    senderAte:count(e=>e.sender==='ate'),recipientAte:count(e=>e.recipient==='ate'),
    starved:residents.filter(p=>p.cause==='starved').length,alive:residents.filter(p=>p.alive).length}
}
const run=seed=>({seed,...Object.fromEntries(arms.map(m=>[m,trial(seed,m)]))})
function summary(rows,m){
  const total={}
  for(const k of Object.keys(rows[0][m]))total[k]=rows.reduce((n,r)=>n+r[m][k],0)
  for(const base of arms){
    const ds=rows.map(r=>r[m].sent-r[base].sent)
    total['vs_'+base]=[ds.filter(d=>d>0).length,ds.filter(d=>!d).length,ds.filter(d=>d<0).length]
  }
  return total
}
if(workerData?.ferries){
  parentPort.postMessage(workerData.ferries.map(run))
}else if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const seeds=Array.from({length:16},(_,i)=>501+i)
  const groups=await Promise.all([0,1,2,3].map(id=>new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:{ferries:seeds.filter(s=>s%4===id)}})
    worker.on('message',resolve)
    worker.on('error',reject)
    worker.on('exit',code=>{if(code)reject(Error('worker '+code))})
  })))
  const rows=groups.flat().sort((a,b)=>a.seed-b.seed)
  assert.deepEqual(rows.map(r=>r.seed),seeds)
  const totals=Object.fromEntries(arms.map(m=>[m,summary(rows,m)]))
  const lines=rows.map(r=>'    '+JSON.stringify(r)).join(',\n')
  console.log('{\n  "years":60,"offset":1000,\n  "totals":'+JSON.stringify(totals,null,2)+',\n  "rows":[\n'+lines+'\n  ]\n}')
}
