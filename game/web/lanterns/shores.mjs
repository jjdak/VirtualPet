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
  for(const pier of map.piers)boardwalk(c,pier,map.side,season===3)
  return surface
}

// Draw the whole span in its own pixel coordinates. The walking centreline
// comes straight from the navigation grid, including vertical crossings.
function boardwalk(c,{cells,vertical},side,snow){
  const first=cells[0],len=cells.length*16
  c.save()
  c.translate(first%side*16+8,Math.floor(first/side)*16+8)
  if(vertical)c.transform(0,1,1,0,0,0)
  c.translate(-8,0)
  const r=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
  r(2,-5,len,21,'#10385255')
  r(3,11,len-4,2,'#0e385653')
  r(0,-8,len,18,'#4d3130')
  r(0,8,len,1,'#99523a')
  for(let x=0;x<len;x+=4){
    const j=x/4,grain=(j*13+first)%7
    r(x,-7,4,15,['#a9603e','#b97145','#a75a3b','#bc7549'][j%4])
    r(x,-7,3,13,grain<3?'#db9350':'#cd8048')
    r(x,-7,1,12,grain===1?'#f8c16a':'#edaf63')
    r(x+2,-5+grain,1,4,'#af623c')
    r(x+3,-7,1,14,'#623835')
    for(const y of [-5,5])r(x+1,y,1,1,'#734437')
  }
  // The rear rope hangs between the capped posts. Leave the foreground low
  // enough to see travellers' feet even with three people on the bridge.
  const posts=[]
  for(let x=6;x<len-16;x+=32)posts.push(x)
  posts.push(len-6)
  for(const y of [-12,6]){
    for(let j=1;j<posts.length;j++){
      const a=posts[j-1],span=posts[j]-a
      for(let k=0;k<span;k++){
        const b=y+Math.round(Math.sin(Math.PI*k/span)*2)
        r(a+k,b,1,2,'#543333')
        r(a+k,b,1,1,k%3?'#f7ca7b':'#ca8e57')
      }
    }
    for(const x of posts){
      const bottom=y<0?-6:13
      r(x-3,y-3,6,bottom-y+3,'#462e30');r(x-2,y,4,bottom-y-1,'#875035')
      r(x-2,y,1,bottom-y-1,'#d58947')
      r(x-2,y-2,4,3,snow?'#f3ffff':'#edac60')
      r(x-2,y-2,4,1,'#ffdf90');r(x-1,y-1,2,1,'#b56940')
      r(x-3,y+2,6,1,'#f4cd81');r(x-3,y+3,6,1,'#774132')
      if(y>0){
        r(x-3,13,7,3,'#14384e62');r(x-2,17,5,1,'#13385177')
        r(x-5,14,4,1,'#b4eee4ad');r(x+2,13,3,1,'#91deddb0')
      }
    }
  }
  c.restore()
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
  if(map.piers)channel(c,map,at,scale,now,dark)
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

// A little wave train catches the light beside the pilings. All positions
// are tied to the crossing, so the water stays put as the camera pans.
function channel(c,map,at,scale,now,dark){
  if(scale<7)return
  const unit=Math.max(1,Math.round(scale/16))
  const dab=(x,y,w,h,color)=>{
    c.fillStyle=color;c.fillRect(Math.round(x),Math.round(y),Math.max(1,Math.round(w*unit)),h*unit)
  }
  for(const {cells,vertical} of map.piers){
    const [x,y]=at(cells[Math.floor(cells.length/2)])
    const extent=scale*(cells.length/2+5)
    if(x< -extent||y< -extent||x>c.canvas.clientWidth+extent||y>c.canvas.clientHeight+extent)continue
    for(const [j,i] of cells.entries()){
      const [a,b]=at(i)
      for(const side of [-1,1])for(let k=0;k<4;k++){
        const seed=Math.imul(i*41+k*193+side*13,0x45d9f3b)>>>0
        if(seed%7<2)continue
        const phase=now/1080+seed%97
        const glint=.5+.5*Math.sin(phase)
        const across=side*(1.2+k*.95+.09*((seed>>8)%5)+.12*Math.sin(phase*.56))
        const along=.38*Math.cos(phase*.49+j)
        const u=a+scale*(vertical?across:along),v=b+scale*(vertical?along:across)
        const cell=i+Math.round(across)*(vertical?1:map.side)
        if(map.tiles[cell]!==0)continue
        c.globalAlpha=(.15+.55*glint)*(1-dark*.55)
        dab(u,v,2+5*glint,1,'#91e0d6')
        dab(u+3*unit,v+2*unit,2+2*glint,1,'#b1f0da')
        if(glint>.97&&k>0){
          dab(u+unit,v-unit,1,3,'#fff5be')
          dab(u,v,3,1,'#ffffdd')
        }
      }
    }
    // A few small fish in deeper water, with a staggered turn and tail beat.
    if(cells.length<6)continue
    for(let j=0;j<5;j++){
      const phase=now/4900+j*.08
      const dx=Math.sin(phase)*1.5+(j%3-1)*.54,dy=2.2+j*.29+.24*Math.sin(phase*1.9+j)
      const u=x+scale*(vertical?dy:dx),v=y+scale*(vertical?dx:dy)
      const i=cells[Math.floor(cells.length/2)]+Math.round(dx)*(vertical?map.side:1)+Math.round(dy)*(vertical?1:map.side)
      if(map.tiles[i]!==0)continue
      c.globalAlpha=.52*(1-dark)
      c.save();c.translate(Math.round(u),Math.round(v));if(vertical)c.rotate(Math.PI/2)
      c.scale(Math.cos(phase)>0?1:-1,1)
      dab(-2*unit,0,5,1,'#103959');dab(-unit,-unit,3,1,'#194861')
      dab(-3*unit,Math.round(Math.sin(now/155+j))*unit,1,2,'#124569')
      dab(0,-unit,2,1,'#69b3ad')
      c.restore()
    }
  }
  c.globalAlpha=1
}
