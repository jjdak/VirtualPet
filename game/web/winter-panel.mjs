import {places,names,DAY,YEAR} from '../core/residents.mjs'
const $=id=>document.getElementById(id)
const sum=(w,k)=>w.residents.reduce((n,p)=>n+p.job[k],0)
const alive=w=>w.residents.filter(p=>p.alive).length
const project=s=>s.built?'第 '+s.built+' 步':s.work?'施工中':'未建成'

function spare(e){
  if(!e)return '尚未有人留下最后一颗果子。'
  const msg='第 '+e.tick+' 步，'+names[e.who]+'在'+places[e.site]+'留下最后一颗。'
  if(e.result==='taken')return msg+'第 '+e.at+' 步被'+names[e.by]+'摘走。'
  return msg+(e.result==='saved'?'一直留到了第二天。':'还没到次日。')
}
function reason(p){
  const e=p.job.last
  if(!e)return '还没遇到可供权衡的储粮、建造或留果机会。'
  const choices={store:['存入第二份粮','随身保留'],work:['参与建仓','暂不参与'],restraint:['留果','摘走最后一颗']}
  return '第 '+e.tick+' 步，'+names[p.id]+'决定'+choices[e.kind][e.yes?0:1]+'。倾向 '+e.base+'，经验修正 '+(e.bonus>=0?'+':'')+e.bonus+'，本次抽样 '+e.draw+'。'+(e.changed?'去掉经验，选择会反过来。':'去掉经验，这次选择仍相同。')
}
function milestone(w){
  const s=w.winter
  if(w.end)return '年末 · '+alive(w)+' 人越冬，公粮余 '+w.basket+' 份'
  if(w.tick===DAY*18)return '初雪前夜 · 公粮 '+w.basket+' 份，背包 '+s.days[17].carried+' 份'
  if(s.firstSpare?.tick===w.tick || s.firstSpare?.at===w.tick)return spare(s.firstSpare)
  if(s.firstTimber?.tick===w.tick)return names[s.firstTimber.who]+'送来了第一束木料'
  if(s.firstWork?.tick===w.tick)return names[s.firstWork.who]+'开始搭建粮棚'
  if(s.built===w.tick)return '粮棚落成 · 公共储量上限增至 72 份'
  if(s.communal===w.tick)return '共仓 · 已有两位居民向新粮棚存过粮'
  return ''
}
export function attachWinter(action){
  $('ledgerButton').onclick=()=>{
    const visible=$('ledger').hidden
    $('ledger').hidden=!visible
    $('ledgerButton').textContent=visible?'收起账本':'看账本'
    $('ledgerButton').setAttribute('aria-expanded',visible)
  }
  $('progress').onclick=()=>{ $('camp').click();action('progress') }
  $('snow').onclick=()=>action('until',18*DAY)
  $('endYear').onclick=()=>action('until',YEAR)
}
export function winterPanel(w,p,table,locked,peer){
  const s=w.winter,j=p.job,stock=s.days[17]
  $('project').textContent=s.built?'共用粮棚':s.stock===8?'粮棚施工中':'火塘边的粮筐'
  $('grain').textContent=w.basket+' / '+s.capacity
  $('wood').textContent=(s.stock+s.consumed)+' / 8'
  $('labor').textContent=s.work+' / 48'
  $('reserve').firstElementChild.style.width=100*w.basket/s.capacity+'%'
  $('swapWorld').hidden=!peer
  if(peer){
    const label=peer.name+' · '+alive(peer.w)+' 人 · 公粮 '+peer.w.basket+' 份'
    $('swapWorld').textContent=label+'　⇄ 切换'
  }
  const bars=$('historyBars')
  if(!bars.childElementCount){
    for(let k=0;k<24;k++)bars.append(document.createElement('span'))
  }
  for(let k=0;k<24;k++){
    const b=bars.children[k],d=s.days[k]
    b.style.setProperty('--n',d?d.basket/72*100+'%':'0%')
    b.title='第 '+(k+1)+' 天  '+(d?d.basket+' 份':'还没到')
    b.classList.toggle('empty',d?.basket===0)
  }
  $('outlook').textContent=stock?'入冬前存下 '+stock.basket+' 份 · '+(s.built?'第 '+s.built+' 步建成粮棚':'粮棚未完成'):
    '距初雪还有 '+(18*DAY-w.tick)+' 步 · '+(s.built?'粮棚已扩容':'满 8 束木料后可以开工')
  $('seasonStock').textContent='累计存入 '+w.residents.reduce((n,r)=>n+r.delivered,0)+' 份，取用 '+s.draws+' 份，累计缺餐 '+w.residents.reduce((n,r)=>n+r.missed,0)+' 次。'
  table('team',w.residents.map(r=>[names[r.id],r.delivered,r.job.timber,r.job.labor,r.job.spared]))
  $('team').children[p.id].classList.add('active')
  $('pressure').textContent='其中 '+sum(w,'deposits')+' 次主动存下背包里的第二份。满仓未能存入 '+s.blocked+' 次。'
  const pending=s.pending.filter(Boolean).length
  const repeats=sum(w,'spared')-s.taken-s.saved-pending
  $('spared').textContent='留果 '+sum(w,'spared')+' 次，其中 '+repeats+' 次重复。'+s.taken+' 颗又被摘走，'+s.saved+' 颗留到次日。'+(pending?'另有 '+pending+' 颗待观察。':'')
  $('trace').textContent=spare(s.firstSpare)
  $('losses').textContent='采空减产 '+w.penalty+' 份，果丛满溢 '+w.overflow+' 份。工地余木 '+s.stock+' 束，地面余木 '+Object.values(s.drops).reduce((a,b)=>a+b,0)+' 束。'
  $('experience').textContent='主动存粮 '+j.deposits+' 次，吃过公粮 '+j.draws+' 次，交木 '+j.timber+' 束，施工 '+j.labor+' 步。留下 '+j.spared+' 次，留到次日 '+j.protected+' 颗。'
  $('reason').textContent=reason(p)
  $('milestone').textContent=milestone(w)
  $('snow').disabled=locked||w.tick>=18*DAY
  $('endYear').disabled=$('progress').disabled=locked
  $('progress').textContent='下一件事'
}
export function comparisonRows(a,b){
  return [['粮棚落成',project(a.winter),project(b.winter)],['入冬公粮',a.winter.days[17]?.basket??'—',b.winter.days[17]?.basket??'—'],
    ['剩余公粮',a.basket,b.basket],['留到次日',a.winter.saved,b.winter.saved],['存活人数',alive(a),alive(b)]]
}
