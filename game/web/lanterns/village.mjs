import {homes,trusted} from '../../core/village.mjs'
import {places} from '../../core/residents.mjs'
import {label,date} from './memories.mjs'
export function report(w,e){
  const name=i=>label(w,i)
  const who=name(e.id)
  switch(e.type){
    case 'house':return who+'完成了新屋，公仓扩充 12 格'
    case 'pair':return who+'和'+name(e.to)+'一起去了'+places[e.site]+'林'
    case 'gift':return who+'分给'+name(e.to)+'一份粮'
    case 'move':return who+'迁往'+address(w,e.to)
    case 'birth':return who+'出生了，双亲是'+e.parents.map(name).join('和')
    case 'lesson':return name(e.from)+'把'+places[e.site]+'林的'+(e.success?'好收成':'失手经验')+'传给'+who
    case 'crop':return who+'播下的种子收成入仓 '+e.amount+' 份'
    case 'sow':return who+'播种，预计'+date(e.due)+'收成'
    case 'age':return who+'寿终'
    case 'hunger':return who+'因饥饿离世'
  }
}
const address=(w,cell)=>cell===w.map.camp?'营地':w.village.houses[0].cell===cell?'一号屋':'二号屋'
export function profile(w,p){
  if(!w.village)return ''
  const friend=trusted(w,p)
  const people=p.parents.map(i=>label(w,i))
  return '<small>'+p.age+' 岁 · '+address(w,p.home)+' · 第 '+(1+p.generation)+' 代'+
    (people.length?' · 双亲 '+people.join('、'):'')+'</small>'+
    '<p>赠粮 '+p.given+'　受助 '+p.received+(friend?'　信赖 '+friend.name:'')+'</p>'
}
export function villageBook(g,from=0){
  const w=g.main.sim.w,v=w.village
  const rows=g.log.slice(from).flatMap(r=>r.main.news.map(e=>({t:r.t,e})))
  const residents=w.residents.filter(p=>p.alive)
  const events=rows.filter(({e})=>['birth','house','move','age','lesson','hunger'].includes(e.type))
  const list=items=>items.slice(-40).reverse().map(({t,e})=>'<div class="entry"><small>'+date(t)+'</small>　'+report(w,e)+'</div>').join('')||'<p>还没有留下记录。</p>'
  return '<div class="summary">'+residents.length+' 人 · '+(homes(w).length-1)+' 座新屋 · 木料 '+v.timber+' · 公仓 '+w.basket+'/'+w.winter.capacity+
    '<br>历年收成 '+v.harvest+'　分粮 '+v.shared+'　迁居 '+v.moves+'　新生 '+v.births+'</div>'+
    homes(w).map(cell=>'<p><b>'+address(w,cell)+'</b>　'+(residents.filter(p=>p.home===cell).map(p=>p.name).join('、')||'无人居住')+'</p>').join('')+
    '<details><summary>结伴、互助与收成</summary>'+list(rows.filter(({e})=>['gift','pair','sow','crop'].includes(e.type)))+'</details>'+
    '<h3>聚落足迹</h3>'+list(events)
}
