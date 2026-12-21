const $=id=>document.getElementById(id)
const names=['小岚','阿禾','小苔','阿栗','冬青','南星','小满','山茶']
const places=['绯果','青果','蜜果','野莓','山梨','朱樱']
const pct=x=>Math.round(x*100)+'%'
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const options=(id,items)=>$(id).replaceChildren(...items.map(([v,label])=>new Option(label,v)))
const outcome=v=>v==null?'未结算':v?'采到了':'扑空了'
let archive,base,run,id=7,arm='wait',trip=1,busy=false

function story(person){
  const rows=person.trips
  if(!rows[trip])trip=0
  $('trips').innerHTML=rows.map((r,i)=>'<button data-trip="'+i+'" aria-pressed="'+(i===trip)+'">第 '+Math.ceil(r.tick/160)+' 天 · '+(r.use?'计划':'原路')+'</button>').join('')
  const r=rows[trip]
  $('tag').textContent='全年 '+rows.length+' 次分歧'
  if(!r){
    $('story').textContent='这一年，计划与原路没有在实际出发时发生分歧。'
    return
  }
  const path=plan=>{
    const taken=r.use===plan
    return '<section class="'+(taken?'taken':'')+'"><small>'+(plan?'复盘计划':'原有经验')+' · '+(taken?'实际选择':'玩家复演')+'</small><b>'+places[plan?r.plan:r.base]+'</b>'+
      '<p>出发前预计采到 '+pct(plan?r.p:r.b)+'</p><p>'+(taken?'本人看到 · '+(r.result==null?r.missing??'尚未结算':outcome(r.result)):'如果改走 · '+(r.other==null?r.unpaired:outcome(r.other)))+'</p></section>'
  }
  const changed=r.use!==(r.draw<.5)
  $('story').innerHTML='<div class="line space"><h3>第 '+(trip+1)+' 次分歧 · '+names[id]+(r.use?'听了计划':'沿用原路')+'</h3><small>第 '+r.tick+' 步</small></div>'+
    '<div class="paths">'+path(true)+path(false)+'</div>'+
    '<div class="next"><strong>采纳计划的概率</strong><b>'+pct(r.trust)+' → '+pct(r.after??r.trust)+'</b><span>'+(r.result==null?'未获得有效证据':'只用这一趟的亲历更新')+'</span></div>'+
    '<p>这次抽到 '+(r.draw*100).toFixed(1)+'%。抽样低于采纳概率就按计划走。'+(changed?'如果一直五五开，就会走另一条路。':'如果一直五五开，这次选择也相同。')+'</p>'+
    (r.other!=null&&r.other===r.result?'<div class="note">两条路结果相同。居民只看见自己那一边，可能会高估这次选择的影响。</div>':'')
}
function render(){
  const worlds=run.worlds,now=worlds.C[arm],other=worlds.C[arm==='wait'?'cue':'wait']
  $('who').value=id
  $('heading').textContent=names[id]+'会听谁的？'
  for(const k of ['wait','cue'])$(k).setAttribute('aria-pressed',k===arm)
  for(const b of document.querySelectorAll('[data-case]'))b.setAttribute('aria-pressed',run===base&&base.seed===3301&&arm==='wait'&&+b.dataset.case===id)
  story(now.people[id])
  $('cards').innerHTML=now.log.filter(e=>e.id===id).map(e=>{
    const p=e.proposal
    return '<article><small>第 '+e.d+' 天</small><h3>'+esc(p.goal??'原机制')+'</h3><p>'+esc(p.reflection??p.reason)+'</p><ul>'+
      p.rules.map(r=>'<li>'+r.when+' · '+(r.action.startsWith('果')?places[+r.action[1]]:r.action)+'<b>'+(r.weight>0?'+':'')+r.weight+'</b></li>').join('')+'</ul>'+
      '<details><summary>核对记录与模型原文</summary><p>'+esc(e.info)+'</p><p>'+esc(e.report||'尚未加入成绩单')+'</p><p>'+esc(p.raw)+'</p>'+
      (e.blind?'<p>遮住成绩单后 · '+esc(e.blind.key)+'</p>':'')+'</details></article>'
  }).join('')
  const a=now.end[id],b=other.end[id]
  $('contrast').textContent='第 '+run.day+' 天日暮，'+(arm==='cue'?'本世界提醒小岚去'+places[run.target]:'本世界一直等待')+'。逐趟核验组中，'+names[id]+'全年采到 '+a[0]+' 份，漏 '+a[1]+' 餐。另一边采到 '+b[0]+' 份，漏 '+b[1]+' 餐。'
  $('table').innerHTML='<table><thead><tr><th>机制</th><th>存活</th><th>漏餐</th><th>采到</th><th>赠粮</th></tr></thead><tbody>'+
    [['A','三餐学习'],['B','模型复盘'],['C','复盘＋逐趟核验']].map(([k,name])=>{
      const sum=i=>worlds[k][arm].end.reduce((v,p)=>v+p[i],0)
      return '<tr><th>'+name+'</th><td>'+sum(3)+' / 8</td><td>'+sum(1)+'</td><td>'+sum(0)+'</td><td>'+sum(2)+'</td></tr>'
    }).join('')+'</tbody></table>'
}

