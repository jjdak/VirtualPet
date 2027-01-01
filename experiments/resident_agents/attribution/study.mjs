import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {summary} from '../consequences/study.mjs'
import {end,opportunities} from '../consequences/forks.mjs'
import {start,advance,variants} from '../survival/world.mjs'

const sum=a=>a.reduce((n,v)=>n+v,0)
const count=(a,f)=>a.filter(f).length
const alive=d=>count(d,n=>!n)
const sumChanges=cases=>count(cases,c=>!c.executed&&c.firstMove)
const score=s=>s.correct-Math.max(s.alwaysStore,s.alwaysKeep)
const pairs=(a,b,key)=>{
  const diff=a.map((r,i)=>r[key]-b[i][key])
  return {better:count(diff,x=>x>0),equal:count(diff,x=>!x),worse:count(diff,x=>x<0),difference:sum(diff)}
}
export function audit(data,variant){
  const {seed,cases,cues}=data
  const s=start(seed,'delayed',false,variant)
  let offset=0
  for(let t=0;t<end;t++){
    const row=advance(s)
    if(t>=opportunities||!row)continue
    for(const [id,e] of row.residents.entries()){
      if(e?.p==null)continue
      const c=cases[offset++]
      assert.deepEqual([c.t,c.id,c.stored,c.p],[t,id,e.requested,e.p])
      if(e.allowed!==undefined&&variant!=='relative')assert.equal(c.executed,e.allowed)
    }
  }
  assert.equal(offset,cases.length)
  const w=s.sim.w
  const roster=w.residents.map(p=>p.alive)
  const meals=w.residents.map(p=>p.meals)
  for(const c of cases){
    assert.deepEqual(c.waitDeath.map(n=>!n),roster)
    if(!c.executed&&(variant==='both'||variant==='available')){
      assert.deepEqual(c.altDeath,c.waitDeath)
      assert(!c.firstFood&&!c.firstMove&&!c.firstDeath)
    }
  }
  assert.deepEqual(cases[0].waitFed,meals)
  assert.deepEqual(cues.map(c=>c.kind),['store','route'])
  const {attempts,executed,blocked,blockedIdentityChanges,learn,changed}=summary(cases)
  return {seed,fed:sum(meals),alive:roster.filter(Boolean).length,attempts,executed,blocked,blockedIdentityChanges,changed,
    blockedMoves:sumChanges(cases),learn,margin:score(learn),cues:cues.map(c=>({kind:c.kind,fed:sum(c.fed),alive:alive(c.altDeath)-alive(c.waitDeath)}))}
}
export function study(dir){
  const out={}
  for(const variant of variants){
    const data=Array.from({length:16},(_,i)=>{
      const seed=2501+i
      const island=JSON.parse(readFileSync(join(dir,seed+'-'+variant+'.json')))
      assert.equal(island.seed,seed)
      return island
    })
    const islands=data.map(i=>audit(i,variant))
    const cases=data.flatMap(i=>i.cases)
    const aggregate=summary(cases)
    const {attempts,executed,blocked,blockedIdentityChanges,changed,learn,lifeLearn,peerLearn}=aggregate
    const base=out.original?.islands??islands
    const leaveOneOut=islands.map((_,i)=>{
      const margin=rows=>score(Object.fromEntries(['correct','alwaysStore','alwaysKeep'].map(k=>
        [k,sum(rows.map((r,j)=>j===i?0:r.learn[k]))])))
      return margin(islands)-margin(base)
    })
    out[variant]={fed:sum(islands.map(i=>i.fed)),alive:sum(islands.map(i=>i.alive)),
      pairedFed:pairs(islands,base,'fed'),pairedAlive:pairs(islands,base,'alive'),
      attempts,executed,blocked,blockedIdentityChanges,blockedMoves:sumChanges(cases),changed,learn,lifeLearn,peerLearn,margin:score(learn),leaveOneOut,islands}
  }
  return out
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  console.log(JSON.stringify(study(process.argv[2]),null,2))
