const $=id=>document.getElementById(id)
const names=['小岚','阿禾','小苔','阿栗','冬青','南星','小满','山茶']
const places=['绯果','青果','蜜果','野莓','山梨','朱樱']
const pct=x=>Math.round(x*100)+'%'
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const options=(id,items)=>$(id).replaceChildren(...items.map(([v,label])=>new Option(label,v)))
const examples=[
  [3301,0,52,'小岚 · 刚好赶回'],
  [3301,1,69,'阿禾 · 错过公粮'],
  [3301,3,11,'阿栗 · 扑空却吃饱'],
  [3301,0,83,'小岚 · 空袋出发']
]
let archive,base,run,id=0,arm='wait',trip=-1,busy=false
function routeBar(x,limit,scale){
  const at=n=>4+292*n/scale
  const pick=at(x.cost-x.back)
  return '<svg viewBox="0 0 300 23" role="img" aria-label="预计采完需 '+(x.cost-x.back)+' 步，往返 '+x.cost+' 步，距饭点 '+limit+' 步">'+
    '<path d="M4 12H296" stroke="currentColor" opacity=".14" stroke-width="6" stroke-linecap="round"/>'+
    '<path d="M4 12H'+pick+'" stroke="#efb04a" stroke-width="6"/>'+
    '<path d="M'+pick+' 12H'+at(x.cost)+'" stroke="#61ae99" stroke-width="6"/>'+
    '<circle cx="'+pick+'" cy="12" r="4" fill="#fff3cc" stroke="#ae682b"/>'+
    '<path d="M'+at(limit)+' 1V23" stroke="currentColor" stroke-width="2"/></svg>'
}
function actual(r){
  const fruit=r.pick?'第 '+r.pick+' 步采到':r.spared?'主动留果':r.empty?'扑空':'餐前还没采到'
  return fruit+' · '+(r.home?'第 '+r.home+' 步带回':'未及时带回')+' · '+(r.fed?'吃到'+r.via:'漏餐')
}
function story(rows){
  const switches=rows.filter(x=>x.other)
  $('tag').textContent='全年 '+rows.length+' 趟 · '+switches.length+' 次改道'
  $('only').disabled=!switches.length
  const filter=$('only').checked&&switches.length
  const items=rows.flatMap((r,i)=>!filter||r.other?[[i,'第 '+(i+1)+' 趟 · 第 '+Math.ceil(r.tick/160)+' 天'+(r.other?' ↗':'')]]:[])
  options('trip',items)
  if(!items.some(([i])=>i===trip))trip=items[0]?.[0]??-1
  $('trip').value=trip
  const i=$('trip').selectedIndex
  $('prev').disabled=i<=0
  $('next').disabled=i===items.length-1
  const r=rows[trip]
  if(!r){$('story').textContent='没有出发记录。';return}
  const left=r.deadline-r.tick+1
  const scale=Math.max(left,r.choice.cost,r.prior.cost)
  const path=(x,taken)=>'<section class="'+(taken?'taken':'')+'"><small>'+(taken?'实际选择':'原先首选')+' · 时间评分 +'+x.extra+'</small>'+
      '<b>'+places[x.site]+' <span>往返 '+x.cost+' 步</span></b>'+
      routeBar(x,left,scale)+'<p>去程 '+x.steps+' 步，采集 '+(x.cost-Math.max(x.steps,1)-x.back)+' 步，回程 '+x.back+' 步</p>'+
      '<p>及时采到 <strong>'+pct(x.pick.prob)+'</strong>　及时带回 <strong>'+pct(x.home.prob)+'</strong></p>'+
      '<p>相似记录　采到 '+x.pick.hits+' / '+x.pick.n+'　带回 '+x.home.hits+' / '+x.home.n+(x.cost>left?' · 回程时间不足':'')+'</p>'+
      (x.home.prob>x.pick.prob?'<p class="warn">两组样本不同，带回估计高于采到，存在矛盾。</p>':'')+'</section>'
  const compare=r.other?(r.fed===r.other.fed?'两条路的饥饱结果相同。':r.fed?'这次改道避免了一次漏餐。':'这次改道错过了一餐。'):''
  $('story').innerHTML='<div class="line space"><h3>还剩 '+left+' 步开饭</h3><small>第 '+r.tick+' 步出发 · 随身 '+r.bag+' 份 · 已连续漏 '+r.miss+' 餐</small></div>'+
    '<div class="paths">'+path(r.choice,true)+(r.other?path(r.prior,false):'')+'</div>'+
    '<p class="legend">金色为去程和采集，绿色为回程，竖线是第 '+r.deadline+' 步开饭。按出发时的路况估算。</p>'+
    '<div class="next"><strong>实际经历</strong><span>'+actual(r)+'</span></div>'+
    (r.other?'<details><summary>如果仍去'+places[r.prior.site]+'呢？</summary><div class="note">'+actual(r.other)+'。'+compare+'<br>只撤销这一趟的时间分，其余规则照常运行到开饭。</div></details>':'<p>考虑时间后，目的地没有变。</p>')
}
function render(){
  const worlds=run.worlds,now=worlds.C[arm],other=worlds.C[arm==='wait'?'cue':'wait']
  $('who').value=id
  $('heading').textContent=names[id]+'的饭前行程'
  for(const k of ['wait','cue'])$(k).setAttribute('aria-pressed',k===arm)
  story(now.people[id])
  const aTrips=worlds.C.wait.people[id],bTrips=worlds.C.cue.people[id]
  const first=Array.from({length:Math.max(aTrips.length,bTrips.length)},(_,i)=>i)
    .find(i=>aTrips[i]?.tick!==bTrips[i]?.tick||aTrips[i]?.choice.site!==bTrips[i]?.choice.site)
  const stop=r=>r?'第 '+r.tick+' 步去'+places[r.choice.site]:'没有再出发'
  $('difference').textContent=names[id]+(first==null?'在两边的出发时刻和地点都相同。':
    '的第 '+(first+1)+' 趟首次不同。等待时'+stop(aTrips[first])+'，提醒后'+stop(bTrips[first])+'。')
  $('jump').hidden=first==null||!now.people[id][first]
  $('jump').onclick=()=>{trip=first;$('only').checked=false;render()}
  for(const b of document.querySelectorAll('[data-case]')){
    const [seed,who,i]=examples[b.dataset.case]
    b.setAttribute('aria-pressed',run===base&&base.seed===seed&&arm==='wait'&&who===id&&i===trip)
  }
  $('cards').innerHTML=now.log.filter(e=>e.id===id).map(e=>{
    const p=e.proposal
    return '<article><small>第 '+e.d+' 天</small><h3>'+esc(p.goal??'原机制')+'</h3><p>'+esc(p.reflection??p.reason)+'</p><ul>'+
      p.rules.map(r=>'<li>'+r.when+' · '+(r.action.startsWith('果')?places[+r.action[1]]:r.action)+'<b>'+(r.weight>0?'+':'')+r.weight+'</b></li>').join('')+'</ul>'+
      '<details><summary>核对记录与模型原文</summary><p>'+esc(e.info)+'</p><p>'+esc(e.report||'尚未加入成绩单')+'</p><p>'+esc(p.raw)+'</p></details></article>'
  }).join('')
  const a=now.end[id],b=other.end[id]
  $('contrast').textContent='第 '+run.day+' 天日暮，'+(arm==='cue'?'本世界提醒小岚去'+places[run.target]:'本世界一直等待')+'。限时组中，'+names[id]+'全年采到 '+a[0]+' 份，漏 '+a[1]+' 餐，'+(a[3]?'活到年末':'年内离世')+'。另一边采到 '+b[0]+' 份，漏 '+b[1]+' 餐，'+(b[3]?'活到年末':'年内离世')+'。'
  const pair=worlds.C
  $('meals').innerHTML=['wait','cue'].map(k=>{
    const list=pair[k].meals[id],alive=pair[k].end[id][3]
    const marks=Array.from({length:48},(_,i)=>{
      const value=list[i],state=value==null?'离世后':value?'吃到':'漏餐'
      return '<i class="'+(value==null?'gone':value?'fed':'miss')+'" title="第 '+(i+1)+' 餐 · '+state+'"></i>'
    })
    const label=alive?'活到年末':'第 '+list.length+' 餐离世'
    return '<div class="meal"><span>'+(k==='wait'?'等待':'提醒')+' · '+label+'</span><div class="marks" role="img" aria-label="'+
      list.flatMap((v,i)=>v?[]:[i+1]).join('、')+' 餐未吃到">'+marks.join('')+'</div></div>'
  }).join('')
  const changed=names.flatMap((name,i)=>pair.wait.end[i][3]===pair.cue.end[i][3]?[]:
    ['<button data-person="'+i+'" aria-pressed="'+(id===i)+'">'+name+' · '+(pair.cue.end[i][3]?'提醒后存活':'等待时存活')+'</button>'])
  $('survivors').innerHTML=changed.length?'两边结局不同的居民 '+changed.join(''):'两边活到年末的居民相同。'
  $('survivors').onclick=e=>{
    if(e.target.dataset.person==null)return
    id=+e.target.dataset.person;trip=-1;render()
  }
  $('table').innerHTML='<table><thead><tr><th>机制</th><th>存活</th><th>漏餐</th><th>采到</th><th>赠粮</th></tr></thead><tbody>'+
    [['A','三餐学习'],['B','个人线索'],['C','限时学习']].map(([k,name])=>{
      const sum=i=>worlds[k][arm].end.reduce((v,p)=>v+p[i],0)
      return '<tr><th>'+name+'</th><td>'+sum(3)+' / 8</td><td>'+sum(1)+'</td><td>'+sum(0)+'</td><td>'+sum(2)+'</td></tr>'
    }).join('')+'</tbody></table>'
}