function sites(){
  options('site',base.available[$('day').value].map(i=>[i,places[i]]))
}
function reset(){
  run=base=archive.find(d=>d.seed===+$('seed').value)
  arm='wait';trip=0
  $('day').value=run.day
  sites()
  $('status').textContent='原档 · 第 '+run.day+' 天日暮提醒小岚去'+places[run.target]+'，可对照一直等待。'
  render()
}
async function intervene(){
  if(busy)return
  const url='/cue?seed='+base.seed+'&day='+$('day').value+'&site='+$('site').value
  const controls=document.querySelectorAll('#tools button,#tools select,nav button')
  controls.forEach(b=>b.disabled=true)
  busy=true
  $('status').textContent='核对两条世界线…'
  try{
    const res=await fetch(url,{method:'POST',headers:{'X-Island':'trial'}})
    if(!res.ok)throw Error(await res.text())
    const reader=res.body.pipeThrough(new TextDecoderStream()).getReader()
    let buffer='',result,calls=0
    for(;;){
      const {done,value}=await reader.read()
      if(done)break
      const parts=(buffer+value).split('\n')
      buffer=parts.pop()
      for(const s of parts){
        const m=JSON.parse(s)
        if(m.error)throw Error(m.error)
        if(m.result){result=m.result;calls=m.calls}
        else $('status').textContent=m.done?'本机已生成 '+m.done+' 份新提案…':'正在重算，最多需要 '+m.limit+' 份新提案…'
      }
    }
    if(!result)throw Error('重演未完成')
    run=result;arm='cue';trip=0
    $('status').textContent='已完成 · 本机新生成 '+calls+' 份提案，其余复用相同输入的记录。'
    render()
  }catch(e){$('status').textContent=e.message}
  finally{busy=false;controls.forEach(b=>b.disabled=false)}
}
async function start(){
  archive=(await (await fetch('/data')).json()).data
  options('seed',archive.map(x=>[x.seed,x.seed+' 岛']))
  options('who',names.map((n,i)=>[i,n]))
  $('who').onchange=()=>{id=+$('who').value;trip=0;render()}
  $('seed').onchange=$('reset').onclick=reset
  $('day').onchange=sites
  $('open').onclick=()=>{$('custom').hidden=!$('custom').hidden}
  $('run').onclick=intervene
  for(const k of ['wait','cue'])$(k).onclick=()=>{arm=k;trip=0;render()}
  $('trips').onclick=e=>{if(e.target.dataset.trip!=null){trip=+e.target.dataset.trip;render()}}
  function pick(who){
    $('seed').value='3301';id=who;reset()
    trip=who===4?2:1;render()
  }
  for(const b of document.querySelectorAll('[data-case]'))b.onclick=()=>pick(+b.dataset.case)
  function open(){
    if(busy)return
    const [seed,who,i,branch]=location.hash.slice(1).split('-')
    if(!archive.some(x=>x.seed===+seed)||!names[+who])return pick(7)
    $('seed').value=seed;id=+who;reset()
    arm=branch==='cue'?'cue':'wait';trip=+i-1;render()
  }
  window.onhashchange=open
  open()
}
start().catch(()=>{$('status').textContent='请用 run.command 启动本机服务。'})
