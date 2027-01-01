// Recheck the archived counts independently of the per-opportunity summaries.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {start,advance,save,restore,variants} from '../survival/world.mjs'
import {end} from '../consequences/forks.mjs'
const archived=JSON.parse(readFileSync(process.argv[2]))
const root=process.argv[3]
const total=xs=>xs.reduce((x,y)=>x+y,0)
let checks=0
for(const variant of variants){
  const entry=archived[variant]
  let fed=0,alive=0
  for(let seed=2501;seed<=2516;seed++){
    const {cases,cues}=JSON.parse(readFileSync(join(root,seed+'-'+variant+'.json')))
    const row=entry.islands[seed-2501]
    const actions=[cases[0],cases.find(c=>!c.executed),cases.at(-1),...cues].filter(Boolean)
    const s=start(seed,'delayed',false,variant)
    const readings=[]
    for(let t=0;t<end;t++){
      for(const c of actions.filter(c=>c.t===t)){
        const alt=restore(save(s))
        const opt=c.kind?{reminder:{t,kind:c.kind}}:{flip:{t,id:c.id}}
        const initial=alt.sim.w.residents.map(p=>p.meals)
        for(let j=t;j<end;j++)advance(alt,j===t?opt:undefined)
        for(const [i,p] of alt.sim.w.residents.entries()){
          assert.equal(p.meals-initial[i],c.waitFed[i]+c.fed[i])
          assert.equal(p.alive,c.altDeath[i]===0)
        }
        checks++
      }
      advance(s)
      if(t===47||t===end-1)readings.push(s.sim.w.residents.filter(p=>p.alive).length)
    }
    assert.equal(row.alive,readings[1])
    assert.equal(row.fed,s.sim.w.eaten)
    alive+=row.alive
    fed+=row.fed
    const moved=cases.filter(c=>c.executed&&c.after!==null&&Math.abs(c.after-c.p)>1e-9&&c.fed[c.id]!==0)
    const wins=moved.filter(c=>Math.sign(c.after-c.p)===(c.stored?-1:1)*Math.sign(c.fed[c.id]))
    assert.equal(wins.length,row.learn.correct)
    assert.equal(moved.length-wins.length,row.learn.wrong)
  }
  assert.equal(entry.fed,fed)
  assert.equal(entry.alive,alive)
  assert.equal(entry.learn.correct,total(entry.islands.map(r=>r.learn.correct)))
}
console.log('Rechecked',checks,'forks and 64 complete natural trajectories')
