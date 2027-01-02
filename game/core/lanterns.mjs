import {islesVersion} from './archipelago.mjs'
import {startVillage,advanceVillage,planVillage,villageVersion} from './village.mjs'
import {start,advance,year,seasons} from './learning/world.mjs'
import {initializeStore} from './learning/store-prior.mjs'
import {choose} from './learning/route-policy.mjs'
import {checkFood} from './residents.mjs'
import {calendar} from './routes.mjs'

export const version='lanterns-1'
const experimentVersion='lanterns-prior-1'
export const starter=2606
export const clock=t=>({...calendar(1+Math.floor(t/2)),year:1+Math.floor(t/year),slot:t%2})
export const lives=s=>s.sim.w.residents.filter(p=>p.alive).length
export const finished=g=>g.main.sim.w.end||g.review
export const ready=g=>!finished(g)&&(!g.commands.length||Math.floor(g.commands.at(-1).t/seasons)<Math.floor(g.t/seasons))
export function openIsland(seed=starter,prior,village=false){
  const main=village?startVillage(seed,village==='isles'):start(seed)
  const g={seed,main,t:0,commands:[],log:[],other:null,review:false}
  if(village)g.village=village
  if(prior!==undefined)g.prior=initializeStore(main,prior)
  return g
}
export function intention(g,id){
  const {models,seed,w}=g.main.sim
  if(w.end||!w.residents[id]?.alive)return null
  return g.village?planVillage(g.main,id):choose(models[id],seed,g.t)
}
// Targets are derived from the current world. A command from a save cannot
// supply arbitrary cells, inventory or an impossible recipient.
export function duties(g,id){
  const w=g.main.sim.w,p=w.residents[id],v=w.village
  if(!p?.alive||!v||p.age<2)return []
  const choices=[{kind:'direct',id,task:'stay',target:p.home}]
  if(p.age>=5&&p.bag>=1)for(const q of w.residents)
    if(q!==p&&q.alive&&p.home===q.home&&q.bag<4)choices.push({kind:'direct',id,task:'stay',target:p.home,to:q.id})
  if(p.age>=12){
    const h=v.houses.find(h=>h.work<4)
    if(h&&v.timber>=2)choices.push({kind:'direct',id,task:'build',target:h.cell})
    const wood=w.map.wood.find((a,i)=>w.winter.wood[i])
    if(wood!=null)choices.push({kind:'direct',id,task:'wood',target:wood})
    const plot=v.plots.find(a=>a.due===null)
    if(plot&&p.bag)choices.push({kind:'direct',id,task:'plant',target:plot.cell})
  }
  return choices
}
export function preview(g,action){
  if(!ready(g))throw Error('本季的微光已经用过了')
  const {kind,id,site}=action,w=g.main.sim.w
  if(!['rain','guide','store','direct'].includes(kind))throw Error('未知行动')
  if(kind!=='rain'&&(!Number.isInteger(id)||!w.residents[id]?.alive))throw Error('请先选一位在岛上的居民')
  if(kind==='direct'&&action.task!=='forage'){
    const available=duties(g,id).find(d=>d.task===action.task&&d.to===action.to)
    if(!available)throw Error('此时无法安排这项行动')
    return available
  }
  if(kind!=='store'&&(!Number.isInteger(site)||site<0||site>=6))throw Error('请先选一处果林')
  if(kind!=='rain'&&g.village&&w.residents[id].age<2)throw Error('幼儿暂时留在营地')
  if(kind==='rain'){
    const added=Math.min(4,10-w.stock[site])
    if(!added)throw Error('果林已满，换一处落雨吧')
    return {kind,site,added}
  }
  if(kind==='direct'){
    if(action.to!==undefined)throw Error('不兼容的操作')
    return {kind,id,task:'forage',site,target:w.map.fruit[site]}
  }
  if(kind==='store'){
    if(!w.residents[id].bag||w.basket>=w.winter.capacity)throw Error('随身无粮或粮仓已满，暂时无法存粮')
    return {kind,id}
  }
  return {kind,id,site}
}
export function differences(a,b){
  const out=[]
  for(let i=0;i<(a?.residents.length??0);i++){
    const x=a.residents[i],y=x?.key?b?.residents.find(e=>e?.key===x.key):b?.residents[i]
    if(!x||!y)continue
    if(x.alive!==y.alive)out.push({id:i,type:'life',better:x.alive})
    if(!!x.miss!==!!y.miss)out.push({id:i,type:'meal',better:!x.miss})
    if(x.task!==y.task||x.task&&x.task!=='forage'&&x.target!==y.target)out.push({id:i,type:'work',here:x.task,there:y.task})
    else if(x.site!==y.site)out.push({id:i,type:'route',to:x.site,from:y.site})
    if(x.give!=null||y.give!=null){
      const here=a.residents[x.give]?.key,there=b.residents[y.give]?.key
      if(here!==there)out.push({id:i,type:'gift',here,there})
    }
    if(a.residents[x.partner]?.key!==b.residents[y.partner]?.key)out.push({id:i,type:'partner'})
    if(x.paid!==y.paid)out.push({id:i,type:'store',did:x.paid})
    if(x.got!==y.got)out.push({id:i,type:'fruit',delta:x.got-y.got})
  }
  return out
}

