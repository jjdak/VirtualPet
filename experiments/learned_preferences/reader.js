'use strict'
const $=id=>document.getElementById(id)
const names=['小岚','阿禾','小苔','阿栗','冬青','南星','小满','山茶']
const fruit=['绯果','青果','蜜果','野莓','山梨','朱樱']
const records=[...worlds,winterCase]
const hosted=location.protocol==='http:' && ['localhost','127.0.0.1'].includes(location.hostname)
const signed=n=>n>0?'+'+n:String(n)
const result=gift=>gift?'给一份':'留下'
const pressed=(id,x)=>$(id).setAttribute('aria-pressed',String(x))
const row=()=>records.find(r=>r[0]===+$('pair').value)
const segment=(t,day,exclude)=>{
  if(!t||t.length<day*2)return null
  return Preference.learn(t,day,exclude)
}
let at=18,mode='lives',custom=null,request=0
for(const r of records)$('pair').add(new Option(r[0]+(r[0]===2089?' · 追加':''),r[0]))
names.forEach((name,i)=>$('who').add(new Option(name,i)))

const removed=[null,null]
function render(retain=false){
  if(retain!==true)removed.fill(null)
  const [seed,sites,people,trials,year]=row()
  const id=+$('who').value,land=+$('land').value,to=(id+1)%8
  const [roll,...tapes]=people[id]
  const cue=mode==='cue'
  const customCue=cue && custom
  const omit=$('memory').value==='omit'?to:-1,zero=$('memory').value==='none'
  const hunger=+$('hunger').value,bond=+$('bond').value
  const selected=cue?[land,land+2]:[0,1]
  const lightDay=customCue?custom.day:1
  const target=customCue?custom.target:sites[land]
  const labels=cue?['一直等待','第 '+lightDay+' 天提示'+fruit[target]]:['甲岛 · '+seed,'乙岛 · '+(seed+100)]
  const header=cue?(land?'乙岛':'甲岛')+'上的平行世界':'同一出生条件 · 不同岛屿'
  $('controls').hidden=!cue
  pressed('lives',!cue);pressed('cue',cue)
  document.querySelectorAll('[data-at]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.at===at)))
  $('tag').textContent=(seed===2089?'追加样本　':'')+header
  $('question').textContent=names[id]+'会分给'+names[to]+'一份粮吗？'
  $('conditions').textContent='同一现场　·　'+names[id]+'有两份粮，没漏餐。'+names[to]+'在身旁，手里没有粮。两边抽样值都是 '+roll+'。'
  const choices=[]
  $('cards').replaceChildren();$('evidence').replaceChildren()
  selected.forEach((slot,i)=>{
    const tape=customCue?custom[i?'hint':'wait'].mem[id]:tapes[slot]
    const live=customCue?custom[i?'hint':'wait'].year[id]:year[slot][id]
    const data=segment(tape,at,omit)
    const card=document.createElement('article'),facts=document.createElement('div')
    $('cards').append(card);$('evidence').append(facts)
    if(!data){
      choices.push(null)
      card.innerHTML='<h3>'+labels[i]+'</h3><p>此人在检查日前已离世，不再作答。</p>'
      return
    }
    const {selected:effective,strongest}=influence(Preference,tape,at,omit,removed[i])
    const score=zero?0:effective.score,cut=Preference.threshold(score,hunger,bond)
    const gift=roll<=cut
    choices.push({gift,score})
    const pct=Preference.willingness(score,hunger,bond)/130*100
    const path=[6,12,18].map(d=>{
      const e=segment(tape,d,omit) && influence(Preference,tape,d,omit,removed[i]).selected
      return '<span>第 '+d+' 天<b>'+(d>at||!e?'—':signed(zero?0:e.score))+'</b></span>'
    }).join('')
    const measure=zero?'已清零':!effective.matched?'缺少可比经历':'意愿调整 '+signed(score)
    card.innerHTML='<div class="decide"><h3>'+labels[i]+'</h3><span class="decision">'+result(gift)+'</span></div>'+
      '<div class="meterline"><span>'+measure+'</span><b>分粮线 '+cut+'</b></div>'+
      '<div class="track"><div class="fill"></div><div class="pin"></div></div>'+
      '<div class="ticks">'+path+'</div><small>有 '+effective.seen+' 次完整观察，其中 '+effective.matched+' 次能在相同条件下比较</small>'
    card.querySelector('.fill').style.width=pct+'%'
    card.querySelector('.pin').style.left=((roll+.5)/130*100)+'%'
    if(strongest && !zero){
      const ev=document.createElement('div'),button=document.createElement('button')
      ev.className='influence'
      const {i:meal,peer,self,other,next,reduced}=strongest
      ev.textContent='第 '+(1+Math.floor(meal/2))+' 天第 '+(1+meal%2)+' 餐，'+names[id]+(self?'吃上了':'漏餐')+'，'+
        names[peer]+(other?'吃上了':'漏餐')+'。下一餐'+names[id]+(next?'吃上了。':'漏餐。')
      button.textContent=removed[i]===null?'拿掉这条记录，试试 '+signed(reduced.score)+' 分':'恢复记录，回到 '+signed(data.score)+' 分'
      button.onclick=()=>{removed[i]=removed[i]===null?meal:null;render(true)}
      ev.append(button);card.append(ev)
    }
    const groups=Preference.groups(tape,at,omit)
    const lines=groups.flatMap((g,j)=>{
      const total=v=>g.filter(r=>r[0]===v)
      const ratio=v=>total(v).filter(r=>r[1]).length+'/'+total(v).length
      if(!total(0).length||!total(1).length)return []
      return ['<p>'+['春','夏','秋'][j>>1]+'天，自己'+(j%2?'吃上':'漏餐')+'时，看到同伴吃上之后，下一餐自己吃上 '+ratio(1)+' 次。看到同伴漏餐之后为 '+ratio(0)+' 次。</p>']
    })
    facts.innerHTML='<b>'+labels[i]+'</b>'+(lines.join('')||'<p>还没有两种情况都看到的记录。</p>')+
      '<p>原人生全年共赠粮 '+live[0]+' 次，漏餐 '+live[1]+' 次，'+(live[2]?'度过冬天。':'年内离世。')+'全年统计不参与当前选择。</p>'
  })
  const [a,b]=choices
  $('verdict').textContent=(!a||!b)?'资料不全，跳过比较。':a.gift!==b.gift?'同一份粮，两次选择不同。黑线是两边共用的抽样值。':
    a.score===b.score?'两边的分粮意愿相同。':'意愿相差 '+Math.abs(a.score-b.score)+' 分，这次仍做出相同选择。'
  showWinter(seed,id,trials)
}

function showWinter(seed,id,trials){
  const matches=trials.filter(r=>r.id===id&&r.gifts[1]!==null)
  $('winter-title').textContent=names[id]+(matches.length?'有 '+matches.length+' 次符合条件的相遇':'没有遇到符合条件的分粮现场')
  const intro='固定甲岛等待世界的实际现场，只替换甲、乙两段等待经历。这里不随上面的条件调整。'
  const notes=matches.map(e=>{
    const [a,b]=e.gifts
    const trace=seed===2089&&e.t===2901?'抽样值 '+winterDraw+'，两边的分粮线分别为 50 和 45。':''
    return '第 '+e.t+' 步，面对'+names[e.to]+'，甲岛经历会'+result(a)+'，乙岛经历会'+result(b)+'。'+trace
  })
  $('winter-body').textContent=intro+(notes.join('')||'没有机会，不代表不愿意给。')
}

function reset(){
  at=18;$('memory').value='all';$('bond').value='0';$('hunger').value='0'
  render()
}

async function requestTrial(apply=false){
  const number=++request
  const [seed,sites]=row(),land=+$('land').value,day=+$('day').value
  custom=null
  $('status').textContent=''
  if(!apply)$('site').replaceChildren(new Option(fruit[sites[land]],sites[land]))
  $('apply').disabled=$('site').disabled=true
  $('day').disabled=!hosted
  render()
  if(mode!=='cue')return
  if(!hosted){$('status').textContent='离线回看第 1 天的引光。运行 run.command 可更换时刻和地点。';return}
  $('status').textContent='正在从分岔点重演…'
  try{
    const url=new URL('/trial',location.href)
    for(const [k,v] of Object.entries({seed,land,day}))url.searchParams.set(k,v)
    if(apply)url.searchParams.set('site',$('site').value)
    const response=await fetch(url)
    if(!response.ok)throw Error('引光失败')
    const data=await response.json()
    if(number!==request)return
    if(!data.options.length){$('status').textContent='这一天无法引光。下方保留第 1 天的对照。';return}
    $('site').replaceChildren(...data.options.map(([id,name])=>new Option(name,id)))
    $('site').value=data.target
    custom={...data,day}
    $('apply').disabled=$('site').disabled=false
    $('status').textContent='两边共享提示之前的经历。'
    render()
  }catch(e){
    if(number===request)$('status').textContent='无法重演，显示第 1 天归档。请用 run.command 启动。'
  }
}
function openCase(seed,id,tab){
  $('pair').value=seed;$('who').value=id;$('land').value='1';$('day').value='1'
  mode=tab;custom=null;reset();requestTrial()
}
$('pair').onchange=$('land').onchange=$('day').onchange=()=>requestTrial()
$('who').onchange=$('hunger').onchange=$('bond').onchange=$('memory').onchange=render
$('site').onchange=()=>{$('status').textContent='点击「引光并对照」应用新地点。'}
$('apply').onclick=()=>requestTrial(true)
$('lives').onclick=()=>{mode='lives';requestTrial()}
$('cue').onclick=()=>{mode='cue';requestTrial()}
$('example').onclick=()=>openCase(1707,0,'lives')
$('light').onclick=()=>openCase(1707,0,'cue')
$('snow').onclick=()=>openCase(2089,2,'lives')
$('reset').onclick=reset
document.querySelectorAll('[data-at]').forEach(b=>b.onclick=()=>{at=+b.dataset.at;render()})
if(location.hash==='#winter')$('snow').click()
else if(location.hash==='#light')$('light').click()
else $('example').click()
