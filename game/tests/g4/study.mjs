import {strict as assert} from 'node:assert'
import {YEAR,checkFood} from '../../core/residents.mjs'
import {checkWood} from '../../core/winter.mjs'
import {create,advance} from '../../core/generations/timeline.mjs'
import {related} from '../../core/generations/life.mjs'

function trace(seed,teaching,years){
  const pair=create(seed,teaching)
  for(let i=0;i<years&&!pair.main.end;i++){
    advance(pair,YEAR)
    const w=pair.main
    checkFood(w);checkWood(w)
    assert.equal(new Set(w.residents.map(p=>p.key)).size,w.residents.length)
    assert.equal(w.life.years.length,i+1)
    assert(w.winter.days.length<=24&&w.life.events.length<=100)
    for(const p of w.residents){
      assert.equal(p.age,Math.floor(((p.died??w.tick)-p.born)/YEAR))
      assert(p.outings.length<=32)
      if(!p.parents.length)continue
      const [a,b]=p.parents.map(id=>w.residents[id])
      assert(!related(w,a,b))
      for(const parent of [a,b]){
        assert(p.born-parent.born>=18*YEAR)
        assert(!parent.died||parent.died>p.born)
      }
    }
  }
  const {residents:r,tick,end}=pair.main
  const sum=k=>pair.main.life.years.reduce((n,y)=>n+y[k],0)
  assert.equal(8+sum('births')-sum('aged')-sum('starved'),r.filter(p=>p.alive).length)
  return {tick,end,alive:r.filter(p=>p.alive).length,births:sum('births'),oldAge:sum('aged'),hunger:sum('starved'),
    mature:r.filter(p=>p.parents.length&&p.age>=18).length,third:r.some(p=>p.generation>=2),
    lessons:sum('taught'),changes:sum('used'),learners:r.filter(p=>p.applied).length,
    afterDeath:r.filter(p=>p.firstUse&&r[p.firstUse.teacher].died&&r[p.firstUse.teacher].died<p.firstUse.tick).length}
}
const rows=[]
for(let seed=101;seed<=120;seed++){
  const on=trace(seed,true,30),off=trace(seed,false,30)
  assert.equal(off.lessons+off.changes,0)
  rows.push({seed,on,off})
}
const total=arm=>Object.fromEntries(Object.keys(rows[0].on).map(k=>[k,rows.reduce((s,r)=>s+Number(r[arm][k]),0)]))
const more=rows.filter(r=>r.on.alive>r.off.alive).length
const fewer=rows.filter(r=>r.on.alive<r.off.alive).length
console.log(JSON.stringify({years:30,on:total('on'),off:total('off'),more,fewer,same:rows.length-more-fewer,
  longRun:{seed:14,limit:200,result:trace(14,true,200)},rows},null,2))
