import {names,places,route} from '../../core/residents.mjs'
import {clock} from '../../core/lanterns.mjs'
import {makeMap} from './map.mjs'
export const jobNames={wood:'取木',build:'建屋',plant:'播种',stay:'留营',move:'迁居'}
export const where=e=>jobNames[e?.task]??(places[e?.site]??'营地')
export const label=(w,i)=>w.residents[i]?.name??names[i]??'旅人'
export const date=t=>{
  const a=clock(t)
  return a.year+'年 · '+'春夏秋冬'[a.season]+a.date+'日'+(a.slot?'午后':'清晨')
}
export function habit(rows){
  const trips=rows.filter(e=>e&&e.site!=null&&!jobNames[e.task])
  if(!trips.length)return '还没有觅食记录'
  const recent=trips.slice(-6),prior=trips.slice(-12,-6)
  const top=part=>{
    const hits=places.map((_,i)=>part.filter(e=>e.site===i).length)
    const n=Math.max(...hits)
    if(hits.filter(x=>x===n).length!==1)return '并列'
    return places[hits.indexOf(n)]+' '+n+'/'+part.length
  }
  return (prior.length?'此前 '+top(prior)+'　→　':'')+'最近常去 '+top(recent)
}
function view(g,row,side){
  const data=row[side],src=g[side].sim.w
  const residents=data.residents.map((e,i)=>({id:i,alive:!!e?.alive,miss:e?.miss??0,home:e?.task==='move'?e.target:e?.home,child:e?.child,uid:src.residents[i].uid}))
  const w={map:src.map,water:clock(row.t),residents,village:data.village}
  return {t:row.t+1,main:{sim:{w}},log:[{main:data,light:side==='main'?row.light:null}],review:false}
}
const describe=e=>e?where(e)+(e.site!=null?' '+e.got+' 份':'')+(e.give!=null?' · 分粮':'')+(e.paid?' · 存粮':'')+(e.miss?' · 缺餐':''):'未出发'
export function watch(g,at,id,paired){
  const popup=document.createElement('dialog')
  popup.className='cinema'+(paired?' duo':'')
  const rows=paired?g.log.slice(g.commands.at(-1).t):g.log.filter(r=>r.main.residents[id])
  let index=rows.findIndex(r=>r.t===at)
  if(index<0)return
  const sides=paired?['main','other']:['main']
  popup.innerHTML='<div class="line"><b></b><button aria-label="退出回看">×</button></div>'+
    '<div class="screens">'+sides.map((s,i)=>'<section><canvas></canvas><span>'+(i?'等待':'用光')+'</span></section>').join('')+'</div>'+
    '<div class="line controls"><button aria-label="上一餐">‹</button><select aria-label="回看时刻"></select><select aria-label="回看居民"></select><button aria-label="重播">↻</button><button aria-label="下一餐">›</button></div>'
  document.body.append(popup)
  const [close,prev,repeat,next]=popup.querySelectorAll('button')
  const [pick,who]=popup.querySelectorAll('select')
  rows.forEach((r,i)=>pick.add(new Option(date(r.t)+(paired&&r.changes.length?' ✦':''),i)))
  const panes=[...popup.querySelectorAll('section')]
  const maps=panes.map(el=>makeMap(el.querySelector('canvas'),()=>{}))
  popup.onclose=()=>{maps.forEach(m=>m.dispose());popup.remove()}
  close.onclick=()=>popup.close()
  let identity=g.main.sim.w.residents[id]?.key??id
  function play(){
    const r=rows[index]
    const worlds=sides.map(s=>r[s]?view(g,r,s):null)
    const ids=new Map()
    let longest=0
    for(const s of sides){
      const w=g[s].sim.w
      r[s]?.residents.forEach((e,i)=>{
        if(!e)return
        const key=w.residents[i].key??i
        if(!ids.has(key))ids.set(key,{name:label(w,i)})
        ids.get(key)[s]=i
        const path=route(w,e.home??w.map.camp,e.target??w.map.fruit[e.site]??w.map.camp,clock(r.t))
        longest=Math.max(longest,path.length-1)
      })
    }
    if(!ids.has(identity))identity=ids.keys().next().value
    who.replaceChildren()
    const keys=[...ids.keys()]
    for(const [j,key] of keys.entries())who.add(new Option(ids.get(key).name,j))
    who.selectedIndex=keys.indexOf(identity)
    who.onchange=()=>{identity=keys[who.selectedIndex];play()}
    const focus=ids.get(identity)
    popup.querySelector('b').textContent=(paired?'同一餐 · ':'行路记 · ')+focus.name
    prev.disabled=index===0;next.disabled=index===rows.length-1;pick.value=index
    const start=performance.now()
    sides.forEach((s,j)=>{
      const i=focus[s],e=r[s]?.residents[i]
      const el=panes[j]
      el.querySelector('span').textContent=(paired?(j?'等待':'用光')+' · ':'')+describe(e)
      el.classList.toggle('missing',!e)
      if(e)maps[j](worlds[j],i,e.site,'follow',8400,false,true,{start,longest})
      else maps[j].clear()
    })
  }
  pick.onchange=()=>{index=+pick.value;play()}
  prev.onclick=()=>{index--;play()};next.onclick=()=>{index++;play()};repeat.onclick=play
  popup.showModal();play()
}
