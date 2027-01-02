import { distance, field, navigatorFor, calendar } from './routes.mjs'
import {actions,abandon,capacity,checkWood,closeDay,dawn,see} from './winter.mjs'

const production=actions({assign,roll,walk,route,note,home})

export const names=['小岚','阿禾','小苔','阿栗','冬青','南星','小满','山茶']
export const places=['绯果','青果','蜜果','野莓','山梨','朱樱']
export const DAY=160, YEAR=DAY*24
export const dayOf=tick=>1+Math.floor(Math.max(0,tick-1)/DAY)
const nav=new WeakMap()
export function route(w,from,to,water=w.water) {
  // The same world can be expanded from a single island into four.
  const {map}=w
  if(!nav.has(map)) nav.set(map,navigatorFor(map))
  return nav.get(map)(from,to,water)
}

// Random choices are addressed by event, never by drawing order or branch.
export function roll(seed,domain,id,n) {
  let a=seed ^ Math.imul(domain,0x9e3779b1) ^ Math.imul(id+1,0x7f4a7c15) ^ Math.imul(n+1,0x165667b1)
  a=Math.imul(a^a>>>16,0x7feb352d)
  a=Math.imul(a^a>>>15,0x846ca68b)
  return (a^a>>>16)>>>0
}
function note(w,type,who,extra={}) {
  const e={tick:w.tick,type,who,...extra}
  w.events.push(e)
  if(w.events.length>100)w.events.shift()
  return e
}
export function person(seed,id,pos) {
  const trait=k=>roll(seed,1,id,k)%101
  return {id,pos,alive:true,bag:2,miss:0,meals:0,missed:0,received:0,given:0,picked:0,delivered:0,
    curiosity:trait(1),patience:trait(2),generosity:trait(3),skill:3+trait(4)%2,sight:4+trait(5)%2,
    mode:'choose',wait:0,goal:null,site:null,scouts:0,visits:0,choices:0,changed:0,diverted:0,
    last:null,lastChange:null,lastVisit:null,help:null,hint:null,glow:null,steps:0,outings:[],
    memory:places.map(()=>({seen:-1,stock:null,source:null,tries:0,hits:0,last:null})),
    bonds:names.map(()=>0)}
}

// Public geography only. Exploration targets use no resource positions.
function landmarks(map){
  const d=field(map,map.camp,{flood:true}), points=[]
  for(const radius of [10,18,25]) {
    const ring=[]
    for(let i=0;i<d.length;i++) if(d[i]===radius)ring.push(i)
    for(let j=0;j<6 && ring.length;j++) points.push(ring[Math.floor(ring.length*(j+.5)/6)])
  }
  return points
}
export function birth(map,{learn=true}={}) {
  return {map,learn,tick:0,water:calendar(1),stock:places.map(()=>0),empty:places.map(()=>false),
    residents:map.births.map((pos,id)=>person(map.seed,id,pos)),explore:landmarks(map),
    basket:0,grown:0,penalty:0,overflow:0,eaten:0,shares:0,news:0,events:[],end:false}
}
export function found(w) {
  return w.map.fruit.map((_,i)=>i).filter(i=>w.residents.some(p=>p.memory[i].seen>=0))
}
export function grow(w) {
  const amount=[20,22,26,4][w.water.season], offset=roll(w.map.seed,2,0,dayOf(w.tick))%6
  w.stock.forEach((v,i)=>{
    const quota=Math.floor(amount/6)+Number((i+offset)%6<amount%6)
    const loss=Number(w.empty[i] && quota>0 && w.winter?.penalty!==false)
    const added=Math.min(10-v,quota-loss)
    w.stock[i]+=added
    w.grown+=added
    w.overflow+=quota-loss-added
    w.penalty+=loss
    w.empty[i]=false
  })
}
function observe(w,p) {
  w.map.fruit.forEach((cell,i)=>{
    if(distance(p.pos,cell)>p.sight)return
    const r=p.memory[i]
    if(r.seen<0) note(w,'discover',p.id,{site:i})
    r.seen=w.tick;r.stock=w.stock[i];r.source=p.id
  })
}
function exchange(w,live) {
  for(const p of live) for(const q of live){
    if(p===q||distance(p.pos,q.pos)>1)continue
    // Only the original observer can relay a fact. Never copy learned payoffs.
    const i=p.memory.findIndex((r,i)=>r.source===p.id && r.stock>0 && w.tick-r.seen<DAY &&
      q.memory[i].seen<r.seen && (q.memory[i].seen<0 || q.memory[i].stock===0))
    if(i<0)continue
    const r=p.memory[i]
    Object.assign(q.memory[i],{source:p.id,seen:r.seen,stock:r.stock})
    w.news++
    note(w,'news',p.id,{to:q.id,site:i,observed:r.seen})
  }
}

