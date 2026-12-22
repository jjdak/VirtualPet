import assert from 'node:assert/strict'
import {Worker,parentPort,workerData} from 'node:worker_threads'
import {pathToFileURL} from 'node:url'
import {region,progress,living,ended,modes} from '../../core/crossing/region.mjs'
import {YEAR,checkFood} from '../../core/residents.mjs'
import {horizon,related} from '../../core/generations/population.mjs'
import {checkWood} from '../../core/winter.mjs'

export function check(r){
  const residents=r.camps.flatMap(w=>w.residents)
  const active=residents.filter(p=>p.alive),born=residents.filter(p=>p.parents.length)
  assert.equal(new Set(active.map(p=>p.identity)).size,active.length)
  assert.equal(active.length+residents.filter(p=>p.died).length,16+born.length)
  const boat=r.calls?.active
  const fare=(r.calls?.history.length??0)+Number(Boolean(boat))
  const cargo=boat?.cargo&&!boat.sent?1:0
  assert.equal(r.camps.reduce((n,w)=>n+w.life.netFood,0)+r.trips.length+fare+cargo,0)
  assert.equal(active.filter(p=>p.away).length,Number(Boolean(boat)))
  assert.equal(residents.filter(p=>p.departed).length,r.trips.length)
  assert.equal(residents.filter(p=>p.arrival).length,r.trips.length)
  assert.equal(r.trips.length,new Set(r.trips.map(e=>e.identity)).size)
  assert(r.trips.length<=3)
  for(const w of r.camps){
    checkFood(w);checkWood(w)
    const l=w.life.relief
    assert.equal(l.starts,l.failed+l.public+l.private+living(w).filter(p=>p.errand).length)
    assert.equal(l.followed+l.pending.length,l.public+l.private)
    assert.equal(horizon(w,living(w)).possible,w.life.horizon.possible)
    for(const p of w.residents){
      if(p.parents.length)assert(!related(w,...p.parents.map(i=>w.residents[i])))
      if(p.departed)assert(!p.alive&&!p.died&&!p.bag)
    }
  }
}

export function simulate(seed,mode,years=60){
  const r=region(seed,mode)
  let campYears=0
  for(let y=0;y<years&&!ended(r);y++){
    for(let t=0;t<YEAR&&!ended(r);t++)progress(r)
    check(r)
    campYears+=r.camps.filter(w=>w.life.horizon.possible).length
  }
  const all=r.camps.flatMap(w=>w.residents)
  const live=all.filter(p=>p.alive)
  const aid=['starts','withdrawn','public','private','empty','urgent','failed','steps','followed','donorMiss','recipientDied']
  const sum=k=>r.camps.reduce((n,w)=>n+w.life.relief[k],0)
  const reopened=r.trips.filter(e=>!e.before[1-e.side]&&e.after[1-e.side])
  const laterBirth=reopened.filter(e=>r.camps[1-e.side].residents.some(p=>p.born>e.tick&&p.parents.includes(e.to)))
  const children=r.camps.reduce((n,w)=>n+w.residents.filter(p=>p.parents.some(i=>w.residents[i].arrival)).length,0)
  return {campYears,viable:r.camps.filter(w=>w.life.horizon.possible).length,inhabited:r.camps.filter(w=>!w.end).length,
    alive:live.length,founders:live.filter(p=>!p.generation).length,births:all.filter(p=>p.parents.length).length,
    starved:all.filter(p=>p.cause==='starved').length,aged:all.filter(p=>p.cause==='aged').length,
    ...Object.fromEntries(aid.map(k=>[k,sum(k)])),offers:r.offers,refused:r.refused,moves:r.trips.length,
    gained:r.trips.filter(e=>e.before[1-e.side]<e.after[1-e.side]).length,
    lost:r.trips.filter(e=>e.before[e.side]>e.after[e.side]).length,
    closed:r.trips.filter(e=>e.before[e.side]&&!e.after[e.side]).length,
    reopened:reopened.length,withChild:laterBirth.length,children,
    migrantDeaths:all.filter(p=>p.arrival&&p.died).length}
}
const run=seed=>({seed,...Object.fromEntries(modes.map(m=>[m,simulate(seed,m)]))})
if(workerData?.crossings){
  parentPort.postMessage(workerData.crossings.map(run))
}else if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const seeds=Array.from({length:16},(_,i)=>301+i)
  const groups=await Promise.all([0,1,2,3].map(id=>new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:{crossings:seeds.filter(s=>s%4===id)}})
    worker.on('message',resolve)
    worker.on('error',reject)
    worker.on('exit',code=>{if(code)reject(Error('worker '+code))})
  })))
  const rows=groups.flat().sort((a,b)=>a.seed-b.seed)
  assert.deepEqual(rows.map(r=>r.seed),seeds)
  const totals={}
  for(const m of modes){
    const result={}
    for(const key of Object.keys(rows[0].base))result[key]=rows.reduce((s,r)=>s+r[m][key],0)
    const diffs=rows.map(r=>r[m].campYears-r.base.campYears)
    totals[m]={...result,better:diffs.filter(d=>d>0).length,same:diffs.filter(d=>!d).length,worse:diffs.filter(d=>d<0).length}
  }
  const lines=group=>group.map(r=>'    '+JSON.stringify(r)).join(',\n')
  console.log('{\n  "years":60,"offset":1000,\n  "totals":'+JSON.stringify(totals,null,2)+',\n  "rows":[\n'+lines(rows)+'\n  ]\n}')
}
