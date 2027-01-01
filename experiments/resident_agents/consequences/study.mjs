import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {year} from '../survival/world.mjs'
import {seeds} from '../survival/study.mjs'
import {deltas} from './forks.mjs'

export const direction=x=>x==null?null:Math.abs(x)<=1e-9?0:Math.sign(x)
const count=(a,f)=>a.filter(f).length
const sum=a=>a.reduce((n,v)=>n+v,0)
export function effects(c){
  const {fed,near,alive}=deltas(c)
  const others=a=>sum(a)-a[c.id]
  return {self:fed[c.id],near:near[c.id],life:alive[c.id],peer:others(fed),peerLife:others(alive),
    group:sum(fed),population:sum(alive),changed:alive.some(Boolean),peerChanged:alive.some((n,i)=>i!==c.id&&n),
    switched:sum(alive)===0&&alive.some(Boolean),anyMeal:fed.some(Boolean),peerMeal:fed.some((n,i)=>i!==c.id&&n),
    update:direction(c.after==null?null:c.after-c.p),credit:direction(c.credit),prior:direction(c.p-.5)}
}
export function score(a,field='self',read='update'){
  const informative=a.filter(e=>e[field])
  const live=informative.filter(e=>e[read]!=null)
  const moved=live.filter(e=>e[read]!==0)
  const correct=count(moved,e=>e[read]===Math.sign(e[field]))
  return {different:informative.length,unavailable:informative.length-live.length,flat:live.length-moved.length,
    correct,wrong:moved.length-correct,alwaysStore:count(moved,e=>e[field]>0),alwaysKeep:count(moved,e=>e[field]<0),
    movedOnTie:count(a,e=>!e[field]&&e[read])}
}
const balance=(a,key)=>({gain:count(a,e=>e[key]>0),loss:count(a,e=>e[key]<0),total:sum(a.map(e=>e[key]))})
export function summary(cases){
  const actual=cases.filter(c=>c.executed),a=actual.map(effects)
  const movement=cases.filter(c=>!c.executed).map(effects)
  const amounts=Object.fromEntries(['self','near','life','peer','peerLife','group','population'].map(k=>[k,balance(a,k)]))
  return {attempts:cases.length,executed:actual.length,blocked:movement.length,
    blockedIdentityChanges:count(movement,e=>e.changed),displaced:count(actual,c=>c.displaced.length),
    ...amounts,changed:count(a,e=>e.changed),peerChanged:count(a,e=>e.peerChanged),switched:count(a,e=>e.switched),
    anyMeal:count(a,e=>e.anyMeal),peerMeal:count(a,e=>e.peerMeal),noMealChange:count(a,e=>!e.anyMeal),
    peerOnly:count(a,e=>!e.self&&e.peerMeal),selfOnly:count(a,e=>e.self&&!e.peerMeal),
    conflict:count(a,e=>e.self*e.peer<0),shared:count(a,e=>e.self*e.peer>0),
    deathTiming:count(actual,c=>c.firstDeath),mealTiming:count(actual,c=>c.firstFood),
    surviving:count(a,e=>e.update!==null),moved:count(a,e=>e.update),learn:score(a),
    opposed:count(a,e=>e.self&&e.credit*e.update<0),
    overruled:count(a,e=>e.credit*e.self>0&&e.update*e.self<0),
    corrected:count(a,e=>e.credit*e.self<0&&e.update*e.self>0),
    prior:score(a,'self','prior'),credit:score(a,'self','credit'),
    nearLearn:score(a,'near'),lifeLearn:score(a,'life'),peerLearn:score(a,'peer'),
    stored:score(actual.filter(c=>c.stored).map(effects)),kept:score(actual.filter(c=>!c.stored).map(effects))}
}
export function study(islands){
  if(islands.length!==seeds.length||islands.some((x,i)=>x.seed!==seeds[i]))throw Error('岛屿缺失或顺序错误')
  const all=islands.flatMap(r=>r.cases)
  const cues=islands.flatMap(r=>r.cues)
  const byIsland=islands.map(({seed,cases})=>{
    const {attempts,executed,changed,switched,self,life,peer,learn}=summary(cases)
    return {seed,attempts,executed,changed,switched,self,life,peer,learn}
  })
  return {all:summary(all),first:summary(all.filter(c=>c.t<year)),second:summary(all.filter(c=>c.t>=year)),
    player:{store:count(cues,c=>c.kind==='store'),route:count(cues,c=>c.kind==='route')},byIsland}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  console.log(JSON.stringify(study(JSON.parse(readFileSync(process.argv[2]))),null,2))
