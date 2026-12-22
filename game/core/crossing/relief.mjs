import {roll,route,DAY} from '../residents.mjs'
import {distance} from '../routes.mjs'

export function ledger(personal){
  return {personal,starts:0,withdrawn:0,steps:0,failed:0,public:0,private:0,empty:0,
    urgent:0,followed:0,donorMiss:0,recipientDied:0,pending:[],recent:[]}
}
const hungry=p=>p.alive&&p.miss>=2&&!p.bag
const free=p=>p.age>=18&&!p.miss&&p.bag>0&&!p.job.wood&&
  ['choose','return','rest','explore','go'].includes(p.mode)

// Carrying a ration never reserves it against the next meal. Food from a
// failed delivery stays in the carrier's pack, subject to normal consumption.
export function assist(w,live){
  const log=w.life.relief,busy=new Set(),claimed=new Set()
  const requests=live.filter(hungry).sort((a,b)=>b.miss-a.miss)
  for(const p of live){
    if(!p.errand)continue
    const q=w.residents[p.errand.to]
    if(!hungry(q)||distance(p.pos,q.pos)>p.sight||p.bag<2||w.tick-p.errand.tick>16){
      log.failed++;p.errand=null
    }else claimed.add(q.id)
  }
  for(const q of requests){
    if(claimed.has(q.id))continue
    const volunteers=live.filter(p=>{
      if(p.errand||!free(p))return false
      const d=distance(p.pos,q.pos)
      if(d<=1||d>p.sight)return false // adjacent residents already share
      const willing=p.generosity+Math.min(25,p.bonds[q.id]*8)+10*q.miss
      return willing>=roll(w.map.seed,211+p.uid,q.uid,Math.floor(w.tick/16))%140&&
        ((w.basket&&p.pos===w.map.camp&&p.bag<4)||(log.personal&&p.bag>=2))
    }).sort((a,b)=>distance(a.pos,q.pos)-distance(b.pos,q.pos)||b.generosity-a.generosity)
    const p=volunteers.find(v=>route(w,v.pos,q.pos).length>1)
    if(!p)continue
    const stock=Boolean(w.basket&&p.pos===w.map.camp&&p.bag<4)
    p.errand={to:q.id,tick:w.tick,source:stock?'public':'private',empty:!w.basket}
    log.starts++
    if(stock){
      p.bag++;w.basket--;log.withdrawn++
      busy.add(p.id)
    }
  }
  for(const p of live){
    const task=p.errand
    if(!task||busy.has(p.id))continue
    const q=w.residents[task.to]
    if(distance(p.pos,q.pos)>1){
      const path=route(w,p.pos,q.pos)
      if(path.length<2){p.errand=null;log.failed++;continue}
      p.pos=path[1];p.steps++;log.steps++
      busy.add(p.id)
      continue
    }
    busy.add(p.id);busy.add(q.id)
    p.bag--;q.bag++;p.given++;q.received++;q.bonds[p.id]++;w.shares++
    log[task.source]++
    if(task.empty)log.empty++
    if(q.miss===3)log.urgent++
    const event={...task,from:p.id,start:task.tick,tick:w.tick,miss:q.miss}
    log.recent.push(event)
    if(log.recent.length>24)log.recent.shift()
    log.pending.push({until:w.tick+DAY,from:p.id,to:q.id,missed:p.missed})
    p.errand=null
  }
  return busy
}

export function followUp(w){
  const log=w.life.relief
  while(log.pending.length&&log.pending[0].until<=w.tick){
    const r=log.pending.shift()
    log.followed++
    if(w.residents[r.from].missed>r.missed)log.donorMiss++
    if(w.residents[r.to].died)log.recipientDied++
  }
}
