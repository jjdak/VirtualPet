import {generate} from '../core/world.mjs'
import {N,x,y,calendar,navigatorFor,field,FOREST,SEA,CLIFF} from '../core/routes.mjs'
import {paint,icon} from './terrain.mjs'

const $=id=>document.getElementById(id)
const canvas=document.querySelector('canvas'), c=canvas.getContext('2d')
const seasons=['春','夏','秋','冬'], titles=['杏雨','青岚','金穗','霜雪']
const months=['嫩芽覆盖山坡，浅滩露出了踏脚石。','明天涨水，经过浅滩的路将暂时关闭。','河水漫过浅滩，过河需要绕行石桥。','水位已回落，浅滩重新开放。','林间换上秋色，沿着金色树冠找果地。','积雪落在林梢，河面依然不能步行。']
const labels=['海面','沙岸','草甸','林地','泥滩','崖壁','河水']
let map,route,day=13,sites=[],goal,shortcut,low,high,marker,journey=null
let terrain,paintKey='',epoch=0,worker,grid=false,follow=false
let w,h,zoom=1,cx=32,cy=32,drag,frame,view
let requested=87
for(const [i,t] of ['春生','夏汛','秋收','冬藏'].entries()){
  const b=document.createElement('button')
  b.textContent=t
  b.onclick=()=>setDay([1,8,13,19][i])
  document.querySelector('.seasons').append(b)
}

