import {visitSearch} from '../core/crossing/timeline.mjs'
import {mutual,weigh} from '../core/crossing/visits.mjs'
import {YEAR} from '../core/residents.mjs'

const $=id=>document.getElementById(id)
let optionsKey
const shores=['西岛','东岛']
const year=t=>'第 '+Math.ceil(t/YEAR)+' 年'
const title=e=>e.sent?(e.home?'回乡送粮':'跨岛送粮'):!e.met?'扑空':e.cargo?'带粮返回':'见面'
export function summary(r){
  if(!r.calls)return ''
  const sent=r.calls.history.filter(e=>e.sent)
  return ' · 跨岛送达 '+sent.length+' 次（回乡 '+sent.filter(e=>e.home).length+'）'
}

export function memories(p,r){
  if(!r.calls||!p.contacts)return ''
  const people=Object.values(p.contacts)
  const known=people.filter(x=>x.shared||x.taught)
  const visits=people.filter(x=>x.meet)
  const line=x=>x.name+'　'+[x.shared?'从前分给我 '+x.shared+' 份粮':'',x.taught?'教过我 '+x.taught+' 处果地':'',
    x.meet?'渡口见过 '+x.meet+' 次':'',x.received?'从对岸给我送过 '+x.received+' 份粮':''].filter(Boolean).join('，')
  return people.length?'<details class="faces"><summary>旧识 '+known.length+' 人 · 渡口见过 '+visits.length+' 人</summary>'+
    people.map(x=>'<p>'+line(x)+'</p>').join('')+'</details>':''
}
function story(e,link,r){
  const a=link(e.side,e.from),b=link(1-e.side,e.to)
  const proof=[]
  if(e.shared)proof.push('曾收到对方 '+e.shared+' 份粮')
  if(e.taught)proof.push('跟对方学过 '+e.taught+' 处果地')
  if(e.meet)proof.push('此前在渡口见过 '+e.meet+' 次')
  if(e.received)proof.push('对方从对岸送过 '+e.received+' 份粮')
  const need=e.cargo?(e.miss?'对方已连续漏餐 '+e.miss+' 次':'对岸公粮不足 8 份'):'对方带来了近况'
  const outcome=e.sent?'送到一份粮。':!e.met?'没遇到对方。':e.cargo?'见面时已不需要补给，原粮带回。':'两人在渡口见了面。'
  const test=e.base<=e.draw?'去掉关系记忆，这次不会为对方出发。':'仅凭当时的消息，这次也会为对方出发。'
  let receipt=''
  if(e.sent&&e.received){
    const prior=r.calls.history.findLast(x=>x.sent&&x.person===e.target&&x.target===e.person&&x.tick<e.tick)
    const score=weigh(r.mode,{...e,received:0},r.camps[e.side].residents[e.from],{miss:e.miss},e.tick,e.draw)
    receipt='<p class="reply">'+year(prior.tick)+'，方向相反。只去掉收过对岸粮的记录，保留见面经历，这次'+(score.margin>0?'仍会':'不会')+'出发。</p>'
  }
  return '<h3>'+a+' → '+b+'　'+title(e)+'</h3><p>'+need+'。'+outcome+'</p>'+
    '<p>'+(proof.length?proof.join('，')+'。':'出发前没有记下与对方的往来。')+'</p>'+
    '<p class="proof">'+test+'</p><small>当下 '+e.base+' ＋ 旧识 '+e.old+' ＋ 往来 '+e.recent+'，须高于本次抽样 '+e.draw+'。只复核这次意愿。</small>'+receipt
}
export function drawHarbor(r,selected,link){
  const calls=r.calls
  $('harbor').hidden=!calls
  if(!calls)return
  for(const id of visitSearch)$(id).disabled=r.camps.some(w=>w.end)
  const {history:h,active}=calls
  const current=h.find(e=>e.tick===selected)??h.at(-1)
  const status=active?'船在途中 · ':current?year(current.tick)+' · 出发于 '+current.tick+' 步':'尚无往返'
  $('voyageStatus').textContent=status
  const log=$('log')
  log.hidden=!h.length
  // Refresh the options at most once per new voyage, or when switching histories.
  const signature=h.map(e=>[e.tick,e.person,e.target,title(e)].join(':')).join('|')
  if(optionsKey!==signature){
    log.replaceChildren(...h.slice().reverse().map(e=>new Option(
      year(e.tick)+' · '+title(e)+' · '+r.camps[e.side].residents[e.from].name,e.tick)))
    optionsKey=signature
  }
  if(current)log.value=current.tick
  $('journey').innerHTML=current?story(current,link,r):'<p>第一次迁徙之后，居民可以根据渡口消息决定是否出发。每季只有一趟船，来回消耗一份公粮。点击「下次回乡送粮」寻找迁入者带粮回去的那一天。</p>'
  const {years,lasting,returns,span}=mutual(h)
  const counts=[0,1].map(i=>h.filter(e=>e.side===i&&e.sent).length)
  const max=Math.max(1,...counts)
  $('currents').innerHTML=counts.map((n,i)=>'<div><span>'+shores[i]+' → '+shores[1-i]+'</span><i><b style="width:'+n*100/max+'%"></b></i><strong>'+n+' 份</strong></div>').join('')
  $('ties').textContent=(lasting?'已有跨年双向送粮。':'还未达到持续互助标准。')+
    '西岛送出过 '+years[0]+' 年，东岛 '+years[1]+' 年，首尾相隔 '+(span/YEAR).toFixed(1)+' 年。同两人反向送达共 '+returns+' 次。'
}
