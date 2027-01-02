import {x,y,CLIFF} from '../../core/routes.mjs'
import {names,places,route} from '../../core/residents.mjs'
import {clock} from '../../core/lanterns.mjs'
import {paint,icon} from '../terrain.mjs'

const coats=['#f69b3f','#53a9b5','#8ab844','#e87549','#7891d9','#d97198','#e4bb5c','#a689cf']
const hairs=['#403238','#603c27','#804c29','#493632','#313740','#834735','#69422a','#393846']
const fruit=['#f66147','#a9d941','#f6c54f','#ad7ed7','#ff9d48','#d73353']
export function portrait(i){
  return '<svg aria-hidden="true" viewBox="0 0 24 26" shape-rendering="crispEdges">'+
    '<path fill="#554035" d="M5 16h14v8H5z"/><path fill="'+coats[i]+'" d="M6 16h12v7H6zM3 18h18v3H3z"/>'+
    '<path fill="'+hairs[i]+'" d="M5 3h14v3h2v10H3V6h2zM8 1h9v3H8z"/>'+
    '<path fill="#ffdaa6" d="M6 9h12v6H6zM9 15h6v2H9z"/><path fill="#49302a" d="M8 10h2v3H8zM15 10h2v3h-2z"/>'+
    '<path fill="#fcf2c8" d="M8 17h8v2H8z"/><path fill="'+coats[i]+'" d="'+(i%2?'M3 4h14v3H3z':'M16 4h4v4h-4z')+'"/></svg>'
}
function person(c,i,u,v,k,stride,selected){
  c.save()
  c.translate(Math.round(u),Math.round(v))
  c.scale(k,k)
  const r=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
  if(selected){
    c.strokeStyle='#ffef91';c.lineWidth=1.8
    c.beginPath();c.ellipse(0,0,9,4,0,0,Math.PI*2);c.stroke()
  }
  r(-6,-1,13,3,'#163d3866')
  r(-4,-4,3,5-stride,'#443329');r(1,-4,3,5+stride,'#443329')
  r(-6,-10,12,7,'#513735');r(-5,-10,10,6,coats[i]);r(-3,-10,6,2,'#fff0c9')
  r(-7,-8+stride,3,4,'#eaba89');r(4,-8-stride,3,4,'#eaba89')
  r(-6,-18,12,8,hairs[i]);r(-4,-20,8,3,hairs[i])
  r(-4,-15,8,5,'#ffdaac');r(-3,-14,1.5,2,'#49322b');r(2,-14,1.5,2,'#49322b')
  if(i%2)r(-6,-18,10,2,coats[i])
  else r(3,-18,3,3,coats[i])
  r(4,-9,4,6,'#87552f');r(4,-10,4,2,'#edbc68')
  c.restore()
}
function berry(c,i,x,y,k){
  c.save();c.translate(x,y);c.scale(k,k)
  const r=(a,b,w,h,color)=>{c.fillStyle=color;c.fillRect(a,b,w,h)}
  r(-11,3,22,5,'#103c3550')
  r(-3,-11,6,16,'#734936');r(-9,-14,18,12,'#164d3b');r(-12,-11,24,7,'#21563a')
  r(-9,-16,17,10,'#45884e');r(-6,-19,11,8,'#79aa54');r(-5,-18,6,3,'#b3ce67')
  for(const [a,b] of [[-8,-12],[0,-16],[3,-8],[-3,-7]]){
    r(a,b,5,5,'#6f4431');r(a,b,4,4,fruit[i]);r(a,b,2,2,'#fff4ad')
  }
  c.restore()
}
// A small marker above the selected traveller leaves room for the other seven.
// The travelling fruit count comes from the resolved route, not the next plan.
function marker(c,u,v,site,n,now){
  const top=Math.round(v+1.5*Math.sin(now/360))
  c.save()
  c.translate(Math.round(u),top)
  if(n===undefined){
    for(const [y,w] of [[0,6],[2,4],[4,2]]){
      c.fillStyle='#704729';c.fillRect(-w-1,y-1,w*2+2,5)
      c.fillStyle='#ffdf7b';c.fillRect(-w,y,w*2,2)
    }
  }else{
    c.fillStyle='#173b37'
    c.beginPath();c.roundRect(-15,-12,30,18,7);c.fill()
    if(n===0){c.fillStyle='#fff0be';c.fillRect(-4,-4,8,2)}
    for(let i=0;i<n;i++){
      const a=i*12-(n-1)*6
      c.fillStyle=fruit[site];c.fillRect(a-4,-6,8,8)
      c.fillStyle='#fff6b6';c.fillRect(a-2,-5,2,2)
      c.fillStyle='#bed767';c.fillRect(a,-9,4,3)
    }
  }
  c.restore()
}
function groveLabel(c,name,u,v){
  c.font='600 12px system-ui'
  c.fillStyle='#ffe09a';c.beginPath();c.roundRect(u-20,v-11,40,22,7);c.fill()
  c.fillStyle='#4b3422';c.textAlign='center';c.textBaseline='middle';c.fillText(name,u,v)
}
// Rock faces vary by cell, without changing the underlying travel grid.
function rocks(surface,map,snow){
  const c=surface.getContext('2d')
  map.tiles.forEach((tile,i)=>{
    if(tile!==CLIFF)return
    const u=x(i)*16,v=y(i)*16
    const r=(a,b,w,h,color)=>{c.fillStyle=color;c.fillRect(u+a,v+b,w,h)}
    const n=(i*73+Math.floor(i/64)*61+map.seed)%17
    const high=map.tiles[i-64]!==CLIFF
    r(0,high?-6:0,16,high?22:16,'#68716b')
    r(1,0,3+n%6,15,'#838778')
    r(11,1,3,12-n%7,'#535f5c')
    r(0,-3-n%4,16,8+n%5,'#999581')
    r(2,-5-n%5,12,9,snow?'#dce5dc':'#b4af93')
    r(4,-6-n%5,7,3,snow?'#fffbea':'#d2c7a6')
    if(n%3===0){r(0,3,6,2,'#687e56');r(2,1,3,2,'#97ab62')}
  })
}
const mix=(a,b,n)=>a+(b-a)*n
const coord=i=>[x(i)+.5,y(i)+.5]
export function makeMap(canvas,select){
  const c=canvas.getContext('2d')
  let camera='home',scene,key,base,hit=[],started=0,span=0,paths=[],width,height,dpr
  const resize=()=>{
    const box=canvas.getBoundingClientRect()
    dpr=Math.min(2,devicePixelRatio||1);width=box.width;height=box.height
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr)
  }
  new ResizeObserver(resize).observe(canvas)
  resize()
  function update(g,id,site,mode,ms,choosing){
    camera=mode
    const w=g.main.sim.w,latest=g.log.at(-1)
    if(ms!==undefined){
      span=ms;started=performance.now()
      paths=latest?.main.residents.map(e=>e?route(w,w.map.camp,w.map.fruit[e.site],w.water):null)??[]
    }
    scene={g,id,site,w,latest,choosing}
  }
  function render(now){
    const {g,id,site,w,latest,choosing}=scene
    const quiet=canvas.parentElement.classList.contains("quiet")
    const phase=span?Math.min(1,(now-started)/span):1
    const cal=clock(phase<1||g.review?Math.max(0,g.t-1):g.t)
    const {map}=w
    const idKey=[map.seed,cal.season,cal.flood].join('/')
    if(key!==idKey){base=paint(map,cal.season,cal.flood);rocks(base,map,cal.season===3);key=idKey}
    const focus=w.residents[id]
    const routePos=(i)=>{
      const path=paths[i],d=(path?.length??1)-1
      const [u,v]=coord(map.camp)
      const a=Math.PI*2*i/8+.12
      const t=phase*80
      const pos=d?Math.max(0,Math.min(t,d,2*d+6-t)):0
      const j=Math.floor(pos),q=pos-j
      const [sx,sy]=coord(path?.[j]??map.camp)
      const [ex,ey]=coord(path?.[j+1]??path?.[j]??map.camp)
      const shift=Math.min(1,pos/2)
      return [mix(u+Math.cos(a)*2.75,mix(sx,ex,q)+.33*Math.cos(a),shift),
        mix(v+Math.sin(a)*2.1+.65,mix(sy,ey,q)+.33*Math.sin(a),shift)]
    }
    const points=[map.camp,...map.fruit].map(coord)
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
    const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys)
    let scale=Math.min((width-58)/(maxX-minX+4),(height-129)/(maxY-minY+5),28)
    let cx=(minX+maxX)/2,cy=(minY+maxY)/2-1.2
    // Keep the groves inside the clear part of the screen during a preview.
    if(choosing&&camera==='home'){
      const narrow=width<=790&&height>510
      const right=narrow?width:width-Math.min(352,width*.57)
      const bottom=narrow?height-(height<=660?290:325):height-65
      const top=narrow?70:65
      scale=Math.min(scale,(right-44)/(maxX-minX+3),Math.max(70,bottom-top-42)/(maxY-minY+2))
      cx=(minX+maxX)/2+(width-right)/2/scale
      cy=(minY+maxY)/2+(height-top-bottom-28)/2/scale
    }
    if(camera==='wide'){scale=Math.min(width,height-40)/64;cx=cy=32}
    if(camera==='follow'){
      scale=Math.max(22,Math.min(37,width/18))
      const center=focus.alive?routePos(id):coord(map.camp)
      cx=center[0];cy=center[1]
      cy-=1
    }
    const X=x=>(x-cx)*scale+width/2,Y=y=>(y-cy)*scale+height/2
    const at=i=>coord(i).map((v,j)=>j?Y(v):X(v))
    c.setTransform(dpr,0,0,dpr,0,0);c.imageSmoothingEnabled=false
    c.fillStyle='#266d70';c.fillRect(0,0,width,height)
    for(let i=0;i<240;i++){
      const u=(i*103.13+4*Math.sin(now/1600+i))%width,v=(i*i*1.73)%height
      c.fillStyle=i%2?'#bcebc33b':'#92d7ca30';c.fillRect(u,v,3+i%12,1.7)
    }
    c.drawImage(base,X(0),Y(0),64*scale,64*scale)
    // Broad drifting patches of shade cross the ground, beneath the sprites.
    const radius=Math.min(width,height)*.45
    for(let i=0;i<4;i++){
      const a=((i*.29+now/130000)%1)*(width+radius*2)-radius
      const b=(.26+.61*(i%2)+Math.sin(i*7+now/19000)*.14)*height
      const shade=c.createRadialGradient(a,b,0,a,b,radius)
      shade.addColorStop(0,'#153d5490');shade.addColorStop(.54,'#17445950');shade.addColorStop(1,'#15404f00')
      c.globalAlpha=.45;c.fillStyle=shade;c.fillRect(a-radius,b-radius,2*radius,2*radius)
    }
    c.globalAlpha=1
    if(cal.slot){c.fillStyle='#d26a2428';c.fillRect(0,0,width,height)}
    const [cxp,cyp]=at(map.camp)
    const k=Math.max(.83,Math.min(1.65,scale/14))
    const target=quiet?undefined:phase<1&&paths[id]?latest.main.residents[id].site:site
    const track=target===undefined?[]:phase<1&&paths[id]?paths[id]:route(w,map.camp,map.fruit[target],cal)
    c.beginPath();c.strokeStyle='#3b3d3099';c.lineWidth=4.5;c.lineJoin='round'
    for(const i of track)c.lineTo(...at(i))
    c.stroke();c.lineWidth=2.6;c.strokeStyle='#ffefa4';c.setLineDash([4,6]);c.lineDashOffset=-now/135;c.stroke();c.setLineDash([])
    hit=[]
    for(const [i,cell] of map.fruit.entries()){
      const [u,v]=at(cell)
      if(i===target){
        c.strokeStyle='#ffed97';c.lineWidth=3
        c.beginPath();c.arc(u,v-6,17*k+Math.sin(now/360)*2,0,Math.PI*2);c.stroke()
      }
      berry(c,i,u,v,k)
      if(choosing&&i===target)groveLabel(c,places[i],u,v-20*k-11)
      hit.push({u,v:v-8*k,r:Math.max(18,k*17),site:i})
      if(choosing&&i===target)hit.push({u,v:v-20*k-11,r:19,site:i})
    }
    if(scale>12){
      icon(c,'camp',cxp-1.3*scale,cyp-.55*scale,k*.8)
      icon(c,'camp',cxp+1.25*scale,cyp-.8*scale,k*.7)
    }
    icon(c,'camp',cxp,cyp,k*1.12)
    if(g.t>=48&&g.log[47].main.alive===8&&scale>=10){
      c.beginPath()
      for(let j=0;j<8;j++){
        const u=cxp+(j-3.5)*scale*.82,v=cyp-4.3*scale+.65*scale*Math.sin(j*Math.PI/7)
        c.lineTo(u,v)
      }
      c.strokeStyle='#79462c';c.lineWidth=1.8;c.stroke()
      for(let j=0;j<8;j++){
        const u=cxp+(j-3.5)*scale*.82,v=cyp-4.3*scale+.65*scale*Math.sin(j*Math.PI/7)
        c.fillStyle='#8e4028';c.fillRect(u-3,v-1,6,12)
        c.fillStyle='#f48637';c.fillRect(u-4,v+1,8,8)
        c.fillStyle='#ffe795';c.fillRect(u-2,v+2,4,6)
      }
    }
    const fx=cxp+4,fy=cyp+scale
    const glow=c.createRadialGradient(fx,fy,0,fx,fy,27)
    glow.addColorStop(0,'#ffd777a0');glow.addColorStop(1,'#ffb53f00')
    c.fillStyle=glow;c.fillRect(fx-28,fy-28,56,56)
    c.fillStyle='#8a5034';c.fillRect(fx-7,fy,15,4)
    c.fillStyle='#ef782c';c.fillRect(fx-4,fy-7,9,8)
    c.fillStyle='#ffe989';c.fillRect(fx-2,fy-9+Math.sin(now/110)*3,5,9)
    for(let i=0;i<6;i++){
      const f=(now/2400+i/6)%1
      c.globalAlpha=(1-f)*.65;c.fillStyle='#ffeac4';c.fillRect(cxp+7*k+Math.sin(f*6+i)*4,cyp-18*k-f*32,4+f*4,4)
    }
    c.globalAlpha=1
    const people=w.residents.filter(p=>p.alive||phase<1&&latest?.main.residents[p.id]).map(p=>{
      const [u,v]=routePos(p.id);return {p,u:X(u),v:Y(v)}
    }).sort((a,b)=>a.p.id===id?1:b.p.id===id?-1:a.v-b.v)
    for(const {p,u,v} of people){
      const walking=paths[p.id]&&phase*80<2*paths[p.id].length+5
      const size=Math.max(.75,Math.min(1.65,scale/14))
      person(c,p.id,u,v,size,walking?Math.sign(Math.sin(now/85)):0,p.id===id&&!quiet)
      if(p.miss>0&&p.id!==id){
        c.fillStyle='#953f22';c.fillRect(u+5*size,v-21*size,5,10)
        c.fillStyle='#ffe89a';c.fillRect(u+5*size+1.5,v-21*size+1,2,5);c.fillRect(u+5*size+1.5,v-21*size+7,2,2)
      }
      if(p.id===id&&!quiet){
        const e=latest?.main.residents[id]
        const collected=phase<1&&e&&phase*80>=paths[id].length+5&&walking
        marker(c,u,v-22*size-10,e?.site,collected?e.got:undefined,now)
      }
      hit.push({u,v:v-9*size,r:Math.max(11,size*10),id:p.id})
    }
    if(cal.season===3||cal.season===0||cal.season===2){
      c.fillStyle=['#ffe4ddbd','','#f998417e','#fffdf4d0'][cal.season]
      for(let i=0;i<(cal.season===3?100:20);i++){
        const u=(i*153+Math.sin(now/1570+i)*22+width)%width
        c.fillRect(u,(now/(cal.season===3?33:75)+i*97.8)%height,3+i%3,2+i%2)
      }
    }
    if(phase<1&&latest?.light?.kind==='rain'){
      const [a,b]=at(map.fruit[latest.light.site])
      for(let i=0;i<32;i++){
        c.fillStyle='#d6f6ff';c.fillRect(a-27+i*31%57,b-62+(now/6+i*15.1)%65,2,8)
      }
    }
    const dusk=c.createRadialGradient(width*.49,height*.49,Math.min(width,height)*.25,width*.5,height*.5,Math.hypot(width,height)*.56)
    dusk.addColorStop(0,'#0b2e3600');dusk.addColorStop(1,cal.slot?'#2d1d3b85':'#082b3869')
    c.fillStyle=dusk;c.fillRect(0,0,width,height)
    const shade=c.createLinearGradient(0,0,0,height)
    shade.addColorStop(0,'#102e3557');shade.addColorStop(.21,'#102e3100');shade.addColorStop(.78,'#102e3100');shade.addColorStop(1,'#102e3545')
    c.fillStyle=shade;c.fillRect(0,0,width,height)
  }
  let prev=0
  function frame(now){
    if(scene&&!document.hidden&&now-prev>=(span&&now-started<span?15:40)){render(now);prev=now}
    requestAnimationFrame(frame)
  }
  requestAnimationFrame(frame)
  canvas.addEventListener('click',e=>{
    const b=canvas.getBoundingClientRect()
    const distance=h=>Math.hypot(e.clientX-b.left-h.u,e.clientY-b.top-h.v)
    const result=hit.filter(h=>distance(h)<=h.r).sort((a,b)=>distance(a)-distance(b))[0]
    select(result)
  })
  return update
}
