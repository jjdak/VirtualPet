import {archipelago,across} from './archipelago.mjs'
// Optional long-stay rules. One action and one meal per resident per round.
// Arrival, claims and learning are resolved here, before any frame is drawn.
import {start,holdings} from './learning/world.mjs'
import {createPolicy,features,decide,settle} from './learning/policy.mjs'
import {create,choose,learn} from './learning/route-policy.mjs'
import {person,roll,grow,checkFood,route} from './residents.mjs'
import {related} from './generations/population.mjs'
import {calendar,field,distance,MEADOW,FOREST,N} from './routes.mjs'

export const villageVersion='lanterns-village-1'
const live=w=>w.residents.filter(p=>p.alive)
const unit=(w,p,k)=>roll(w.map.seed,k,p.uid,w.tick)/4294967296
const score=(p,q)=>p.trust[q.key]??0
const change=(p,q,n)=>{p.trust[q.key]=Math.min(6,Math.max(-2,score(p,q)+n))}
const rank=(w,people,k)=>people.slice().sort((a,b)=>unit(w,a,k)-unit(w,b,k)||a.id-b.id)
const labels='舟栖林露岚溪石茶风渔月晚云遥芦麦松榆青芒梨阳宁蓉泉秋'
function sitePlan(map){
  if(map.side)return [across(1,map.islands[1].camp),across(0,map.islands[0].fruit[4]),
    across(2,map.islands[2].camp),across(3,map.islands[3].camp)]
  const d=field(map,map.camp,{flood:true}),used=[map.camp,...map.fruit,...map.wood]
  const candidates=Array.from(d.keys()).filter(i=>d[i]>=4&&d[i]<=14&&[MEADOW,FOREST].includes(map.tiles[i]))
  const out=[]
  for(const radius of [9,6,11,7]){
    const options=candidates.filter(i=>used.every(j=>distance(i,j)>=3)&&out.every(j=>distance(i,j)>=5))
    const cost=i=>Math.abs(d[i]-radius)+Math.abs(map.tiles[i]-MEADOW)*.6+
      [i-1,i+1,i-N,i+N,i-N-1,i-N+1].filter(j=>d[j]<0).length*2
    options.sort((a,b)=>cost(a)-cost(b)||a-b)
    const pick=options[0]??candidates.find(i=>!out.includes(i)&&!used.includes(i))
    if(pick===undefined)throw Error('没有可达的宅地')
    out.push(pick)
  }
  return out
}
function join(p,home){
  Object.assign(p,{home,trust:{},lastTrip:null,lastGift:null,lastChild:-1000,skills:{wood:0,build:0,plant:0}})
}
export function startVillage(seed,large=false){
  const s=start(seed),w=s.sim.w
  if(large){w.map=archipelago(w.map);for(const p of w.residents)p.pos=w.map.camp}
  const [cabin,plot,lodge,garden]=sitePlan(w.map)
  w.village={houses:[cabin,lodge].map(cell=>({cell,work:0})),plots:[plot,garden].map(cell=>({cell,due:null})),
    timber:0,cut:0,used:0,planted:0,harvest:0,shared:0,moves:0,births:0,lessons:0}
  for(const p of w.residents)join(p,w.map.camp)
  return s
}
export function homes(w){return [w.map.camp,...w.village.houses.filter(h=>h.work===4).map(h=>h.cell)]}
const neighbors=(w,p)=>live(w).filter(q=>p!==q&&p.home===q.home)
export function trusted(w,p){
  return neighbors(w,p).filter(q=>score(p,q)>.45).sort((a,b)=>score(p,b)-score(p,a))[0]
}
function best(list,fn){return list.map(p=>[p,fn(p)]).sort((a,b)=>b[1]-a[1])[0]?.[0]}
function routeChoice(s,p,hint){
  const {w,seed,models}=s.sim,t=w.tick/80
  const model=models[p.id],result=choose(model,seed,t,hint)
  const partner=trusted(w,p)
  // The partner's past destination is observable. Never read another network.
  if(hint==null&&partner?.lastTrip?.got&&unit(w,p,1221)<Math.min(.6,score(p,partner)*.13)){
    result.site=partner.lastTrip.site;result.follow=partner.id
  }
  const length=i=>route(w,p.home,w.map.fruit[i],calendar(1+Math.floor(t/2))).length
  if(!w.map.side&&length(result.site)>37){
    result.site=best([0,1,2,3,4,5].filter(i=>length(i)<=37),i=>result.p[i])
    delete result.follow
  }
  return result
}
function job(s,p,hint){
  const {w}=s.sim,v=w.village,t=w.tick/80
  const season=Math.floor(t/12)%4
  const walkTo=(a,b)=>w.map.side?route(w,a,b,calendar(1+Math.floor(t/2))).length-1:distance(a,b)
  const pick=routeChoice(s,p,hint)
  const base={...pick,target:w.map.fruit[pick.site],task:'forage'}
  const other=(task,target)=>({...pick,site:null,task,target,follow:undefined})
  if(p.age<2)return other('stay',p.home)
  if(p.age<12||p.miss)return base
  const available=homes(w)
  if(available.length>1&&p.bag&&unit(w,p,1222)<.10){
    const peers=live(w)
    const utility=cell=>{
      const occupants=peers.filter(q=>q.home===cell&&q!==p)
      const walk=walkTo(cell,w.map.fruit[pick.site])/(w.map.side?4:1)
      return -walk*.21-occupants.length*.31+occupants.reduce((n,q)=>n+Math.max(0,score(p,q))*.13,0)
        +(cell===p.home?1.1:0)
    }
    const move=best(available,utility)
    if(move!==p.home&&utility(move)>utility(p.home))return other('move',move)
  }
  if(p.bag<2&&w.basket<3)return base
  const plot=v.plots.find(a=>a.due===null)
  if(plot&&p.bag>=2&&season<3&&unit(w,p,1224)<.12+.025*Math.min(p.skills.plant,4))
    return other('plant',plot.cell)
  const house=v.houses.find(a=>a.work<4)
  if(house&&season!==3&&unit(w,p,1225)<.13+.025*Math.min(4,p.skills.wood+p.skills.build)){
    if(v.timber>=2)return other('build',house.cell)
    const cell=best(w.map.wood.filter((a,i)=>w.winter.wood[i]>0),a=>-walkTo(a,p.home))
    if(cell!==undefined)return other('wood',cell)
  }
  return base
}
export function planVillage(s,id,light){
  const p=s.sim.w.residents[id]
  if(!p?.alive)return null
  if(light?.id===id&&light.kind==='direct'){
    const {task,site,target}=light
    return {task,site:site??null,target,manual:true}
  }
  return job(s,p,light?.id===id&&light.kind==='guide'?light.site:null)
}
function family(s,t,news){
  const {w,seed,models}=s.sim,v=w.village
  if(t%12!==11||w.basket<5||homes(w).length<2)return
  const pop=live(w)
  if(pop.length>=8+3*(homes(w).length-1))return
  const adults=rank(w,pop.filter(p=>p.age>=18&&p.age<48&&p.lastChild+96<=t&&!p.miss),1240)
  for(const a of adults){
    const b=best(adults.filter(q=>q!==a&&q.home===a.home&&!related(w,a,q)),q=>score(a,q)+score(q,a))
    if(!b||unit(w,a,1241)>.21)continue
    const id=w.residents.length,parents=[a,b].sort((x,y)=>x.uid-y.uid)
    const uid=roll(seed,1250,parents[0].uid,t)^roll(seed,1251,parents[1].uid,t)
    const key='b'+t+'-'+parents.map(r=>r.uid).join('-')
    const p=person(seed,uid,a.home)
    join(p,a.home)
    let name=labels[(uid>>>0)%labels.length]+labels[(uid>>>8)%labels.length]
    if(w.residents.some(q=>q.name===name))name+='·'+(id+1)
    Object.assign(p,{age:0,born:t+1,id,uid,key,name,parents:parents.map(r=>r.id),bag:1,
      generation:1+Math.max(a.generation,b.generation),lifespan:62+roll(seed,1252,uid,0)%20})
    a.lastChild=b.lastChild=t;w.basket--;v.births++
    const model=create('network',seed,uid>>>0)
    // Transfer modest evidence about visited sites, not the parents' identities or trust.
    let lessons=0
    for(const parent of parents){
      const r=best(parent.memory.map((m,i)=>({...m,i})).filter(m=>m.tries>=3),m=>m.hits/m.tries)
      if(!r)continue
      learn(model,0,r.i,r.hits*2>=r.tries);learn(model,1,r.i,r.hits*2>=r.tries)
      lessons++;v.lessons++
      news.push({type:'lesson',id,from:parent.id,site:r.i,success:r.hits*2>=r.tries})
    }
    const store=createPolicy()
    store.weights=store.weights.map((_,j)=>(s.people[a.id].store.weights[j]+s.people[b.id].store.weights[j])*.25)
    w.residents.push(p);models.push(model);s.people.push({id,store})
    news.push({type:'birth',id,parents:p.parents,lessons})
    return
  }
}
function propose(s,p,light){
  const {w,seed}=s.sim,t=w.tick/80
  const task=planVillage(s,p.id,light)
  const hint=light?.kind==='store'&&light.id===p.id
  const spare=p.bag-(task.task==='plant'?1:0)
  const personal=light?.kind==='direct'&&light.id===p.id
  let gift=null,store=null
  if(personal&&light.to!=null)gift=light.to
  else if(!personal&&spare>=2&&p.age>=5&&!hint){
    const needy=neighbors(w,p).filter(q=>q.bag===0)
    const q=best(needy,q=>q.miss*1.2+score(p,q)+unit(w,q,1300+p.uid))
    if(q&&unit(w,p,1301)<.12+p.generosity*.005+score(p,q)*.08)gift=q.id
  }
  if(!personal&&gift===null&&spare>0&&p.age>=2&&w.basket<w.winter.capacity){
    const x=features({season:Math.floor(t/12)%4,slot:t%2,bag:p.bag,stock:w.basket,miss:p.miss})
    store={x,...decide(s.people[p.id].store,x,seed,p.uid,t,930,hint?1:0)}
  }
  return {...task,store,gift,home:p.home,child:p.age<12,key:p.key,before:p.bag,paid:false,
    requested:!!store?.yes,give:null,got:0,drew:false}
}
export function advanceVillage(s,light){
  const {w,models}=s.sim
  if(w.end)return null
  const v=w.village,t=w.tick/80,news=[],pop=live(w)
  w.water=calendar(1+Math.floor(t/2))
  const events=w.residents.map(p=>p.alive?propose(s,p,light):null)
  const sharing=rank(w,pop,1310)
  if(light?.kind==='direct'&&light.to!=null)sharing.sort((a,b)=>Number(b.id===light.id)-Number(a.id===light.id))
  for(const p of sharing){
    const e=events[p.id],other=w.residents[e.gift]
    for(const k in p.trust)p.trust[k]*=.985
    if(other&&(e.manual?other.bag<4:other.bag===0)){
      p.bag--;other.bag++;v.shared++;p.given++;other.received++
      e.give=other.id;events[other.id].from=p.id
      change(other,p,1.45);news.push({type:'gift',id:p.id,to:other.id})
    }else if(e.requested&&w.basket<w.winter.capacity){
      w.basket++;p.bag--;e.paid=true;p.delivered++
    }
  }
  if(t%2===0){
    grow(w)
    w.winter.wood=w.winter.wood.map(n=>Math.min(4,n+1))
  }
  for(const plot of v.plots)if(plot.due===t){
    const n=Math.min(6,w.winter.capacity-w.basket)
    w.basket+=n;w.grown+=n;v.harvest+=n;plot.due=null
    news.push({type:'crop',id:plot.sower,amount:n})
  }
  // Invitations are local. The listener weighs trust against their own
  // estimate and may decline. A pair can make just one joint trip this meal.
  for(const p of rank(w,pop,1313)){
    const e=events[p.id],q=trusted(w,p)
    if(e.manual||!q||e.site==null||e.partner!=null||unit(w,p,1314)>.36)continue
    const f=events[q.id]
    if(f.manual||f.site==null||f.partner!=null||light?.kind==='guide'&&light.id===q.id)continue
    const interest=f.p[e.site]-f.p[f.site]+.12*score(q,p)
    if(unit(w,q,1315)>.18+interest)continue
    e.partner=q.id;f.partner=p.id
    f.site=e.site;f.target=e.target;delete f.follow
    news.push({type:'pair',id:p.id,to:q.id,site:e.site})
  }
  const ordered=rank(w,pop,1311)
  for(const p of ordered){
    const e=events[p.id]
    e.distance=route(w,e.home,e.target,w.water).length-1
    if(e.distance<0)throw Error('目的地不可达')
  }
  ordered.sort((a,b)=>events[a.id].distance-events[b.id].distance)
  for(const p of ordered){
    const e=events[p.id],i=e.site
    if(e.task==='forage'){
      e.got=Math.min(p.age<5?1:2,w.stock[i],4-p.bag)
      w.stock[i]-=e.got;p.bag+=e.got
      if(e.got&&!w.stock[i])w.empty[i]=true
      const m=p.memory[i]
      m.tries++;m.hits+=Number(e.got>0)
      learn(models[p.id],t%2,i,e.got>0)
      p.lastTrip={site:i,got:e.got}
      if(e.follow!=null)change(p,w.residents[e.follow],e.got ? .35 : -.45)
    }else if(e.task==='wood'){
      const j=w.map.wood.indexOf(e.target)
      if(w.winter.wood[j]){
        w.winter.wood[j]--;v.cut++;v.timber++;p.skills.wood++;e.done=true
      }
    }else if(e.task==='build'){
      const h=v.houses.find(h=>h.cell===e.target)
      if(h.work<4&&v.timber>=2){
        v.timber-=2;v.used+=2;h.work++;p.skills.build++;e.done=true
        if(h.work===4){w.winter.capacity+=12;news.push({type:'house',id:p.id,cell:h.cell})}
      }
    }else if(e.task==='plant'){
      const plot=v.plots.find(a=>a.cell===e.target)
      if(plot.due===null&&p.bag){
        p.bag--;w.life.lost++;v.planted++;plot.sower=p.id;plot.due=t+12;p.skills.plant++;e.done=true
        news.push({type:'sow',id:p.id,due:plot.due})
      }
    }else if(e.task==='move'){
      p.home=e.target;v.moves++;news.push({type:'move',id:p.id,to:p.home})
    }
  }
  for(const p of pop){
    const e=events[p.id]
    if(e.partner!=null)change(p,w.residents[e.partner],e.got ? .27 : -.32)
    if(e.site!=null)for(const q of pop){
      if(q===p||events[q.id].site!==e.site)continue
      change(p,q,e.got&&events[q.id].got ? .18 : -.08)
    }
  }
  for(const p of rank(w,pop,1312)){
    const e=events[p.id],policy=s.people[p.id].store
    if(p.bag||w.basket){
      if(p.bag)p.bag--
      else{e.drew=true;w.basket--}
      p.meals++;p.miss=0;w.eaten++
    }else{p.miss++;p.missed++}
    if((t+1-p.born)%48===0)p.age++
    if(p.miss>=4||p.age>=p.lifespan){
      p.alive=false;w.life.lost+=p.bag;p.bag=0
      news.push({type:p.miss>=4?'hunger':'age',id:p.id})
    }
    settle(policy,t,e.store,p.miss>=4?-4:p.miss?-1:0)
    e.bag=p.bag;e.alive=p.alive;e.miss=p.miss
    delete e.store;delete e.gift;delete e.p
  }
  family(s,t,news)
  w.tick+=80;w.end=!live(w).length
  checkFood(w)
  if(v.cut!==v.used+v.timber||v.used!==v.houses.reduce((n,h)=>n+h.work*2,0))throw Error('木材收支异常')
  return {t,residents:events,news,village:structuredClone(v),...holdings(s)}
}
