const $=id=>document.getElementById(id)
const names=['小岚','阿禾','小苔','阿栗','冬青','南星','小满','山茶']
const places=['绯果','青果','蜜果','野莓','山梨','朱樱']
let archive,base,run,arm='wait',id=0,changes=[],busy=false
const text=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const options=(node,rows)=>$(node).replaceChildren(...rows.map(([v,t])=>new Option(t,v)))
function actions(){
  const e=changes[+$('change').value]
  $('change').hidden=!e
  if(!e){
    $('action').textContent='这份记录中，移除个人策略没有改变实际分粮或出发地点。'
    return
  }
  const label=i=>e.type==='gift'?i===null?'没有分出':'分给'+names[i]:'去'+places[i]
  const cell=(s,v)=>'<div><small>'+s+'</small><strong>'+label(v)+'</strong></div>'
  $('action').innerHTML='<div class="outcomes">'+cell('移除个人策略',e.off)+(e.gate>4?cell('换回上次策略',e.old):'')+cell('实际发生',e.real)+'</div>'+
    '<p>第 '+e.tick+' 步。保持三餐记忆、邻居及随机数不变，只替换'+names[id]+'当下的策略。'+
    (e.old===e.real&&e.gate>4?'这一次沿用旧策略也一样。':'')+'</p>'
}
function render(){
  const c=run.results.C[arm]
  const log=c.log.filter(e=>e.id===id)
  const m=c.metrics[id]
  const other=arm==='cue'?'wait':'cue'
  $('who').value=id
  for(const k of ['wait','cue'])$(k).setAttribute('aria-pressed',arm===k)
  $('heading').textContent=names[id]+'的三次复盘'
  $('tag').textContent=m.change?'调整前后都改选过':m.persist?'同一份计划跨日生效':'尚未看到跨日执行'
  $('bio').textContent='对照从第 '+run.day+' 天日暮分岔。'+(arm==='cue'?'这边只提醒小岚去'+places[run.site]+'一次。':'这边始终没有提醒。')+' 果地编号从 0 开始。'
  $('cards').innerHTML=log.map(({gate,proposal:p,info},i)=>{
    const g=m.active[i]
    const counterpart=run.results.C[other].log.find(x=>x.gate===gate&&x.id===id)
    const different=counterpart?.proposal.key!==p.key
    const rules=p.rules.map(r=>'<li>'+r.when+' · '+(r.action.startsWith('果')?places[+r.action[1]]+'('+r.action+')':r.action)+' <b>'+(r.weight>0?'+':'')+r.weight+'</b></li>').join('')
    return '<article><small>第 '+gate+' 天　/　'+['初次拟订','夏日回顾','入冬之前'][i]+'</small><h3>'+text(p.goal??'退回原机制')+'</h3>'+
      '<p class="diary">'+text(p.reflection??p.reason)+'</p><ul>'+(rules||'<li>未加入规则</li>')+'</ul>'+
      '<strong>'+g.days+' 天内有 '+g.effective+' 步改选</strong><p class="state">'+(gate<=run.day?'两边共享这份计划':different?'两边的规则不同':'两边的规则相同')+'</p>'+
      '<details><summary>个人记录与原话</summary><p>'+text(info.text)+'</p><p class="raw">'+text(p.raw)+'</p></details></article>'
  }).join('')
  changes=c.checks.filter(e=>e.id===id&&e.real!==e.off)
  options('change',changes.map((e,i)=>[i,'第 '+e.day+' 天 · '+(e.type==='gift'?'分粮':'选路')+' · '+e.tick+' 步']))
  const firstRevision=changes.findIndex(e=>e.gate>4&&e.real!==e.old)
  if(firstRevision>=0)$('change').selectedIndex=firstRevision
  actions()
  const a=c.end[id],b=run.results.C[other].end[id]
  $('contrast').textContent='三次反思下，'+names[id]+'在当前世界分出 '+a[2]+' 份、漏 '+a[1]+' 餐。另一边分出 '+b[2]+' 份、漏 '+b[1]+' 餐。'
  $('table').innerHTML='<table><thead><tr><th>机制</th><th>全岛存活</th><th>全岛漏餐</th><th>全岛赠粮</th><th>'+names[id]+'</th></tr></thead><tbody>'+
    [['A','原机制'],['B','三餐学习'],['D','只拟一次'],['C','三次反思']].map(([k,name])=>{
      const people=run.results[k][arm].end
      const sum=i=>people.reduce((v,p)=>v+p[i],0)
      return '<tr><th>'+name+'</th><td>'+sum(6)+' / 8</td><td>'+sum(1)+'</td><td>'+sum(2)+'</td><td>'+(people[id][6]?'存活':'离世')+'</td></tr>'
    }).join('')+'</tbody></table>'
}
function chooseDay(){
  const d=+$('day').value
  options('site',base.available[d].map(i=>[i,places[i]]))
  $('hint').textContent=d===18?'复盘已经结束，只重演后续行动。':'确认后本机 4B 会重新计算提醒后的 '+(d===6?16:8)+' 份计划，等待世界保持原样。'
}
function reset(){
  base=archive.find(d=>d.seed===+$('seed').value)
  run=base;arm='wait'
  $('day').value=base.day
  chooseDay()
  $('status').textContent='正在查看已归档的本机推理结果。'
  render()
}
async function intervene(){
  if(busy)return
  busy=true
  const day=$('day').value,site=$('site').value
  const controls=document.querySelectorAll('#tools select,#tools button')
  controls.forEach(x=>x.disabled=true)
  $('status').textContent='准备两个世界…'
  try{
    const response=await fetch('/cue?seed='+base.seed+'&day='+day+'&site='+site,{method:'POST',headers:{'X-Island':'trial'}})
    if(!response.ok)throw Error(await response.text())
    let buffer='',total=0,result
    const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
    for(;;){
      const {value,done}=await reader.read()
      if(done)break
      buffer+=value
      const chunks=buffer.split('\n')
      buffer=chunks.pop()
      for(const s of chunks){
        const row=JSON.parse(s)
        if(row.error)throw Error(row.error)
        if('total' in row)total=row.total
        if(row.result)result=row.result
        $('status').textContent=total?'本机正在反思 · '+(row.done??0)+' / '+total:'重演中…'
      }
    }
    if(!result)throw Error('没有收到完整结果。')
    run=result;arm='cue'
    const c=run.results.C
    const changes=c.cue.log.filter((e,i)=>e.proposal.key!==c.wait.log[i].proposal.key)
    const count=new Set(changes.map(e=>e.id)).size
    $('status').textContent=total?'本机已完成 '+total+' 份新提案。与等待相比，'+count+' 位居民的执行规则有变化。结果仅保留在当前页面。':'复盘结束后引光，未调用模型。'
    render()
  }catch(e){$('status').textContent=e.message}
  finally{controls.forEach(x=>x.disabled=false);busy=false}
}
async function start(){
  const payload=await (await fetch('/data')).json()
  archive=payload.data
  options('seed',archive.map(d=>[d.seed,d.seed+' 岛']))
  options('who',names.map((n,i)=>[i,n]))
  $('seed').onchange=$('reset').onclick=reset
  $('who').onchange=()=>{id=+$('who').value;render()}
  $('case').onclick=()=>{
    for(let i=1;i<=8;i++){
      const next=(id+i)%8
      if(run.results.C[arm].metrics[next].change){id=next;break}
    }
    render()
  }
  for(const k of ['wait','cue'])$(k).onclick=()=>{arm=k;render()}
  $('run').onclick=intervene
  $('day').onchange=chooseDay
  $('change').onchange=actions
  const open=()=>{
    const [seed,who,which]=location.hash.slice(1).split('-')
    if(archive.some(x=>x.seed===+seed))$('seed').value=seed
    if(names[+who])id=+who
    reset()
    if(which==='cue'){arm='cue';render()}
  }
  window.onhashchange=()=>{if(!busy)open()}
  open()
}
start().catch(()=>{$('status').textContent='请启动 run.command 并使用本机地址打开。'})
