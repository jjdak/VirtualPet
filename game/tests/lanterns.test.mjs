import test from 'node:test'
import assert from 'node:assert/strict'
import {openIsland,turn,undo,restartSeason,saveGame,loadGame,ready,resume,finished,contrast,review,seasonEnd,intention,preview,lives} from '../core/lanterns.mjs'
import {checkFood} from '../core/residents.mjs'
import {start,advance} from '../core/learning/world.mjs'

const rain={kind:'rain',site:0}
const many=(g,n)=>{for(let i=0;i<n;i++)turn(g)}
test('the first winter can be lost, rewound and won from the very same autumn',()=>{
  const a=openIsland(),b=openIsland()
  for(let i=0;i<3;i++){seasonEnd(a);seasonEnd(b)}
  assert.equal(a.t,36)
  const checkpoint=saveGame(a)
  const row=turn(a,rain)
  assert.equal(row.light.added,4)
  assert(!ready(a))
  assert.throws(()=>turn(a,rain))
  seasonEnd(a);seasonEnd(b)
  assert.equal(review(a).alive,8)
  assert.equal(review(b).alive,6)
  assert.equal(saveGame(restartSeason(b)),checkpoint)
  assert.deepEqual(a.other,b.main)
  assert.equal(contrast(a).alive,2)
  assert.equal(contrast(a).fed,3)
  assert.equal(contrast(a).example.type,'life')
  assert.equal(saveGame(undo(a)),checkpoint)
  const retry=undo(a)
  seasonEnd(retry)
  assert.deepEqual(retry,b)
  assert.throws(()=>turn(a))
  assert(finished(a))
  const c=loadGame(saveGame(a))
  assert.deepEqual(c,a)
  resume(a);resume(c)
  assert(ready(a))
  for(let i=0;i<48;i++)assert.deepEqual(turn(a),turn(c))
  assert.equal(review(a).year,2)
  assert.equal(a.main.sim.models[0].updates,a.main.sim.w.residents[0].meals+a.main.sim.w.residents[0].missed)
})
test('no light agrees with A2.5 control across years and never trains on previews',()=>{
  const g=openIsland(2507),a=start(2507)
  for(let t=0;t<144;t++){
    if(g.review)resume(g)
    if(ready(g))preview(g,{kind:'rain',site:g.main.sim.w.stock.indexOf(Math.min(...g.main.sim.w.stock))})
    for(let i=0;i<8;i++)intention(g,i)
    assert.deepEqual(turn(g).main,advance(a))
  }
  assert.deepEqual(g.main,a)
  assert.equal(contrast(g),null)
})
test('light is optional, costs one per season and never changes previous history',()=>{
  const g=openIsland()
  const before=structuredClone(g)
  assert.throws(()=>turn(g,{kind:'rain',site:7}))
  assert.throws(()=>turn(g,{kind:'guide',site:5,id:9}))
  assert.throws(()=>turn(g,{kind:'flip',id:0}))
  assert.deepEqual(g,before)
  const r=turn(g,{kind:'guide',id:0,site:1})
  assert.equal(r.main.residents[0].site,0)
  assert.deepEqual(r.main,r.other)
  assert(!ready(g))
  assert.throws(()=>preview(g,rain))
  seasonEnd(g)
  assert(ready(g))
  const snapshot=saveGame(g)
  const w=loadGame(snapshot)
  const action={kind:'guide',id:1,site:4}
  turn(g,action);turn(w)
  assert.deepEqual(g.other,w.main)
  many(g,3)
  assert.equal(saveGame(undo(g)),snapshot)
  assert.deepEqual(loadGame(saveGame(g)),g)
  assert(saveGame(g).length<300)
})
test('one route hint only affects one resident, uptake can change and food remains conserved',()=>{
  let found=false
  for(let id=0;id<8&&!found;id++)for(let site=0;site<6;site++){
    const g=openIsland()
    const {main,other}=turn(g,{kind:'guide',id,site})
    for(let i=0;i<8;i++)if(i!==id)assert.equal(main.residents[i].site,other.residents[i].site)
    if(main.residents[id].site!==other.residents[id].site){
      assert.equal(main.residents[id].site,site)
      checkFood(g.main.sim.w);checkFood(g.other.sim.w)
      found=true;break
    }
  }
  assert(found)
  const g=openIsland()
  const r=turn(g,{kind:'store',id:2})
  assert(r.main.residents[2].p>r.other.residents[2].p)
  for(let i=0;i<8;i++)if(i!==2)assert.equal(r.main.residents[i].p,r.other.residents[i].p)
})
test('capped rain is accounted for and invalid or reordered recipes cannot spend light',()=>{
  const g=openIsland(),w=g.main.sim.w
  w.stock[0]=10;w.grown=10
  assert.throws(()=>turn(g,rain))
  assert(ready(g))
  w.stock[0]=9;w.grown=9
  assert.equal(turn(g,rain).light.added,1)
  checkFood(w)
  const clean=JSON.parse(saveGame(openIsland()))
  for(const damage of [{t:-5},{seed:-1},{version:11},{t:4,review:true},{t:3,commands:[{...rain,t:2},{...rain,t:1}]},{t:4,commands:[{...rain,t:1},{...rain,t:2}]}]){
    assert.throws(()=>loadGame(JSON.stringify({...clean,...damage})))
  }
})
test('32 independent islands and 2 difficulty presets have real survival pressure',()=>{
  const alive=[]
  for(let seed=2601;seed<=2632;seed++){
    const g=openIsland(seed)
    many(g,48);alive.push(lives(g.main))
  }
  assert.deepEqual(alive,[8,8,8,8,8,6,3,6,8,8,8,7,6,5,7,8,8,4,8,7,8,8,6,8,8,8,8,6,8,8,8,6])
  for(const [seed,expected] of [[2606,64],[2614,1]]){
    const g=openIsland(seed)
    many(g,34)
    let victories=0
    for(let t=34;t<48;t++){
      for(let site=0;site<6;site++){
        if(g.main.sim.w.stock[site]===10)continue
        const fork=structuredClone(g)
        turn(fork,{kind:'rain',site})
        many(fork,47-t)
        if(lives(fork.main)===8)victories++
      }
      turn(g)
    }
    assert.equal(victories,expected)
  }
})

test('a decade of inputs reproduces the actual personal models, events and last comparison',()=>{
  const g=openIsland(2614)
  for(let t=0;t<480;t++){
    if(g.review)resume(g)
    const action=t%12===3?{kind:'rain',site:g.main.sim.w.stock.indexOf(Math.min(...g.main.sim.w.stock))}:null
    turn(g,action)
  }
  assert.equal(g.t,480)
  const text=saveGame(g)
  assert(text.length<3000)
  const b=loadGame(text)
  assert.deepEqual(b.main,g.main)
  assert.deepEqual(b.other,g.other)
  assert.deepEqual(b.log,g.log)
  assert.deepEqual(contrast(b),contrast(g))
})
