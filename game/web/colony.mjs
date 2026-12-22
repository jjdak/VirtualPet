import {paint,icon} from './terrain.mjs'
import {x,y} from '../core/routes.mjs'
import {names,places,found,route} from '../core/residents.mjs'

export const coats=['#ffb447','#4faeb1','#96bc50','#db7350','#8099db','#d68ca0','#f2d98b','#ac90c4']
const hair=['#353439','#4d3830','#75422c','#382d2b','#554035','#714735','#423335','#4b4650']
function drawShed(c,u,v,k,s,basket){
  c.save()
  c.translate(Math.round(u),Math.round(v))
  c.scale(k,k)
  const r=(a,b,w,h,color)=>{c.fillStyle=color;c.fillRect(a,b,w,h)}
  r(-13,-4,28,11,'#17372e56')
  r(-11,-5,22,8,'#a67141')
  for(let i=-10;i<11;i+=5)r(i,-5,4,7,'#eec483')
  if(s.built || s.work){
    for(const x of [-11,8])r(x,-17,3,21,'#67442e')
    r(-11,-17,22,3,'#775132')
    for(let i=0;i<Math.floor(s.work/12);i++)r(-8,-3-i*4,16,3,'#c18c45')
  }
  if(s.built){
    r(-6,-10,12,13,'#633e28')
    for(let i=0;i<Math.ceil(6*basket/s.capacity);i++)
      r(-5+i%2*6,-1-Math.floor(i/2)*4,5,3,'#ffc251')
    for(let i=0;i<5;i++){
      r(-14+i*2,-16-i*3,28-i*4,4,'#244944')
      r(-14+i*2,-16-i*3,26-i*4,2,'#588473')
    }
    r(-7,-30,14,3,'#ffcc70')
  }else{
    for(let i=0;i<s.stock;i++)r(-9+(i%2)*9,1-Math.floor(i/2)*3,8,2,'#814329')
    r(-10,-13,2,13,'#66432b');r(-8,-13,7,5,'#ffe099')
  }
  c.restore()
}
export function thought(p){
  if(p.away)return '乘船探访'
  if(p.errand)return '赶去送粮'
  return ({nursery:'在营地',go:'去'+places[p.site],pick:'摘'+places[p.site],return:'回火塘',explore:'找果林',rest:'等一等',choose:'想一想',dead:'已离世',wood:'去取木',haul:'运木料',build:'搭粮棚'})[p.mode]
}

function sprite(c,p,u,v,k,walking){
  c.save()
  c.translate(Math.round(u),Math.round(v));c.scale(k,k)
  const r=(a,b,w,h,color)=>{c.fillStyle=color;c.fillRect(a,b,w,h)}
  r(-6,-1,13,3,'#163d386d')
  r(-4,-4,3,4-walking,'#413634');r(1,-4,3,4+walking,'#413634')
  r(-5,-10,10,7,'#49372c');r(-4,-10,8,6,coats[p.id%coats.length]);r(-3,-10,5,2,'#fff1cf')
  r(-6,-8,2,3,'#edb984');r(4,-8,2,3,'#edb984')
  const shade=p.age>=55?'#ddd9c6':hair[p.id%hair.length]
  r(-5,-17,10,8,shade);r(-4,-19,8,4,shade);r(-3,-15,7,5,'#ffda9b')
  r(-2,-15,1,2,'#3f322e');r(2,-15,1,2,'#3f322e')
  r(-4,-17,5,3,hair[p.id%hair.length]);r(-5,-16,2,6,hair[p.id%hair.length])
  if(p.id%2&&!(p.age>=55))r(-6,-20,8,3,coats[p.id%coats.length])
  else r(2,-18,3,3,coats[p.id%coats.length])
  if(p.bag){r(4,-9,4,6,'#825631');r(4,-10,4,3,'#e5ad60')}
  if(p.job?.wood){r(-9,-10,7,8,'#764630');r(-9,-11,6,4,'#ffc778');r(-8,-9,2,2,'#995329')}
  c.restore()
}

