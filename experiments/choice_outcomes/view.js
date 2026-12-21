const $=id=>document.getElementById(id)
const names=['小岚','阿禾','小苔','阿栗','冬青','南星','小满','山茶']
const offline=location.protocol==='file:'
let data=examples[0],who=6,time=3,selected=0,request=0
const options=(id,items)=>$(id).replaceChildren(...items.map(([value,label])=>new Option(label,value)))
options('who',names.map((s,i)=>[i,s]))
options('seed',(offline?examples.map(d=>d.seed):Array.from({length:200},(_,i)=>i+3001)).map(n=>[n,n+' 岛']))
if(offline)for(const id of ['day','site','run'])$(id).disabled=true
const sign=n=>n>0?'+'+n:String(n)
const answer=n=>n?'分一份':'留下'
const day=t=>Math.ceil(t/160)
const date=t=>'第 '+day(t)+' 天'
const rowsOf=p=>p.rows.filter(r=>r.end<=960*(time+1))
function estimate(rows){
  const cells=[[],[],[],[]]
  for(const r of rows)cells[r.cell].push([r.give,r.self/3])
  return Preference.estimate(cells)
}
function panel(arm){
  const p=data[arm]?.[who],cue=arm==='cue'
  const title='<small>'+(cue?'给小岚引光':'一直等待')+'</small>'
  if(!p)return '<article>'+title+'<h3>没有可用的引光机会</h3></article>'
  const score=p.points[time],rows=rowsOf(p)
  const total=time===3?'<p>全年赠出 '+p.given+' 份　·　漏餐 '+p.missed+' 次</p>':''
  if(score===null)return '<article>'+title+'<h3>已离世</h3><p>未纳入这次测试</p>'+total+'</article>'
  const result=p.gifts[time]
  const changed=result!==p.zero
  return '<article class="'+arm+'">'+title+'<h3 class="choice">'+answer(result)+'</h3>'+
    '<b class="bias">偏好 '+sign(score)+'</b><p>分粮门槛 '+(50+score)+'　·　'+(changed?'关闭学习会改为「'+answer(p.zero)+'」':'关闭学习也会这样选')+'</p>'+
    '<p>'+rows.length+' 次经历中，'+estimate(rows).matched+' 次可比较</p>'+total+'</article>'
}
function details(p,rows){
  const r=rows[selected]
  if(!r){$('detail').innerHTML='暂时没有结算完三餐的经历。';return}
  const other=r.other
  const outcome=x=>'吃到 '+x.self+' / 3 餐，收到对方回赠 '+x.returned+' 次'+(x.later?'，后来又给了对方 '+x.later+' 份':'')
  const v=estimate(rows.filter(x=>x!==r)).score
  const lines=['<strong>'+date(r.tick)+' · 第 '+r.tick+' 步，面对'+names[r.to]+'，'+names[who]+(r.give?'分出了一份':'暂时留了下来')+'</strong>',
    '<p>后来自己'+outcome(r)+'。'+(r.visible?'有 '+r.visible+' 餐能看见对方，其中对方吃到了 '+r.peer+' 餐。':'没有看见对方进餐。')+'</p>']
  lines.push('<p>当时的偏好为 '+sign(r.score)+'，到'+date(r.end)+'三餐结算后变为 '+sign(estimate(rows.slice(0,selected+1)).score)+'。</p>')
  if(other)lines.push('<p class="opposite">如果当时'+(r.give?'留下':'分享')+'，自己会'+outcome(other)+'。这条分支只有你能看见。</p>')
  if(p.points[time]!==null)lines.push('<p id="minus">单独拿掉这条记录再算，偏好为 '+sign(v)+'，遇见陌生人会「'+answer(50+v>=p.roll)+'」。</p>')
  $('detail').innerHTML=lines.join('')
}
function journal(){
  const p=data[$('arm').value]?.[who]
  $('title').textContent=names[who]+'的三餐记录'
  $('intro').textContent='选择一段经历，查看后三餐。等待世界会额外复演首次选择和首次带着偏好做的选择。'
  if(!p){$('records').replaceChildren();$('detail').textContent='没有对应的引光世界。';return}
  const rows=rowsOf(p)
  if(selected<0||selected>=rows.length)selected=0
  $('records').innerHTML=rows.map((r,i)=>'<button data-record="'+i+'" aria-pressed="'+(selected===i)+'">'+date(r.tick)+' · '+answer(r.give)+(r.other?' ↔':'')+'</button>').join('')
  details(p,rows)
}
function render(){
  $('who').value=who
  for(const b of document.querySelectorAll('[data-time]'))b.setAttribute('aria-pressed',+b.dataset.time===time)
  for(const b of document.querySelectorAll('[data-pick]'))b.setAttribute('aria-pressed',b.dataset.pick===[data.seed,who].join(','))
  const p=data.wait[who]
  $('note').textContent='第 '+6*(time+1)+' 天的测试里，'+names[who]+'有两份粮，身边的旅人空着手。两人刚吃过饭，此前从未见过。这次抽到 '+p.roll+'，门槛达到这个数就会分享。'
  $('worlds').innerHTML=panel('wait')+panel('cue')
  journal()
}
function show(d){
  data=d
  $('seed').value=d.seed
  $('day').value=d.day
  options('site',d.sites)
  $('site').value=d.target
  $('run').disabled=offline||!d.sites.length
  $('arm').value='wait'
  selected=0
  $('status').textContent=(offline?'离线案例 · 启动 run.command 可自选岛屿和时刻。':'')+
    (d.target===null?'此时没有可用的引光机会。':d.seed+' 岛 · 第 '+d.day+' 天日暮，只提醒小岚去'+$('site').selectedOptions[0].text+'一次。')
  render()
}
async function load(changeSite=false){
  const id=++request,seed=+$('seed').value,day=+$('day').value
  if(offline){show(examples.find(d=>d.seed===seed));return}
  $('status').textContent='正在重演两个世界…'
  $('run').disabled=true
  $('site').disabled=true
  try{
    const res=await fetch('/trial?seed='+seed+'&day='+day+(changeSite?'&site='+$('site').value:''))
    if(!res.ok)throw Error()
    const d=await res.json()
    if(id===request)show(d)
  }catch{
    if(id===request){show(data);$('status').textContent='重演失败，已恢复上次对照。'}
  }finally{if(id===request)$('site').disabled=false}
}
$('seed').onchange=$('day').onchange=()=>load()
$('run').onclick=()=>load(true)
$('who').onchange=()=>{who=+$('who').value;selected=0;render()}
$('arm').onchange=()=>{selected=0;journal()}
document.addEventListener('click',e=>{
  const d=e.target.dataset
  if(d.pick){
    request++
    const [seed,id]=d.pick.split(',').map(Number)
    who=id;time=3
    $('site').disabled=offline
    show(examples.find(x=>x.seed===seed))
    if(seed===3058){selected=data.wait[id].rows.findIndex(r=>r.score&&r.other);journal()}
  }
  if(d.time!==undefined){time=+d.time;selected=0;render()}
  if(d.record!==undefined){selected=+d.record;journal()}
})
show(data)
function openCase(){
  const seed=Number(location.hash.slice(1))
  const item=[...document.querySelectorAll('[data-pick]')].find(b=>+b.dataset.pick.split(',')[0]===seed)
  if(item)item.click()
}
window.addEventListener('hashchange',openCase)
openCase()
