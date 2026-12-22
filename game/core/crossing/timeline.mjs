import {compareDeparture} from './ferry-meal.mjs'
import {compareMeal} from './meal.mjs'
import {found,route,YEAR} from '../residents.mjs'
import {SEASON} from '../generations/life.mjs'
import {region,progress,ended} from './region.mjs'

export const version='island-crossing-v1'
export const create=(seed,mode='both')=>({tick:0,main:region(seed,mode),other:null,commands:[]})
export const done=p=>ended(p.main)&&(!p.other||ended(p.other))
export const available=p=>!ended(p.main)&&Math.floor(p.tick/SEASON)!==Math.floor(p.commands.at(-1)?.tick/SEASON)
export function light(p,side,id,site){
  const w=p.main.camps[side],a=w?.residents[id]
  if(!available(p)||![0,1].includes(side)||!Number.isInteger(id)||!a?.alive||a.away||a.age<5||
    !found(w).includes(site)||!route(w,a.pos,w.map.fruit[site]).length)return false
  p.other=structuredClone(p.main)
  p.commands.push({tick:p.tick,side,id,site})
  a.hint={site,until:w.tick+80}
  a.glow=null
  return true
}
export function advance(p,n){
  if(!Number.isSafeInteger(n)||n<0)throw Error('步数无效')
  for(let i=0;i<n&&!done(p);i++){
    progress(p.main)
    if(p.other)progress(p.other)
    p.tick++
  }
  return p
}
export const visitSearch=['call','gift','home','returnGift','reassign','defer']
export function seek(p,arm,kind){
  const visiting=visitSearch.includes(kind)
  const r=p[arm],limit=p.tick+(visiting?40:20)*YEAR
  if(visiting&&!r.calls)return null
  while(!ended(r)&&p.tick<limit){
    advance(p,1)
    if(visiting){
      const e=r.calls.history.at(-1)
      if(e?.tick+7!==r.tick)continue
      if(kind==='defer'&&e.held&&!e.held.cargo&&e.sent)
        return {side:e.side,id:e.from,event:'留船后送达'}
      if(kind==='reassign'&&e.replaced&&(e.side!==e.replaced.side||e.from!==e.replaced.from))
        return {side:e.side,id:e.from,event:'换人出发'}
      if(kind==='returnGift'&&e.sent&&e.received)return {side:e.side,id:e.from,event:'双向送粮'}
      if(kind==='call'||(kind==='gift'&&e.sent)||(kind==='home'&&e.sent&&e.home))
        return {side:e.side,id:e.from,event:e.sent?(e.home?'回乡送粮':'跨岛送粮'):'探访'}
    }else if(kind==='move'){
      const e=r.trips.at(-1)
      if(e?.tick===r.tick)return {side:1-e.side,id:e.to,event:'迁入'}
    }else{
      for(const [side,w] of r.camps.entries()){
        const e=w.life.relief.recent.find(e=>e.tick===r.tick)
        if(e)return {side,id:e.to,event:'送达'}
      }
    }
  }
  return null
}
export const recipe=p=>({version,seed:p.main.camps[0].map.seed,mode:p.main.mode,tick:p.tick,
  commands:structuredClone(p.commands)})
export function replay(s){
  if(s?.version!==version||!Number.isSafeInteger(s.tick)||s.tick<0||
    !Number.isInteger(s.seed)||s.seed<0||s.seed>4294967295||typeof s.mode!=='string'||
    !Array.isArray(s.commands)||s.commands.length>1+Math.floor(s.tick/SEASON))throw Error('双岛存档无效')
  const p=create(s.seed,s.mode)
  for(const c of s.commands){
    if(!Number.isSafeInteger(c?.tick)||c.tick<p.tick||c.tick>s.tick)throw Error('引光时刻无效')
    advance(p,c.tick-p.tick)
    if(c.tick!==p.tick||!light(p,c.side,c.id,c.site))throw Error('存档中的引光无法重演')
  }
  advance(p,s.tick-p.tick)
  if(s.tick!==p.tick)throw Error('超出双岛终点')
  return p
}
export function rewind(p){
  const s=recipe(p)
  if(!s.commands.length)return p
  s.tick=s.commands.pop().tick
  return replay(s)
}

// Only compare an observed delivery at this instant. Remove the latest cue
// when reconstructing the waiting fork, even if both branches look alike.
export function urgentAt(p,arm,side,id){
  if(!['store','relay'].includes(p.main.mode))return null
  const w=p[arm].camps[side],e=w.life.relief.recent.find(x=>x.tick===p.tick&&x.miss===3&&x.to===id)
  if(!e)return null
  const data=recipe(p)
  if(arm==='other')data.commands.pop()
  data.tick=e.tick-1
  data.commands=data.commands.filter(c=>c.tick<=data.tick)
  const before=replay(data).main.camps[side]
  return {...compareMeal(before,e),name:w.residents[e.to].name}
}

// Never erase a later player action to make a comparison fit.
export function heldMeal(p,arm){
  const e=p[arm]?.calls?.history.at(-1)
  if(!e?.held||e.held.cargo||!e.sent||p.tick!==e.tick+7)return null
  const data=recipe(p)
  if(arm==='other')data.commands.pop()
  data.tick=e.held.tick-1
  if(data.commands.some(c=>c.tick>data.tick))return null
  return compareDeparture(replay(data).main,e)
}
