import {found,route} from '../residents.mjs'
import {island,update,SEASON} from './life.mjs'

export const VERSION='island-g4-v1'
export const season=t=>Math.floor(t/SEASON)
export function create(seed,teaching=true){
  if(typeof teaching!=='boolean')throw Error('无效的传授设置')
  return {tick:0,main:island(seed,teaching),other:null,commands:[],fork:null,first:null,lastAdvice:-1}
}
export const finished=pair=>pair.main.end&&(!pair.other||pair.other.end)
export const available=pair=>!pair.main.end&&(!pair.fork||season(pair.fork.tick)!==season(pair.tick))
const eligible=p=>p?.alive&&p.age>=5

export function illuminate(pair,id,site){
  const w=pair.main,p=w.residents[id]
  if(!available(pair)||!Number.isInteger(id)||!eligible(p)||!found(w).includes(site)
    ||!route(w,p.pos,w.map.fruit[site]).length)return false
  pair.other=structuredClone(w)
  pair.fork={kind:'light',tick:pair.tick,id,site}
  pair.commands.push(pair.fork)
  pair.first=null
  p.hint={site,until:w.tick+80}
  p.glow=null
  return true
}

export function acceptable(w,id,action){
  const p=w?.residents[id]
  return Boolean(Number.isInteger(id)&&eligible(p)&&Number.isInteger(action?.site)&&
    p.memory[action.site]?.seen>=0&&[-10,-5,5,10].includes(action.weight))
}
export function advise(pair,actions){
  if(pair.lastAdvice===season(pair.tick)||!Array.isArray(actions)||!actions.length||actions.length>2)return false
  const clean=[]
  for(const a of actions){
    if(!['main','other'].includes(a?.arm)||clean.some(x=>x.arm===a.arm)||!acceptable(pair[a.arm],a.id,a))return false
    clean.push({arm:a.arm,id:a.id,site:a.site,weight:a.weight})
  }
  for(const a of clean)pair[a.arm].life.advice.push({...a,until:(season(pair.tick)+1)*SEASON})
  pair.lastAdvice=season(pair.tick)
  pair.commands.push({kind:'advice',tick:pair.tick,actions:clean})
  return true
}
function divergence(pair){
  const a=pair.main,b=pair.other
  const changed=a.residents.find(p=>{
    const q=b.residents[p.id]
    return !q||p.key!==q.key||p.pos!==q.pos||p.goal!==q.goal||p.mode!==q.mode||p.bag!==q.bag||
      p.alive!==q.alive||p.applied!==q.applied||p.job.wood!==q.job.wood||p.job.labor!==q.job.labor
  })??b.residents[a.residents.length]
  if(changed)pair.first={tick:pair.tick,key:changed.key,name:changed.name}
}
export function advance(pair,count=1){
  if(!Number.isSafeInteger(count)||count<0)throw RangeError('无效步数')
  for(let i=0;i<count&&!finished(pair);i++){
    pair.tick++
    update(pair.main)
    if(pair.other){
      update(pair.other)
      if(!pair.first)divergence(pair)
    }
  }
  return pair
}
export const recipe=pair=>({version:VERSION,seed:pair.main.map.seed,tick:pair.tick,
  teaching:pair.main.life.teaching,commands:structuredClone(pair.commands)})
export function replay(data){
  if(data?.version!==VERSION||!Number.isSafeInteger(data.tick)||data.tick<0||
     typeof data.teaching!=='boolean'||!Array.isArray(data.commands)||
     data.commands.length>2*(season(data.tick)+1))throw Error('无效存档或规则版本')
  const pair=create(data.seed,data.teaching)
  for(const cmd of data.commands){
    if(!Number.isSafeInteger(cmd?.tick)||cmd.tick<pair.tick||cmd.tick>data.tick)throw Error('命令时刻错误')
    advance(pair,cmd.tick-pair.tick)
    if(pair.tick!==cmd.tick||!(cmd.kind==='light'?illuminate(pair,cmd.id,cmd.site):
      cmd.kind==='advice'&&advise(pair,cmd.actions)))throw Error('无效的存档命令')
  }
  advance(pair,data.tick-pair.tick)
  if(pair.tick!==data.tick)throw Error('超出终点')
  return pair
}
export function rewind(pair){
  if(!pair.fork)return pair
  const data=recipe(pair)
  data.tick=pair.fork.tick
  data.commands.length=pair.commands.lastIndexOf(pair.fork)
  return replay(data)
}
