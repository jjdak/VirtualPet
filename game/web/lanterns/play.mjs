import {openIsland,turn,seasonEnd,clock,ready,review,finished,resume,intention,lives,
  undo,restartSeason,saveGame,loadGame,preview,contrast,starter,version} from '../../core/lanterns.mjs'
import {names,places} from '../../core/residents.mjs'
import {islandStory,personalStory} from './yearbook.mjs'
import {makeMap,portrait} from './map.mjs'

const $=id=>document.getElementById(id)
const storage=version+'.auto',slotKey=version+'.manual'
const seasons=['春','夏','秋','冬']
const speeds=[1,2,4,8]
const stamp=t=>{const d=clock(t);return '第'+d.year+'年 · '+seasons[d.season]+d.date+'日 '+(d.slot?'午后':'清晨')}
const sign=n=>n>0?'+'+n:String(n)
const pct=x=>Math.round(x*100)+'%'
const select=(id,value)=>$(id).setAttribute('aria-pressed',value)
const autoSeed=new URLSearchParams(location.search).get('seed')
let g,id=0,site=0,camera='home',playing=false,speed=1,timer,alertText='',timerNote
const map=makeMap($('map'),hit=>{
  pause()
  if(hit.id!==undefined){id=hit.id;camera='follow'}
  if(hit.site!==undefined){site=hit.site;camera='home'}
  paint()
})
function notice(text){
  alertText=text;clearTimeout(timerNote)
  $('message').textContent=text
  timerNote=setTimeout(()=>{alertText='';$('message').textContent=message()},3600)
}
function persist(){
  try{localStorage.setItem(storage,saveGame(g));$('saved').textContent='已自动保存'}
  catch{$('saved').textContent='本机无法保存';notice('请在存档菜单导出这一局。')}
}
function modal(title,html,buttons=[]){
  pause()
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
  clearTimeout(timer);playing=false
  $('play').textContent=finished(g)?'查看结局':g.t?'▶ 继续':'▶ 开始这一年'
}
function reset(state,save=true){
  g=state;pause();id=Math.max(0,g.main.sim.w.residents.findIndex(p=>p.alive))
  site=0;camera='home';alertText=''
  if(save)persist()
  paint(0)
}
function message(){
  if(g.review)return lives(g.main)?'点「查看结局」，再看看每个人的这一年。':'岛上的最后一盏灯熄灭了。'
  if(!g.t)return '按「开始这一年」，看看'+names[id]+'第一趟去哪儿。'
  const risks=g.main.sim.w.residents.filter(p=>p.alive&&p.miss>=2)
  if(risks.length)return risks.map(p=>names[p.id]).join('、')+' 已连续挨饿，连续四餐没吃就会离世。'
  if(g.t%12===0){
    if(g.t%48===36)return '第一场雪来了。果子每天最多长 4 份，八个人要吃 16 份。'
    return seasons[clock(g.t).season]+'季到了。微光已经恢复。'
  }
  const r=g.log.at(-1),e=r.main.residents[id]
  if(r.light)return outcome(r)
  if(!e)return '点击在世居民继续跟随。'
  return names[id]+'去了'+places[e.site]+'，'+(e.got?'采到 '+e.got+' 份':'没采到果子')+'。'+
    (e.drew?'从公仓取了一份。':e.miss?'没能吃上这一餐。':e.paid?'出发前存了一份。':'')
}
function outcome(r){
  const a=r.light,e=r.main.residents[a.id]
  if(a.kind==='rain'){
    const n=r.main.residents.reduce((n,v)=>n+(v?.site===a.site?v.got:0),0)
    return places[a.site]+'多长了 '+a.added+' 份，这趟共有 '+n+' 份被采走。'
  }
  const other=r.other?.residents[a.id]
  if(a.kind==='store')return names[a.id]+(e.paid?other?.paid?'原本也会存一份。':'改为存入一份。':e.requested?'想存，但仓位被占了。':'这次选择留在身上。')
  return names[a.id]+(e.site===a.site?other?.site===a.site?'原本也会去':'改道去了':'仍选择了')+places[e.site]+'，采到 '+e.got+' 份。'
}
function change(c){
  const subject=names[c.id]
  switch(c.type){
    case 'life':return subject+(c.better?'的灯仍亮着，若当时等待，这一刻就会熄灭。':'的灯熄灭了，等待的那座岛上还亮着。')
    case 'meal':return subject+(c.better?'用光后吃上了原本错过的一餐。':'等着反而能吃上这一餐。')
    case 'route':return subject+'从'+places[c.from]+'改去'+places[c.to]+'。'
    case 'store':return subject+(c.did?'多存了一份。':'少存了一份。')
    case 'fruit':return subject+(c.delta>0?'多':'少')+'采到 '+Math.abs(c.delta)+' 份。'
  }
}
function pairText(diff){
  if(!diff)return '每次用光，都会留下另一座岛。那里的一切从同一刻继续，唯独这次你没有出手。'
  const example=diff.example
  if(!example)return '两边尚无选路、存粮、收获、进食或存活差异。'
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
  const w=g.main.sim.w,p=w.residents[id],d=clock(g.review?g.t-1:g.t)
  const diff=contrast(g),plan=intention(g,id)
  $('day').textContent=stamp(g.review?g.t-1:g.t)
  $('weather').textContent=g.review?'灯下年记':d.flood?'涨水 · 浅滩已封闭':d.season===3?'雪季 · 每天最多长 4 份果':d.warning?'明天涨水，浅滩将封闭':'距初雪还有 '+(18-Math.floor(g.t%48/2))+' 天'
  $('number').textContent='岛屿 '+g.seed
  $('goal').textContent=d.year===1?'让八个人一起迎来第二个春天。':'第 '+d.year+' 年，守护还亮着的灯。'
  if(g.t>=48&&g.log[47].main.alive===8)$('goal').textContent='八盏灯已点亮 · 营地挂上了庆春灯笼。'
  $('alive').textContent='在世 '+lives(g.main)+' / 8'
  $('basket').textContent='公仓 '+w.basket+' / 24'
  $('carried').textContent='随身 '+w.residents.reduce((n,r)=>n+(r.alive?r.bag:0),0)+' 份'
  $('roster').innerHTML=w.residents.map((r,i)=>'<button data-id="'+i+'" aria-pressed="'+(id===i)+'" class="'+(!r.alive?'gone':r.miss?'risk':'')+'">'+portrait(i)+'<b>'+names[i]+'</b><small>'+(!r.alive?'已离世':r.miss?'缺 '+r.miss+' 餐':r.bag+' 份粮')+'</small></button>').join('')
  $('who').textContent=names[id]+(p.alive?' · 行囊 '+p.bag+'/4':' · 留在记忆里')
  $('thought').textContent=!p.alive?'曾经采回 '+p.picked+' 份粮。点经历回看最后一趟。':g.review?'这一年已结束，下一年会保留各自的经验。':
    '下一趟想去'+places[plan.site]+'。'+(p.miss?'已连续 '+p.miss+' 餐没吃上饭。':'')+
    (g.t?'上次'+(g.log.at(-1).main.residents[id].got?'采到 '+g.log.at(-1).main.residents[id].got+' 份。':'没采到果子。'):'还没有采集经验，先出去探探路。')
  $('charge').textContent=finished(g)?'已结算':ready(g)?'✦ 1 / 1':'已用完'
  const traffic=places.map(()=>0)
  for(const r of w.residents)if(r.alive&&!g.review)traffic[intention(g,r.id).site]++
  $('site').innerHTML=places.map((place,i)=>'<option value="'+i+'">'+place+'林 · '+w.stock[i]+' 份 · '+traffic[i]+' 人想去'+(plan?.site===i?' ★':'')+'</option>').join('')
  $('site').value=site
  $('guide').disabled=!ready(g)||!p.alive
  $('rain').disabled=!ready(g)||w.stock[site]>=10
  $('store').disabled=!ready(g)||!p.alive||!p.bag||w.basket>=w.winter.capacity
  const crowd=traffic[site]?traffic[site]+' 人打算去'+places[site]+'。':'这趟暂时没人去'+places[site]+'。'
  $('hint').textContent=g.review?'点「查看结局」翻阅这一年。':!ready(g)?'换季会恢复一粒微光。下方可以回到这次用光前。':
    !g.t?'清晨果林会自然生长。每季只能用光一次，可以先等。':crowd+(d.season===3?'落雨补果，引路可被忽略。':'点果林选地点，使用前可预览。')
  $('seasons').innerHTML=seasons.map((s,i)=>{
    const pos=g.review&&g.t%48===0?48:g.t%48
    return '<span class="'+(i===d.season?'now':'')+'">'+s+'<i><b style="width:'+Math.min(100,Math.max(0,(pos-i*12)*100/12))+'%"></b></i></span>'
  }).join('')
  $('step').disabled=$('skip').disabled=finished(g)
  $('play').textContent=finished(g)?'查看结局':playing?'Ⅱ 暂停':g.t?'▶ 继续':'▶ 开始这一年'
  $('notes').innerHTML=g.log.slice(-2).reverse().map(r=>'<div><small>'+stamp(r.t)+'</small>　'+line(r)+'</div>').join('')||'营火刚升起。每人随身带了两份粮。'
  $('book').disabled=!g.t
  $('pair').textContent=pairText(diff)
  $('compare').disabled=$('undo').disabled=!diff
  $('message').textContent=alertText||message()
  for(const k of ['home','follow','wide'])select(k,camera===k)
  map(g,id,site,camera,animation)
}
function duration(){return 5200/speed}
function afterTurn(ms){
  persist()
  const latest=g.log.at(-1)
  const danger=latest.main.residents.some(e=>e&&(!e.alive||e.miss===2))
  const boundary=g.t%12===0
  if(finished(g)||danger||boundary)pause()
  paint(ms)
  if(finished(g)){ending();return}
  if(playing)timer=setTimeout(tick,ms)
}
function tick(){
  if(!playing||finished(g))return
  alertText=''
  turn(g);afterTurn(duration())
}
function toggle(){
  if(finished(g)){ending();return}
  if(playing){pause();paint(0);return}
  playing=true;tick()
}
$('play').onclick=toggle
$('step').onclick=()=>{pause();alertText='';turn(g);afterTurn(1300)}
$('skip').onclick=()=>{pause();alertText='';seasonEnd(g);afterTurn(0)}
$('speed').onclick=()=>{
  speed=speeds[(speeds.indexOf(speed)+1)%speeds.length]
  $('speed').textContent=speed+'×'
  if(playing){clearTimeout(timer);timer=setTimeout(tick,duration())}
}
$('roster').onclick=e=>{
  const b=e.target.closest('button')
  if(b){id=+b.dataset.id;paint()}
}
$('site').onchange=()=>{pause();site=+$('site').value;camera='home';paint(0)}
for(const mode of ['home','follow','wide'])$(mode).onclick=()=>{camera=mode;paint()}
function power(kind){
  pause();paint(0)
  const act=preview(g,{kind,id,site})
  const title={guide:'给'+names[id]+'引路',rain:'让'+places[site]+'林下一场雨',store:'提醒'+names[id]+'存一份粮'}[kind]
  const going=g.main.sim.w.residents.filter(r=>r.alive&&intention(g,r.id).site===site).map(r=>names[r.id])
  const plan=kind==='store'?'':(going.length?going.join('、')+'打算去这里。':'这趟还没人打算去这里。')
  const text=kind==='rain'?'现在有 '+g.main.sim.w.stock[site]+' 份果子，立即增加 '+act.added+' 份。没人经过时果子会留下，也会占用明天的生长空间。':
    kind==='guide'?'只让'+names[id]+'在下一趟更愿意去'+places[site]+'。这片林子也可能被别人先采空。最后由'+names[id]+'自己选。':
      '只影响这一次出发。'+names[id]+'可能把随身的一份交给公仓，也可能自己留下。'
  modal(title,'<p>'+plan+text+'</p><p class="summary">消耗本季唯一一粒微光并走一餐。留下同一时刻的等待世界，随时可撤回。</p>',
    [['再等等'],['✦ 用光并出发',()=>{alertText='';turn(g,act);afterTurn(2200);return !finished(g)},'dark']])
}
for(const k of ['guide','rain','store'])$(k).onclick=()=>power(k)
function rewind(){reset(undo(g));notice('已回到这次用光前，可以重新选择。')}
$('undo').onclick=()=>modal('回到用光前？','<p>退回到'+stamp(g.commands.at(-1).t)+'。后续经历会重来，本季微光恢复。</p>',[['取消'],['回到那一餐',rewind,'dark']])
$('detail').onclick=()=>{
  const plan=intention(g,id)
  const rows=g.log.filter(r=>r.main.residents[id]).reverse()
  const records=places.map((v,i)=>{
    const events=rows.map(r=>r.main.residents[id]).filter(e=>e.site===i)
    return '<tr><td>'+v+'</td><td>'+events.length+'</td><td>'+events.filter(e=>e.got).length+'</td><td>'+(plan?pct(plan.p[i]):'—')+'</td></tr>'
  }).join('')
  const recent=rows.slice(0,6).map(r=>{
    const e=r.main.residents[id]
    return '<div class="entry">'+stamp(r.t)+' · '+places[e.site]+'，采到 '+e.got+' 份'+(e.paid?'，存入一份':'')+(e.drew?'，取用公粮':'')+(e.miss?'，挨饿':'，吃上饭')+'。</div>'
  }).join('')
  modal(names[id]+'的行路记','<p>出发前凭以往收获估计这趟能否采到果子，也会尝试不熟的地方。</p><table><tr><th>果林</th><th>去过</th><th>有收获</th><th>本时段估计</th></tr>'+records+'</table><p>最近六趟</p>'+ (recent||'<small>第一趟还未出发。</small>'),[['知道了']])
}
$('book').onclick=()=>modal('营火手记 · 最近 96 餐',g.log.slice(-96).reverse().map(r=>'<div class="entry"><small>'+stamp(r.t)+'</small><br>'+line(r)+(r.light?'　✦':'')+'</div>').join(''),[['返回岛上']])
function compare(){
  const d=contrast(g),m=g.main.sim.w,o=g.other.sim.w
  const r=g.log[d.cmd.t]
  const rows=d.people.map(p=>'<tr><td>'+names[p.id]+'</td><td>'+(p.here?'在世':'离世')+'</td><td>'+(p.there?'在世':'离世')+'</td><td>'+sign(p.meals)+'</td></tr>').join('')
  const notes=d.changes.filter(c=>['life','meal','route'].includes(c.type)).slice(0,8)
  modal('另一条路','<p>'+stamp(d.cmd.t)+' · '+outcome(r)+'</p><div class="summary">'+pairText(d)+'<br>公仓 '+m.basket+' / 等待 '+o.basket+' 份，吃上饭合计 '+sign(d.fed)+' 人次。</div><table><tr><th>居民</th><th>用光</th><th>等待</th><th>进食差</th></tr>'+rows+'</table><p><small>仅撤掉最近一次微光，同一存档、同一天气。差值为用光减等待。</small></p>'+notes.map(c=>'<div class="entry">'+stamp(c.t)+' · '+change(c)+'</div>').join(''),[['返回'],['回到用光前',rewind,'dark']])
}
$('compare').onclick=compare
function ending(){
  const r=review(g),d=contrast(g)
  const title=r.alive===8?'八盏灯，亮到了春天':!r.alive?'最后一盏灯熄灭了':r.alive+' 盏灯，亮到了春天'
  const people=r.people.map(p=>'<tr><td>'+names[p.id]+'</td><td>'+(p.alive?'在世':'离世')+'</td><td>'+p.gathered+'</td><td>'+p.stored+'</td><td>'+p.missed+'</td></tr>').join('')
  const buttons=[['同岛再试',()=>reset(openIsland(g.seed))],['换岛',()=>{isles();return false}]]
  if(r.alive<8)buttons.push(['重走本季',()=>reset(restartSeason(g))])
  if(d)buttons.push(['看对照',()=>{compare();return false}],['回到用光前',rewind])
  if(r.alive)buttons.push(['进入下一年',()=>{resume(g);persist();paint(0)},'dark'])
  const lanterns=r.people.map(p=>lamp(p.id,p.alive)).join('')
  const stats='<details class="ledger"><summary>第 '+r.year+' 年账簿 · 用光 '+r.lights+' 次，吃上 '+r.fed+' 餐</summary>'+
    '<table><tr><th>居民</th><th>年末</th><th>采回</th><th>存粮</th><th>缺餐</th></tr>'+people+'</table>'+
    (d?'<p>从'+stamp(d.cmd.t)+'起，与当时选择等待相比，存活 '+sign(d.alive)+' 人，吃饭 '+sign(d.fed)+' 人次。</p>':'')+'</details>'
  modal(title,'<div class="lanterns" role="group" aria-label="点一盏灯，看一位居民的经历">'+lanterns+'</div>'+
    '<div class="line lamp-help"><small>点一盏灯，看看那个人的这一年</small><button id="allLamps">全岛</button></div>'+
    '<section id="story" aria-live="polite"></section>'+stats,buttons)
  const lights=[...document.querySelectorAll('.lanterns button')]
  function readLamp(person){
    const story=person===undefined?islandStory(g):personalStory(g,person)
    lights.forEach((b,i)=>b.setAttribute('aria-pressed',person===i))
    $('allLamps').setAttribute('aria-pressed',person===undefined)
    $('story').innerHTML='<h3>'+story.caption+'</h3>'+story.notes.map(n=>'<div><small>'+n.date+'</small><span>'+n.text+'</span></div>').join('')
  }
  lights.forEach((b,i)=>b.onclick=()=>readLamp(i))
  $('allLamps').onclick=()=>readLamp()
  readLamp()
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
    reset(openIsland(Number(value)))
    if(location.protocol!=='file:')history.replaceState(null,'',location.pathname)
  },'dark']])
  $('easy').onclick=()=>$('seed').value=starter
  $('hard').onclick=()=>$('seed').value=2614
  $('random').onclick=()=>$('seed').value=1+Math.floor(Math.random()*999999)
}
$('isles').onclick=isles
$('help').onclick=()=>modal('让八个人一起过冬','<p>每年四季，每季六天，每天出发两次。每趟可以采两份，背包最多四份。吃饭先用随身粮，没有再去公仓。连续四餐缺粮就会离世。</p><p>春夏秋积攒余粮。冬天每天最多长四份，八个人每天要吃十六份。注意有谁已经饿了两餐。</p><p>每季只有一粒微光。点人、点果林，再选择引路、落雨或劝存粮。居民可以忽略提醒。果林最多十份，地上的金线标出选中路线。</p><p>可以一直等。换季和有人连续挨饿时会暂停。到季末会直接结算剩余餐次。用光后点「看对照」查看另一条路。</p><small>空格开始或暂停，右方向键走一餐。每餐结算后播放行程，暂停会回到餐后营地。</small>',[['回到小岛',null,'dark']])
$('menu').onclick=()=>{
  let save
  try{save=localStorage.getItem(slotKey)}catch{}
  const buttons=[['手动保存',()=>{try{localStorage.setItem(slotKey,saveGame(g));notice('已保存到手动存档。')}catch{notice('无法保存，请导出文件。')}}],
    ['导出',()=>{const url=URL.createObjectURL(new Blob([saveGame(g)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='八盏灯-'+g.seed+'-'+g.t+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}],
    ['导入',()=>$('file').click()]]
  if(save)buttons.push(['读手动档',()=>{try{reset(loadGame(save))}catch{notice('读档失败，保留当前进度。')}},'dark'])
  modal('留下这座岛','<p>每餐自动保存。手动存档单独保留一份，重新保存会覆盖。换浏览器或换设备前可以导出文件。</p><small>保存岛号、餐次与用光记录。读档将重新推演同一段经历，恢复两条线和个人记忆。</small>',buttons)
}
$('file').onchange=async e=>{
  const file=e.target.files[0];if(!file)return
  e.target.value=''
  try{
    if(file.size>1000000)throw Error()
    const state=loadGame(await file.text())
    reset(state);notice('已恢复岛屿 '+g.seed+'。')
  }catch{notice('无法读取这个存档，当前进度没有改变。')}
}
document.addEventListener('keydown',e=>{
  if($('dialog').open||e.repeat||['SELECT','INPUT'].includes(e.target.tagName))return
  if(e.code==='Space'&&(e.target.tagName!=='BUTTON'||e.target.id==='play')){e.preventDefault();toggle()}
  if(e.code==='ArrowRight'){e.preventDefault();$('step').click()}
})
document.addEventListener('visibilitychange',()=>{if(document.hidden){pause();paint(0)}})
let initial
try{
  if(autoSeed!==null&&/^\d+$/.test(autoSeed)){
    initial=openIsland(Number(autoSeed))
    if(location.protocol!=='file:')history.replaceState(null,'',location.pathname)
  }
  else if(localStorage.getItem(storage))initial=loadGame(localStorage.getItem(storage))
}catch{alertText='无法恢复历史记录。'}
reset(initial??openIsland(),autoSeed!==null&&!!initial)
if(g.review)ending()
