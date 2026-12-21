import {DAY,YEAR,roll} from '../residents.mjs'
import {distance} from '../routes.mjs'

export const SEASON=6*DAY
const stride=8
export const gates=['age','kin','rest','fed','reserve','met','draw','births']
export const census=()=>({age:0,kin:0,rest:0,fed:0,reserve:0,met:0,draw:0,births:0,
  infantMeals:0,infantMisses:0,starvedWithFood:0})

function family(w,p,depth){
  // Two-island residents retain both parents and grandparents across local ID changes.
  if(p.lineage)return [p.identity,...p.lineage]
  let ids=[p.id],parents=p.parents
  for(let i=0;i<depth&&parents.length;i++){
    ids=ids.concat(parents)
    if(i+1<depth)parents=parents.flatMap(id=>w.residents[id].parents)
  }
  return ids
}
export function related(w,a,b){
  const depth=w.life.kinDepth??2
  const relatives=new Set(family(w,a,depth))
  return family(w,b,depth).some(id=>relatives.has(id))
}
const rested=p=>p.lastChild+2*YEAR
const keyOf=(a,b)=>a.id+'/'+b.id
const inWindow=p=>p.age>=18&&p.age<48

// One entry per pair per season. A later meeting can advance a pair further,
// never count a gate twice. Check all contacts before resolving competing births.
export function meetings(w,live,welcome){
  const {life:l,tick,map}=w
  if(tick%SEASON===stride)l.pairs={}
  const adults=live.filter(inWindow)
  const contacts=[]
  for(let i=0;i<adults.length;i++)for(let j=i+1;j<adults.length;j++){
    const a=adults[i],b=adults[j],key=keyOf(a,b)
    let stage=l.pairs[key]
    if(stage===1||stage===7)continue
    if(!stage){
      stage=related(w,a,b)?1:2
      l.record.age++
      l.pairs[key]=stage
      if(stage===1)continue
      l.record.kin++
    }
    if(rested(a)>tick||rested(b)>tick)continue
    if(stage<3){l.record.rest++;l.pairs[key]=3}
    if(a.miss||b.miss)continue
    if(stage<4){l.record.fed++;l.pairs[key]=4}
    if(w.basket<8)continue
    if(stage<5){l.record.reserve++;l.pairs[key]=5}
    const radius=l.radius??1
    if(distance(a.pos,map.camp)>radius||distance(b.pos,map.camp)>radius||distance(a.pos,b.pos)>1)continue
    if(stage<6){l.record.met++;l.pairs[key]=6}
    contacts.push({a,b,key})
  }
  for(const {a,b,key} of contacts){
    if(w.basket<8||a.lastChild===tick||b.lastChild===tick)continue
    l.pairs[key]=7
    l.record.draw++
    const season=Math.floor((tick-1)/SEASON)
    if(roll(map.seed,87,Math.imul(a.uid,997)^b.uid,season)%100<12)welcome(w,a,b)
  }
  return contacts.length>0
}

export function ages(live){
  const young=live.filter(p=>p.age<18).length
  const adults=live.filter(inWindow).length
  return {young,adults,older:live.length-young-adults}
}

// Optimistic upper bound using only living residents. A child can grow up.
// Reaching 48 at a check excludes that check. No future deaths, stock or RNG read.
export function horizon(w,live){
  const h={overlap:0,unrelated:0,rested:0,possible:0,expires:null}
  const next=w.tick+stride
  const nextSeason=Math.ceil(w.tick/SEASON)*SEASON+stride
  for(let i=0;i<live.length;i++)for(let j=i+1;j<live.length;j++){
    const a=live[i],b=live[j]
    const end=Math.min(a.born,b.born)+48*YEAR
    const start=Math.max(next,Math.max(a.born,b.born)+18*YEAR)
    if(start>=end)continue
    h.overlap++
    if(related(w,a,b))continue
    h.unrelated++
    if(Math.max(start,rested(a),rested(b))>=end)continue
    h.rested++
    if(w.life.pairs[keyOf(a,b)]===7&&nextSeason>=end)continue
    h.possible++
    h.expires=Math.min(h.expires??Infinity,end-stride)
  }
  return h
}

export function track(w,live,contact=false){
  const l=w.life,prior=l.horizon
  // Only a birth, death, draw or last feasible check can remove a future pair.
  if(prior&&!contact&&prior.count===live.length&&w.tick<prior.expires)return
  if(l.closed)return
  l.horizon={...horizon(w,live),count:live.length}
  if(!l.horizon.possible){
    l.closed={...l.horizon,...ages(live),tick:w.tick,basket:w.basket}
  }
}