function sites(){
  options('site',base.available[$('day').value].map(i=>[i,places[i]]))
}
function reset(){
  run=base=archive.find(d=>d.seed===+$('seed').value)
  arm='wait';trip=-1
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
    run=result;arm='cue';trip=-1
    $('status').textContent='已完成 · 本机新生成 '+calls+' 份提案，其余复用相同输入的记录。'
    render()
  }catch(e){$('status').textContent=e.message}
  finally{busy=false;controls.forEach(b=>b.disabled=false)}
}
async function start(){
  archive=(await (await fetch('/data')).json()).data
  options('seed',archive.map(x=>[x.seed,x.seed+' 岛']))
  options('who',names.map((n,i)=>[i,n]))
  $('who').onchange=()=>{id=+$('who').value;trip=-1;render()}
  $('seed').onchange=$('reset').onclick=reset
  $('day').onchange=sites
  $('open').onclick=()=>{$('custom').hidden=!$('custom').hidden}
  $('run').onclick=intervene
  for(const k of ['wait','cue'])$(k).onclick=()=>{arm=k;trip=-1;render()}
  $('trip').onchange=()=>{trip=+$('trip').value;render()}
  $('only').onchange=render
  for(const [name,delta] of [['next',1],['prev',-1]])$(name).onclick=()=>{
    $('trip').selectedIndex+=delta
    $('trip').onchange()
  }
  function pick(index){
    $('only').checked=true
    const [seed,who,i]=examples[index]
    $('seed').value=seed;id=who;reset()
    trip=i;render()
  }
  document.querySelector('nav').innerHTML=examples.map((x,i)=>'<button data-case="'+i+'">'+x[3]+'</button>').join('')
  for(const b of document.querySelectorAll('[data-case]'))b.onclick=()=>pick(+b.dataset.case)
  function open(){
    if(busy)return
    const [seed,who,i,branch]=location.hash.slice(1).split('-')
    if(!seed||!archive.some(x=>x.seed===+seed)||!names[+who])return pick(0)
    $('seed').value=seed;id=+who;reset()
    arm=branch==='cue'?'cue':'wait';trip=+i-1
    $('only').checked=!!run.worlds.C[arm].people[id][trip]?.other
    render()
  }
  window.onhashchange=open
  open()
}
start().catch(()=>{$('status').textContent='请用 run.command 启动本机服务。'})
