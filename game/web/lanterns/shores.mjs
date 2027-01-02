import {paint} from './landscape.mjs'
import {across} from '../../core/archipelago.mjs'
import {route} from '../../core/residents.mjs'
import {clock} from '../../core/lanterns.mjs'

// Never keep 4 full sets of distance maps or noise masks in the renderer.
// Share a bounded set of finished terrain canvases with the two replay panes.
const cache=new Map()
export function terrain(map,season,flood){
  const key=[map.seed,map.side,season,flood].join('/')
  if(cache.has(key))return cache.get(key)
  const canvas=map.side?islands(map,season,flood):paint(map,season,flood)
  if(cache.size>=2)cache.delete(cache.keys().next().value)
  cache.set(key,canvas)
  return canvas
}
function islands(map,season,flood){
  const surface=document.createElement('canvas')
  surface.width=surface.height=map.side*16
  const c=surface.getContext('2d')
  c.imageSmoothingEnabled=false
  map.islands.forEach((sub,q)=>{
    const fruit=sub.fruit.filter(i=>map.fruit.includes(across(q,i)))
    const tile=paint({...sub,fruit,shore:q},season,flood)
    c.drawImage(tile,(q%2)*1024,(q>>1)*1024)
    tile.width=tile.height=0
  })
  for(const {cells,vertical} of map.piers){
    for(const [j,i] of cells.entries()){
      c.save();c.translate((i%map.side)*16+8,Math.floor(i/map.side)*16+8)
      if(vertical)c.rotate(Math.PI/2)
      c.fillStyle='#163635aa';c.fillRect(-8,-6,16,17)
      c.fillStyle='#523933';c.fillRect(-8,-8,16,16)
      for(let k=-8;k<8;k+=4){
        c.fillStyle=(k/4+j)%2?'#bf8051':'#b27649';c.fillRect(k,-7,3,14)
        c.fillStyle='#efbe78';c.fillRect(k,-7,1,13)
      }
      if(j%2===0||j===cells.length-1)for(const y of [-9,5]){
        c.fillStyle='#432e2c';c.fillRect(-3,y,6,7);c.fillStyle='#ffcc81';c.fillRect(-2,y,4,3)
      }
      c.restore()
    }
  }
  return surface
}

// Last two seasons. Count actual journeys, not whichever path is highlighted.
export function footprints(g){
  const {w}=g.main.sim,wear=new Map(),map=w.map,n=map.side??64
  for(const row of g.log.slice(-25,-1)){
    if(!Number.isInteger(row.t))continue
    const water=clock(row.t)
    for(const e of row.main.residents){
      if(!e||e.task==='stay')continue
      const path=route(w,e.home??map.camp,e.target??map.fruit[e.site],water)
      for(const i of path)if(map.tiles[i]===2||map.tiles[i]===3)wear.set(i,(wear.get(i)??0)+1)
    }
  }
  return [...wear].filter(([,k])=>k>=3).map(([i,k])=>[i%n+.5,Math.floor(i/n)+.5,Math.min(1,k/16)])
}

export function homestead(c,x,y,s,now,stock,winter){
  const px=(a,b,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.round(a),Math.round(b),w,h)}
  c.save();c.translate(Math.round(x),Math.round(y));c.scale(s,s)
  // Indigo and linen dry on the lee side of the cottage.
  for(const a of [36,56]){px(a,-32,2,16,'#553d30');px(a,-32,1,15,'#eaba7a')}
  for(let a=37;a<57;a++)px(a,-30+2*Math.sin((a-37)/20*Math.PI),1,1,'#66493a')
  if(!winter)for(let k=0;k<3;k++){
    const u=39+k*6,v=-28+(k===1?1:0),wind=Math.sin(now/820+k*.4)
    for(let j=0;j<7;j++)px(u+wind*j/4,v+j,5,1,['#ede7bd','#537886','#d18558'][k])
    px(u+wind,v+5,5,1,'#f6d697')
  }
  for(let i=0;i<Math.min(9,stock);i++){
    const a=-50+(i%3)*5,b=-4-Math.floor(i/3)*4
    px(a,b,6,5,'#653b2a');px(a+1,b,4,4,'#cd8648');px(a+1,b+1,3,1,'#fed189')
  }
  c.restore()
}

// Wind pennants and pools of lamplight mark the two ends of each crossing.
export function beacon(c,x,y,scale,time,dark,flip){
  const size=Math.min(2.1,Math.max(.32,scale/16))
  c.save();c.translate(Math.round(x),Math.round(y));c.scale(size,size)
  const bar=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
  bar(-4,-2,10,4,'#18393677');bar(-2,-26,4,26,'#512e2d');bar(-1,-24,1,24,'#ffc571')
  bar(-2,-27,4,3,'#ffe6a5')
  for(let j=0;j<16;j++){
    const dy=Math.round(Math.sin(time/510-j*.33)*(j/8))
    bar(flip?-j-2:j+2,-24+dy,1,10-Math.floor(j/3),flip?'#326089':'#bd5038')
    bar(flip?-j-2:j+2,-24+dy,1,1,'#ffd78a')
    if(j>=4&&j<8)bar(flip?-j-2:j+2,-21+dy,1,3,'#ffedae')
  }
  bar(-4,-13,9,10,'#57302d');bar(-3,-12,7,7,'#ec9a3c');bar(-2,-11,5,5,'#fff7a9')
  if(dark){
    c.globalCompositeOperation='screen';c.globalAlpha=dark
    const r=26+Math.sin(time/300),g=c.createRadialGradient(0,-8,1,0,-8,r)
    g.addColorStop(0,'#ffbd41');g.addColorStop(1,'#fb970000')
    bar(-30,-38,60,60,g)
  }
  c.restore()
}
export function ripples(c,map,at,scale,now,rain,dark){
  c.save()
  const sea=map.side??64
  // Slow, wind-driven whitecaps at sea and concentric drops on the wet grass.
  for(let j=0;j<(rain?140:52);j++){
    const i=(j*2137+map.seed)%(sea*sea)
    const water=map.tiles[i]===0
    if(!water&&(!rain||map.tiles[i]!==2))continue
    const [a,b]=at(i),t=(j*.413+now/(water?5300:1300))%1
    c.globalAlpha=Math.sin(t*Math.PI)*(water?.44:.35)
    c.strokeStyle=water?'#bbf6e6':'#e3f3e2';c.lineWidth=1.4
    c.beginPath();c.ellipse(a+scale*t,b,scale*(.18+t*.54),scale*(.05+t*.12),0,water?.12:0,water?2.8:6.28);c.stroke()
  }
  if(!rain&&dark<.6){
    c.globalAlpha=.8*(1-dark)
    for(let j=0;j<5;j++){
      const [u,v]=at(Math.floor(sea*.45)*sea+Math.floor(sea*.38))
      const x=u+scale*(Math.sin(now/33000)*11+j*1.4),y=v+scale*(Math.cos(now/21000)*4+(j%3)*1.3)
      const flap=Math.round(Math.sin(now/285+j)*2)
      c.fillStyle='#364b4c';c.fillRect(x-2,y,5,2)
      c.fillStyle='#fff6d8'
      for(const s of [-1,1])for(let k=0;k<3;k++)c.fillRect(Math.round(x+k*2*s),Math.round(y-1+k*flap/2),3,2)
    }
  }
  c.restore()
}