function load(seed){
  if(!Number.isInteger(seed)||seed<0||seed>0xffffffff) return
  requested=seed
  $('seed').value=seed
  epoch++
  try {
    if(!worker){
      worker=new Worker(new URL('./generate.mjs',import.meta.url),{type:'module'})
      worker.onmessage=({data})=>{if(data.epoch===epoch) install(data.map)}
      worker.onerror=event=>{
        event.preventDefault()
        worker.terminate();worker=null
        install(generate(requested))
      }
    }
    worker.postMessage({seed,epoch})
  } catch { install(generate(seed)) }
}
function install(next) {
  map=next
  history.replaceState(null,'','?seed='+map.seed)
  route=navigatorFor(map)
  const hi=field(map,map.camp,{flood:true}),lo=field(map,map.camp,{})
  shortcut=map.fruit.reduce((a,b)=>hi[b]-lo[b]>hi[a]-lo[a]?b:a)
  const names=['绯果','青果','蜜果','野莓','山梨','朱樱']
  sites=[...map.fruit.map((i,k)=>({i,kind:'fruit',name:['近林','中林','远林'][k>>1]+' · '+names[k]})),
    ...map.wood.map((i,k)=>({i,kind:'wood',name:'枯木 · '+['一','二','三'][k]}))]
  $('target').replaceChildren(...sites.map(s=>new Option(s.name+'　('+x(s.i)+', '+y(s.i)+')',s.i)))
  $('distances').replaceChildren(...sites.map(({i,name})=>{
    const row=document.createElement('tr')
    for(const text of [name,lo[i],hi[i]]) row.insertCell().textContent=text
    return row
  }))
  const namesA=['松','雾','金','鹿','鹭','晴','枫','青'],namesB=['溪','湾','谷','洲','林','汀','砂','岬']
  $('name').textContent=namesA[map.seed%8]+namesB[Math.floor(map.seed/8)%8]+'岛'
  const dry=map.tiles.filter(t=>t>SEA && t<CLIFF).length
  const coverage=Math.min(hi.filter(n=>n>=0).length/(dry+1),lo.filter(n=>n>=0).length/(dry+2))
  $('survey').textContent='陆地 '+(100*map.tiles.filter(t=>t!==SEA).length/4096).toFixed(1)+'% · 林地 '+map.tiles.filter(t=>t===FOREST).length+' 格 · 河道 '+map.river.length+' 格。火塘至少可达 '+(Math.floor(coverage*1000)/10)+'% 的通行格。'+
    (map.fallback?'已使用保底地形。':'第 '+(map.attempt+1)+' 次生成通过。')+
    (map.rejected.length?'退回原因包括'+[...new Set(map.rejected)].map(r=>({coast:'陆地比例',river:'河道',sites:'点位分布'})[r]).join('、')+'。':'')
  paintKey='';$('cursor').textContent=''
  resetView()
  select(shortcut)
}
function select(i){
  goal=i
  $('target').value=String(i)
  low=route(map.camp,i,{})
  high=route(map.camp,i,{flood:true})
  journey=null;marker=map.camp
  if(!follow && (zoom!==1 || cx!==32 || cy!==32)) resetView()
  setDay(day)
}
function setDay(next){
  day=next
  if(!map)return
  const state=calendar(day),{season,date,flood,warning}=state
  const key=season+'-'+flood
  if(paintKey!==key) {terrain=paint(map,season,flood);paintKey=key}
  if(journey){
    // Replan only from a cell already reached. Keep a paused walk paused.
    journey.path=route(marker,goal,state)
    journey.start=performance.now()
  }
  document.querySelectorAll('.seasons button').forEach((b,i)=>b.setAttribute('aria-pressed',i===season))
  $('weather').textContent=titles[season]+'　/　'+(flood?'浅滩封闭':'浅滩通行')
  $('today').textContent=seasons[season]+'季 · 第 '+date+' 日'
  $('note').textContent=months[season===0?0:season===1?warning?1:flood?2:3:season+2]
  for(const [id,path,active] of [['low',low,!flood],['high',high,flood]]){
    $(id).classList.toggle('active',active)
    $(id).setAttribute('aria-pressed',active)
    $(id).querySelector('strong').textContent=(path.length-1)+' 步'
  }
  const diff=high.length-low.length
  $('difference').textContent=diff?'浅滩'+(flood?'封闭，绕行石桥多走 ':'开放，走近道可省 ')+diff+' 步。':'去这里的最短路程不受水位影响。'
  status()
  redraw()
}
function status(){
  $('walk').textContent=journey?(journey.paused?'继续探路':'暂停探路'):marker===goal?'再走一趟':'沿路走一趟'
  $('status').textContent=journey?(journey.paused?'已暂停':'探路中')+' · 还剩 '+(journey.path.length-1)+' 步':marker===goal?'已抵达 · '+sites.find(s=>s.i===goal).name:'点选果丛或木堆，查看两种水位的路线。'
}
function setFollow(v){
  follow=v
  $('follow').setAttribute('aria-pressed',follow)
}
function resetView(){zoom=1;cx=cy=32;setFollow(false);redraw()}
function redraw(){ if(!frame)frame=requestAnimationFrame(draw) }
function draw(time){
  frame=0
  if(!map)return
  let mx=x(marker)+.5,my=y(marker)+.5
  if(journey && !journey.paused){
    const t=Math.max(0,(time-journey.start)/250)
    if(t>=1){
      marker=journey.path[1]
      journey.path.shift()
      journey.start=time
      mx=x(marker)+.5;my=y(marker)+.5
      if(marker===goal) journey=null
      status()
    }else{
      const j=journey.path[1]
      mx+=(x(j)-x(marker))*t;my+=(y(j)-y(marker))*t
    }
    redraw()
  }
  if(follow){cx=mx;cy=my}
  const k=Math.min(w,h)*zoom/N
  const X=u=>w/2+(u-cx)*k, Y=v=>h/2+(v-cy)*k
  const point=i=>[X(x(i)+.5),Y(y(i)+.5)]
  view={k,X,Y}
  const sea=c.createRadialGradient(w*.52,h*.46,0,w*.52,h*.46,Math.max(w,h)*.72)
  sea.addColorStop(0,'#308984');sea.addColorStop(.68,'#246566');sea.addColorStop(1,'#17494e')
  c.fillStyle=sea;c.fillRect(0,0,w,h)
  for(let i=1;i<=w*h/1300;i++){
    c.fillStyle=i%4?'#cee7b722':'#102d3526'
    c.fillRect(Math.floor(w*((i*.75487766)%1)),Math.floor(h*((i*i*.5698403)%1)),4+i%16,1+i%2)
  }
  c.imageSmoothingEnabled=false
  c.drawImage(terrain,X(0),Y(0),64*k,64*k)
  if(grid){
    c.beginPath()
    for(let i=0;i<=64;i++){
      c.moveTo(X(0),Y(i));c.lineTo(X(64),Y(i))
      c.moveTo(X(i),Y(0));c.lineTo(X(i),Y(64))
    }
    c.lineWidth=.7;c.strokeStyle='#17393955';c.stroke()
  }
  if($('births').checked){
    c.fillStyle='#f5f3cd';c.strokeStyle='#276956';c.lineWidth=1.5
    for(const i of map.births){const [a,b]=point(i);c.fillRect(a-k*.34,b-k*.34,k*.68,k*.68);c.strokeRect(a-k*.34,b-k*.34,k*.68,k*.68)}
  }
  const wet=calendar(day).flood
  function line(path,color,width,dash){
    c.beginPath();c.setLineDash(dash);c.strokeStyle=color;c.lineWidth=width
    c.lineJoin='round';c.lineCap='round'
    for(const i of path)c.lineTo(...point(i))
    c.stroke();c.setLineDash([])
  }
  const real=wet?high:low,alternate=wet?low:high
  const scale=Math.max(.75,k/12)
  if(low.length!==high.length){
    line(alternate,'#5b321ac9',6*scale,[])
    line(alternate,'#ffce57',3.3*scale,[5*scale,5*scale])
  }
  line(real,'#253f36b8',6*scale,[]);line(real,'#ffffd8',3.5*scale,[.5,6*scale])
  if(journey) {
    line(journey.path,'#225042',6*scale,[])
    line(journey.path,'#ffffd8',3.5*scale,[.5,6*scale])
  }
  for(const s of sites)icon(c,s.kind,...point(s.i),scale)
  icon(c,'camp',...point(map.camp),scale)
  const [gx,gy]=point(goal)
  c.beginPath();c.arc(gx,gy,14*scale,0,Math.PI*2)
  c.strokeStyle='#684521';c.lineWidth=4;c.stroke()
  c.strokeStyle='#fff8ae';c.lineWidth=2;c.stroke()
  if(journey||marker===goal){
    const a=X(mx),b=Y(my)
    c.beginPath();c.arc(a,b,7*scale,0,Math.PI*2);c.fillStyle='#ffce59';c.fill()
    c.lineWidth=3;c.strokeStyle='#173f3c';c.stroke()
  }
  // Place labels around landmarks, avoiding resources and the selected route.
  const boxes=[...sites.map(s=>s.i),map.camp,map.bridge,map.ford].map(i=>{
    const [a,b]=point(i);return [a-k,b-1.5*k,a+k,b+k]
  })
  const routePoints=[...real,...alternate].map(point)
  function label(i,text,selected=false){
    const [a,b]=point(i)
    if(a<0||b<0||a>w||b>h)return
    const font=w<540?11:13
    c.font='600 '+font+'px system-ui'
    const bw=c.measureText(text).width+18,bh=font+11
    let best=Infinity,pos
    for(const r of [1,1.65,2.4]) for(const [u,v] of [[0,-1],[0,1],[1,0],[-1,0],[1,-1],[-1,1],[-1,-1],[1,1]]){
      const l=Math.round(a+u*(bw/2+16*scale*r)-bw/2),t=Math.round(b+v*(bh/2+20*scale*r)-bh/2)
      const box=[l,t,l+bw,t+bh]
      const collisions=boxes.filter(p=>p[2]>=l-3&&p[0]<=l+bw+3&&p[3]>=t-3&&p[1]<=t+bh+3).length
      const hits=routePoints.filter(([xx,yy])=>xx>=l-2&&xx<=l+bw+2&&yy>=t-2&&yy<=t+bh+2).length
      const cost=collisions*100+hits*4+r*2+Math.abs(u)+(l<0||t<0||l+bw>w||t+bh>h?1000:0)
      if(cost<best){best=cost;pos=box}
    }
    if(best>=1000)return
    boxes.push(pos)
    const [l,t]=pos
    c.beginPath();c.moveTo(a,b);c.lineTo(l+bw/2,t+bh/2);c.lineWidth=1;c.strokeStyle='#fff3c299';c.stroke()
    c.beginPath();c.roundRect(l,t,bw,bh,5)
    c.fillStyle=selected?'#ffdf8a':'#113c36f2';c.fill()
    c.fillStyle=selected?'#483211':'#fff5d8';c.textAlign='center';c.textBaseline='middle'
    c.fillText(text,l+bw/2,t+bh/2)
  }
  label(goal,sites.find(s=>s.i===goal).name.split(' · ')[1],true)
  label(map.camp,'火塘')
  label(map.ford,wet?'封滩':'浅滩')
  label(map.bridge,'石桥')
}