export function makeChart(canvas,selectPerson,selectFruit){
  const c=canvas.getContext('2d')
  let world,focus=0,site,old=[],stamp=0,duration=0,base,cache='',follow=true,zoom=1.78
  let width,height,frame,pointHits=[],drag,cx=32,cy=32,unit
  function redraw(){if(!frame)frame=requestAnimationFrame(render)}
  function render(now){
    frame=0
    if(!world)return
    const {map,residents,water}=world,p=residents[focus]
    const key=[map.seed,water.season,water.flood].join('/')
    if(key!==cache){base=paint(map,water.season,water.flood);cache=key}
    const f=duration?Math.max(0,Math.min(1,(now-stamp)/duration)):1
    if(f<1)redraw()
    const loc=r=>{
      const prev=old[r.id]??r.pos
      return [x(prev)*(1-f)+x(r.pos)*f+.5,y(prev)*(1-f)+y(r.pos)*f+.5]
    }
    if(follow)[cx,cy]=loc(p)
    const k=unit=Math.min(width,height)*zoom/64
    const X=t=>width/2+(t-cx)*k,Y=t=>height/2+(t-cy)*k
    const at=i=>[X(x(i)+.5),Y(y(i)+.5)]
    c.fillStyle='#245f61';c.fillRect(0,0,width,height)
    c.fillStyle='#8bd1b835'
    for(let n=0;n<360;n++)c.fillRect((n*367)%Math.ceil(width),(n*n*47)%Math.ceil(height),5+n%11,1.5)
    c.imageSmoothingEnabled=false;c.drawImage(base,X(0),Y(0),64*k,64*k)
    const scale=Math.min(1.9,Math.max(.83,k/13))
    function path(points,ink){
      c.beginPath();c.strokeStyle=ink;c.lineWidth=3.2;c.lineCap='round';c.setLineDash([1,6])
      for(const i of points)c.lineTo(...at(i))
      c.stroke();c.setLineDash([])
    }
    if(p.alive && !p.away && p.errand)path(route(world,p.pos,residents[p.errand.to].pos),'#ffe597')
    else if(p.alive && !p.away && p.goal!==null)path(route(world,p.pos,p.goal),'#fffada')
    if(world.tick%160>123){c.fillStyle='#28344930';c.fillRect(0,0,width,height)}
    icon(c,'camp',...at(map.camp),scale)
    if(world.winter){
      const s=world.winter
      for(const i of new Set(residents.flatMap(r=>r.job.known)))icon(c,'wood',...at(map.wood[i]),scale)
      const [a,b]=at(s.site)
      drawShed(c,a,b,scale,s,world.basket)
    }
    const fruit=found(world)
    const lastSeen=i=>residents.map(r=>r.memory[i]).sort((a,b)=>b.seen-a.seen)[0]
    pointHits=[]
    for(const i of fruit){
      const [u,v]=at(map.fruit[i])
      pointHits.push({u,v,id:i,kind:'fruit'})
      const obs=lastSeen(i)
      c.globalAlpha=obs.stock===0 || world.tick-obs.seen>=320?.52:1
      icon(c,'fruit',u,v,scale)
      c.globalAlpha=1
      if(i===site){
        c.beginPath();c.arc(u,v,14*scale,0,Math.PI*2);c.strokeStyle='#fff2a2';c.lineWidth=3;c.stroke()
      }
    }
    const spots=new Map()
    for(const r of residents)if(r.alive&&!r.away){
      if(!spots.has(r.pos))spots.set(r.pos,[])
      spots.get(r.pos).push(r.id)
    }
    const labels=[]
    function tag(u,v,text,selected=false){
      const font=width<520?11:13
      c.font='600 '+font+'px system-ui';c.textAlign='center';c.textBaseline='middle'
      const w=c.measureText(text).width+16,h=font+10
      const l=Math.round(Math.max(2,Math.min(width-w-2,u-w/2))),t=Math.round(v-h)
      if(t<0||t>height||u<0||u>width)return
      if(!selected && labels.some(([a,b,e,d])=>a<l+w+2 && e>l-2 && b<t+h+2 && d>t-2))return
      labels.push([l,t,l+w,t+h])
      c.fillStyle=selected?'#ffdf91':'#103c36ec'
      c.beginPath();c.roundRect(l,t,w,h,5);c.fill()
      c.fillStyle=selected?'#49341a':'#fff6db'
      c.fillText(text,l+w/2,t+h/2)
    }
    const points=[]
    for(const r of [...residents.filter(r=>r!==p),p]){
      if(!r.alive||r.away)continue
      const [a,b]=loc(r),group=spots.get(r.pos)
      const offset=group.indexOf(r.id)-(group.length-1)/2
      const u=X(a)+offset*12*scale,v=Y(b)+k*.4
      if(r===p){c.beginPath();c.ellipse(u,v,10*scale,5*scale,0,0,2*Math.PI);c.fillStyle='#ffde88';c.fill()}
      sprite(c,r,u,v,scale*(r.age<5?0.63:r.age<12?0.82:1),old[r.id]!==r.pos&&f<1?Math.round(Math.sin(f*6.28)):0)
      pointHits.push({u,v:v-9*scale,id:r.id,kind:'person'})
      points.unshift({r,u,v})
    }
    for(const {r,u,v} of points){
      if(r===p)tag(u,v-23*scale,(r.name??names[r.id])+' · '+thought(r),true)
      else if(zoom>=1.3)tag(u,v-22*scale,thought(r))
    }
    if(fruit.includes(site)){
      const [a,b]=at(map.fruit[site])
      const last=lastSeen(site)
      tag(a,b+17*scale+24,'✦ '+places[site]+(world.tick-last.seen>=320?'':' · 上次 '+last.stock+' 份'))
    }
    const [a,b]=at(map.camp);tag(a,b+16*scale+23,world.winter?(world.winter.built?'粮棚 · '+world.basket+' 份':'火塘 · 工地'):'火塘')
  }
  const watch=document.getElementById('watch')
  function center(v){follow=v;watch.setAttribute('aria-pressed',v);redraw()}
  function reset(){zoom=1;cx=cy=32;center(false)}
  watch.onclick=()=>{zoom=Math.max(zoom,1.78);center(true)}
  const camp=document.getElementById('camp')
  if(camp)camp.onclick=()=>{
    if(!world)return
    cx=x(world.map.camp)+1.5;cy=y(world.map.camp)+.5
    zoom=1.65;center(false)
  }
  document.getElementById('full').onclick=reset
  function change(n){zoom=Math.min(4,Math.max(1,zoom*n));if(zoom===1)reset();redraw()}
  document.getElementById('plus').onclick=()=>change(1.25)
  document.getElementById('minus').onclick=()=>change(.8)
  canvas.onwheel=e=>{e.preventDefault();change(e.deltaY<0?1.15:1/1.15)}
  canvas.onpointerdown=e=>{drag={x:e.offsetX,y:e.offsetY,cx,cy};canvas.setPointerCapture(e.pointerId)}
  canvas.onpointermove=e=>{
    if(!drag||!unit)return
    const a=e.offsetX-drag.x,b=e.offsetY-drag.y
    if(Math.hypot(a,b)<5 && !drag.moved)return
    drag.moved=true;center(false)
    cx=Math.max(4,Math.min(60,drag.cx-a/unit));cy=Math.max(4,Math.min(60,drag.cy-b/unit))
  }
  canvas.onpointercancel=()=>{drag=null}
  canvas.onpointerup=e=>{
    const moved=drag?.moved;drag=null
    if(moved || !pointHits.length)return
    const dist=o=>Math.hypot(e.offsetX-o.u,e.offsetY-o.v)
    const hit=pointHits.reduce((a,b)=>dist(a)<dist(b)?a:b)
    if(dist(hit)<=Math.max(14,unit)) (hit.kind==='person'?selectPerson:selectFruit)(hit.id)
  }
  new ResizeObserver(()=>{
    width=canvas.clientWidth;height=canvas.clientHeight
    const d=Math.min(2,devicePixelRatio)
    canvas.width=Math.round(width*d);canvas.height=Math.round(height*d);c.setTransform(d,0,0,d,0,0);redraw()
  }).observe(canvas)
  return (w,id,highlight,ms=0)=>{
    if(focus!==id && follow)zoom=Math.max(zoom,1.78)
    if(w!==world){
      old=ms && world ? world.residents.map(p=>p.pos):[]
      stamp=performance.now();duration=ms
    }
    world=w;focus=id;site=highlight;redraw()
  }
}
