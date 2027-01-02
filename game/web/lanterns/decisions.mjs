import {grow,places} from '../../core/residents.mjs'
import {clock,intention,finished,ready,preview,replay} from '../../core/lanterns.mjs'

// Show fruit at departure, before anyone gathers it. The village grows at
// tick 0 of each day, the original world on the first step of that day.
export function supply(g,rain){
  const w=g.main.sim.w
  const local={...w,stock:w.stock.slice(),empty:w.empty.slice(),water:clock(g.t)}
  if(rain)local.stock[rain.site]+=rain.added
  if(!local.water.slot){
    if(!g.village)local.tick++
    grow(local)
  }
  return local.stock
}

// One question from public intentions, never a peek at the resolved trip.
export function situation(g){
  if(finished(g))return null
  const w=g.main.sim.w,stock=supply(g),groups=places.map(()=>[])
  for(const p of w.residents){
    if(!p.alive)continue
    const site=intention(g,p.id)?.site
    if(site!=null)groups[site].push(p)
  }
  const score=i=>2*groups[i].length-stock[i]
  const sites=groups.map((_,i)=>i).filter(i=>groups[i].length)
  if(!sites.length)return null
  const site=sites.sort((a,b)=>score(b)-score(a)||groups[b].length-groups[a].length)[0]
  const people=groups[site],id=people.slice().sort((a,b)=>b.miss-a.miss||a.bag-b.bag)[0].id
  const other=stock.map((_,i)=>i).filter(i=>i!==site&&stock[i]>0).sort((a,b)=>score(a)-score(b))[0]
  const options=[]
  if(ready(g)){
    if(other!=null&&(!g.village||w.residents[id].age>=2))
      options.push(preview(g,{kind:'guide',id,site:other}))
    if(w.stock[site]<10){
      const rain=preview(g,{kind:'rain',site})
      const gain=supply(g,rain)[site]-stock[site]
      if(gain>0)options.push({...rain,gain})
    }
  }
  return {site,id,ids:people.map(p=>p.id),stock,counts:groups.map(a=>a.length),options}
}

export function returnToSpring(g){
  const t=Math.floor(Math.max(0,g.t-1)/48)*48
  return replay(g.seed,t,g.commands.filter(c=>c.t<t),false,g.prior,g.village)
}

export function harvest(row,site){
  return row.residents.reduce((n,e)=>n+(e?.site===site?e.got:0),0)
}

export function resultOf(row,id,names){
  const a=row.light,e=row.main.residents[id]
  if(a?.kind==='rain'){
    const i=row.main.residents.findIndex((p,j)=>p?.site===a.site&&p.got>row.other.residents[j]?.got)
    const gain=i<0?'':names[i]+'多采 '+(row.main.residents[i].got-row.other.residents[i].got)+' 份 · '
    return gain+places[a.site]+'林共 '+harvest(row.main,a.site)+' 份 · 等待 '+harvest(row.other,a.site)+' 份'
  }
  if(!e)return ''
  const other=a&&row.other?.residents[id]
  const amount=p=>p.site!=null?places[p.site]+' '+p.got+' 份':p.give!=null?'送出 1 份':p.paid?'存入 1 份':'余粮 '+p.bag+' 份'
  const result=p=>a?.kind==='store'?(p.paid?'存了 1 份':'没存粮'):amount(p)
  return names[id]+' · '+result(e)+(other?'　等待 · '+result(other):e.miss?'　缺 '+e.miss+' 餐':'　余粮 '+e.bag+' 份')
}
