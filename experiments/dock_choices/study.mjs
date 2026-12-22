import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {YEAR,roll} from '../../game/core/residents.mjs'
import {region,progress,ended} from '../../game/core/crossing/region.mjs'
import {visit} from '../../game/core/crossing/visits.mjs'
import {check} from '../../game/tests/g4/crossing.mjs'

// Capture between the public signal and the decision. Re-entering visit at
// this tick is safe because the signal was already recorded for this season.
export function* scenes(seed){
  const r=region(seed,'practice'),taken=[0,0]
  let last=-1
  while(!ended(r)&&r.tick<60*YEAR&&taken.some(n=>n<2)){
    let scene
    progress(r,input=>{
      const season=Math.floor((r.tick-1)/(YEAR/4))
      const category=Number(input.people.some(p=>p.miss!==null))
      if(season===last||taken[category]>=2||input.options.length>26)return
      scene={seed,tick:r.tick,input,state:structuredClone(r)}
      last=season
      taken[category]++
    })
    if(scene){
      const clone=structuredClone(scene.state)
      visit(clone)
      assert.deepEqual(clone,r)
      yield scene
    }
  }
}

export function execute({state,input},index){
  const r=structuredClone(state)
  let seen
  visit(r,view=>{seen=view;return index})
  assert.deepEqual(seen,input)
  const ship=r.calls.active
  const kind=!ship?'wait':ship.cargo?'deliver':'visit'
  const target=ship?r.camps[1-ship.side].residents[ship.to].name:null
  const selected=input.options[index]
  if(selected){
    assert.equal(kind,selected.kind)
    if(ship){
      assert.equal(target,input.people[selected.index].name)
      assert(ship.plan.direct)
    }
  }
  check(r)
  for(let i=0;i<7;i++)progress(r)
  check(r)
  assert(!r.calls.active)
  return {kind,target,outcome:!ship?'wait':!ship.met?'absent':ship.sent?'sent':ship.cargo?'returned':'met'}
}
function study(answers){
  const list=[]
  for(let seed=601;seed<=608;seed++)for(const scene of scenes(seed)){
    const {tick,input}=scene
    const row={seed,tick,input}
    if(answers){
      const reply=answers.rows[list.length]
      assert.deepEqual(reply.scene,row)
      const actions={rule:undefined,random:roll(seed,847,0,tick)%input.options.length}
      for(const key of ['model','reverse','masked']){
        const i=reply[key]
        assert(Number.isInteger(i)&&input.options[i])
        actions[key]=i
      }
      row.results=Object.fromEntries(Object.entries(actions).map(([k,v])=>[k,execute(scene,v)]))
    }
    list.push(row)
  }
  if(answers)assert.equal(answers.rows.length,list.length)
  return list
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const path=process.argv[2]
  const rows=study(path&&JSON.parse(readFileSync(path)))
  console.log('[\n'+rows.map(r=>JSON.stringify(r)).join(',\n')+'\n]')
}
