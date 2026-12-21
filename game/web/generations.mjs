import {DAY,YEAR,found,places} from '../core/residents.mjs'
import {stage} from '../core/generations/life.mjs'
import {available,finished,recipe,VERSION} from '../core/generations/timeline.mjs'
import {population} from './population.mjs'
import {makeChart,thought,coats} from './colony.mjs'

const $=id=>document.getElementById(id)
const worker=new Worker(new URL('./generations-worker.mjs',import.meta.url),{type:'module'})
const seasons=['春','夏','秋','冬']
const year=t=>Math.max(1,Math.ceil(t/YEAR))
const time=t=>'第 '+year(t)+' 年 · '+seasons[Math.floor((Math.max(1,t)-1)/(DAY*6))%4]
const live=w=>w.residents.filter(p=>p.alive)
const world=()=>pair[arm]
const note=s=>$('status').textContent=s
let pair,arm='main',key='f0',site=0,busy=false,playing=false,preview=false,timer
const chart=makeChart($('map'),id=>choose(id),i=>{site=i;render()})
const link=(w,id)=>'<button class="link" data-id="'+id+'">'+w.residents[id].name+'</button>'
function stop(){
  playing=false;clearTimeout(timer)
  $('play').textContent='▶ 运行'
}
function send(type,value){
  if(busy||(!pair&&type!=='new'&&type!=='load'))return
  busy=true
  $('seek').disabled=true
  if(!playing){
    for(const el of document.querySelectorAll('.transport button,#light,#first,#rewind,#present'))el.disabled=true
  }
  if(type!=='step'||!playing)note('正在演算…')
  worker.postMessage({type,value})
}
function choose(id){
  stop()
  key=world().residents[id].key
  render()
}
function profile(w,p){
  $('count').textContent=live(w).length+' 人在世 · 公粮 '+w.basket
  $('roster').innerHTML=live(w).map(q=>'<button data-id="'+q.id+'" aria-pressed="'+(p===q)+'" style="--coat:'+coats[q.id%8]+'">'+q.name+'</button>').join('')
  const parents=p.parents.map(i=>link(w,i)).join('、')||'最初的八人之一'
  const children=w.residents.filter(q=>q.parents.includes(p.id)).map(q=>link(w,q.id)).join('、')
  const u=p.firstUse
  const lesson=u?time(u.tick)+'，因'+link(w,u.teacher)+'的经验，首次从'+places[u.prior]+'改去'+places[u.site]+'。累计改道 '+p.applied+' 次。':
    p.lessons.length?'听过'+p.lessons.map(t=>link(w,t.teacher)+'讲'+places[t.site]).join('、')+'，还未因此改道。':''
  const advice=w.life.advice.find(a=>a.id===p.id)
  const history=p.lessons.map(t=>'<p>'+time(t.tick)+'　'+link(w,t.teacher)+'传授'+places[t.site]+'。当时这位长辈亲历 '+t.tries+' 趟，成功 '+t.hits+' 次。</p>').join('')
  $('profile').innerHTML='<div class="row"><h3>'+p.name+'</h3><span class="role">第 '+(p.generation+1)+' 代 · '+p.age+' 岁 · '+(p.alive?stage(p.age):'已离世')+'</span></div>'+
    '<p>'+(p.alive?thought(p)+' · 随身 '+p.bag+' 份 · 连续漏餐 '+p.miss:time(p.died)+(p.cause==='aged'?' 寿终':' 因连续漏餐离世'))+'</p>'+
    '<p>'+(p.parents.length?'双亲　':'')+parents+'</p>'+(children?'<p>子女　'+children+'</p>':'')+
    (lesson?'<p class="lesson">'+lesson+'</p>':'')+
    (history?'<details id="history"><summary>传授记录 · '+p.lessons.length+' 条</summary>'+history+'</details>':'')+
    (advice?'<p>本季模型建议　'+places[advice.site]+' '+(advice.weight>0?'+':'')+advice.weight+'</p>':'')
  $('kin').innerHTML=w.residents.map(q=>'<button data-id="'+q.id+'">'+q.name+' · '+(q.generation+1)+' 代'+(q.alive?'':' †')+'</button>').join('')
  const sites=found(w)
  if(!sites.includes(site))site=sites[0]
  $('site').replaceChildren(...sites.map(i=>new Option(places[i],i,false,site===i)))
  $('target').textContent='提醒'+p.name
  const reason=preview?'回看中，请先返回现在。':arm==='other'?'等待世界仅供对照。':!p.alive?'请选择在世居民。':
    p.age<5?'五岁以后才能独自出发。':!available(pair)?'本季已引光，下季可再次提醒。':site==null?'等待居民发现果地。':''
  $('tip').textContent=reason||'只提醒下一次选址。再次引光会更新对照起点。'
  $('light').disabled=!!reason
  $('site').disabled=!!reason
}
function timelines(){
  const {main,other,first,fork}=pair
  const label=(w,title)=>title+'　'+live(w).length+' 人 · 公粮 '+w.basket+' 份 · 出生 '+(w.residents.length-8)+' 人'+
    (w.life.closed?' · 第 '+year(w.life.closed.tick)+' 年断代':'')+(w.end?' · 已终结':'')
  $('main').textContent=label(main,other?'引光后':'当前世界')
  $('other').textContent=other?label(other,'一直等待'):'引光后可在这里切换到等待世界'
  $('other').disabled=!other
  $('rewind').disabled=preview||!fork
  $('first').hidden=preview||!first
  for(const k of ['main','other'])$(k).setAttribute('aria-pressed',arm===k)
  $('compare').textContent=other?time(fork.tick)+'，提醒'+main.residents[fork.id].name+'去'+places[fork.site]+'。'+
    (first?'第 '+first.tick+' 步首次观察到行动或人口分歧，涉及'+first.name+'。':'尚未观察到行动或人口分歧。'):'点击地图上的居民或姓名，选择一处已发现的果地，给出线索。两个世界将从同一步开始。'
  const diff=[]
  if(other){
    const before=new Map(other.residents.map(p=>[p.key,p]))
    for(const p of main.residents){
      const q=before.get(p.key)
      if(!q||q.alive!==p.alive)diff.push([q?.alive?'other':'main',q?.alive?q:p,!q?'仅引光后出生':p.alive?'引光后存活':'等待时存活'])
      before.delete(p.key)
    }
    for(const p of before.values())diff.push(['other',p,'仅等待时出生'])
  }
  $('peopleDiff').innerHTML=diff.map(([k,p,label])=>'<button data-arm="'+k+'" data-id="'+p.id+'">'+p.name+' · '+label+'</button>').join('')
}
function eventText(w,e){
  const name=link(w,e.id),p=w.residents[e.id]
  if(e.type==='births')return name+'出生，双亲是'+p.parents.map(i=>link(w,i)).join('和')+'。'
  if(e.type==='birthday')return name+'满 '+e.age+' 岁，进入'+stage(e.age)+'期。'
  if(e.type==='taught')return link(w,e.teacher)+'把采'+places[e.site]+'的经验传给'+name+'。'
  if(e.type==='used')return name+'听取'+link(w,e.teacher)+'的经验，从'+places[e.prior]+'改去'+places[e.site]+'。'
  return name+(e.type==='aged'?'寿终。':'连续漏餐，离世了。')
}
function book(w){
  const max=Math.max(8,...w.life.years.map(y=>y.count))
  $('annual').innerHTML=[...w.life.years].reverse().map(y=>'<button data-year="'+y.tick+'"><span>'+year(y.tick)+' 年</span><meter min="0" max="'+max+'" value="'+y.count+'"></meter><b>'+y.count+' 人</b><span>生 '+y.births+' · 逝 '+(y.starved+y.aged)+' · 改道 '+y.used+'</span></button>').join('')||'<p>每年冬末记下人口、出生、离世和传授带来的改道。</p>'
  $('events').innerHTML=w.life.events.slice(-30).reverse().map(e=>'<p><small>'+time(e.tick)+'</small>'+eventText(w,e)+'</p>').join('')||'<p>八个人在火塘旁安顿下来。此后的故事由他们自己续写。</p>'
}
function render(ms=0){
  if(!pair)return
  if(!pair[arm])arm='main'
  const w=world()
  const matched=w.residents.find(r=>r.key===key)
  const p=matched??live(w)[0]??w.residents[0]
  key=p.key
  $('date').innerHTML='<b>'+time(w.tick)+'</b>'+w.water.date+' 日'+(w.end?' · 已终结':w.water.flood?' · 涨水':'')
  $('clock').textContent=w.tick+' 步'
  $('present').hidden=!preview
  for(const el of document.querySelectorAll('.transport button'))el.disabled=preview||finished(pair)
  $('lesson').disabled=preview||w.end
  const expanded=$('history')?.open&&$('history').dataset.person===key
  profile(w,p);timelines();book(w);chart(w,p.id,site,ms)
  $('seek').disabled=preview||Boolean(w.life.closed)||busy
  $('demography').innerHTML=population(w,arm,pair.other!==null,time,link)
  if($('history')){
    $('history').dataset.person=key
    $('history').open=!!expanded
  }
  if(!matched)$('compare').textContent='这条时间线中尚无该居民，已切换到'+p.name+'。'+$('compare').textContent
}
function run(){if(playing&&!busy)send('step',+$('speed').value)}
worker.onmessage=({data})=>{
  busy=false
  $('present').disabled=false;$('first').disabled=false
  if(data.error){stop();render();note(data.error);return}
  const old=pair
  pair=data.pair
  preview=data.preview
  $('seed').value=pair.main.map.seed
  if(data.focus)key=data.focus
  if(finished(pair)||preview)stop()
  render(playing&&+$('speed').value<=2&&old?125:0)
  note(preview?'正在回看历史，当前世界已暂停。':data.notice||(finished(pair)?'所有时间线都已结束。可以回到引光前或新建岛屿。':
    '第 '+year(pair.tick)+' 年 · '+(world().winter.built?'粮棚已建成':'粮棚尚未落成')+' · '+(playing?'运行中':'已暂停')))
  if(playing)timer=setTimeout(run,125)
}
worker.onerror=()=>{stop();busy=false;note('模拟未能启动，请通过 game/run.command 打开。')}
$('play').onclick=()=>{
  if(!pair)return
  if(playing){stop();note('已暂停。')}
  else if(!busy){playing=true;$('play').textContent='Ⅱ 暂停';run()}
}
document.onvisibilitychange=()=>{if(document.hidden)stop()}
for(const b of document.querySelectorAll('[data-step]'))b.onclick=()=>{stop();send('step',+b.dataset.step)}
$('seek').onclick=()=>{stop();send('seek',arm)}
$('lesson').onclick=()=>{stop();send('lesson',arm)}
$('light').onclick=()=>{stop();send('light',{id:world().residents.find(p=>p.key===key).id,site,tick:pair.tick})}
$('rewind').onclick=()=>{stop();arm='main';send('rewind')}
$('site').onchange=()=>{site=+$('site').value;render()}
for(const k of ['main','other'])$(k).onclick=()=>{stop();arm=k;render()}
$('first').onclick=()=>{stop();key=pair.first.key;send('preview',pair.first.tick)}
$('present').onclick=()=>send('preview',null)
document.querySelector('main').addEventListener('click',e=>{
  const b=e.target.closest('button')
  if(!b||busy)return
  if(b.dataset.id){if(b.dataset.arm)arm=b.dataset.arm;choose(+b.dataset.id)}
  if(b.dataset.year){stop();send('preview',+b.dataset.year)}
})
function open(type,value){
  if(busy)return
  stop();arm='main';key='f0';site=0;send(type,value)
}
$('new').onsubmit=e=>{e.preventDefault();open('new',+$('seed').value)}
function serialize(){
  if(!pair||preview||busy)throw Error('请先返回现在并等待演算完成。')
  return JSON.stringify(recipe(pair))
}
$('save').onclick=()=>{
  try{localStorage.setItem(VERSION,serialize());note('已保存当前两条时间线到本机。')}
  catch(e){note(e.message)}
}
$('load').onclick=()=>{
  try{
    const s=localStorage.getItem(VERSION)
    if(!s)throw Error('本机还没有 G4 存档。')
    open('load',JSON.parse(s))
  }catch(e){note(e.message)}
}
$('export').onclick=()=>{
  try{
    const url=URL.createObjectURL(new Blob([serialize()],{type:'application/json'}))
    const a=document.createElement('a')
    a.href=url;a.download='g4-'+pair.main.map.seed+'-'+pair.tick+'.json';a.click()
    setTimeout(()=>URL.revokeObjectURL(url),1000)
  }catch(e){note(e.message)}
}
$('import').onclick=()=>$('file').click()
$('file').onchange=async e=>{
  try{open('load',JSON.parse(await e.target.files[0].text()))}
  catch{note('存档读取失败。')}
  e.target.value=''
}
const initial=new URLSearchParams(location.search).get('seed')
open('new',initial===null?14:Number(initial))
