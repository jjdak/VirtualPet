import {route} from '../../core/residents.mjs'
import {turn,finished,loadGame,saveGame} from '../../core/lanterns.mjs'

// Keep the last settled world visible to every panel. Only the map sees the
// projected excursion. A new trip copies the small live state, never the diary.
function fork(source){
  if(!source)return null
  const {map,...world}=source.sim.w
  const state=structuredClone({...source,sim:{...source.sim,w:world}})
  state.sim.w.map=map
  return state
}
export function depart(g,action=null,phase=0){
  const view={...g,log:g.log.slice(-24),commands:g.commands.slice(),main:fork(g.main),other:action?null:fork(g.other)}
  const row=turn(view,action)
  return {view,row,stock:g.main.sim.w.stock,before:g.main.sim.w.village,people:g.main.sim.w.residents,action:row.light,phase,visual:phase*180000}
}
export function arrive(g,trip){
  if(trip.row.t!==g.t)throw Error('行程时刻不符')
  const {main,other,commands,t,review}=trip.view
  Object.assign(g,{main,other,commands,t,review})
  g.log.push(trip.row)
}
export function advanceTime(trip,elapsed,minutes,speed){
  trip.phase=Math.min(1,trip.phase+elapsed*speed/(30000*minutes))
  trip.visual+=elapsed*Math.min(2,Math.sqrt(speed))
  return trip.phase>=1-1e-10
}
// Keep one shared travel clock. Spend most of the nine-second highlight on
// the selected resident's journey, then compress the wait for distant peers.
export function advanceScene(trip,elapsed,id){
  if(trip.cut==null){
    const w=trip.view.main.sim.w
    const lengths=trip.row.main.residents.map(e=>!e?0:e.distance??
      route(w,w.map.camp,w.map.fruit[e.site],w.water).length-1)
    const longest=Math.max(...lengths)
    trip.cut=lengths[id] ? .07+.81*(2*lengths[id]+6)/(2*longest+6) : .88
  }
  const cut=trip.cut,hold=Math.max(.74,cut)
  const clock=phase=>phase<=cut?phase/cut*hold:hold+(phase-cut)/(1-cut)*(1-hold)
  const t=Math.min(1,clock(trip.phase)+elapsed/9000)
  trip.phase=t<=hold?t/hold*cut:cut+(t-hold)/(1-hold)*(1-cut)
  trip.visual+=elapsed*2
  return t>=1-1e-10
}
export function checkpoint(g,trip,id){
  if(!trip)return saveGame(g)
  return JSON.stringify({...JSON.parse(saveGame(g)),journey:{phase:trip.phase,action:trip.action,id,...(trip.single?{single:true,quick:trip.quick}:{})}})
}
export function restoreSession(text){
  const g=loadGame(text),j=JSON.parse(text).journey
  if(j!==undefined){
    if(!j||finished(g)||!Number.isFinite(j.phase)||j.phase<0||j.phase>=1||
       !Number.isSafeInteger(j.id)||!g.main.sim.w.residents[j.id])throw Error('不完整的行程')
    g.pending={id:j.id,trip:depart(g,j.action,j.phase)}
    if(j.single===true)Object.assign(g.pending.trip,{single:true,quick:j.quick===true})
  }
  return g
}