// Only the most recent intervention is removed in the paired timeline.
// Earlier interventions stay part of the common history until the player rewinds.
export function turn(g,action=null){
  if(finished(g))throw Error('这一年已结束')
  const t=g.t,w=g.main.sim.w
  const light=action?preview(g,action):null
  if(light){
    g.other=structuredClone(g.main)
    g.commands.push({t,...light})
    if(light.kind==='rain'){
      w.stock[light.site]+=light.added
      w.grown+=light.added
      checkFood(w)
    }
  }
  const main=g.village?advanceVillage(g.main,light):advance(g.main,{light})
  const other=g.other?(g.village?advanceVillage(g.other):advance(g.other)):null
  const changes=other?differences(main,other):[]
  const row={t,light,main,other,changes}
  g.log.push(row)
  g.t++
  g.review=g.t%year===0||w.end
  return row
}
export function resume(g){
  if(!g.review||g.main.sim.w.end)throw Error('现在不能开启新年')
  g.review=false
}
export function replay(seed,t,commands,review=false,prior,village=false){
  if(!Number.isSafeInteger(t)||t<0||!Array.isArray(commands))throw Error('存档时刻无效')
  const g=openIsland(seed,prior,village)
  let i=0
  while(g.t<t){
    if(g.review)resume(g)
    const c=commands[i]
    turn(g,c&&c.t===g.t?commands[i++]:null)
  }
  if(commands.length!==i)throw Error('指令顺序错误')
  if(!review&&g.review&&!g.main.sim.w.end)resume(g)
  return g
}
export function undo(g){
  const last=g.commands.at(-1)
  if(!last)throw Error('还没有用过微光')
  return replay(g.seed,last.t,g.commands.slice(0,-1),false,g.prior,g.village)
}
export function restartSeason(g){
  if(!g.t)throw Error('尚未出发')
  const t=Math.floor((g.t-1)/seasons)*seasons
  return replay(g.seed,t,g.commands.filter(c=>c.t<t),false,g.prior,g.village)
}
export function saveGame(g){
  return JSON.stringify({version:g.village==='isles'?islesVersion:g.village?villageVersion:g.prior?experimentVersion:version,prior:g.prior,seed:g.seed,t:g.t,commands:g.commands,review:g.review})
}
export function loadGame(text){
  const a=JSON.parse(text)
  const village=a.version===islesVersion?'isles':a.version===villageVersion
  if(!village&&a.version!==(a.prior===undefined?version:experimentVersion)||!Number.isInteger(a.seed)||typeof a.review!=='boolean'||a.t>48000)
    throw Error('存档版本或时刻无效')
  const g=replay(a.seed,a.t,a.commands,a.review,a.prior,village)
  if(g.review!==a.review)throw Error('结算时刻错误')
  return g
}
export function seasonEnd(g){
  const until=(Math.floor(g.t/seasons)+1)*seasons
  while(!finished(g)&&g.t<until)turn(g)
}
export function review(g){
  const from=Math.floor(Math.max(g.t-1,0)/year)*year
  const rows=g.log.slice(from)
  const people=g.main.sim.w.residents.map((p,id)=>{
    const events=rows.map(r=>r.main.residents[id]).filter(Boolean)
    return {id,alive:p.alive,meals:events.filter(e=>!e.miss).length,missed:events.filter(e=>e.miss).length,
      gathered:events.reduce((s,e)=>s+e.got,0),stored:events.filter(e=>e.paid).length}
  })
  return {year:clock(from).year,people,alive:lives(g.main),lights:rows.filter(r=>r.light).length,
    fed:people.reduce((n,p)=>n+p.meals,0)}
}
export function contrast(g){
  if(!g.other)return null
  const cmd=g.commands.at(-1),a=g.main.sim.w,b=g.other.sim.w
  const changes=g.log.slice(cmd.t).flatMap(r=>r.changes.map(c=>({...c,t:r.t})))
  const example=['life','meal','route','store','fruit','work','gift','partner'].map(type=>changes.find(c=>c.type===type)).find(Boolean)
  return {cmd,example,changes,people:a.residents.map((p,i)=>{
    const q=g.village?b.residents.find(r=>r.key===p.key):b.residents[i]
    return {id:i,here:p.alive,there:q?.alive,meals:p.meals-(q?.meals??0)}
  }).concat(g.village?b.residents.filter(q=>!a.residents.some(p=>q.key===p.key)).map(q=>({name:q.name,there:q.alive,meals:-q.meals})):[]),fed:a.eaten-b.eaten,alive:lives(g.main)-lives(g.other)}
}