export function rank(w,p) {
  const rows=[]
  for(let i=0;i<6;i++){
    const r=p.memory[i],hint=p.hint?.site===i
    if(r.restUntil>=w.tick)continue
    if(r.seen<0 && !hint)continue
    const fresh=r.seen>=0 && dayOf(r.seen)===dayOf(w.tick)
    if(fresh && !r.stock)continue
    const path=route(w,p.pos,w.map.fruit[i])
    if(!path.length)continue
    const steps=path.length-1
    const prior=w.learn && r.tries?Math.round(100*(1+r.hits)/(2+r.tries)):50
    const risk=!p.bag && steps+p.skill>80-(w.tick-1)%80?40:0
    const observed=fresh?Math.min(12,r.stock*4):0
    const interest=roll(w.map.seed,3+i,p.uid??p.id,p.choices)% (3+Math.floor(p.curiosity/8))
    const base=50-steps+observed+interest-risk+(hint?12:0)
    rows.push({site:i,steps,base,score:base+prior-50,learned:prior-50,tries:r.tries,hits:r.hits,
      observed,source:r.source,seen:r.seen,risk,interest,hint})
  }
  return rows
}
function assign(p,mode,goal=null) {
  p.mode=mode;p.goal=goal
}
function choose(w,p,adjustRoute) {
  const rows=rank(w,p)
  if(adjustRoute)adjustRoute(p,rows,w.tick)
  const best=rows.slice().sort((a,b)=>b.score-a.score||a.site-b.site)[0]
  const neutral=rows.slice().sort((a,b)=>b.base-a.base||a.site-b.site)[0]
  const explore=!best || (rows.length<6 && p.bag>0 && p.scouts<12 &&
    roll(w.map.seed,5,p.uid??p.id,p.choices)%100<p.curiosity/6)
  p.choices++
  if(p.hint){
    p.glow={site:p.hint.site,tick:w.tick,result:!explore && best.site===p.hint.site?'accept':'decline'}
    note(w,p.glow.result,p.id,{site:p.hint.site})
    p.hint=null
  }
  if(explore){
    const unknown=p.memory.some(r=>r.seen<0)
    if(!unknown && !best){
      assign(p,'rest')
      p.wait=DAY-(w.tick-1)%DAY
      return
    }
    const idx=(roll(w.map.seed,6,p.uid??p.id,0)+p.scouts*5)%w.explore.length
    p.scouts++
    assign(p,'explore',w.explore[idx])
    return
  }
  p.site=best.site
  if(w.life&&p.outings.length>=32)p.outings.shift()
  p.outings.push({tick:w.tick,site:p.site,got:null})
  p.last={tick:w.tick,n:p.choices,site:p.site,neutral:neutral.site,rows}
  if(p.site!==neutral.site){
    p.changed++
    p.lastChange=p.last
    note(w,'learn',p.id,{site:p.site,other:neutral.site})
  }
  assign(p,'go',w.map.fruit[p.site])
}

