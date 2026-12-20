import assert from 'node:assert/strict'
import {generate} from '../core/world.mjs'
import {birth,step,found,YEAR,DAY} from '../core/residents.mjs'
import {start,advance,illuminate} from '../core/parallel.mjs'
import {winter,VERSION} from '../core/winter.mjs'

const modes={
  full:{},noMemory:{memory:false},noStore:{omit:'store'},noWork:{omit:'work'},noRestraint:{omit:'restraint'},
  small:{fixed:24},large:{fixed:72},smallNoLoss:{fixed:24,penalty:false},largeNoLoss:{fixed:72,penalty:false}
}
function inspect(w){
  const s=w.winter,people=w.residents,jobs=people.map(p=>p.job)
  const sum=k=>jobs.reduce((n,j)=>n+j[k],0)
  const dropped=Object.values(s.drops).reduce((a,b)=>a+b,0)
  const cargo=people.reduce((n,p)=>n+p.bag,0)
  const ripe=w.stock.reduce((a,b)=>a+b,0)
  const picked=people.reduce((n,p)=>n+p.picked,0)
  const deposits=people.reduce((n,p)=>n+p.delivered,0)
  const alive=people.filter(p=>p.alive).length
  assert.equal(16+picked,cargo+w.basket+w.eaten)
  assert.equal(w.grown,picked+ripe)
  assert.equal(s.draws+w.basket,deposits)
  assert.equal(sum('draws'),s.draws)
  assert.equal(sum('timber'),s.stock+s.consumed)
  assert.equal(sum('labor'),s.work)
  assert.equal(sum('protected'),s.saved)
  assert.equal(sum('taken'),s.taken)
  assert.equal(12+s.grown,sum('wood')+sum('timber')+dropped+s.wood.reduce((a,b)=>a+b,0))
  assert.equal(s.work===48,!!s.built)
  assert.equal(s.capacity,s.fixed||(s.built?72:24))
  assert.equal(people.reduce((n,p)=>n+p.meals,0),w.eaten)
  const winterStock=s.days[17]
  if(w.tick===YEAR)assert.equal(w.grown+w.penalty+w.overflow,432)
  const team=jobs.filter(j=>j.timber||j.labor).length
  // Observable contributions only. These thresholds do not enter the policy.
  const split=!!s.built && jobs.some(j=>j.timber>0&&!j.labor) && jobs.some(j=>j.labor>0&&!j.timber)
  const repeated=split && jobs.some(j=>j.timber>=2&&!j.labor) && jobs.some(j=>j.labor>=12&&!j.timber)
  return {alive,all:+(alive===8),built:+!!s.built,communal:+!!s.communal,shared:+(s.built>0&&team>=2),
    split:+split,repeated:+repeated,timber:sum('timber'),labor:s.work,dropped,
    stored:deposits,voluntary:sum('deposits'),offers:sum('storeTries'),withdrawals:s.draws,
    peak:s.peak,blocked:s.blocked,winter:winterStock?.basket??0,carried:winterStock?.carried??0,
    autumn:winterStock?.alive??0,remaining:w.basket,missed:people.reduce((n,p)=>n+p.missed,0),
    firstMealLoss:people.some(p=>p.missed)?1:0,meals:w.eaten,ripe,picked,overflow:w.overflow,penalty:w.penalty,
    chances:sum('chances'),spared:sum('spared'),saved:s.saved,taken:s.taken,
    pending:s.pending.filter(Boolean).length,storeFlips:sum('storeFlips'),workFlips:sum('workFlips'),
    restraintFlips:sum('restraintFlips')}
}
function run(seed){
  const map=generate(seed),row={seed}
  for(const [key,settings] of Object.entries(modes)){
    const w=winter(birth(map),settings)
    while(!w.end)step(w)
    row[key]=inspect(w)
  }
  assert.equal(row.noMemory.storeFlips+row.noMemory.workFlips+row.noMemory.restraintFlips,0)
  const pair=start(seed,VERSION)
  advance(pair,DAY)
  const site=found(pair.main)[0]
  if(site===undefined)return row
  const blank=structuredClone(pair.main)
  assert(illuminate(pair,0,site))
  advance(pair,YEAR-DAY)
  while(!blank.end)step(blank)
  assert.deepEqual(pair.other,blank)
  assert.deepEqual(inspect(blank),row.full)
  const cue=inspect(pair.main)
  row.hint={site,first:pair.first?.tick??null,buildDelta:cue.built-row.full.built,
    winterDelta:cue.winter-row.full.winter,delta:cue.alive-row.full.alive}
  return row
}
const from=process.argv.includes('--calibrate')?1:201
const rows=Array.from({length:100},(_,i)=>run(from+i))
function compare(diffs){
  return {more:diffs.filter(d=>d>0).length,same:diffs.filter(d=>d===0).length,less:diffs.filter(d=>d<0).length}
}
const summary={}
for(const key of Object.keys(modes)){
  const a=rows.map(r=>r[key])
  summary[key]=Object.fromEntries(Object.keys(a[0]).map(k=>[k,a.reduce((v,row)=>v+row[k],0)]))
  summary[key].survivors=Array.from({length:9},(_,n)=>a.filter(r=>r.alive===n).length)
  summary[key].vsFull=compare(rows.map(r=>r[key].alive-r.full.alive))
}
const hints=rows.map(r=>r.hint).filter(Boolean)
const hint={applied:hints.length,diverged:hints.filter(h=>h.first).length,
  built:compare(hints.map(h=>h.buildDelta)),winter:compare(hints.map(h=>h.winterDelta)),alive:compare(hints.map(h=>h.delta))}
const fields=['seed','built','split','voluntary','spared','saved','winter','alive','withoutNewMemory',
  'small','large','smallNoLoss','largeNoLoss','cueSite','cueFirst','cueSurvivorDelta']
const samples=rows.map(r=>[r.seed,r.full.built,r.full.split,r.full.voluntary,r.full.spared,r.full.saved,r.full.winter,
  r.full.alive,r.noMemory.alive,r.small.alive,r.large.alive,r.smallNoLoss.alive,r.largeNoLoss.alive,
  r.hint?.site,r.hint?.first,r.hint?.delta])
console.log(JSON.stringify({range:[from,from+99],summary,hint,fields,samples}))
