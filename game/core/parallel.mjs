import {generate} from './world.mjs'
import {birth,step,found,route,DAY,YEAR} from './residents.mjs'
import {winter,VERSION} from './winter.mjs'

export function start(seed,version='island-g2-v1') {
  const w=birth(generate(seed))
  if(version===VERSION)winter(w)
  return {main:w,other:null,commands:[],fork:null,first:null}
}
export function available(pair) {
  const t=pair.main.tick
  return !pair.main.end && (!pair.fork || Math.floor(pair.fork.tick/(6*DAY))!==Math.floor(t/(6*DAY)))
}
export function illuminate(pair,who,site) {
  const w=pair.main,p=w.residents[who]
  if(!available(pair) || !Number.isInteger(who) || !p?.alive || !found(w).includes(site)
    || !route(w,p.pos,w.map.fruit[site]).length)return false
  // Preserve a second, independent version of now. Geography is never mutated.
  pair.other=structuredClone(w)
  pair.first=null
  pair.fork={tick:w.tick,who,site}
  pair.commands.push(pair.fork)
  p.hint={site,until:w.tick+80}
  p.glow=null
  return true
}
export function advance(pair,count=1) {
  for(let i=0;i<count && !pair.main.end;i++){
    step(pair.main)
    if(!pair.other)continue
    step(pair.other)
    if(!pair.first && pair.main.tick===pair.other.tick){
      for(const a of pair.main.residents){
        const b=pair.other.residents[a.id]
        if(a.pos!==b.pos || a.goal!==b.goal || a.mode!==b.mode || a.bag!==b.bag ||
          a.job?.wood!==b.job?.wood || a.job?.labor!==b.job?.labor || a.job?.spared!==b.job?.spared){
          const row=p=>({pos:p.pos,mode:p.mode,goal:p.goal,site:p.mode==='go'||p.mode==='pick'?p.site:null,bag:p.bag})
          pair.first={tick:pair.main.tick,who:a.id,main:row(a),other:row(b)}
          break
        }
      }
    }
  }
}
export function compare(pair,id){
  if(!pair.other)return null
  const a=pair.main.residents[id],b=pair.other.residents[id]
  const different=a.outings.findIndex((r,i)=>b.outings[i] && r.site!==b.outings[i].site)
  const timing=a.outings.findIndex((r,i)=>b.outings[i] && r.tick!==b.outings[i].tick)
  return {different,timing,extra:a.outings.length-b.outings.length,
    harvest:a.picked-b.picked,gifts:a.given-b.given,meals:a.meals-b.meals}
}
export function recipe(pair) {
  return {version:pair.main.winter?VERSION:'island-g2-v1',seed:pair.main.map.seed,tick:pair.main.tick,
    commands:pair.commands.map(({tick,who,site})=>({tick,who,site}))}
}
export function replay(data){
  if(!['island-g2-v1',VERSION].includes(data?.version)||!Number.isInteger(data.tick)||data.tick<0||data.tick>YEAR
    || !Array.isArray(data.commands)||data.commands.length>4)throw Error('存档格式或版本错误')
  const pair=start(data.seed,data.version)
  for(const cmd of data.commands){
    if(!Number.isInteger(cmd?.tick)||cmd.tick<pair.main.tick||cmd.tick>data.tick)throw Error('时刻错误')
    advance(pair,cmd.tick-pair.main.tick)
    if(!illuminate(pair,cmd.who,cmd.site))throw Error('引光记录无效')
  }
  advance(pair,data.tick-pair.main.tick)
  if(pair.main.tick!==data.tick)throw Error('超出世界终点')
  return pair
}
export function rewind(pair) {
  if(!pair.fork)return pair
  const data=recipe(pair)
  data.tick=data.commands.pop().tick
  return replay(data)
}
