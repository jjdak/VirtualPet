import {drawSailing,experience} from './ferry.mjs'
import {drawHarbor,summary,memories} from './homecoming.mjs'
import {found,places,YEAR} from '../core/residents.mjs'
import {living,ended} from '../core/crossing/region.mjs'
import {version,recipe,available,done,visitSearch} from '../core/crossing/timeline.mjs'
import {makeChart,coats,thought} from './colony.mjs'

const $=id=>document.getElementById(id)
const text=(id,v)=>$(id).textContent=v
const press=(id,v)=>$(id).setAttribute('aria-pressed',v)
const worker=new Worker(new URL('./crossing-worker.mjs',import.meta.url),{type:'module'})
const shores=['西岛','东岛']
const year=t=>'第 '+Math.max(1,Math.ceil(t/YEAR))+' 年'
const region=()=>pair[arm]
const camp=()=>region().camps[side]
const member=(i,id)=>region().camps[i].residents[id]
const link=(i,id)=>'<button class="link" data-camp="'+i+'" data-id="'+id+'">'+member(i,id).name+'</button>'
const count=r=>r.camps.reduce((n,w)=>n+living(w).length,0)
const delivered=w=>w.life.relief.public+w.life.relief.private
let meal,selected=null,pair,busy=false,arm='main',side=0,who,site=0,playing=false,timer
const chart=makeChart($('map'),id=>pick(side,id),i=>{if(!busy){site=i;render()}})
function pick(i,id){
  if(busy)return
  stop();side=i;who=member(i,id).identity
  render()
}
function stop(){
  playing=false;clearTimeout(timer)
  text('play','▶ 运行')
}
function send(action,value){
  if(busy)return
  busy=true
  if(!playing)text('status','正在演算…')
  worker.postMessage({action,value})
}
function events(r){
  text('visits',r.offers+' 次请求 · '+r.refused+' 次婉拒 · '+r.trips.length+' 次迁徙')
  $('trips').innerHTML=r.trips.slice().reverse().map(e=>{
    const a=e.side,b=1-a,dest=r.camps[b]
    const kids=dest.residents.filter(p=>p.parents.includes(e.to)).map(p=>link(b,p.id))
    const change=i=>shores[i]+' '+e.before[i]+' → '+e.after[i]
    return '<p><small>'+year(e.tick)+' · '+e.tick+' 步</small><br>'+link(b,e.to)+'从'+shores[a]+'迁到'+shores[b]+'，'+link(b,e.host)+
      '同意接纳。途中消耗 1 份粮。<br>候选组合　'+change(a)+'　'+change(b)+'<br>迁入后的子女　'+(kids.join('、')||'尚无')+'</p>'
  }).join('')||'<p>每季开头，营地旁的居民可能听到对岸的消息。只有双方都愿意，才会有人启程。</p>'
  const logs=r.camps.map(w=>w.life.relief)
  const sum=k=>logs[0][k]+logs[1][k]
  text('rescues','公粮 '+sum('public')+' · 随身粮 '+sum('private')+' · 未送达 '+sum('failed'))
  $('deliveries').innerHTML=logs.flatMap((l,i)=>l.recent.map(e=>({...e,i}))).sort((a,b)=>b.tick-a.tick).slice(0,12).map(e=>
    '<p><small>'+year(e.tick)+' · '+shores[e.i]+' · '+e.tick+' 步</small><br>'+link(e.i,e.from)+'用 '+(e.tick-e.start+1)+
    ' 步把一份'+(e.source==='public'?'公粮':'随身粮')+'交给'+link(e.i,e.to)+'。对方已连续错过 '+e.miss+' 餐。'+
    (e.empty?'出发时，公粮已经用完。':'')+'</p>').join('')||'<p>有人连续两餐没吃上时，附近的居民可能绕路送粮。相邻分享单独计算。</p>'
}
function profile(w,p){
  const from=p.arrival?'从'+shores[1-side]+'迁来 · '+year(p.arrival):p.parents.length?'双亲　'+p.parents.map(i=>link(side,i)).join('、'):'最初的八人之一'
  const children=w.residents.filter(q=>q.parents.includes(p.id)).map(q=>link(side,q.id))
  const state=p.departed?'已迁往'+shores[1-side]+' · 跟随'+link(1-side,region().trips.find(e=>e.identity===p.identity).to):
    p.alive?thought(p)+' · 随身 '+p.bag+' 份 · 连续漏餐 '+p.miss+' 次':year(p.died)+(p.cause==='aged'?'寿终':'因连续漏餐离世')
  const latest=w.life.relief.recent.findLast(e=>e.to===p.id||e.from===p.id)
  const aid=latest?'<p class="lesson">'+year(latest.tick)+'，'+link(side,latest.from)+'给'+link(side,latest.to)+'送了一份粮。送到时已漏餐 '+latest.miss+' 次。</p>':''
  $('profile').innerHTML='<div class="row"><h3>'+p.name+'</h3><span class="role">'+p.age+' 岁 · 第 '+(p.generation+1)+' 代</span></div>'+
    '<p>'+state+'</p><p>'+from+'</p>'+(children.length?'<p>本岛子女　'+children.join('、')+'</p>':'')+aid+memories(p,region())+experience(p,region())
  const sites=found(w)
  if(!sites.includes(site))site=sites[0]
  $('site').replaceChildren(...sites.map(i=>new Option(places[i],i,false,site===i)))
  text('target','提醒'+p.name)
  const reason=arm==='other'?'等待世界只供观察。':p.away?'等居民回到营地后再提醒。':!p.alive?'请选择在世的居民。':p.age<5?'五岁后才能独自出发。':
    !available(pair)?'本季已经引光。':site==null?'还在寻找果地。':''
  text('tip',reason||'只给下一次选址一条线索。再次引光会更新对照起点。')
  $('light').disabled=$('site').disabled=!!reason
}
function render(ms=0){
  if(!pair)return
  const r=region(),w=camp(),live=living(w)
  const p=w.residents.find(p=>p.identity===who)??live[0]??w.residents[0]
  who=p.identity
  for(const [i,v] of r.camps.entries()){
    const id=i?'east':'west'
    $(id).innerHTML='<strong>'+shores[i]+' · '+v.map.seed+'</strong>'+living(v).length+' 人　公粮 '+v.basket+'　候选 '+v.life.horizon.possible+' 对'
    press(id,side===i)
  }
  text('clock',w.tick+' 步')
  text('date',year(w.tick)+' · '+shores[side]+(w.end?' · 无人':w.water.flood?' · 涨水':''))
  text('title',shores[side]+'火塘')
  text('count',live.length+' 人在世')
  $('roster').innerHTML=live.map(q=>'<button data-camp="'+side+'" data-id="'+q.id+'" aria-pressed="'+(q===p)+'" style="--coat:'+coats[q.id%8]+'">'+q.name+'</button>').join('')
  profile(w,p);events(r)
  drawHarbor(r,selected,link)
  drawSailing(r,selected,link,meal?.arm===arm?meal:null)
  for(const k of ['main','other']){
    const v=pair[k]
    press(k,k===arm)
    text(k,!v?'引光后可查看等待世界':(k==='other'?'一直等待':pair.other?'引光后':'当前世界')+'　'+count(v)+' 人 · 送达 '+
      v.camps.reduce((n,c)=>n+delivered(c),0)+' 次 · 迁徙 '+v.trips.length+' 次'+summary(v)+(ended(v)?' · 已终结':''))
  }
  const c=pair.commands.at(-1)
  text('compare',c?year(c.tick)+' · '+shores[c.side]+'的'+pair.main.camps[c.side].residents[c.id].name+'收到去'+places[c.site]+'的线索':'两座岛将一起分出另一条时间线')
  $('other').disabled=$('rewind').disabled=!pair.other
  for(const el of document.querySelectorAll('[data-step],#play'))el.disabled=done(pair)
  $('move').disabled=ended(r)||r.trips.length>=3||r.camps.some(c=>c.end)||(!r.calls&&!['ferry','both'].includes(r.mode))
  $('aid').disabled=ended(r)||['ferry','base'].includes(r.mode)
  chart(w,p.id,site,ms)
}
function run(){if(playing&&!busy)send('step',+$('speed').value)}
worker.onmessage=({data})=>{
  busy=false
  if(data.error){stop();text('status',data.error);return}
  pair=data.pair
  meal=data.meal?{...data.meal,arm}:null
  selected=null
  if(['open','load','rewind'].includes(data.action)){
    side=0;arm='main';site=0;who=null
    $('seed').value=pair.main.camps[0].map.seed
    $('mode').value=pair.main.mode
  }
  if(!pair.other)arm='main'
  if(data.focus){
    side=data.focus.side
    who=member(side,data.focus.id).identity
    $('watch').click()
  }
  const c=data.comparison
  $('mirror').hidden=!c
  if(c)text('meal','只取消刚才的递送，保留普通分享。推演到第 '+c.meal+' 步，'+c.name+
    (c.delivered?'在送达后活了下来':'在送达后仍然离世')+(c.cancelled?'。取消时也能活下来。':'。取消时因连续漏餐离世。')+
    '这是下一餐的单独推演，两条时间线都停在原处。')
  if(done(pair))stop()
  render(playing&&+$('speed').value===2?110:0)
  text('status',data.notice||(done(pair)?'两岛时间线均已结束。':year(pair.tick)+' · '+(playing?'正在前进':'已暂停')+' · 选择岛屿或姓名可以跟随。'))
  if(playing)timer=setTimeout(run,120)
}
worker.onerror=()=>{stop();busy=false;text('status','工作线程未启动，请从 game/run.command 打开。')}
$('play').onclick=()=>{
  if(playing){stop();text('status','已暂停')}
  else if(!busy){playing=true;text('play','Ⅱ 暂停');run()}
}
document.onvisibilitychange=()=>{if(document.hidden)stop()}
document.querySelector('main').addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b||busy)return
  if(b.dataset.id)pick(+b.dataset.camp,+b.dataset.id)
  if(b.dataset.side){stop();side=+b.dataset.side;who=null;render()}
  if(b.dataset.step){stop();send('step',+b.dataset.step)}
})
for(const k of ['main','other'])$(k).onclick=()=>{if(!busy){stop();arm=k;selected=null;$('mirror').hidden=true;render()}}
for(const id of ['log','manifest'])$(id).onchange=()=>{stop();selected=+$(id).value;render()}
for(const kind of ['move','aid',...visitSearch])$(kind).onclick=()=>{if(!busy){stop();send('seek',{arm,kind})}}
$('site').onchange=()=>{site=+$('site').value;render()}
$('light').onclick=()=>{
  if(busy)return
  stop();send('light',{side,id:camp().residents.find(p=>p.identity===who).id,site})
}
$('rewind').onclick=()=>{if(!busy){stop();arm='main';side=0;who=null;send('rewind')}}
function open(action,value){
  if(busy)return
  stop();send(action,value)
}
$('new').onsubmit=e=>{e.preventDefault();open('open',{seed:+$('seed').value,mode:$('mode').value})}
function save(){
  if(!pair||busy)throw Error('请先等待演算完成')
  return JSON.stringify(recipe(pair))
}
$('save').onclick=()=>{
  try{localStorage.setItem(version,save());text('status','已保存两座岛和等待世界。')}catch(e){text('status',e.message)}
}
function load(raw){
  if(!raw)throw Error('尚未保存双岛世界')
  const s=JSON.parse(raw)
  open('load',s)
}
$('load').onclick=()=>{try{load(localStorage.getItem(version))}catch(e){text('status',e.message)}}
$('export').onclick=()=>{
  try{
    const url=URL.createObjectURL(new Blob([save()],{type:'application/json'}))
    const a=document.createElement('a')
    a.href=url;a.download='crossing-'+pair.main.camps[0].map.seed+'.json';a.click()
    setTimeout(()=>URL.revokeObjectURL(url),1000)
  }catch(e){text('status',e.message)}
}
$('import').onclick=()=>$('file').click()
$('file').onchange=async e=>{
  try{load(await e.target.files[0].text())}catch(err){text('status',err.message)}
  e.target.value=''
}
const seed=Number(new URLSearchParams(location.search).get('seed')??3)
$('seed').value=Number.isInteger(seed)&&seed>=0&&seed<=4294967295?seed:3
const mode=new URLSearchParams(location.search).get('mode')
if([...$('mode').options].some(o=>o.value===mode))$('mode').value=mode
open('open',{seed:+$('seed').value,mode:$('mode').value})