function resize(){
  w=canvas.clientWidth;h=canvas.clientHeight
  const dpr=Math.min(devicePixelRatio,2)
  canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr)
  c.setTransform(dpr,0,0,dpr,0,0);redraw()
}
new ResizeObserver(resize).observe(canvas);resize()
$('seeds').onsubmit=e=>{
  e.preventDefault()
  const seed=Number($('seed').value)
  if(seed>0xffffffff){$('seed').setCustomValidity('请输入 0 至 4294967295 的整数');$('seed').reportValidity();return}
  load(seed)
}
$('seed').oninput=()=>$('seed').setCustomValidity('')
$('random').onclick=()=>{$('seed').setCustomValidity('');load(crypto.getRandomValues(new Uint32Array(1))[0])}
$('target').onchange=()=>select(Number($('target').value))
$('shortcut').onclick=()=>select(shortcut)
$('next').onclick=()=>setDay(day%24+1)
$('high').onclick=()=>setDay(8)
$('low').onclick=()=>setDay(calendar(day).flood?11:day)
$('grid').onclick=()=>{$('grid').setAttribute('aria-pressed',grid=!grid);redraw()}
$('births').onchange=redraw
$('walk').onclick=()=>{
  if(!map)return
  if(journey) {
    journey.paused=!journey.paused
    journey.start=performance.now()
  }else{
    marker=map.camp
    journey={path:route(marker,goal,calendar(day)),start:performance.now(),paused:false}
  }
  status();redraw()
}
$('follow').onclick=()=>{if(follow)resetView();else{setFollow(true);zoom=2.4;redraw()}}
function changeZoom(z){
  zoom=Math.max(1,Math.min(4,z))
  if(zoom===1)resetView()
  redraw()
}
$('reset').onclick=resetView
$('plus').onclick=()=>changeZoom(zoom*1.4)
$('minus').onclick=()=>changeZoom(zoom/1.4)
canvas.onwheel=e=>{e.preventDefault();changeZoom(zoom*(e.deltaY>0?.85:1.18))}
canvas.onpointerdown=e=>{
  if(!map)return
  drag={x:e.offsetX,y:e.offsetY,cx,cy,moved:false}
  canvas.setPointerCapture(e.pointerId)
}
canvas.onpointermove=e=>{
  if(!drag||!view)return
  const dx=e.offsetX-drag.x,dy=e.offsetY-drag.y
  if(Math.hypot(dx,dy)>5)drag.moved=true
  if(!drag.moved)return
  setFollow(false)
  cx=Math.min(60,Math.max(4,drag.cx-dx/view.k))
  cy=Math.min(60,Math.max(4,drag.cy-dy/view.k));redraw()
}
canvas.onpointercancel=()=>{drag=null}
canvas.onpointerup=e=>{
  const moved=drag?.moved
  drag=null
  if(!view||moved)return
  const u=(e.offsetX-view.X(0))/view.k,v=(e.offsetY-view.Y(0))/view.k
  if(u<0||u>=64||v<0||v>=64)return
  const d=i=>Math.hypot(u-x(i)-.5,v-y(i)-.5)
  const nearest=sites.reduce((a,b)=>d(a.i)<d(b.i)?a:b)
  const hit=d(nearest.i)*view.k<Math.max(view.k,13)
  const i=hit?nearest.i:Math.floor(v)*64+Math.floor(u)
  const type=i===map.ford?'浅滩':i===map.bridge?'石桥':i===map.camp?'火塘':labels[map.tiles[i]]
  $('cursor').textContent=(hit?nearest.name:type)+'　'+x(i)+', '+y(i)
  if(hit)select(i)
}
const param=new URLSearchParams(location.search).get('seed')
load(param && /^\d{1,10}$/.test(param) && Number(param)<=0xffffffff ? Number(param):87)
