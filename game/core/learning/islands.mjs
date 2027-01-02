import {openIsland,turn,resume} from '../lanterns.mjs'
import {initialPrior,copyPrior} from './store-prior.mjs'
import {aggregate,contribution} from './pool.mjs'

// A contribution contains a model update, never a seed, player history or
// relationship graph. It can still reveal information. Exchange by choice.
export const cohort=village=>village==='isles'?'isles-store-1':village?'village-store-1':'classic-store-1'
export function packet(g){
  if(g.t<12&&!g.main.sim.w.end)throw Error('至少经历一季再导出')
  // Only founders start at the published prior. Descendants have a different
  // starting point and must not be mixed into an update from this base.
  const update=contribution({people:g.main.people.slice(0,8)},g.prior??initialPrior())
  return {cohort:cohort(g.village),...update}
}
export function mergePackets(base,village,updates){
  if(!Array.isArray(updates)||updates.length<2||updates.length>32)throw Error('请选择 2 至 32 份更新')
  if(updates.some(u=>u?.cohort!==cohort(village)))throw Error('两种玩法的更新不能混用')
  const sorted=updates.slice().sort((a,b)=>JSON.stringify(a.delta)<JSON.stringify(b.delta)?-1:1)
  if(new Set(sorted.map(u=>JSON.stringify(u.delta))).size!==updates.length)throw Error('含有重复更新')
  return aggregate(copyPrior(base),sorted)
}
export function runIsland({seed,base,village,years=3}){
  const g=openIsland(seed,base,village)
  const w=g.main.sim.w,partners=new Map(),gifts=new Map()
  let first=0,turns=0,paired=0,best=0,peak=8,missed=0
  while(g.t<years*48&&!w.end){
    if(g.review)resume(g)
    const r=turn(g).main
    if(g.t===48)first=r.alive
    for(const e of r.residents)if(e){
      turns++;missed+=Number(e.miss>0)
    }
    peak=Math.max(peak,r.alive)
    for(const e of r.news??[]){
      if(e.type==='pair'){
        paired++
        const key=[e.id,e.to].sort((a,b)=>a-b).join('/')
        partners.set(key,1+(partners.get(key)??0));best=Math.max(best,partners.get(key))
      }
      if(e.type==='gift'){
        const key=e.id+'/'+e.to
        gifts.set(key,1+(gifts.get(key)??0))
      }
    }
  }
  const v=w.village
  return {seed,update:packet(g),first,alive:w.residents.filter(p=>p.alive).length,peak,turns,missed,fed:w.eaten,
    ...(v?{paired,best,reciprocal:[...gifts.keys()].filter(k=>gifts.has(k.split('/').reverse().join('/'))).length/2,
      gifts:v.shared,houses:v.houses.filter(h=>h.work===4).length,harvest:v.harvest,moves:v.moves,births:v.births,
      generation:1+Math.max(...w.residents.map(p=>p.generation)),lessons:v.lessons}:{} )}
}
export const totals=rows=>Object.fromEntries(['alive','fed','missed','turns'].map(key=>[key,rows.reduce((n,r)=>n+r[key],0)]))
