import assert from 'node:assert/strict'
import test from 'node:test'
import {initialPrior,initializeStore,copyPrior} from '../../../game/core/learning/store-prior.mjs'
import {openIsland,turn,replay,saveGame,loadGame,undo,restartSeason} from '../../../game/core/lanterns.mjs'
import {simulate,aggregate,contribution} from '../islands/pool.mjs'

test('an ordinary island keeps its file format and an explicit zero start agrees',()=>{
  assert.equal(saveGame(openIsland(2901)),'{"version":"lanterns-1","seed":2901,"t":0,"commands":[],"review":false}')
  const a=replay(2901,48,[],true),b=replay(2901,48,[],true,initialPrior())
  assert.deepEqual(a.main,b.main)
  assert.deepEqual(a.log,b.log)
})
test('three years of real play produce the same local update as a worker',()=>{
  const base=initialPrior()
  const g=replay(2901,144,[],true,base)
  const update=contribution(g.main,g.prior)
  assert.deepEqual(update,simulate(2901,base,true))
  assert.deepEqual(Object.keys(update),['base','delta'])
  assert(Math.hypot(...update.delta)<=1+1e-10)
  const next=aggregate(base,[update,simulate(2902,base,true)])
  assert.equal(next.round,1)
  assert.notDeepEqual(next.weights,base.weights)
  assert.deepEqual(aggregate(base,[update],.25).weights,update.delta.map(n=>n*.25))
  assert.throws(()=>initializeStore(g.main,next))
  assert.throws(()=>aggregate(next,[update]))
  assert.throws(()=>aggregate(base,[{...update,delta:Array(9).fill(1)}]))
  assert.throws(()=>aggregate(base,[]))
})
test('trial archives pin one immutable starting point across forks, retries and personal learning',()=>{
  const base=initialPrior(),prior=aggregate(base,[simulate(2701,base,true)])
  const g=replay(2901,36,[],false,prior),original=structuredClone(g)
  prior.weights.fill(1)
  assert.deepEqual(g,original)
  turn(g,{kind:'rain',site:g.main.sim.w.stock.indexOf(Math.min(...g.main.sim.w.stock))})
  assert.deepEqual(undo(g),original)
  assert.deepEqual(restartSeason(g),original)
  turn(original)
  assert.deepEqual(g.other,original.main)
  assert.deepEqual(loadGame(saveGame(g)),g)
  assert.notEqual(g.main.people[0].store.weights,g.main.people[1].store.weights)
  assert.notEqual(g.main.people[0].store.weights,g.prior.weights)
})
test('save import rejects incompatible, missing or invalid experimental parameters',()=>{
  const p=initialPrior(),saved=JSON.parse(saveGame(openIsland(2901,p)))
  for(const prior of [null,undefined,{...p,schema:'v2'},{...p,round:-1},{...p,weights:[1]},{...p,weights:Array(9).fill(9)}]){
    assert.throws(()=>loadGame(JSON.stringify({...saved,prior})))
  }
  assert.throws(()=>copyPrior({...p,weights:Array(9).fill(NaN)}))
  assert.throws(()=>loadGame(JSON.stringify({...saved,version:'lanterns-1'})))
})
