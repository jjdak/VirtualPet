import {openIsland,turn,resume,loadGame,saveGame} from '../core/lanterns.mjs'
import {field} from '../core/routes.mjs'
import assert from 'node:assert/strict'

let checks=0,furthest=0
for(let seed=0;seed<512;seed++){
  const g=openIsland(seed,undefined,'isles')
  const {map,village}=g.main.sim.w
  for(const flood of [false,true]){
    const d=field(map,map.camp,{flood})
    for(const c of [...map.fruit,...map.wood,...village.houses.map(h=>h.cell),...village.plots.map(p=>p.cell)]){
      assert(d[c]>0)
      furthest=Math.max(furthest,d[c]);checks++
    }
  }
  if(seed<16){
    turn(g,{kind:'direct',task:'forage',site:5,id:0})
    while(!g.review)turn(g)
    assert.deepEqual(loadGame(saveGame(g)).log,g.log)
  }
}

const rows=[]
for(let seed=2600;seed<2632;seed++){
  const g=openIsland(seed,undefined,'isles'),w=g.main.sim.w
  const shore=i=>+(i%128>=64)+2*(i>=8192)
  let trips=0,remote=0,far=0
  while(!w.end&&g.t<480){
    if(g.review)resume(g)
    const {residents}=turn(g).main
    for(const e of residents)if(e){
      trips++
      if(shore(e.home)!==shore(e.target))remote++
      far=Math.max(far,e.distance)
    }
  }
  const {moves,births,shared,harvest,houses}=w.village
  rows.push({seed,trips,remote,far,moves,births,shared,harvest,houses:houses.filter(h=>h.work===4).length,alive:w.residents.filter(p=>p.alive).length})
}
const totals=Object.fromEntries(['trips','remote','moves','births','shared','harvest','houses','alive'].map(k=>[k,rows.reduce((n,a)=>n+a[k],0)]))
console.log(JSON.stringify({checks,furthest,years:10,totals,rows},null,2))