function home(w,p) {assign(p,'return',w.map.camp)}
function expire(w,p) {
  if(p.hint && w.tick>p.hint.until){
    p.glow={site:p.hint.site,tick:w.tick,result:'expired'}
    note(w,'expired',p.id,{site:p.hint.site})
    p.hint=null
  }
}
function decide(w,p,adjustRoute) {
  if(p.mode==='rest') {
    if(--p.wait>0 && (w.tick-1)%DAY!==0)return
    assign(p,'choose')
  }
  if(p.mode==='explore' && p.memory.some(r=>r.seen===w.tick && r.stock>0))assign(p,'choose')
  if(p.mode==='choose'){
    if(p.bag>=3)home(w,p)
    else if(!p.bag && distance(p.pos,w.map.camp)<=1 && w.basket>0 && (w.tick-1)%80>=60) return
    else choose(w,p,adjustRoute)
  }
}
function walk(w,p) {
  if(p.goal===null || p.pos===p.goal)return
  const path=route(w,p.pos,p.goal)
  if(path.length<2){home(w,p);return}
  p.pos=path[1]
  p.steps++
}
function arrival(w,p) {
  if(p.goal===null||p.pos!==p.goal)return
  if(p.mode==='go'){
    p.wait=p.skill
    assign(p,'pick')
  }else if(p.mode==='explore') home(w,p)
  else if(p.mode==='return'){
    assign(p,'rest')
    p.wait=2+Math.floor(p.patience/12)
  }
}
function order(w,a,b,domain){
  return b.miss-a.miss || roll(w.map.seed,domain,a.uid??a.id,w.tick)-roll(w.map.seed,domain,b.uid??b.id,w.tick) || a.id-b.id
}
function share(w,live,shareBias,busy=new Set()) {
  for(const q of live.filter(p=>!p.bag&&!busy.has(p.id)).sort((a,b)=>order(w,a,b,7))){
    const donors=live.filter(p=>!busy.has(p.id) && p.bag>=2 && distance(p.pos,q.pos)<=1 &&
      p.generosity+(shareBias?.[p.id]??0)+Math.min(25,p.bonds[q.id]*8)+q.miss*20>=roll(w.map.seed,8+(p.uid??p.id),q.uid??q.id,Math.floor(w.tick/16))%130)
    if(!donors.length)continue
    const p=donors.sort((a,b)=>order(w,a,b,9))[0]
    p.bag--;q.bag++;p.given++;q.received++;w.shares++
    q.bonds[p.id]++
    p.help=q.help=note(w,'give',p.id,{to:q.id})
    busy.add(p.id);busy.add(q.id)
  }
  return busy
}
function harvest(w,p) {
  if(--p.wait>0)return
  if(w.winter && production.leave(w,p))return
  const r=p.memory[p.site], got=w.stock[p.site]>0 && p.bag<4
  if(got){
    p.bag++;p.picked++
    if(--w.stock[p.site]===0)w.empty[p.site]=true
  }
  p.visits++;r.tries++;r.hits+=Number(got)
  p.outings.at(-1).got=got
  p.lastVisit=r.last=note(w,got?'pick':'miss',p.id,{site:p.site,visit:p.visits})
  r.seen=w.tick;r.stock=w.stock[p.site];r.source=p.id
  home(w,p)
}
function meal(w,live,deferMeal) {
  for(const p of live.sort((a,b)=>order(w,a,b,10))){
    const infant=p.age<5
    if(p.age<12 && w.tick%DAY!==0 && !(infant&&w.life.doubleMeals))continue
    // A voluntary fast leaves personal food untouched and cannot draw public food.
    if(p.bag && !deferMeal?.(p)) p.bag--
    else if(!p.bag && distance(p.pos,w.map.camp)<=1 && w.basket){
      w.basket--
      if(w.winter){p.job.draws++;w.winter.draws++}
    }
    else{
      if(infant)w.life.record.infantMisses++
      p.missed++;p.miss++
      if(p.miss===4){
        if(w.life&&w.basket)w.life.record.starvedWithFood++
        if(w.winter)abandon(w,p)
        p.alive=false;assign(p,'dead');p.hint=null
        note(w,'death',p.id)
      }else note(w,'hungry',p.id)
      continue
    }
    if(infant)w.life.record.infantMeals++
    p.miss=0;p.meals++;w.eaten++
  }
}
export function checkFood(w) {
  const total=w.stock.reduce((a,b)=>a+b,0)+w.basket+w.eaten+w.residents.reduce((n,p)=>n+p.bag,0)
  if(total!==16+w.grown-(w.life?.lost??0)+(w.life?.netFood??0) || w.basket<0 || w.basket>capacity(w) || w.stock.some(n=>n<0||n>10)
      || w.residents.some(p=>p.bag<0||p.bag>4))throw Error('食物收支异常 · '+w.tick)
}

// Optional experiment offsets apply only to this tick’s donation, never to storage or work.
export function step(w,shareBias,adjustRoute,assist,fruitOffset=0,deferMeal) {
  if(w.end)return
  w.tick++
  const live=w.residents.filter(p=>p.alive&&!p.away)
  if((w.tick-1)%DAY===0){
    const old=w.water
    w.water=calendar(dayOf(w.tick))
    if(w.winter)dawn(w)
    if(w.water.flood!==old.flood){
      for(const p of live) if(p.goal!==null) {
        const path=navigatorFor(w.map)
        const before=path(p.pos,p.goal,old),after=path(p.pos,p.goal,w.water)
        if(before.length!==after.length){
          p.diverted++
          note(w,'water',p.id,{from:before.length-1,to:after.length-1})
        }
      }
    }
  }
  // Only the paired foraging experiment moves fruit growth away from dawn.
  if((w.tick-1)%DAY===fruitOffset)grow(w)
  for(const p of live){expire(w,p);observe(w,p);if(w.winter)see(w,p)}
  exchange(w,live)
  const busy=share(w,live,shareBias,assist?.(w,live))
  const picking=[]
  for(const p of live.slice().sort((a,b)=>order(w,a,b,12))){
    if(busy.has(p.id)||p.age<5)continue
    if(w.winter){
      if(production.job(w,p))continue
    }else if(p.pos===w.map.camp && p.bag>=3 && w.basket<24){
      p.bag--;p.delivered++;w.basket++
      continue
    }
    if(!w.winter && p.pos===w.map.camp && p.bag>=3 && w.basket===24){
      assign(p,'rest');p.wait=1;continue
    }
    decide(w,p,adjustRoute)
    if(p.mode==='pick')picking.push(p)
    else {walk(w,p);arrival(w,p)}
  }
  for(const p of picking.sort((a,b)=>order(w,a,b,11))) harvest(w,p)
  if(w.tick%80===0)meal(w,live,deferMeal)
  w.end=(!w.life&&w.tick===YEAR) || !w.residents.some(p=>p.alive)
  checkFood(w)
  if(w.winter){checkWood(w);closeDay(w)}
}
