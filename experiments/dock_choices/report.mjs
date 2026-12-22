import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {scenes,execute} from './study.mjs'
const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
const letters=JSON.parse(read('letters.json')),verbs=JSON.parse(read('verbs.json'))
assert.equal(letters.revision,verbs.revision)
const rows=[]
for(let seed=601;seed<=608;seed++)for(const scene of scenes(seed)){
  const {tick,input}=scene
  const choices=input.options.map((_,i)=>execute(scene,i))
  const index=({kind,target})=>choices.findIndex(a=>a.kind===kind&&a.target===target)
  assert.equal(new Set(input.people.map(p=>p.name)).size,input.people.length)
  const rule=execute(scene),original=index(rule)
  assert.deepEqual(choices[original],rule)
  function inspect(archive){
    const {scene:record,model,reverse,masked}=archive.rows[rows.length]
    assert.deepEqual(record,{seed,tick,input})
    for(const id of [model,reverse,masked])assert(Number.isInteger(id)&&choices[id])
    return [model,reverse,masked]
  }
  rows.push({seed,tick,input,choices,original,letters:inspect(letters),verbs:inspect(verbs)})
}
assert.equal(rows.length,letters.rows.length)
assert.equal(rows.length,verbs.rows.length)
console.log(read('view.html').replace('/*DATA*/',()=>JSON.stringify(rows).replaceAll('<','\\u003c')))
