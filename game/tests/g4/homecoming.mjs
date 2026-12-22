import assert from 'node:assert/strict'
import {Worker,parentPort,workerData} from 'node:worker_threads'
import {pathToFileURL} from 'node:url'
import {YEAR} from '../../core/residents.mjs'
import {region,progress,ended} from '../../core/crossing/region.mjs'
import {visitModes,mutual} from '../../core/crossing/visits.mjs'
import {check} from './crossing.mjs'

const arms=['both',...visitModes]
export function summarize(r,campYears){
  const h=r.calls?.history??[]
  const gifts=h.filter(e=>e.sent)
  const home=gifts.filter(e=>e.home)
  const reciprocal=mutual(h)
  const people=r.camps.flatMap(w=>w.residents)
  for(const e of h){
    assert(e.margin>0)
    assert(!e.sent||e.cargo&&e.met)
    assert(e.home===(r.camps[e.side].residents[e.from].origin===r.camps[1-e.side].map.seed))
    if(r.mode==='news')assert.equal(e.old+e.recent,0)
    if(r.mode==='roots')assert.equal(e.recent,0)
  }
  const directions=h.filter(e=>e.sent).map(e=>e.side)
  const different=gifts.filter(e=>e.base<=e.draw)
  const starved=r.camps.map(w=>w.residents.filter(p=>p.cause==='starved').length)
  return {moves:r.trips.length,fares:h.length,missed:h.filter(e=>!e.met).length,
    home:h.filter(e=>e.home).length,metHome:h.filter(e=>e.home&&e.met).length,
    cargo:h.filter(e=>e.cargo).length,delivered:gifts.length,west:directions.filter(i=>!i).length,
    toHome:home.length,knownHome:home.filter(e=>e.shared||e.taught).length,
    conditional:h.filter(e=>e.base<=e.draw).length,conditionalFood:different.length,
    conditionalHome:different.filter(e=>e.home).length,
    needsNew:gifts.filter(e=>e.base+e.old<=e.draw).length,
    twoWay:Number(reciprocal.both),lasting:Number(reciprocal.lasting),
    returns:reciprocal.returns,paired:Number(reciprocal.returns>0),
    starved:starved[0]+starved[1],westStarved:starved[0],
    alive:people.filter(p=>p.alive).length,viable:r.camps.filter(w=>w.life.horizon.possible).length,campYears}
}
function trial(seed,mode){
  const r=region(seed,mode)
  let campYears=0
  for(let y=0;y<60&&!ended(r);y++){
    for(let t=0;t<YEAR&&!ended(r);t++)progress(r)
    check(r)
    campYears+=r.camps.filter(w=>w.life.horizon.possible).length
  }
  return summarize(r,campYears)
}
function run(seed){
  const result={seed}
  for(const k of arms)result[k]=trial(seed,k)
  return result
}
function total(rows,mode){
  const sum={}
  for(const k of Object.keys(rows[0][mode]))sum[k]=rows.reduce((s,r)=>s+r[mode][k],0)
  for(const compare of ['both','news']){
    const delta=rows.map(r=>r[mode].campYears-r[compare].campYears)
    sum['vs_'+compare]=[delta.filter(d=>d>0).length,delta.filter(d=>d===0).length,delta.filter(d=>d<0).length]
  }
  return sum
}
if(workerData?.homecoming){
  parentPort.postMessage(workerData.homecoming.map(run))
}else if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const seeds=Array.from({length:16},(_,i)=>401+i)
  const groups=await Promise.all([0,1,2,3].map(id=>new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:{homecoming:seeds.filter(s=>s%4===id)}})
    worker.on('message',resolve)
    worker.on('error',reject)
    worker.on('exit',code=>{if(code)reject(Error('worker '+code))})
  })))
  const rows=groups.flat().sort((a,b)=>a.seed-b.seed)
  assert.deepEqual(rows.map(r=>r.seed),seeds)
  const totals=Object.fromEntries(arms.map(m=>[m,total(rows,m)]))
  const lines=rows.map(r=>'    '+JSON.stringify(r)).join(',\n')
  console.log('{\n  "years":60,"offset":1000,\n  "totals":'+JSON.stringify(totals,null,2)+',\n  "rows":[\n'+lines+'\n  ]\n}')
}
