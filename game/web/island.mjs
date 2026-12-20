import {names,places,found,DAY} from '../core/residents.mjs'
import {available,compare,recipe} from '../core/parallel.mjs'
import {session} from './session.mjs'
import {makeChart,coats,thought} from './colony.mjs'
import {VERSION} from '../core/winter.mjs'
import {attachWinter,winterPanel,comparisonRows} from './winter-panel.mjs'

const $=id=>document.getElementById(id)
const winter=document.body.classList.contains('winter')
const KEY=winter?VERSION:'island-g2-v1'
let pair,worker,local,timer,toast,preview=false,busy=false,playing=false,speed=1
let focus=0,other=false,site=-1,ask=false,prior
const chart=makeChart(document.querySelector('canvas'),selectPerson,selectFruit)
if(winter)attachWinter((type,target)=>{
  if(type==='until')manual('run',Math.max(0,target-pair.main.tick))
  else manual(type,other?'other':'main')
})
const selected=()=>other?pair.other:pair.main
const current=()=>selected().residents[focus]
function notify(message){
  $('notice').textContent=message;$('notice').hidden=false
  clearTimeout(toast)
  toast=setTimeout(()=>$('notice').hidden=true,3000)
}
function pause(){
  clearTimeout(timer);playing=false;$('play').textContent='▶ 开始'
}
function fallback(){
  worker?.terminate();worker=null;local=session()
  if(pair)local({type:'restore',data:recipe(pair)})
}
try{
  worker=new Worker(new URL('./residents-worker.mjs',import.meta.url),{type:'module'})
  worker.onmessage=({data})=>receive(data)
  worker.onerror=e=>{
    e.preventDefault()
    const pending=busy
    fallback()
    if(pending){busy=false;send(pending.type,pending.data)}
  }
}catch{fallback()}
function send(type,data){
  if(busy)return
  busy={type,data}
  if(worker)worker.postMessage(busy)
  else {
    try{receive(structuredClone(local(busy)))}
    catch(err){receive({error:err.message})}
  }
}
function receive(msg){
  const action=busy
  busy=false
  if(msg.error){pause();notify(msg.error);return}
  pair=msg.pair;preview=msg.preview
  if(['new','restore'].includes(action.type)){
    clearTimeout(toast);$('notice').hidden=true
    focus=0;site=-1
    const seed=pair.main.map.seed
    $('seed').value=seed
    $('seed').setCustomValidity('')
    history.replaceState(null,'','?seed='+seed)
    $('atlas').href='./?seed='+seed
    if(!winter)$('watch').click()
  }
  if(!['run','progress'].includes(action.type)){ask=false;other=false}
  if(action.type==='restore')notify('已恢复到第 '+pair.main.tick+' 步')
  if(action.type==='hint')notify(winter?'已引光。点「下一件事」看接下来发生什么。':'已引光。点「单步」或「过一天」查看两边。')
  if(action.type==='progress'||action.type==='run')$('notice').hidden=true
  if(pair.main.end || preview)pause()
  draw(action.type==='run' && action.data===1 && playing?250/speed:0)
  if(winter && ['new','restore'].includes(action.type))$('camp').click()
  if(playing)timer=setTimeout(()=>send('run',1),250/speed)
}
function manual(type,data){
  pause()
  if(busy){notify('请在暂停后重试');return}
  ask=false
  send(type,data)
}
function selectPerson(i){
  if(!pair)return
  if(winter)$('watch').click()
  focus=i;ask=false;draw()
}
function selectFruit(i){
  if(!pair)return
  pause();ask=false;site=i;draw()
}
function intoTable(id,rows){
  const nodes=rows.map(row=>{
    const tr=document.createElement('tr')
    for(const cell of row) tr.insertCell().textContent=cell
    return tr
  })
  $(id).replaceChildren(...nodes)
}
function eventLine(e) {
  const n=names[e.who],f=places[e.site],to=names[e.to]
  switch(e.type){
    case 'give':return n+'分给'+to+'一份食物'
    case 'learn':return n+' 依据亲历选了'+f+'，略过'+places[e.other]
    case 'water':return n+' 遇到水位变化，剩余路程从 '+e.from+' 变为 '+e.to+' 步'
    case 'news':return n+' 告诉'+to+'，曾在'+f+'看见果子'
    case 'discover':return n+' 发现了'+f
    case 'pick':return n+' 在'+f+'摘到一份'
    case 'miss':return n+' 在'+f+'扑了空'
    case 'hungry':return n+' 错过了一餐'
    case 'death':return n+' 连续四餐挨饿，离开了小岛'
    case 'accept':return n+' 选了光指向的'+f
    case 'decline':return n+' 没有选择光指向的'+f
    case 'expired':return n+' 的微光已熄灭'
    case 'timber':return n+'把一束枯木送到工地'
    case 'work':return n+'开始搭粮棚'
    case 'built':return n+'完成了最后一道工序'
    case 'store':return n+'存入一份公粮'
    case 'spare':return n+'在'+f+'留下了最后一颗'
  }
}
function decision(p){
  const d=p.lastChange??p.last
  if(!d)return '还没有选过果地。先去探索，或听听邻近同伴的消息。'
  const row=d.rows.find(r=>r.site===d.site)
  const sign=n=>n>=0?'+'+n:String(n)
  const why='第 '+d.tick+' 步选了'+places[d.site]+'。当时这里采到 '+row.hits+' / '+row.tries+' 次，路程 '+row.steps+' 步。'
  const total='基础 50，路程 −'+row.steps+'，亲历 '+sign(row.learned)+'，新消息 +'+row.observed+'，好奇 +'+row.interest+'，临餐 −'+row.risk+'，引光 +'+(row.hint?12:0)+'，合计 '+row.score+'。'
  return why+total+(d.site!==d.neutral?'只去掉亲历分，当时会选'+places[d.neutral]+'。':'这次拿掉亲历分，地点相同。')
}
function personPanel(p,w){
  const info=p.lastVisit
  $('person').textContent=names[focus]
  $('food').textContent=p.alive?(winter?'粮 '+p.bag+' · 木 '+p.job.wood:'背包 '+p.bag+' / 4')+'　·　连缺 '+p.miss+' 餐':'已离世'
  $('mind').textContent=thought(p)+'　·　采到 '+p.picked+'　送出 '+p.given+'　受助 '+p.received
  const change=p.lastChange
  $('thought').textContent=change?'第 '+change.tick+' 步选了'+places[change.site]+'。若忽略以往收获，会选'+places[change.neutral]+'。':
    info?'上次觅食 · '+eventLine(info):'还没采过果子，认识的地方会记在这里。'
  $('traits').textContent='好奇 '+p.curiosity+' · 耐心 '+p.patience+' · 慷慨 '+p.generosity+' · 视野 '+p.sight+' 格 · 采集 '+p.skill+' 步。亲历改变了 '+p.changed+' 次选址，水位改变了 '+p.diverted+' 次路程。'
  intoTable('memory',p.memory.map((r,i)=>[r.seen<0?'未知':places[i],r.hits+' / '+r.tries,
    r.seen<0?'—':(r.source===focus?'目击':names[r.source]+'转告')+' · '+(w.tick-r.seen>=2*DAY?'位置':r.stock+' 份，'+(w.tick-r.seen)+' 步前')]))
  $('decision').textContent=decision(p)
  $('bond').textContent=p.help?'上次互助 · 第 '+p.help.tick+' 步，'+eventLine(p.help):'还没有亲历赠食。'
}
function showComparison(){
  $('comparison').hidden=!pair.other
  if(!pair.other)return
  const {main,other:b,first,fork}=pair
  const a=main.residents[focus],z=b.residents[focus],hint=main.residents[fork.who]
  $('actual').setAttribute('aria-pressed',!other);$('other').setAttribute('aria-pressed',other)
  const outcome=hint.hint?'还没选址':({accept:'选了提示地点',decline:'另有打算',expired:'提示过期'})[hint.glow?.result]??'未选址'
  $('result').textContent='第 '+fork.tick+' 步后，提示'+names[fork.who]+'去'+places[fork.site]+'。'+names[fork.who]+outcome+'。'
  const delta=compare(pair,focus)
  let text=first?'第 '+first.tick+' 步首次分歧 · '+names[first.who]+'，引光时'+thought(first.main)+'，等待时'+thought(first.other)+'。':'目前两边的行动相同。'
  if(delta.different>=0){
    const i=delta.different
    if(first?.who!==focus || first.main.site!==a.outings[i].site || first.other.site!==z.outings[i].site)
      text+=names[focus]+'第 '+(i+1)+' 趟分别去'+places[a.outings[i].site]+'和'+places[z.outings[i].site]+'。'
  }else if(delta.extra)text+='可配对的地点相同，趟数不同。'
  else if(delta.timing>=0)text+='目的地相同，出发时刻有差异。'
  if(delta.gifts!==0){
    const r=delta.gifts>0?a:z
    const latest=(delta.gifts>0?main:b).events.findLast(e=>e.type==='give' && e.who===r.id && e.tick>fork.tick)
    if(latest)text+=(delta.gifts>0?'引光':'等待')+'这边，第 '+latest.tick+' 步，'+eventLine(latest)+'。'
  }
  if(main.tick!==b.tick)text+='有一边已结束，当前步数不同。'
  $('forkInfo').textContent=text
  $('who').textContent=names[focus]
  intoTable('stats',[['采到 / 走了几趟',a.picked+' / '+a.outings.length,z.picked+' / '+z.outings.length],['送出 / 收到',a.given+' / '+a.received,z.given+' / '+z.received],['全岛赠食',main.shares,b.shares],...(winter?comparisonRows(main,b):[])])
  $('first').disabled=!first
  $('first').textContent=preview?'返回现在':'回看首次分歧'
}
function draw(ms=0){
  const w=selected(),p=current(),a=pair.main,t=w.tick
  $('date').textContent=['春','夏','秋','冬'][w.water.season]+' · 第 '+w.water.date+' 日　'+(w.water.flood?'涨水':w.water.warning?'明日涨水':t%DAY===0&&t?'日暮':t%DAY<80?'上午':'午后')
  $('population').textContent=w.residents.filter(q=>q.alive).length+' 人　·　公筐 '+w.basket+' 份'
  $('tick').textContent=t+' 步'
  $('line').style.width=(t%DAY===0&&t?100:t%DAY/DAY*100)+'%'
  $('sighting').textContent=(preview?'回看 · ':'')+(other?'等待的岛':pair.other?'引光的岛':'')+(w.end?' · 本年结束':'')
  Array.from($('people').children).forEach((b,i)=>{
    b.setAttribute('aria-pressed',i===focus)
    b.classList.toggle('dead',!w.residents[i].alive)
  })
  const known=found(w)
  if(!known.includes(site))site=known[0]??-1
  if(prior!==known.join(',')){
    $('site').replaceChildren(...known.map(i=>new Option(places[i],i)))
    prior=known.join(',')
  }
  $('site').value=String(site)
  const eligible=available(pair)&&site!==-1&&p.alive&&!other&&!preview
  $('hint').disabled=!eligible
  $('site').disabled=!eligible||ask
  $('limit').textContent=a.end?'本年已结束，可从第一步重新观察。':!available(pair)?'本季微光已用。下一季再引光会更新对照。':other||preview?'回到引光的岛和当前时刻再操作。':!p.alive?'请选择在岛上的居民。':site<0?'还没发现果地，先让大家走一走。':'只给'+names[focus]+'一个地点。每季一次，也可以等。'
  $('confirmBox').hidden=!ask
  $('hint').hidden=ask
  $('question').textContent='提示'+names[focus]+'去'+places[site]+'？下次选址有效，最多保留 80 步。'+(pair.other?'这会替换上次对照。':'')
  for(const id of ['one','play','meal','day'])$(id).disabled=preview||a.end||ask
  $('save').disabled=preview
  personPanel(p,w)
  if(winter)winterPanel(w,p,intoTable,preview||a.end||ask,pair.other&&
    {w:other?pair.main:pair.other,name:other?'引光的岛':'等待的岛'})
  showComparison()
  const important=w.events.filter(e=>['give','water','death','accept','decline','expired','work','built','spare','timber'].includes(e.type)).slice(-2)
  const events=[...new Set([...important,...w.events.filter(e=>e.who===focus||e.to===focus).slice(-4)])].sort((a,b)=>b.tick-a.tick)
  $('events').replaceChildren(...events.map(e=>{
    const el=document.createElement('p'),stamp=document.createElement('time')
    stamp.textContent='#'+e.tick
    el.append(stamp,eventLine(e));return el
  }))
  if(!events.length)$('events').textContent='岛上的第一串脚印还没有落下。'
  chart(w,focus,eligible?site:pair.fork?.site??site,ms)
}
for(const [i,name] of names.entries()){
  const b=document.createElement('button'),dot=document.createElement('i')
  dot.style.background=coats[i];b.append(dot,name);b.onclick=()=>selectPerson(i)
  $('people').append(b)
}
$('site').onchange=()=>selectFruit(Number($('site').value))
$('hint').onclick=()=>{pause();if(!busy){ask=true;draw()}}
$('cancel').onclick=()=>{ask=false;draw()}
$('confirm').onclick=()=>manual('hint',{who:focus,site,tick:pair.main.tick})
$('play').onclick=()=>{
  if(playing){pause();return}
  if(busy||!pair)return
  playing=true;$('play').textContent='Ⅱ 暂停';send('run',1)
}
$('one').onclick=()=>manual('run',1)
$('speed').onclick=()=>{speed=speed===1?4:1;$('speed').textContent=speed+'×'}
$('meal').onclick=()=>manual('run',80-pair.main.tick%80)
$('day').onclick=()=>manual('run',DAY)
$('actual').onclick=()=>{pause();other=false;ask=false;draw()}
$('other').onclick=()=>{pause();other=true;ask=false;draw()}
if(winter)$('swapWorld').onclick=()=>$(other?'actual':'other').click()
$('first').onclick=()=>manual('first')
$('rewind').onclick=()=>manual('rewind')
$('begin').onclick=()=>manual('new',{seed:pair.main.map.seed,tick:0,version:KEY})
$('save').onclick=()=>{
  pause()
  if(!pair||busy)return
  try{localStorage.setItem(KEY,JSON.stringify(recipe(pair)));notify('已保存本岛和引光记录 · 第 '+pair.main.tick+' 步')}
  catch{notify('浏览器未能保存，当前岛仍在运行')}
}
$('restore').onclick=()=>{
  try{
    const data=JSON.parse(localStorage.getItem(KEY))
    if(data && data.version!==KEY)notify('存档版本不匹配，保留当前岛')
    else if(data)manual('restore',data)
    else notify('还没有保存的岛屿')
  }catch{notify('存档不可读，保留当前岛')}
}
function load(seed){manual('new',{seed,tick:160,version:KEY})}
$('seed').oninput=()=>$('seed').setCustomValidity('')
$('seeds').onsubmit=e=>{
  e.preventDefault()
  const n=Number($('seed').value)
  if(n>0xffffffff){$('seed').setCustomValidity('请输入 0 到 4294967295');$('seed').reportValidity();return}
  load(n)
}
$('random').onclick=()=>load(crypto.getRandomValues(new Uint32Array(1))[0])
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
const param=new URLSearchParams(location.search).get('seed')
load(param && /^\d{1,10}$/.test(param) && Number(param)<=0xffffffff ? Number(param):winter?13:20)
