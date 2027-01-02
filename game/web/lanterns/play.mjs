import {terrain} from './shores.mjs'
import {grove} from './camp.mjs'
import {learningRoom} from './learning.mjs'
import {villageBook,profile,report} from './village.mjs'
import {watch,habit,label,where} from './memories.mjs'
import {situation,supply,resultOf,returnToSpring} from './decisions.mjs'
import {ambience,controls} from './sound.mjs'
import {depart,arrive,advanceTime,advanceScene,checkpoint,restoreSession} from './day.mjs'
import {openIsland,turn,seasonEnd,clock,ready,review,finished,resume,intention,lives,
  undo,restartSeason,duties,preview,contrast,starter,version} from '../../core/lanterns.mjs'
import {names as founders,places} from '../../core/residents.mjs'
import {islandStory,personalStory} from './yearbook.mjs'
import {icon} from './icons.mjs'
import {makeMap} from './map.mjs'
import {portrait,appearance} from './travellers.mjs'

const $=id=>document.getElementById(id)
const updateSound=ambience($('sound'))
let storage,slotKey,names=founders
const archiveKey=village=>(village==='isles'?'lanterns-isles-1':village?'lanterns-village-1':version)+'.auto'
const modeKey='lanterns-mode'
const seasons=['春','夏','秋','冬']
const speeds=[1,2,4,8,16,32,64]
let minutes=6,trip,previous=0
try{const n=Number(localStorage.getItem('lanterns-day'));if([3,6,10].includes(n))minutes=n}catch{}
$('pace').value=String(minutes)
$('pace').onchange=()=>{
  minutes=Number($('pace').value)
  try{localStorage.setItem('lanterns-day',String(minutes))}catch{}
  paint()
}
const stamp=t=>{const d=clock(t);return '第'+d.year+'年 · '+seasons[d.season]+d.date+'日 '+(d.slot?'午后':'清晨')}
const sign=n=>n>0?'+'+n:String(n)
const pct=x=>Math.round(x*100)+'%'
const select=(id,value)=>$(id).setAttribute('aria-pressed',value)
const autoSeed=new URLSearchParams(location.search).get('seed')
let g,id=0,site=0,camera='home',playing=false,speed=1,alertText='',timerNote
for(const [key,glyph] of Object.entries({book:'book',quiet:'hide',reveal:'reveal',more:'menu',home:'home',follow:'follow',wide:'wide',step:'step',skip:'skip',compare:'compare',undo:'undo',star:'prompt',arrow:'chevron',dismiss:'cross',guide:'guide',rain:'rain',store:'store'})){
  const el=$(key)
  el.insertAdjacentHTML('afterbegin',icon(glyph))
  if(el.hasAttribute('aria-label'))el.title=el.getAttribute('aria-label')
}
const cue=controls($('clicks'),icon)
updateSound.frame.onGather=got=>cue(got?'place':'back')
let currentIssue,replyTimer
function feedback(text,sound,ms=3600){
  const el=$('answer')
  clearTimeout(replyTimer)
  el.hidden=!text
  if(!text)return
  el.textContent=text
  if(sound)cue(sound)
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
    el.animate([{opacity:.1,translate:'0 7px'},{opacity:1,translate:'0 0'}],{duration:210})
  replyTimer=setTimeout(()=>{el.hidden=true},ms)
}
document.addEventListener('click',e=>{
  const b=e.target.closest('button,summary')
  if(!b||b.disabled)return
  if(b.id!=='clicks'&&!b.dataset.choice)
    cue(b.closest('#roster')?'person':b.id==='close'||b.id==='dismiss'?'back':'tap')
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
    b.animate([{filter:'brightness(1.45)'},{filter:'brightness(1)'}],{duration:220})
},true)
function issueCard(){
  currentIssue=trip?null:situation(g)
  const card=$('issue'),s=currentIssue
  card.hidden=!s
  if(!s)return
  const person=g.main.sim.w.residents[s.id]
  const where=places[s.site]+'林'
  const topic=s.ids.length>1?s.ids.length+' 人同去'+where:names[s.id]+'要去'+where
  card.innerHTML=portrait(appearance(person))+'<span><b>'+topic+'</b><small>出发时 '+s.stock[s.site]+' 份 · '+(s.options.length?'做决定':'看一趟')+'</small></span>'+icon('chevron')
}
$('issue').onclick=()=>{
  if(!currentIssue||trip)return
  const s=currentIssue,w=g.main.sim.w,here=places[s.site]+'林'
  const faces=s.ids.map(i=>'<span>'+portrait(appearance(w.residents[i]))+names[i]+'</span>').join('')
  modal(here+' · '+s.stock[s.site]+' 份果子',
    '<div class="faces"><canvas id="scene" width="256" height="68" aria-hidden="true"></canvas>'+faces+'</div><p>每人最多采两份，先到先采。'+(s.stock[s.site]<s.ids.length*2?'有人可能采不满。':'')+'</p>'+
    '<section id="options"></section><small>只看这一餐，约 9 秒后停下。'+(s.options.length?'干预消耗本季微光，回营可对照。':ready(g)?'也可以从微光菜单另作安排。':'本季微光已用完。')+'</small>')
  const tile=w.map.fruit[s.site],side=w.map.side??64,cal=clock(g.t)
  const ctx=$('scene').getContext('2d')
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(terrain(w.map,cal.season,cal.flood),195-(tile%side*16+8),55-(Math.floor(tile/side)*16+8))
  grove(ctx,s.site,195,55,1,cal.season===3,s.stock[s.site])
  for(const a of [...s.options,null]){
    const b=document.createElement('button')
    const kind=a?.kind??'wait'
    b.dataset.choice=kind
    const [title,detail]=kind==='guide'?['提醒'+names[s.id]+'去'+places[a.site]+'林',s.stock[a.site]+' 份 · '+s.counts[a.site]+' 人想去 · 可能不听']:
      kind==='rain'?['给'+here+'落雨','出发时 '+s.stock[s.site]+' → '+(s.stock[s.site]+a.gain)+' 份 · 谁都能采']:
        ['等他们回来','这趟由居民自己决定']
    b.innerHTML=icon(a?kind:'step')+'<span><b>'+title+'</b><small>'+detail+'</small></span><em>'+(a?'✦ 1':ready(g)?'保留微光':'观望')+'</em>'
    b.onclick=()=>{
      $('dialog').close()
      id=s.id;camera='follow';map.resetCamera()
      begin(a,true)
    }
    $('options').append(b)
  }
}
function firstReply(){
  const a=trip.action
  if(!a)return names[id]+' · 看这一趟，回营即停'
  if(a.kind==='rain')return places[a.site]+'林 · 落雨后出发时有 '+supply(g,a)[a.site]+' 份'
  const e=trip.row.main.residents[a.id]
  if(a.kind==='store')return names[a.id]+(e.paid?'存了 1 份粮':e.requested?'没等到空仓位':'决定自己留下')
  if(a.kind==='direct')return names[a.id]+' · '+dutyName(a)
  const said=e.site!==a.site?'有自己的打算，去':trip.row.other.residents[a.id].site===a.site?'原本就想去':'听了提醒，改去'
  return names[a.id]+said+where(e)+(e.site!=null?'林':'')
}
function pace(value){
  if(trip)trip.quick=false
  speed=value;$('speed').textContent=speed+'×';paint()
  feedback(speed+'× · 一天 '+(minutes*60/speed).toFixed(1)+' 秒',null,1700)
}
function panels(which){
  document.querySelector('main').classList.toggle('choosing',which==='power')
  for(const [panel,button] of [['tools','more'],['power','light']]){
    $(panel).hidden=panel!==which
    $(button).setAttribute('aria-expanded',which===panel)
  }
}
let replayTimer
function slowReplay(){
  // The modal has already paused the simulation. Only play the resolved log.
  quiet(true)
  const ms=10400
  map(g,id,undefined,'follow',ms,false,true)
  const tag=document.createElement('span')
  tag.textContent='慢看 · '+names[id]
  $('reveal').append(tag)
  $('reveal').title='结束慢看'
  $('reveal').setAttribute('aria-label','结束慢看')
  replayTimer=setTimeout(()=>quiet(false),ms)
}
function quiet(on){
  if(!on&&replayTimer!==undefined){
    clearTimeout(replayTimer);replayTimer=undefined
    $('reveal').querySelector('span').remove()
    $('reveal').title='显示界面'
    $('reveal').setAttribute('aria-label','显示界面')
    paint(0)
  }
  document.querySelector('main').classList.toggle('quiet',on)
  $('reveal').hidden=!on
  if(on){panels();paint()}
}
function togglePanel(which){
  pause()
  if(which==='power'&&trip)return stopForChoice()
  if(which==='power'&&$('power').hidden){site=intention(g,id)?.site??site;camera='home'}
  panels($(which).hidden?which:null)
  paint(0)
}
$('date').onclick=$('more').onclick=()=>togglePanel('tools')
$('light').onclick=()=>togglePanel('power')
$('dismiss').onclick=()=>{panels();$('light').focus();paint(0)}
$('quiet').onclick=()=>{quiet(true);$('reveal').focus()}
$('reveal').onclick=()=>{quiet(false);$('quiet').focus()}
$('stock').onclick=()=>modal('营地 · '+lives(g.main)+' 盏灯',
  '<p>随身粮 '+$('carried').textContent+' 份 · 公仓 '+$('basket').textContent+' / '+g.main.sim.w.winter.capacity+' 份</p>'+
  '<p>头像下每格一份粮。连续四餐没吃会离世。</p>'+
  g.main.sim.w.residents.map(p=>'<div class="entry line"><b>'+names[p.id]+'</b><span>'+(!p.alive?'已离世':p.miss?'连续缺 '+p.miss+' 餐':p.bag+' / 4 份')+'</span></div>').join(''),[['返回']])
