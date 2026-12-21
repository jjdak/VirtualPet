// Run directly for the registered sample. Each worker owns complete worlds.
import assert from 'node:assert/strict'
import {Worker,parentPort,workerData} from 'node:worker_threads'
import {pathToFileURL} from 'node:url'
import {YEAR,checkFood} from '../../core/residents.mjs'
import {checkWood} from '../../core/winter.mjs'
import {create,advance} from '../../core/generations/timeline.mjs'
import {track,gates,horizon,related} from '../../core/generations/population.mjs'

const arms=['base','cohort','kin3','radius3','twoMeals']
const years=150,limit=years*YEAR
export function setup(seed,arm){
  assert(arms.includes(arm))
  const pair=create(seed),{life:l,residents:r}=pair.main
  if(arm==='cohort'){
    const sum=r.reduce((n,p)=>n+p.age,0)
    const sorted=r.slice().sort((a,b)=>b.age-a.age)
    sorted.forEach((p,i)=>{
      p.age=Math.floor(sum/r.length)+Number(i<sum%r.length)
      p.born=-p.age*YEAR
    })
  }
  if(arm==='kin3')l.kinDepth=3
  if(arm==='radius3')l.radius=3
  if(arm==='twoMeals')l.doubleMeals=true
  delete l.horizon
  track(pair.main,r)
  return pair
}

export function trace(seed,arm){
  const pair=setup(seed,arm),w=pair.main,l=w.life
  while(!w.end&&w.tick<limit){
    advance(pair,YEAR)
    const row=l.years.at(-1)
    assert.equal(row.count,row.young+row.adults+row.older)
    const live=w.residents.filter(p=>p.alive)
    assert.equal(l.horizon.possible,horizon(w,live).possible)
    assert.equal(row.count,live.length)
    for(let i=1;i<gates.length;i++)assert(row[gates[i]]<=row[gates[i-1]])
    checkFood(w);checkWood(w)
  }
  const sum=k=>l.years.reduce((s,r)=>s+r[k],0)
  const born=w.residents.slice(8)
  assert.equal(born.length,sum('births'))
  assert.equal(w.residents.length-sum('starved')-sum('aged'),l.years.at(-1).count)
  for(const p of born){
    const [a,b]=p.parents.map(id=>w.residents[id])
    assert(!related(w,a,b))
    assert(!l.closed||p.born<=l.closed.tick)
  }
  const c=l.closed
  if(w.end)assert(c)
  const barrier=!c?null:c.count<2?'alone':!c.overlap?'age':!c.unrelated?'kin':!c.rested?'rest':'draw'
  return {last:born.at(-1)?.born??null,closed:c?.tick??null,barrier,stock:c?.basket??null,
    empty:w.end?w.tick:null,finalStock:w.basket,alive:l.years.at(-1).count,
    ...Object.fromEntries([...gates,'starved','starvedWithFood','aged','infantMeals','infantMisses'].map(k=>[k,sum(k)])),
    childrenLost:born.filter(p=>p.died&&p.age<5).length}
}

function summarize(rows,arm){
  const worlds=rows.map(r=>r[arm])
  const time=r=>r.closed??limit
  const diff=rows.map(r=>time(r[arm])-time(r.base))
  const n=f=>worlds.filter(f).length
  const counters=['alive',...gates,'starved','starvedWithFood','aged','infantMeals','infantMisses','childrenLost']
  const sums=counters.map(k=>[k,worlds.reduce((s,r)=>s+r[k],0)])
  return {viable:n(r=>r.closed===null),inhabited:n(r=>r.empty===null),
    meanYears:+(worlds.reduce((s,r)=>s+time(r),0)/rows.length/YEAR).toFixed(2),
    earlier:diff.filter(d=>d<0).length,same:diff.filter(d=>d===0).length,later:diff.filter(d=>d>0).length,
    closedWithReserve:n(r=>r.stock>=8),emptyWithReserve:n(r=>r.empty&&r.finalStock>=8),
    barriers:Object.fromEntries(['alone','age','kin','rest','draw'].map(k=>[k,n(r=>r.barrier===k)])),
    ...Object.fromEntries(sums)}
}
const run=seed=>({seed,...Object.fromEntries(arms.map(k=>[k,trace(seed,k)]))})
if(parentPort&&workerData?.study==='population'){
  parentPort.postMessage(workerData.seeds.map(run))
}else if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const seeds=Array.from({length:24},(_,i)=>201+i)
  const groups=await Promise.all([0,1,2,3].map(id=>new Promise((resolve,reject)=>{
    const worker=new Worker(new URL(import.meta.url),{workerData:{study:'population',seeds:seeds.filter(s=>s%4===id)}})
    worker.on('message',resolve)
    worker.on('error',reject)
    worker.on('exit',code=>{if(code)reject(Error('worker '+code))})
  })))
  const rows=groups.flat().sort((a,b)=>a.seed-b.seed)
  assert.deepEqual(rows.map(r=>r.seed),seeds)
  const totals=Object.fromEntries(arms.map(k=>[k,summarize(rows,k)]))
  const lines=rows.map(r=>'    '+JSON.stringify(r)).join(',\n')
  console.log('{"years":'+years+',"ticksPerYear":'+YEAR+',"totals":'+JSON.stringify(totals,null,2)+',\n  "rows":[\n'+lines+'\n  ]\n}')
}
