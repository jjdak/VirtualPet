import {DAY,YEAR} from '../core/residents.mjs'
import {phase} from '../core/crossing/ferry.mjs'
import {routines} from '../core/crossing/routines.mjs'

const $=id=>document.getElementById(id)
const parts=['季初','季中','季末']
const names={practice:'个人经验',pooled:'全营共享',reserve:'固定留船',ties:'先到先走'}
const date=t=>'第 '+Math.ceil(t/YEAR)+' 年 · '+'春夏秋冬'[Math.floor((t-1)/(YEAR/4))%4]+'季第 '+(Math.floor((t-1)/DAY)%6+1)+' 天'
const purpose=e=>e.cargo?'送粮':'探访'
const result=e=>e.sent?'已送达':!e.met?'扑空':e.cargo?'原粮带回':'见面'
const ate=v=>v==='ate'?'吃上了饭':v==='miss'?'漏餐了':v==='died'?'已离世':'还没到饭点'
const shores=['西岛','东岛']
const task=(e,link)=>shores[e.side]+'的'+link(e.side,e.from)+'去找'+shores[1-e.side]+'的'+link(1-e.side,e.to)+ '（'+purpose(e)+'）'

export function experience(p,r){
  const book=r.ferry?.people[p.identity]
  if(!book||r.mode==='ties')return ''
  const lines=book.map((c,i)=>!c.n?'':'<p>'+parts[i%3]+' · '+(i<3?'探访':'送粮')+' '+c.n+' 趟，'+
    (i<3?'见到':'送达')+' '+c.success+' 次，扑空 '+c.miss+' 次'+(c.late?'，走后有 '+c.late+' 次新求助':'')+'。</p>')
  return '<details class="faces"><summary>个人出航记录 · '+book.reduce((n,c)=>n+c.n,0)+' 趟</summary>'+lines.join('')+'</details>'
}
function hold(x,r,link){
  const first=parts[x.plan.slot]+'，原计划由'+task(x,link)
  if(r.mode==='reserve')return first+'。按固定规则，前四天只让送粮船开航。'
  const c=x.plan
  const best=c.scores.indexOf(Math.max(...c.scores.slice(c.slot+1)),c.slot+1)
  return first+'。'+(r.mode==='pooled'?'营地里的人':'这个人')+'此前在这个时段'+purpose(x)+' '+c.n+' 次，扑空 '+c.miss+' 次'+
    (c.late?'，走后又收到求助 '+c.late+' 次':'')+'。预计'+parts[best]+'更合适，先等一等。'
}
function schedule(e,r,link,meal){
  const h=e.held,b=e.replaced
  const intro=h?hold(h,r,link):'这季第一次有人愿意走，船就开了。'
  const decision=b?'出发时，按原顺序应由'+task(b,link)+'。'+(b.plan.wait?'这趟可以再等等。':
    '调整前两人的意愿余量为 '+b.margin+' 和 '+e.margin+'，调整后为 '+(b.margin+b.plan.adjust)+' 和 '+(e.margin+e.plan.adjust)+'。'):''
  const slots=parts.map((label,i)=>{
    const initial=h&&h.plan.slot===i
    const leave=e.plan.slot===i
    return '<div class="'+(leave?'leave':initial?'hold':'')+'">'+label+'<b>'+
      (initial&&leave?'先等再走':leave?'出发':initial?'留船':'—')+'</b></div>'
  }).join('')
  const outcome=meal&&meal.sent===e.tick+4?'<p class="alternate">若当时不等，会怎样？推演到第 '+meal.meal+' 步，'+
    shores[1-e.side]+'的'+link(1-e.side,e.to)+'在留船时'+ate(meal.wait)+'，立即开船时'+ate(meal.noWait)+'。这次推演不推进你的世界。</p>':''
  return '<div class="slots">'+slots+'</div><p>'+intro+'</p><p>'+decision+(h?'从留船到出发相隔 '+(e.tick-h.tick)+' 步，':'')+
    task(e,link)+'，'+result(e)+'。'+(e.late?'船走后，'+link(1-e.side,e.late.id)+'又传来求助。':'')+'</p>'+outcome
}
function signals(r,link){
  const h=r.calls.history
  const {regular,roles,retained}=routines(h)
  const counts=parts.map((name,i)=>name+' '+h.filter(e=>phase(e.tick)===i).length+' 趟')
  $('ferryCount').textContent=counts.join('　')
  const regulars=regular.map(p=>link(p.side,p.id)+' · '+parts[p.routine.slot])
  const teams=roles.map(x=>link(x.side,x.carrier)+'常带粮，'+link(x.side,x.visitor)+'常探访（共同出航 '+x.common.length+' 年）')
  const sends=h.filter(e=>e.sent).length
  const late=h.filter(e=>e.late).length
  $('practice').innerHTML='<p>送达 '+sends+' 份，扑空 '+h.filter(e=>!e.met).length+' 次。探访船走后才有新求助 '+late+' 次。</p>'+
    '<p>连续四趟选同一时段的有 '+regulars.length+' 人。'+(teams.length?'有 '+teams.length+' 对出现分工迹象。':'还没观察到分工。')+'</p>'+
    '<details class="faces"><summary>查看人选和判断标准</summary><p>同一营地连续四趟落在同一时段，首尾至少三年。</p><p>'+regulars.join('、')+
    '</p><p>两人至少有两个共同出航年份，各跑三趟以上。一人六成以上带粮且送到过，另一人六成以上探访且见到过。</p>'+
    teams.map(s=>'<p>'+s+'</p>').join('')+(r.tick>=60*YEAR?'<p>前后各三十年都保持分工的有 '+retained.length+' 对。</p>':'')+'</details>'
}
let lastKey
export function drawSailing(r,selected,link,meal){
  $('sailing').hidden=!r.ferry||r.mode==='ties'
  if($('sailing').hidden)return
  const {history:h,active}=r.calls
  const current=h.find(e=>e.tick===selected)??h.at(-1)
  const log=$('manifest')
  log.hidden=!current
  const key=h.map(e=>e.tick+'/'+e.person+'/'+e.target+'/'+result(e)).join('|')
  if(key!==lastKey){
    log.replaceChildren(...h.slice().reverse().map(e=>new Option(Math.ceil(e.tick/YEAR)+' 年 · '+parts[e.plan.slot]+' · '+
      r.camps[e.side].residents[e.from].name+' · '+result(e),e.tick)))
    lastKey=key
  }
  if(current)log.value=current.tick
  for(const id of ['defer','reassign'])$(id).disabled=r.camps.some(c=>c.end)
  $('sailDate').textContent=names[r.mode]+(current?'　/　'+date(current.tick):'')
  const pending=r.ferry.held
  const status=active?'船正在途中。':pending?'本季还没有开船。'+hold(pending,r,link):''
  $('sailStory').innerHTML=(status?'<p class="alternate">'+status+'</p>':'')+(current?schedule(current,r,link,meal):
    '<p>第一次迁徙后，两岛每季共用一班船。每两天为一个时段。点「留船后送达」找一次先推迟探访、后来送到粮的经历，最多找四十年。</p>')
  signals(r,link)
}