const map=makeMap($('map'),hit=>{
  if(!$('reveal').hidden){quiet(false);return}
  panels()
  if(!hit){cue();paint();return}
  cue(hit.site!=null?'place':'person')
  pause()
  if(hit.id!==undefined){id=hit.id;camera='follow';map.resetCamera();map.signal(id,names[id]);feedback(names[id]+' · '+(trip?'这趟去':'打算去')+where(trip?.row.main.residents[id]??intention(g,id)))}
  if(hit.site!==undefined){site=hit.site;if(trip)return stopForChoice(site);camera='home';panels('power')}
  paint(0)
},updateSound.frame)
function notice(text){
  alertText=text;clearTimeout(timerNote)
  $('message').textContent=text
  timerNote=setTimeout(()=>{alertText='';$('message').textContent=message()},3600)
}
function persist(){
  try{localStorage.setItem(storage,checkpoint(g,trip,id));$('saved').textContent='已自动保存'}
  catch{$('saved').textContent='本机无法保存';notice('请在存档菜单导出这一局。')}
}
function modal(title,html,buttons=[]){
  pause()
  quiet(false)
  if(!$('tools').hidden)panels()
  $('heading').textContent=title
  $('content').innerHTML=html
  $('buttons').replaceChildren()
  for(const [label,fn,style] of buttons){
    const b=document.createElement('button')
    b.textContent=label;b.className=style??''
    b.onclick=()=>{if(fn?.()!==false)$('dialog').close()}
    $('buttons').append(b)
  }
  if(!$('dialog').open)$('dialog').showModal()
  $('dialog').scrollTop=0
}
$('close').onclick=()=>$('dialog').close()
function pause(){
  const wasPlaying=playing
  playing=false
  if(trip)trip.running=false
  if(wasPlaying&&g){persist();paint()}
  else playLabel()
}
function reset(state,save=true){
  if(g)pause()
  feedback()
  const pending=state.pending;delete state.pending
  trip=pending?.trip;g=state;storage=archiveKey(g.village);slotKey=storage.replace('.auto','.manual')
  try{localStorage.setItem(modeKey,g.village==='isles'?'isles':g.village?'village':'classic')}catch{}
  panels();quiet(false);id=Math.max(0,g.main.sim.w.residents.findIndex(p=>p.alive))
  if(pending)id=pending.id
  site=0;camera=g.village==='isles'&&!g.t&&!trip?'wide':'home';alertText='';map.resetCamera();clearTimeout(timerNote)
  if(save)persist()
  paint(0)
}
function playLabel(){
  $('play').textContent=finished(g)?'看灯':playing?'Ⅱ 暂停':trip||g.t?'▶ 继续':'▶ 启程'
  $('play').title=finished(g)?'查看结局':playing?'暂停':g.t?'继续':'开始这一年'
}
function message(){
  if(trip)return trip.action&&trip.phase<.09?(trip.action.kind==='direct'?'这趟由你安排':'微光已送出'):''
  if(g.review)return ''
  const row=g.log.at(-1)
  const lost=names.filter((_,i)=>row?.main.residents[i]?.alive===false)
  const risks=g.main.sim.w.residents.filter(p=>p.alive&&p.miss>=2)
  if(lost.length||risks.length){
    const urgent=risks.map(p=>names[p.id]+'缺'+p.miss+'餐')
    return [lost.length?lost.join('、')+'的灯熄灭了':'',urgent.length?urgent.join('、')+' · 连缺4餐会离世':''].filter(Boolean).join('　')
  }
  if(row?.light)return outcome(row)
  if(g.village){
    const event=row?.main.news.find(e=>['birth','house','move','crop'].includes(e.type))??row?.main.news[0]
    if(event)return report(g.main.sim.w,event)
    if(!row)return g.village==='isles'?'远岛 · 拖动看四岛，点人跟随':'长居 · 看第一座新屋在哪里亮灯'
  }
  const d=clock(g.t)
  if(!g.t)return '一起过冬，守住八盏灯'
  if(d.warning)return '明天涨水 · 浅滩将封闭'
  if(g.t%12===0)return d.season===3?'初雪 · 每天最多长 4 份果':seasons[d.season]+'季 · 微光已恢复'
  return ''
}
function outcome(r){
  const a=r.light,e=r.main.residents[a.id]
  if(a.kind==='direct'){
    const did=e.give!=null?'分给'+names[e.give]+'一份粮':e.task==='stay'?'留在营地':e.site!=null?'去'+places[e.site]+'林，采到 '+e.got+' 份':where(e)+(e.done?'完成':'未完成')
    return '你安排'+names[a.id]+did+'。'
  }
  if(a.kind==='rain'){
    const n=r.main.residents.reduce((n,v)=>n+(v?.site===a.site?v.got:0),0)
    return places[a.site]+'多长了 '+a.added+' 份，这趟共有 '+n+' 份被采走。'
  }
  const other=r.other?.residents[a.id]
  if(a.kind==='store')return names[a.id]+(e.paid?other?.paid?'原本也会存一份。':'改为存入一份。':e.requested?'想存，但仓位被占了。':'这次选择留在身上。')
  if(e.site==null)return names[a.id]+'还是决定'+where(e)+'。'
  return names[a.id]+(e.site===a.site?other?.site===a.site?'原本也会去':'改道去了':'仍选择了')+places[e.site]+'，采到 '+e.got+' 份。'
}
function change(c){
  const subject=names[c.id]
  switch(c.type){
    case 'partner':return subject+'的同行者不同。'
    case 'work':return subject+'在两个世界做了不同的事。'
    case 'gift':return subject+'的分粮选择发生变化。'
    case 'life':return subject+(c.better?'的灯仍亮着，若当时等待，这一刻就会熄灭。':'的灯熄灭了，等待的那座岛上还亮着。')
    case 'meal':return subject+(c.better?'用光后吃上了原本错过的一餐。':'等着反而能吃上这一餐。')
    case 'route':return subject+'从'+places[c.from]+'改去'+places[c.to]+'。'
    case 'store':return subject+(c.did?'多存了一份。':'少存了一份。')
    case 'fruit':return subject+(c.delta>0?'多':'少')+'采到 '+Math.abs(c.delta)+' 份。'
  }
}
function pairText(diff){
  const example=diff.example
  if(!example)return g.village?'可配对居民的行程暂未发现差异。':'两边尚无选路、存粮、收获、进食或存活差异。'
  return stamp(example.t)+'，'+change(example)
}
function line(r){
  if(r.light)return outcome(r)
  const lost=[],hungry=[]
  let gathered=0,stored=0
  r.main.residents.forEach((e,i)=>{
    if(!e)return
    gathered+=e.got;stored+=Number(e.paid)
    if(!e.alive)lost.push(names[i])
    else if(e.miss)hungry.push(names[i])
  })
  if(lost.length)return lost.join('、')+'因连续四餐缺粮离世。'
  if(hungry.length)return hungry.join('、')+'没吃上饭。'
  return '采回 '+gathered+' 份，存入 '+stored+' 份。大家都吃上了饭。'
}
function paint(animation){
  const displayed=g.review&&g.t?g.t-1:g.t
  const w=g.main.sim.w,p=w.residents[id],d=clock(displayed)
  names=w.residents.map(p=>p.name)
  $('settle').textContent=g.village===true?'返回经典八人局':'长居 · 新的生活'
  $('archipelago').textContent=g.village==='isles'?'返回经典八人局':'远岛 · 四岛相连'
  $('light').lastChild.textContent=trip&&(trip.action||trip.phase>=.07)?'下趟':'微光'
  $('light').setAttribute('aria-label',trip?'下一趟的安排':'微光')
  $('step').title=trip?'结束当前行程':'走一餐'
  $('step').setAttribute('aria-label',$('step').title)
  $('step').lastChild.textContent=trip?'回营':'一餐'
  $('speed').textContent=trip?.quick?'9 秒':speed+'×'
  $('backTime').hidden=!priorJump()
  $('spring').hidden=!g.t
  $('speed').title=trip?.quick?'这趟 9 秒 · 点按恢复原速':'每个游戏日 '+(minutes*60/speed).toFixed(1)+' 秒 · 点按调速'
  $('speed').setAttribute('aria-pressed',!!trip?.quick||speed>1)
  $('timeline').firstElementChild.style.width=((trip?.phase??0)*100)+'%'
  document.querySelector('main').classList.toggle('travelling',playing&&!!trip)
  $('villageBook').hidden=!g.village
  $('roster').classList.toggle('extended',w.residents.length>8)
  const plan=intention(g,id)
  $('sun').innerHTML=icon(d.slot?'dusk':'dawn')
  $('day').textContent=stamp(displayed)
  updateDial()
  $('weather').textContent=g.review?'灯下年记':d.flood?'涨水 · 浅滩已封闭':d.season===3?'雪季 · 每天最多长 4 份果':d.warning?'明天涨水，浅滩将封闭':'距初雪还有 '+(18-Math.floor(g.t%48/2))+' 天'
  $('number').textContent=(g.village==='isles'?'远岛 ':'岛屿 ')+g.seed+(g.prior?' · 试验 '+g.prior.round:'')
  $('goal').textContent=d.year===1?'让八个人一起迎来第二个春天。':'第 '+d.year+' 年，守护还亮着的灯。'
  if(g.village)$('goal').textContent='长居 · '+w.village.houses.filter(h=>h.work===4).length+' 座新屋 · '+w.village.births+' 位新生'
  if(!g.village&&g.t>=48&&g.log[47].main.alive===8)$('goal').textContent='八盏灯已点亮 · 营地挂上了庆春灯笼。'
  for(const [key,text,n] of [['alive','在世',lives(g.main)],['carried','随身粮',w.residents.reduce((n,r)=>n+(r.alive?r.bag:0),0)],['basket','公仓',w.basket]]){
    $(key).innerHTML=icon(key)+n
    $(key).title=text+' '+n
  }
  $('stock').setAttribute('aria-label',['alive','carried','basket'].map(key=>$(key).title).join('，'))
  $('roster').innerHTML=w.residents.map((r,i)=>{
    if(g.village&&!r.alive&&i!==id)return ''
    const title=names[i]+' · '+(!r.alive?'已离世':r.miss?'缺 '+r.miss+' 餐':r.bag+' 份粮')
    const food=[0,1,2,3].map(n=>'<span class="'+(r.alive&&r.bag>n?'full':'')+'"></span>').join('')
    return '<button data-id="'+i+'" aria-label="'+title+'" title="'+title+'" aria-pressed="'+(id===i)+'" class="'+(!r.alive?'gone':r.miss?'risk':'')+'">'+portrait(appearance(r))+'<i>'+food+'</i></button>'
  }).join('')
  $('who').textContent=names[id]
  const last=trip?.row.main.residents[id]
  $('thought').textContent=trip&&last?(trip.action?.kind==='direct'&&trip.action.id===id?'你安排 · ':'这趟 → ')+where(last):!p.alive?'已离世':g.review?'这一年':(p.miss?'缺 '+p.miss+' 餐　':'')+'下一趟 → '+where(plan)+(plan.site!=null?'林':'')
  $('detail').title=names[id]+'的行路记'
  $('duty').hidden=!g.village
  $('duty').disabled=!ready(g)||!duties(g,id).length
  $('spark').textContent=names[id]+' · 微光'
  $('light').classList.toggle('spent',!ready(g)||!!trip?.action)
  $('light').title=trip?'安排下一趟':ready(g)?'本季微光可用':'查看果林和微光'
  $('charge').textContent=finished(g)?'已结算':trip?.action?'本趟已用':ready(g)?'✦ 1 / 1':'已用完'
  const traffic=places.map(()=>0)
  for(const r of w.residents)if(r.alive&&!g.review){
    const goal=intention(g,r.id).site
    if(goal!=null)traffic[goal]++
  }
  const fruitNow=supply(g)
  $('site').innerHTML=places.map((place,i)=>'<option value="'+i+'">'+place+'林 · 出发时 '+fruitNow[i]+' 份 · '+traffic[i]+' 人想去'+(plan?.site===i?' ★':'')+'</option>').join('')
  $('site').value=site
  $('guide').disabled=!ready(g)||!p.alive||!!g.village&&p.age<2
  $('direct').disabled=$('guide').disabled
  $('rain').disabled=!ready(g)||w.stock[site]>=10
  $('store').disabled=$('guide').disabled||!p.bag||w.basket>=w.winter.capacity
  $('hint').textContent=g.review?'这一年已结束':!ready(g)?'换季后恢复微光':!p.alive?'请选在世居民引路或存粮':g.village&&p.age<2?'幼儿暂时留营':!p.bag?'行囊已空，暂不能存粮':w.basket>=w.winter.capacity?'公仓已满':'每季一次 · 确认前可取消'
  $('seasons').innerHTML=seasons.map((_,i)=>{
    const pos=g.review&&g.t%48===0?48:displayed%48
    return '<i class="'+(d.season===i?'current':'')+'"><b style="width:'+Math.min(100,Math.max(0,(pos-i*12)*100/12))+'%"></b></i>'
  }).join('')
  $('date').title=$('day').textContent+' · '+$('weather').textContent
  $('date').setAttribute('aria-label',$('date').title)
  $('step').disabled=$('skip').disabled=finished(g)
  playLabel()
  issueCard()
  $('book').disabled=!g.t
  $('fork').hidden=!g.other&&!trip?.action
  $('compare').disabled=!!trip?.action
  $('compare').title=trip?.action?'回营后查看两边':'看对照'
  $('message').dataset.danger=String(w.residents.some(p=>p.alive&&p.miss>=2)||g.log.at(-1)?.main.residents.some(e=>e&&!e.alive)||false)
  $('message').textContent=alertText||message()
  for(const k of ['home','follow','wide'])select(k,camera===k)
  if(trip){
    map(trip.view,id,undefined,camera,1,false,false,{travel:trip})
    return
  }
  map(g,id,$('power').hidden?plan?.site:site,camera,animation,!$('power').hidden,false,undefined,plan?.target)
}
function finishTrip(){
  const manual=trip.action||trip.single
  arrive(g,trip);trip=null
  if(manual)playing=false
}
function afterTurn(ms){
  panels()
  persist()
  const latest=g.log.at(-1)
  const danger=latest.main.residents.some(e=>e&&(!e.alive||e.miss===2))
  const boundary=g.t%12===0
  const important=latest.main.news?.some(e=>e.type==='birth'||e.type==='house')
  if(finished(g)||danger||boundary||important){playing=false;quiet(false)}
  paint(ms)
  if(!playing&&!finished(g)&&ms!==null){
    const who=latest.light?.id??id
    const item=latest.main.residents[who]
    if(item?.alive)map.signal(who,item.site!=null?(item.got?'+'+item.got+' 份':'扑空'):item.give!=null?'送出 1 份':'回营')
    feedback(resultOf(latest,who,names),item?.miss?'warn':'arrive',latest.light?8500:3800)
    if(latest.light&&!matchMedia('(prefers-reduced-motion: reduce)').matches)$('compare').animate([{background:'#f5cd7099'},{background:'transparent'}],{duration:1300})
  }
  if(finished(g))ending()
}
function begin(act=null,quick=false){
  panels();clearTimeout(timerNote);alertText=''
  if(!trip){
    trip=depart(g,act)
    trip.quick=trip.single=quick
    if(act||quick){
      map.signal(id,act?.kind==='rain'?'落雨':names[id])
      feedback(firstReply(),act?'confirm':'person',quick?3500:5400)
    }
    else feedback()
  }
  playing=true;trip.running=true;previous=performance.now()
  paint();persist()
}
function updateDial(){
  if(!trip)return
  const d=clock(g.t),total=Math.floor((d.slot?12*60:6*60)+trip.phase*(d.slot?600:360))
  const label=stamp(g.t).slice(0,-3)
  const text=label+' '+String(Math.floor(total/60)).padStart(2,'0')+':'+String(total%60).padStart(2,'0')
  if($('day').textContent!==text){
    $('day').textContent=text
    $('sun').innerHTML=icon(total>=18*60?'moon':d.slot?'dusk':'dawn')
  }
}
function animate(now){
  if(playing&&trip){
    const elapsed=Math.max(0,now-previous)
    previous=now
    if(trip.quick?advanceScene(trip,elapsed,id):advanceTime(trip,elapsed,minutes,speed)){
      finishTrip();afterTurn(0)
      if(playing)begin()
    }else{
      updateDial()
      if(!trip.action&&trip.phase>=.07&&!trip.onRoad){trip.onRoad=true;$('light').lastChild.textContent='下趟'}
      $('timeline').firstElementChild.style.width=trip.phase*100+'%'
      if(trip.action&&trip.phase>=.09&&!trip.dismissed){trip.dismissed=true;$('message').textContent=''}
      const moment=Math.floor(trip.phase*minutes*6)
      if(trip.check!==moment){trip.check=moment;persist()}
    }
  }
  requestAnimationFrame(animate)
}
requestAnimationFrame(animate)
function toggle(){
  if(finished(g)){ending();return}
  if(playing){pause();return}
  begin()
}
$('play').onclick=toggle
$('step').onclick=()=>{
  pause();alertText=''
  if(trip){finishTrip();afterTurn(0)}
  else{turn(g);afterTurn(1300)}
}
function jumpTo(yearEnd=false){
  pause()
  const span=yearEnd?48:12,remaining=span-g.t%span
  const label=yearEnd?'年末':'季末'
  const last=stamp(g.t+remaining-1)
  modal('跳到'+label+'？','<p>'+stamp(g.t)+'　→　'+last+'结束</p>'+
    '<div class="summary">将结算 '+remaining+' 餐'+(trip?'，包括途中这一餐':'')+'。居民自行行动，遇到缺粮也不会暂停。</div>'+
    '<p>保留最近一次快进前的进度。手动存档不变。</p>',
    [['取消'],[yearEnd?'等到冬末':'确认跳到季末',()=>{
      const saved=checkpoint(g,trip,id)
      try{localStorage.setItem(storage+'.beforeJump',saved)}
      catch{notice('无法保留进度，已取消快进。');return}
      alertText='';clearTimeout(timerNote)
      const until=g.t+remaining
      if(trip)finishTrip()
      while(!finished(g)&&g.t<until)seasonEnd(g)
      afterTurn(null)
      if(finished(g))return false
      notice('已到'+stamp(g.t)+' · 菜单可撤销快进')
    },'dark']])
}
function priorJump(){
  try{
    const saved=localStorage.getItem(storage+'.beforeJump')
    if(saved&&JSON.parse(saved).seed===g.seed)return saved
  }catch{}
}
function rewindTime(spring){
  const saved=priorJump()
  if(!spring&&!saved)return
  const target=spring?Math.floor(Math.max(0,g.t-1)/48)*48:JSON.parse(saved).t
  modal(spring?'回到年初？':'撤销最近一次快进？','<p>回到'+stamp(target)+(spring?'':'快进前的进度')+'，此后的经历会重来。手动存档不变。</p>',
    [['取消'],['确认回退',()=>{
      try{
        const state=spring?returnToSpring(g):restoreSession(saved)
        reset(state)
        if(!spring){localStorage.removeItem(storage+'.beforeJump');$('backTime').hidden=true}
        notice('已回到'+stamp(g.t))
      }catch{notice('未能恢复进度。')}
    },'dark']])
}
$('skip').onclick=()=>jumpTo()
$('spring').onclick=()=>rewindTime(true)
$('backTime').onclick=()=>rewindTime(false)
$('speed').onclick=()=>pace(trip?.quick?speed:speeds[(speeds.indexOf(speed)+1)%speeds.length])
$('closer').onclick=()=>map.zoom(1.4)
$('farther').onclick=()=>map.zoom(1/1.4)
function stopForChoice(target){
  pause()
  const open=()=>{
    if(finished(g))return false
    site=target??intention(g,id)?.site??site
    camera='home';panels('power');paint(0)
  }
  if(!trip.action&&trip.phase<.07){trip=null;persist();open();return}
  modal('下一趟出发前','<p>这趟已经出发。可以等他们回营，也可以现在结算这餐，再安排下一趟。</p>',
    [['留在这里'],['回营再选',()=>{finishTrip();afterTurn(0);return open()},'dark']])
}
$('roster').onclick=e=>{
  const b=e.target.closest('button')
  if(b){pause();id=+b.dataset.id;map.resetCamera();paint(0);map.signal(id,names[id]);feedback(names[id]+' · '+$('thought').textContent,null,1900);$('roster').querySelector('[aria-pressed=true]').focus({preventScroll:true})}
}
$('site').onchange=()=>{pause();site=+$('site').value;camera='home';paint(0);cue('place')}
for(const mode of ['home','follow','wide'])$(mode).onclick=()=>{panels();camera=mode;map.resetCamera();paint()}
function power(kind,choice){
  pause();paint(0)
  const act=preview(g,choice??{kind,id,site,task:'forage'})
  const title={direct:'替'+names[id]+'选一次 · '+dutyName(act),guide:'给'+names[id]+'引路',rain:'让'+places[site]+'林下一场雨',store:'提醒'+names[id]+'存一份粮'}[kind]
  const going=g.main.sim.w.residents.filter(r=>r.alive&&intention(g,r.id).site===site).map(r=>names[r.id])
  const plan=kind==='store'||act.task&&act.task!=='forage'?'':(going.length?going.join('、')+'打算去这里。':'这趟还没人打算去这里。')
  const text=kind==='direct'?'只安排这一趟。下一趟仍由本人决定。'+(act.task==='forage'?'其他人可能先把果子采完。':act.to!=null?'送出自己的一份粮，留在营地吃饭。':'这餐不去采果，仍要吃饭。行动可能因材料或其他居民先完成而落空。'):kind==='rain'?'现在有 '+g.main.sim.w.stock[site]+' 份果子，立即增加 '+act.added+' 份。没人经过时果子会留下，也会占用明天的生长空间。':
    kind==='guide'?'只让'+names[id]+'在下一趟更愿意去'+places[site]+'。这片林子也可能被别人先采空。最后由'+names[id]+'自己选。':
      '只影响这一次出发。'+names[id]+'可能把随身的一份交给公仓，也可能自己留下。'
  modal(title,'<p>'+plan+text+'</p><p class="summary">消耗本季唯一一粒微光并走一餐。留下同一时刻的等待世界，随时可撤回。</p>',
    [['再等等'],['✦ 用光并出发',()=>{updateSound.touch();if(g.village==='isles')camera='follow';begin(act)},'dark']])
}
function dutyName(act){
  if(act.to!=null)return '送粮给'+names[act.to]
  return act.task==='forage'?places[act.site]+'林':where(act)
}
$('duty').onclick=()=>{
  const options=duties(g,id)
  modal('安排'+names[id]+'的一餐','<p>留营或做一项工作。送粮可选同住且背包未满的人。</p><div id="jobs"></div>',[['返回']])
  for(const act of options){
    const b=document.createElement('button')
    b.textContent=dutyName(act)
    b.onclick=()=>power('direct',act)
    $('jobs').append(b)
  }
}
for(const k of ['guide','direct','rain','store'])$(k).onclick=()=>power(k)
function rewind(){
  if(trip?.action){trip=null;reset(g)}else reset(undo(g))
  notice('已回到这次用光前，可以重新选择。')
}
$('undo').onclick=()=>modal('回到用光前？','<p>退回到'+stamp(trip?.action?g.t:g.commands.at(-1).t)+'。后续经历会重来，本季微光恢复。</p>',[['取消'],['回到那一餐',rewind,'dark']])
$('detail').onclick=()=>{
  pause()
  const plan=intention(g,id)
  const rows=g.log.filter(r=>r.main.residents[id]).reverse()
  const records=places.map((v,i)=>{
    const events=rows.map(r=>r.main.residents[id]).filter(e=>e.site===i)
    return '<tr><td>'+v+'</td><td>'+events.length+'</td><td>'+events.filter(e=>e.got).length+'</td><td>'+(plan?pct(plan.p[i]):'—')+'</td></tr>'
  }).join('')
  const recent=rows.slice(0,6).map(r=>{
    const e=r.main.residents[id]
    return '<div class="entry"><button class="trip" data-trip="'+r.t+'">回看</button>'+stamp(r.t)+' · '+where(e)+(e.site!=null?'，采到 '+e.got+' 份':'')+(e.give!=null?'，分给'+names[e.give]+'一份':'')+(e.from!=null?'，收到'+names[e.from]+'的粮':'')+(e.partner!=null?'，和'+names[e.partner]+'结伴':'')+(e.follow!=null?'，参考了'+names[e.follow]+'上次的收获':'')+(e.paid?'，存入一份':'')+(e.drew?'，取用公粮':'')+(e.miss?'，挨饿':'，吃上饭')+'。</div>'
  }).join('')
  const buttons=[['知道了']]
  if(!trip&&g.log.at(-1)?.main.residents[id])buttons.push(['慢看上一趟',slowReplay,'dark'])
  modal(names[id]+'的行路记','<div class="profile">'+portrait(appearance(g.main.sim.w.residents[id]))+'<b>'+names[id]+' · '+$('thought').textContent+'</b></div>'+profile(g.main.sim.w,g.main.sim.w.residents[id])+'<p class="summary">'+habit(rows.slice().reverse().map(r=>r.main.residents[id]))+'</p><table><tr><th>果林</th><th>去过</th><th>有收获</th><th>本时段估计</th></tr>'+records+'</table><p>最近六趟</p>'+ (recent||'<small>第一趟还未出发。</small>'),buttons)
  for(const b of $('content').querySelectorAll('[data-trip]'))b.onclick=()=>watch(g,+b.dataset.trip,id,false)
}
$('book').onclick=()=>modal('营火手记 · 最近 96 餐',g.log.slice(-96).reverse().map(r=>'<div class="entry"><small>'+stamp(r.t)+'</small><br>'+line(r)+(r.light?'　✦':'')+'</div>').join(''),[['返回岛上']])
function compare(){
  const d=contrast(g),m=g.main.sim.w,o=g.other.sim.w
  const r=g.log[d.cmd.t]
  const cell=b=>b==null?'未出生':b?'在世':'离世'
  const rows=d.people.map(p=>'<tr><td>'+(p.name??names[p.id])+'</td><td>'+cell(p.here)+'</td><td>'+cell(p.there)+'</td><td>'+sign(p.meals)+'</td></tr>').join('')
  const notes=d.changes.filter(c=>['life','meal','route','gift','partner','work'].includes(c.type)).slice(0,8)
  modal('另一条路','<button id="paired" class="dark">两边一起看</button><p>'+stamp(d.cmd.t)+' · '+outcome(r)+'</p><div class="summary">'+pairText(d)+'<br>公仓 '+m.basket+' / 等待 '+o.basket+' 份，吃上饭合计 '+sign(d.fed)+' 人次。</div><table><tr><th>居民</th><th>用光</th><th>等待</th><th>进食差</th></tr>'+rows+'</table><p><small>仅撤掉最近一次微光，同一存档、同一天气。差值为用光减等待。</small></p>'+notes.map(c=>'<div class="entry">'+stamp(c.t)+' · '+change(c)+'</div>').join(''),[['返回'],['回到用光前',rewind,'dark']])
  $('paired').onclick=()=>watch(g,d.cmd.t,d.cmd.id??id,true)
}
$('compare').onclick=compare
function ending(){
  const r=review(g),d=contrast(g)
  const title=r.alive===8?'八盏灯，亮到了春天':!r.alive?'最后一盏灯熄灭了':r.alive+' 盏灯，亮到了春天'
  const people=r.people.map(p=>'<tr><td>'+names[p.id]+'</td><td>'+(p.alive?'在世':'离世')+'</td><td>'+p.gathered+'</td><td>'+p.stored+'</td><td>'+p.missed+'</td></tr>').join('')
  const buttons=[['同岛再试',()=>reset(openIsland(g.seed,g.prior,g.village))],['换岛',()=>{isles();return false}]]
  if(priorJump())buttons.push(['撤销快进',()=>{rewindTime(false);return false}])
  if(g.t)buttons.push(['回到年初',()=>{rewindTime(true);return false}])
  if(g.village||r.alive<8)buttons.push(['重走本季',()=>reset(restartSeason(g))])
  if(d)buttons.push(['看对照',()=>{compare();return false}],['回到用光前',rewind])
  if(r.alive)buttons.push(['进入下一年',()=>{resume(g);persist();paint(0)},'dark'])
  if(g.village){
    modal('第 '+r.year+' 年 · '+(r.alive?'岛上还有 '+r.alive+' 人':'最后一盏灯熄灭了'),villageBook(g,(r.year-1)*48),buttons)
    return
  }
  const lanterns=r.people.map(p=>lamp(p.id,p.alive)).join('')
  const stats='<details class="ledger"><summary>第 '+r.year+' 年账簿</summary><p>用光 '+r.lights+' 次，吃上 '+r.fed+' 餐</p>'+
    '<table><tr><th>居民</th><th>年末</th><th>采回</th><th>存粮</th><th>缺餐</th></tr>'+people+'</table>'+
    (d?'<p>从'+stamp(d.cmd.t)+'起，与当时选择等待相比，存活 '+sign(d.alive)+' 人，吃饭 '+sign(d.fed)+' 人次。</p>':'')+'</details>'
  modal(title,'<div class="lanterns" role="group" aria-label="点一盏灯，看一位居民的经历">'+lanterns+'</div>'+
    '<div class="line lamp-help"><small>点灯回看</small><button id="allLamps">全岛手记</button></div>'+
    '<section id="story" aria-live="polite" hidden></section>'+stats,buttons)
  const lights=[...document.querySelectorAll('.lanterns button')]
  function readLamp(person){
    $('story').hidden=false
    const story=person===undefined?islandStory(g):personalStory(g,person)
    lights.forEach((b,i)=>b.setAttribute('aria-pressed',person===i))
    $('allLamps').setAttribute('aria-pressed',person===undefined)
    $('story').innerHTML='<h3>'+story.caption+'</h3>'+story.notes.map(n=>'<div><small>'+n.date+'</small><span>'+n.text+'</span></div>').join('')
  }
  lights.forEach((b,i)=>b.onclick=()=>readLamp(i))
  $('allLamps').onclick=()=>{
    if($('allLamps').getAttribute('aria-pressed')==='true'){
      $('story').hidden=true
      $('allLamps').setAttribute('aria-pressed',false)
    }else readLamp()
  }
}
function lamp(i,alive){
  const drop=[3,8,11,13,13,11,8,3][i]
  const shade=alive?'<path fill="#ed853f" d="M8 2h16v3h3v18h-3v3H8v-3H5V5h3z"/>'+
    '<path fill="#ffca5b" d="M9 4h14v20H9zM6 8h20v12H6z"/><path fill="#fff6b1" d="M14 5h4v18h-4zM11 9h10v10H11z"/>':
    '<path fill="#233e46" stroke="#9bb2b0" stroke-width="2" d="M9 3h14v3h3v16h-3v3H9v-3H6V6h3z"/><path stroke="#a0b7b2" stroke-width="2" d="M12 14h8"/>'
  return '<button class="'+(alive?'lit':'out')+'" aria-label="'+names[i]+(alive?'，灯亮着':'，灯已熄灭')+'" aria-controls="story">'+
    '<svg aria-hidden="true" viewBox="0 0 32 52" shape-rendering="crispEdges"><path stroke="#b7a475" d="M16 0v'+(drop+3)+'"/>'+
    '<g transform="translate(0 '+drop+')">'+shade+'<path fill="'+(alive?'#b76137':'#8ca6a1')+'" d="M10 0h12v4H10zM10 24h12v3H10zM15 27h2v4h-2zM14 31h4v4h-4z"/></g></svg>'+
    names[i]+'</button>'
}
function isles(){
  modal('启程去另一座岛','<p>当前岛屿 '+g.seed+'。开新局会替换自动存档，手动存档不会改变。</p><label>岛号<input id="seed" inputmode="numeric" maxlength="10" value="'+g.seed+'"></label><div class="line"><button id="easy">2606 · 初冬</button><button id="hard">2614 · 寒潮</button><button id="random">随机岛屿</button></div><p id="invalid" class="warning"></p>',[['取消'],['开始新局',()=>{
    const value=$('seed').value
    if(!/^\d+$/.test(value)||Number(value)>4294967295){$('invalid').textContent='请填入 0 至 4294967295 之间的整数。';return false}
    reset(openIsland(Number(value),undefined,g.village))
    if(location.protocol!=='file:')history.replaceState(null,'',location.pathname)
  },'dark']])
  $('easy').onclick=()=>$('seed').value=starter
  $('hard').onclick=()=>$('seed').value=2614
  $('random').onclick=()=>$('seed').value=1+Math.floor(Math.random()*999999)
}
$('isles').onclick=isles
$('school').onclick=()=>learningRoom(g,modal,reset)
$('villageBook').onclick=()=>{
  const buttons=[['返回']]
  if(!finished(g))buttons.push(['走到年末',()=>{jumpTo(true);return false}])
  modal('聚落足迹',villageBook(g),buttons)
}
$('settle').onclick=()=>switchMode(g.village!==true)
$('archipelago').onclick=()=>switchMode(g.village==='isles'?false:'isles')
function switchMode(village){
  let other
  try{const saved=localStorage.getItem(archiveKey(village));if(saved)other=restoreSession(saved)}catch{notice('另一份自动档读取失败，保留当前进度。');return}
  modal(village==='isles'?'四座岛，四条栈桥':village?'从一处营火出发':'回到八盏灯',
    (village==='isles'?'<p>远岛有独立存档。滚轮缩放、拖动画面。点全岛看栈桥，点人跟随。东、南两岛可盖屋，东南岛有田地和朱樱林。</p>':'')+'<p>各玩法分别自动保存。'+(other?'将继续 '+other.seed+' 岛的进度。':'将从 '+g.seed+' 岛第一天开始。')+'</p>'+
    (village?'<p>居民会分粮、记住同伴，自己决定取木建屋、播种或迁居。种下一份粮，下一季才收成。两份木料能推进一段屋架，四段完工。</p><p>住在一起的成年人有机会养育孩子。孩子两岁起出门，跟随上一代的经验学习。点菜单里的「聚落足迹」看谁搬了家。</p>':''),
    [['取消'],[other?'继续这座岛':'启程',()=>{reset(other??openIsland(g.seed,undefined,village));if(g.review){ending();return false}},'dark']])
}
$('help').onclick=()=>modal('让八个人一起过冬','<p>每年四季，每季六天，每天出发两次。每趟可以采两份，背包最多四份。吃饭先用随身粮，没有再去公仓。连续四餐缺粮就会离世。</p><p>春夏秋积攒余粮。冬天每天最多长四份，八个人每天要吃十六份。注意有谁已经饿了两餐。</p><p>每季只有一粒微光。点头像，再点微光或果林，选择提醒、替选一次、落雨或劝存粮。长居和远岛还可安排限一次的营地事务。头像下每格是一份粮。居民可以忽略提醒。果林最多十份，金线标出打算走的路线，打开微光时预览目标路线。</p><p>可以一直等。换季和有人连续挨饿时会暂停。菜单里可跳到季末，确认前显示餐数，之后可撤销。点左上角的居民小卡，可用九秒看一趟。用光后，微光旁的双箭头能看对照，弯箭头可退回。</p><small>空格开始或暂停，右方向键走一餐。默认一天六分钟，可在菜单调整。点倍速可加速至 64×，数字键 1 至 7 直接选档。暂停保留位置，右方向键可结算当前一餐。点击下趟可在回营后安排。拖动画面，滚轮缩放。</small>',[['回到小岛',null,'dark']])
$('menu').onclick=()=>{
  let save
  try{save=localStorage.getItem(slotKey)}catch{}
  const buttons=[['手动保存',()=>{try{localStorage.setItem(slotKey,checkpoint(g,trip,id));notice('已保存到手动存档。')}catch{notice('无法保存，请导出文件。')}}],
    ['导出',()=>{const url=URL.createObjectURL(new Blob([checkpoint(g,trip,id)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='八盏灯-'+g.seed+'-'+g.t+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}],
    ['导入',()=>$('file').click()]]
  if(save)buttons.push(['读手动档',()=>{try{reset(restoreSession(save))}catch{notice('读档失败，保留当前进度。')}},'dark'])
  modal('留下这座岛',(g.prior?'<p>试验策略 · 第 '+g.prior.round+' 轮。换岛恢复原版。</p>':'')+'<p>途中也会自动保存，重新打开时保持暂停。手动存档单独保留一份，重新保存会覆盖。换浏览器或换设备前可以导出文件。</p><small>保存岛号、餐次与用光记录。读档将重新推演同一段经历，恢复两条线和个人记忆。</small>',buttons)
}
$('file').onchange=async e=>{
  const file=e.target.files[0];if(!file)return
  e.target.value=''
  try{
    if(file.size>1000000)throw Error()
    const state=restoreSession(await file.text())
    reset(state);notice('已恢复岛屿 '+g.seed+'。')
  }catch{notice('无法读取这个存档，当前进度没有改变。')}
}
document.addEventListener('keydown',e=>{
  if(document.querySelector('.cinema[open]'))return
  if(e.code==='Escape'&&!$('dialog').open){
    if(!$('reveal').hidden)quiet(false)
    else if(!$('tools').hidden||!$('power').hidden){panels();paint()}
    return
  }
  if(replayTimer!==undefined&&['ArrowRight','Space'].includes(e.code)){
    e.preventDefault();quiet(false);return
  }
  if($('dialog').open||e.repeat||['SELECT','INPUT'].includes(e.target.tagName))return
  if(e.code==='Space'&&(e.target.tagName!=='BUTTON'||e.target.id==='play')){e.preventDefault();toggle()}
  if(/^Digit[1-7]$/.test(e.code)){
    pace(speeds[Number(e.code.at(-1))-1]);cue()
  }
  if(e.code==='ArrowRight'){e.preventDefault();$('step').click()}
})
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();if(replayTimer!==undefined)quiet(false);paint(0)}})
let initial,villageMode=false
try{
  const query=new URLSearchParams(location.search),last=autoSeed===null?localStorage.getItem(modeKey):null
  villageMode=query.has('isles')?'isles':query.has('village')?true:query.has('classic')?false:last==='isles'?'isles':last==='village'
  storage=archiveKey(villageMode)
  if(autoSeed!==null&&/^\d+$/.test(autoSeed)){
    initial=openIsland(Number(autoSeed),undefined,villageMode)
    if(location.protocol!=='file:')history.replaceState(null,'',location.pathname)
  }
  else if(localStorage.getItem(storage))initial=restoreSession(localStorage.getItem(storage))
}catch{alertText='无法恢复历史记录。'}
reset(initial??openIsland(starter,undefined,villageMode),autoSeed!==null&&!!initial)
if(g.review)ending()
