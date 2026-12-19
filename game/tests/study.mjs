import assert from 'node:assert/strict'
import {birth,step,found,YEAR} from '../core/residents.mjs'
import {start,advance,illuminate,compare} from '../core/parallel.mjs'

function total(w,key){return w.residents.reduce((s,p)=>s+p[key],0)}
function alive(w){return w.residents.filter(p=>p.alive).length}
function year(w) {
  let firstMiss=null,autumn=0
  while(!w.end){
    step(w)
    if(w.tick%80===0 && !firstMiss && total(w,'missed'))firstMiss=w.tick
    if(w.tick===2880)autumn=alive(w)
  }
  return {tick:w.tick,autumn,alive:alive(w),picked:total(w,'picked'),delivered:total(w,'delivered'),
    attempts:total(w,'visits'),changed:total(w,'changed'),water:total(w,'diverted'),
    gifts:w.shares,news:w.news,penalty:w.penalty,overflow:w.overflow,meals:w.eaten,firstMiss}
}
function one(seed){
  const pair=start(seed)
  advance(pair,160)
  const site=found(pair.main)[0]
  const blank=structuredClone(pair.main)
  const applied=illuminate(pair,0,site)
  advance(pair,160)
  for(let i=0;i<160;i++)step(blank)
  if(applied) assert.deepEqual(pair.other,blank)
  const w=pair.main,p=w.residents[0],other=pair.other
  const hint=applied?{site,result:p.glow?.result??'unresolved',first:pair.first?.tick??null,
    ...compare(pair,0),otherPeople:w.residents.slice(1).some((a,i)=>{
      const b=other.residents[i+1]
      return a.picked!==b.picked || a.given!==b.given || a.received!==b.received
    })}:null
  const regular=year(birth(w.map)),off=year(birth(w.map,{learn:false}))
  assert.equal(off.changed,0)
  assert(regular.tick<=YEAR)
  return {seed,regular,off,hint}
}
function summarize(rows) {
  const values=f=>rows.map(f)
  const count=f=>rows.filter(f).length
  const sum=f=>values(f).reduce((a,b)=>a+b,0)
  const delta=f=>({more:count(r=>f(r)>0),equal:count(r=>f(r)===0),less:count(r=>f(r)<0)})
  const totals=key=>Object.fromEntries(Object.keys(rows[0][key]).filter(k=>k!=='firstMiss').map(k=>[k,sum(r=>r[key][k])]))
  return {range:[rows[0].seed,rows.at(-1).seed],regular:totals('regular'),off:totals('off'),
    changedWorlds:count(r=>r.regular.changed>0),helpWorlds:count(r=>r.regular.gifts>0),
    reroutedWorlds:count(r=>r.regular.water>0),allAlive:count(r=>r.regular.alive===8),
    firstMissMedian:values(r=>r.regular.firstMiss??Infinity).sort((a,b)=>a-b)[Math.floor(rows.length/2)],
    survival:delta(r=>r.regular.alive-r.off.alive),food:delta(r=>r.regular.picked-r.off.picked),
    noCue:count(r=>!r.hint),choseCue:count(r=>r.hint?.result==='accept'),
    declined:count(r=>r.hint?.result==='decline'),expired:count(r=>r.hint?.result==='expired'),
    firstDivergence:count(r=>r.hint?.first),differentPlace:count(r=>r.hint?.different>=0),
    hintHarvest:delta(r=>r.hint?.harvest),otherPeople:count(r=>r.hint?.otherPeople)}
}
const from=process.argv.includes('--calibrate')?1:101
const rows=Array.from({length:100},(_,i)=>one(from+i))
const summary=summarize(rows)
// Keep exceptional, null and adverse cases identifiable without storing traces.
const fields=['seed','choicesChanged','gifts','alive','aliveOff','site','result','first','harvestDelta','peerTotalsChanged']
const samples=rows.map(({seed,regular,off,hint:h})=>[seed,regular.changed,regular.gifts,regular.alive,off.alive,
  h?.site,h?.result,h?.first,h?.harvest,h?.otherPeople])
console.log(JSON.stringify({summary,fields,samples}))
