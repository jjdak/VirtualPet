// Secondary audit of the original rules, after seeing the paired results.
// Independently enumerate future seasons from the family tree and birth dates.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {create,advance,illuminate} from '../../core/generations/timeline.mjs'
import {YEAR} from '../../core/residents.mjs'

const study=JSON.parse(readFileSync(new URL('../../../docs/game/g4/population/study.json',import.meta.url)))
const season=YEAR/4
function candidates(w,includeDeaths=false){
  const live=w.residents.filter(p=>p.alive||(includeDeaths&&p.died===w.tick))
  const family=p=>[p.id,...p.parents,...p.parents.flatMap(i=>w.residents[i].parents)]
  const start=p=>{
    const children=w.residents.filter(q=>q.parents.includes(p.id))
    return Math.max(p.born+18*YEAR,...children.map(q=>q.born+2*YEAR))
  }
  const pairs=[]
  for(const a of live)for(const b of live){
    if(a.id>=b.id||family(a).some(x=>family(b).includes(x)))continue
    const ready=Math.max(start(a),start(b),w.tick+8)
    // Check each season independently, without using the production horizon.
    const end=Math.min(a.born,b.born)+48*YEAR
    for(let s=Math.floor(w.tick/season);s*season<end;s++){
      if(s===Math.floor((w.tick-1)/season)&&w.life.pairs[a.id+'/'+b.id]===7)continue
      if(Math.max(s*season+8,ready)<=Math.min((s+1)*season,end-8)){
        pairs.push([a.id,b.id]);break
      }
    }
  }
  return pairs
}
function audit(seed,closed,light=false){
  const pair=advance(create(seed),160)
  if(light)assert(illuminate(pair,0,0))
  const w=advance(pair,closed-8-pair.tick).main
  const prior=candidates(w)
  assert(!w.life.closed&&prior.length&&prior.length===w.life.horizon.possible)
  const draws=()=>w.life.years.reduce((n,y)=>n+y.draw,w.life.record.draw)
  const oldDraws=draws()
  advance(pair,8)
  const c=w.life.closed
  assert.equal(c.tick,closed)
  assert.deepEqual(candidates(w),[])
  const lost=w.residents.filter(p=>p.died===w.tick)
  const starved=lost.filter(p=>p.cause==='starved')
  const restored=candidates(w,true)
  return {seed,light,step:closed,basket:w.basket,before:prior.length,starved:starved.length,
    lostPairs:prior.filter(ids=>starved.some(p=>ids.includes(p.id))).length,
    ifDeathsDeferred:restored.length,born:w.residents.filter(p=>p.born===closed).length,
    drawsThisStep:draws()-oldDraws}
}
const rows=study.rows.filter(r=>r.base.closed).map(r=>audit(r.seed,r.base.closed))
const island14=[audit(14,187240),audit(14,103440,true)]
const lines=group=>group.map(r=>'    '+JSON.stringify(r)).join(',\n')
console.log('{\n  "rows":[\n'+lines(rows)+'\n  ],\n  "island14":[\n'+lines(island14)+'\n  ]\n}')
