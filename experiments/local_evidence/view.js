const $=id=>document.getElementById(id)
const names=['小岚','阿禾','小苔','阿栗','冬青','南星','小满','山茶']
const places=['绯果','青果','蜜果','野莓','山梨','朱樱']
const pct=x=>Math.round(x*100)+'%'
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const options=(id,items)=>$(id).replaceChildren(...items.map(([v,label])=>new Option(label,v)))
const outcome=v=>v==null?'未结算':v?'采到了':'扑空了'
let archive,base,run,id=7,arm='wait',trip=1,busy=false

const examples=[
  [3302,0,3,'小岚 · 途中变了'],
  [3301,5,2,'南星 · 错怪自己？'],
  [3303,7,1,'山茶 · 可能误判'],
  [3301,0,0,'小岚 · 证据不足']
]
function explain(r){
  if(r.result==null)return '这一趟没有可核对的采集结果，不更新。'
  if(r.peer!=null)return '第 '+r.end+' 步，和'+names[r.peer]+'同时采摘，一人有收获，一人扑空。无法判断是不是运气。'
  if(r.reason==='环境变化'){
    const sight=x=>'第 '+x.t+' 步看到'+(x.present?'有果':'空枝')
    return sight(r.previous)+'，'+sight(r.last)+'。变化与亲历相符，原因仍不清楚。'
  }
  if(r.reason==='可能误判')return '选了估计较低的路线又扑空，另一条路原估计有至少六成把握。'
  if(r.reason==='可能选对')return '选了估计较高的路线且采到了，另一条路原估计最多四成把握。'
  if(Math.min(r.planInfo.n,r.baseInfo.n)<3)return '至少一边的相似经历不足三次。'
  if(!r.gap)return '两边的估计相差不到十个百分点。'
  return '虽然有倾向，这次结果仍不足以给选路方式打分。'
}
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
    const taken=r.use===plan,x=plan?r.planInfo:r.baseInfo
    return '<section class="'+(taken?'taken':'')+'"><small>'+(plan?'复盘计划':'原有经验')+' · '+(taken?'实际选择':'没有去')+'</small><b>'+places[plan?r.plan:r.base]+' <span>'+pct(x.chance)+'</span></b>'+
      '<meter aria-label="预计采到的概率" value="'+x.chance+'"></meter><p>'+x.steps+' 步 · '+(x.cell&2?'今天有果讯':'今天无果讯')+'</p><p>相似经历 '+x.n+' 趟，采到 '+x.hits+' 次</p></section>'
  }
  const gap=x=>(x>0?'+':'')+Math.round(x*100)
  const check=r.other==null?r.unpaired:'如果改去'+places[r.use?r.base:r.plan]+'，'+outcome(r.other)+'。'+
    (r.other===r.result?'两条路结果相同，不能据此给这次选路记功或记过。':'两条路结果不同，只能说明这一次选择有影响。')
  $('story').innerHTML='<div class="line space"><h3>第 '+(trip+1)+' 次分歧 · '+names[id]+(r.use?'听了计划':'沿用原路')+'</h3><small>第 '+r.tick+' 步出发 · 预计能采到的概率</small></div>'+
    '<div class="paths">'+path(true)+path(false)+'</div>'+
    '<div class="next"><strong>'+(r.result==null?r.missing??'尚未结算':outcome(r.result))+'</strong><b>'+(r.reason??'没有评分')+'</b><span>'+explain(r)+'</span></div>'+
    '<p>计划相对原路的长期评分差（百分点）　'+gap(r.priorGap)+' → '+gap(r.nextGap??r.priorGap)+'　·　本次采纳计划的概率 '+pct(r.trust)+'</p>'+
    '<details><summary>如果走另一条路呢？</summary><div class="note">'+check+' 只有玩家能看到这次复演。</div></details>'
}
function accuracy(people){
  const rows=people.flatMap(p=>p.trips).filter(r=>r.result!=null)
  const error=fn=>(rows.reduce((s,r)=>s+(fn(r)-r.result)**2,0)/rows.length).toFixed(3)
  return rows.length?'本岛当前分支的 '+rows.length+' 次有效分歧中，个人线索的平均平方误差为 '+error(r=>r.use?r.p:r.b)+'，按旧方法重估同一批经历为 '+error(r=>r.use?r.old.p:r.old.b)+'。越低越准。':'没有有效分歧。'
}
function render(){
  const worlds=run.worlds,now=worlds.C[arm],other=worlds.C[arm==='wait'?'cue':'wait']
  $('who').value=id
  $('heading').textContent=names[id]+'的选路手记'
  for(const k of ['wait','cue'])$(k).setAttribute('aria-pressed',k===arm)
  for(const b of document.querySelectorAll('[data-case]')){
    const [seed,who,i]=examples[b.dataset.case]
    b.setAttribute('aria-pressed',run===base&&base.seed===seed&&arm==='wait'&&who===id&&i===trip)
  }
  $('accuracy').textContent=accuracy(now.people)
  story(now.people[id])
  const groups=new Map()
  for(const [who,p] of now.people.entries()){
    for(const r of p.encounters){
      const key=r.tick+'-'+r.site
      if(!groups.has(key))groups.set(key,{tick:r.tick,site:r.site,got:new Set(),missed:new Set()})
      const g=groups.get(key)
      g[r.result?'got':'missed'].add(names[who])
      g[r.result?'missed':'got'].add(names[r.peer])
    }
  }
  $('ordinary').hidden=!groups.size
  $('encounters').replaceChildren(...[...groups.values()].sort((a,b)=>a.tick-b.tick).map(r=>{
    const p=document.createElement('p')
    p.textContent='第 '+r.tick+' 步 · '+places[r.site]+'　'+[...r.got].join('、')+'采到了，'+[...r.missed].join('、')+'扑空了。'
    return p
  }))
  $('encounters').insertAdjacentHTML('afterbegin','<p>同一格上有人采到、有人扑空。先后顺序可能影响了结果。没有选路分歧时，只更新采到的概率，不给选路方式打分。</p>')
  $('cards').innerHTML=now.log.filter(e=>e.id===id).map(e=>{
    const p=e.proposal
    return '<article><small>第 '+e.d+' 天</small><h3>'+esc(p.goal??'原机制')+'</h3><p>'+esc(p.reflection??p.reason)+'</p><ul>'+
      p.rules.map(r=>'<li>'+r.when+' · '+(r.action.startsWith('果')?places[+r.action[1]]:r.action)+'<b>'+(r.weight>0?'+':'')+r.weight+'</b></li>').join('')+'</ul>'+
      '<details><summary>核对记录与模型原文</summary><p>'+esc(e.info)+'</p><p>'+esc(e.report||'尚未加入成绩单')+'</p><p>'+esc(p.raw)+'</p></details></article>'
  }).join('')
  const a=now.end[id],b=other.end[id]
  $('contrast').textContent='第 '+run.day+' 天日暮，'+(arm==='cue'?'本世界提醒小岚去'+places[run.target]:'本世界一直等待')+'。个人线索组中，'+names[id]+'全年采到 '+a[0]+' 份，漏 '+a[1]+' 餐。另一边采到 '+b[0]+' 份，漏 '+b[1]+' 餐。'
  $('table').innerHTML='<table><thead><tr><th>机制</th><th>存活</th><th>漏餐</th><th>采到</th><th>赠粮</th></tr></thead><tbody>'+
    [['A','三餐学习'],['B','逐趟核验'],['C','个人线索']].map(([k,name])=>{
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
  function pick(index){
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
    arm=branch==='cue'?'cue':'wait';trip=+i-1;render()
  }
  window.onhashchange=open
  open()
}
start().catch(()=>{$('status').textContent='请用 run.command 启动本机服务。'})
