// Paint on a 16 px grid once per island, season and water level.
// All apparent relief and paths are decoration. Movement uses the source cells.
import {x,y,N,SEA,FOREST,CLIFF,RIVER,BEACH,MUD,navigatorFor} from '../../core/routes.mjs'
const T=16,W=N*T
const meadow=[
  ['#629669','#78ab65','#8ebd68','#a5cc70','#b8d97a','#d6e792'],
  ['#49886c','#5b9a65','#73ac62','#88b95e','#a3c862','#bbd973'],
  ['#9d8657','#b59a58','#cfa754','#deb45d','#eec773','#ffdb83'],
  ['#91bdc6','#aacdd1','#c1dce0','#d4e7e6','#e2efe9','#f7f9eb']
]
const woods=[
  [['#214e49','#286151','#327852','#509549','#75b449','#9ecc5b','#c7df75'],
   ['#204648','#205a51','#2b7260','#408e62','#60a969','#8fc774','#b7dd83'],
   ['#703f53','#a65364','#c77079','#e58a89','#f5aba1','#ffcbc0','#ffe6cf']],
  [['#16434a','#1b5850','#28734e','#398e47','#62a942','#87c64a','#b3d963'],
   ['#143849','#1c5053','#236658','#2e815f','#48996b','#71b775','#9bd078'],
   ['#225047','#396442','#55843a','#75a23c','#9abb4d','#c3d561','#e2e980']],
  [['#653c43','#894239','#b65031','#d86a2e','#ee8935','#ffb44b','#ffda74'],
   ['#183f47','#24544f','#366c52','#527f51','#759955','#9bb25c','#c5ca76'],
   ['#713645','#943c3f','#bb4736','#db5131','#f36d34','#ff9142','#ffb753']],
  [['#35485e','#48637a','#648598','#85abb8','#b6d2d7','#dae7e7','#faf9ec'],
   ['#284555','#325b67','#477678','#71a09d','#a6c9c6','#cfe3df','#f2f9ed'],
   ['#584f64','#72697d','#8c889e','#afabba','#c6c7d8','#e2e2eb','#fff8ee']]
]
function random(seed){
  let s=Math.imul(seed^(seed>>>16),0x7feb352d)
  s=Math.imul(s^(s>>>15),0x846ca68b)^(s>>>13)
  return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}
}
const clamp=(x,max)=>Math.min(max,Math.max(0,x))
const color=s=>parseInt(s.slice(1),16)
function canvas(w,h){
  const a=document.createElement('canvas')
  a.width=w;a.height=h
  return a
}
// Two short, separable box filters round corners without relocating cell centres.
function mask(map,kind){
  const a=new Float32Array(W*W),b=new Float32Array(W*W)
  for(let j=0;j<W;j++){
    const line=j*W,k=(j>>4)*N
    for(let i=0;i<N;i++)if(kind(map.tiles[k+i]))a.fill(1,line+i*T,line+i*T+T)
  }
  for(const r of [6,4]){
    const m=1/(r*2+1)
    for(let j=0;j<W;j++){
      let sum=0
      const k=j*W
      for(let i=-r;i<W;i++){
        if(i+r<W)sum+=a[k+i+r]
        if(i>r)sum-=a[k+i-r-1]
        if(i>=0)b[k+i]=sum*m
      }
    }
    const sums=new Float32Array(W)
    for(let j=-r;j<W;j++)for(let i=0;i<W;i++){
      if(j+r<W)sums[i]+=b[(j+r)*W+i]
      if(j>r)sums[i]-=b[(j-r-1)*W+i]
      if(j>=0)a[j*W+i]=sums[i]*m
    }
  }
  return a
}
function field(r,step){
  const n=2+Math.ceil(W/step),values=Float32Array.from({length:n*n},r)
  return (i,j)=>{
    const a=i/step,b=j/step,u=a|0,v=b|0,k=u+v*n
    const f=(a-u),g=(b-v)
    return (values[k]*(1-f)+values[k+1]*f)*(1-g)+(values[k+n]*(1-f)+values[k+n+1]*f)*g
  }
}
function ground(c,map,season,flood,r){
  const snow=season===3
  const land=mask(map,t=>t!==SEA),river=mask(map,t=>t===RIVER)
  const cliff=mask(map,t=>t===CLIFF),sand=mask(map,t=>t===BEACH||t===MUD)
  const broad=field(r,63),medium=field(r,21),fine=field(r,6)
  const image=c.createImageData(W,W),pixels=image.data,grass=meadow[season].map(color)
  if(!snow&&map.shore){
    const [red,green,blue]=[[0,0,0],[20,4,-12],[-17,-1,17],[11,-7,7]][map.shore]
    for(let i=0;i<grass.length;i++){
      const t=grass[i]
      grass[i]=(clamp((t>>16)+red,255)<<16)|(clamp((t>>8&255)+green,255)<<8)|clamp((t&255)+blue,255)
    }
  }
  const bank=snow?[0x628e9c,0x8fb4c1,0xd2e8e8]:[0x416968,0x92704e,0xc3a25e]
  const heights=new Uint8Array(W*W)
  const stone=snow?[0x5e7787,0x7995a7,0x99b6c0,0xb8d2db,0xe0eeec,0xfafbf4]:
    [0x4f525b,0x66656a,0x807974,0xa39780,0xbfb08d,0xd9cc9e]
  // The ocean is transparent beyond the farthest shallows.
  for(let j=2;j<W-2;j++)for(let i=2;i<W-2;i++){
    const k=j*W+i
    const b=broad(i,j),m=medium(i,j),f=fine(i,j)
    const a=clamp(i+Math.round((m-.5)*6+(f-.5)*3),W-1)
    const h=clamp(j+Math.round((medium(j,i)-.5)*6+(fine(j,i)-.5)*3),W-1)
    const q=h*W+a
    let rgb,alpha=255
    const water=river[q],coast=land[q]
    if(water>.34){
      rgb=water<.44?bank[1]:water<.5?bank[0]:water<.62?0x9ce4cf:
        flood?0x387995:snow?0x6bafbc:m+f*.26>.67?0x4ebbbb:0x3ba9b1
    }else if(coast<.48){
      if(coast>.33)rgb=0xfff4cf
      else if(coast>.13)rgb=0xa8e6cd
      else if(coast>.01)rgb=0x70d3bd
      else{
        // Sample in eight directions for distance bands farther from shore.
        // Clamp each direction separately. Dropping the entire outer strip
        // cut a straight seam through the shallows beside short crossings.
        const near=d=>{
          const l=Math.min(a,d),r=Math.min(W-1-a,d)
          const up=Math.min(h,d)*W,down=Math.min(W-1-h,d)*W
          return land[q+r]+land[q-l]+land[q+down]+land[q-up]+
            land[q+down+r]+land[q-up-l]+land[q-up+r]+land[q+down-l]>.5
        }
        rgb=near(11)?0x54c1b5:near(23)?0x3ca8ab:near(38)?0x2d929e:near(49)?0x287e8b:0
        if(!rgb)continue
        alpha=Math.min(255,Math.min(i,j,W-1-i,W-1-j)*12)
      }
    }else if(cliff[q]>.42){
      heights[k]=1
      const t=f*.15+m*.24+b*.5
      rgb=stone[t<.37?3:t<.51?4:5]
      if(!snow&&b+f*.4>.88)rgb=grass[2]
    }else if(water>.17)rgb=water>.26?bank[2]:grass[1]
    else if(sand[q]>.46||coast<.86){
      rgb=snow?0xdde8dc:coast<.65?0xf9e4ae:f*.24+m>.8?0xf7dca0:0xeecb89
    }else{
      const t=b*.54+m*.28+f*.16
      rgb=grass[clamp(Math.floor(t*6.4),5)]
    }
    pixels[k*4]=rgb>>16;pixels[k*4+1]=rgb>>8&255;pixels[k*4+2]=rgb&255;pixels[k*4+3]=alpha
  }
  // A continuous cap and one exposed face, with faults and mossy ledges.
  for(let i=1;i<W-1;i++){
    const fault=fine(i,42),depth=18+Math.floor(fault*10)
    for(let j=30;j<W-2;j++){
      const k=j*W+i
      if(!heights[k])continue
      const u=(k-depth*W)*4
      if(heights[k+W]){
        pixels.copyWithin(u,k*4,k*4+4)
        continue
      }
      for(let n=0;n<=depth+3;n++){
        const d=u+n*W*4
        const t=fine(i,n*2)*.45+fault*.55
        const v=n<2?5:n<5?3:n>=depth?0:n>depth-4?1:clamp(Math.floor(t*5)-1,3)
        const rgb=n>depth?grass[0]:stone[v]
        pixels[d]=rgb>>16;pixels[d+1]=rgb>>8&255;pixels[d+2]=rgb&255;pixels[d+3]=255
      }
    }
  }
  c.putImageData(image,0,0)
  return {river,land}
}
function oval(c,u,v,w,h,col){
  c.fillStyle=col
  for(let j=-h;j<=h;j++){
    const a=Math.round(w*Math.sqrt(1-j*j/(h+.35)**2))
    c.fillRect(Math.round(u)-a,Math.round(v)+j,a*2+1,1)
  }
}
function crown(c,r,u,v,rad,pal,level){
  // Overlapping leaf masses share a lit shoulder and a cool underside.
  const spots=[]
  for(let j=0;j<12;j++){
    const angle=j*Math.PI/6,d=rad*(.6+r()*.25)
    spots.push([Math.round(u+Math.cos(angle)*d),Math.round(v+Math.sin(angle)*d*.8),Math.round(rad*(.3+r()*.22))])
  }
  const dab=(x,y,a,t)=>oval(c,x,y,a,Math.max(1,Math.round(a*.78)),pal[clamp(t,6)])
  for(const [x,y,a] of spots)dab(x,y+1,a+1,level-2)
  dab(u,v,rad,level)
  for(const [x,y,a] of spots){
    const t=level+(x+y<u+v-2?1:-1)
    dab(x,y,a,t)
    dab(x-1,y-2,Math.max(a-1,1),t+1)
  }
  dab(u-1,v-2,Math.floor(rad*.76),level+1)
  for(let j=0;j<rad*2;j++){
    const a=Math.floor(u+(r()-.5)*rad*1.7),b=Math.floor(v+(r()-.5)*rad*1.2)
    c.fillStyle=pal[clamp(level+(r()>.35?2:0),6)]
    c.fillRect(a,b,2,1);c.fillRect(a+1,b-1,2,1)
  }
}
function treeSprite(season,species,variant){
  const r=random(94+species*301+variant*15551),a=canvas(64,78),c=a.getContext('2d')
  const p=woods[season][species],pine=species===1
  c.fillStyle='#493b3b';c.fillRect(28,42,8,30);c.fillRect(26,69,13,3)
  c.fillStyle='#946344';c.fillRect(29,44,4,24);c.fillStyle='#d09a57';c.fillRect(29,58,1,7)
  if(pine){
    // Ragged tiers with shaded gaps between boughs.
    for(let j=0;j<5;j++){
      const mid=54-j*10,w=22-j*4
      for(let n=0;n<15;n++){
        const half=Math.round(w*(.14+.86*n/14))
        for(let h=-half;h<=half;h++){
          const yy=mid-14+n+Math.round(Math.abs(h)*.33)
          const light=h<0?2:0
          const t=clamp(4-Math.floor(n/3.6)+light+(r()>.84?1:0),6)
          c.fillStyle=p[t];c.fillRect(32+h,yy,1,2)
        }
      }
      for(let n=-w;n<w;n+=3){
        const yy=mid+Math.floor(Math.abs(n)*.33)
        c.fillStyle=p[n>0?0:1];c.fillRect(32+n,yy,3,1+Math.round(r()*3))
        c.fillStyle=p[n>0?2:4];c.fillRect(32+n,yy-3,2,2)
      }
    }
  }else{
    crown(c,r,33,48,17,p,1)
    crown(c,r,20,41,13,p,2)
    crown(c,r,43,38,13,p,2)
    crown(c,r,29,35,11,p,3)
    crown(c,r,40,26,11,p,3)
    crown(c,r,25,23,13,p,4)
    crown(c,r,33,16,9,p,4)
  }
  return a
}
function crossings(c,map,flood,snow){
  for(const i of [map.bridge,map.ford]){
    c.save();c.translate(x(i)*T+8,y(i)*T+8)
    if(map.tiles[i-1]===RIVER||map.tiles[i+1]===RIVER)c.rotate(Math.PI/2)
    const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
    if(i===map.bridge){
      rect(-19,-8,40,22,'#293c42aa')
      rect(-20,-10,40,20,'#583e37')
      for(let j=-20;j<20;j+=5){
        const top=Math.floor(Math.abs(j+2)*.15)
        rect(j,-10+top,4,18,'#b37644');rect(j,-9+top,3,15,'#edb96d')
        rect(j,-9+top,1,14,'#ffdd96');rect(j+2,top,1,4,'#c68a51')
      }
      for(const h of [-12,5]){
        rect(-21,h,42,3,'#603f31');rect(-20,h,40,1,snow?'#e9f5ea':'#ffc476')
        for(const a of [-21,-8,5,17]){
          rect(a,h-4,5,10,'#543834');rect(a+1,h-2,2,6,'#ae6b41')
          rect(a,h-4,5,3,snow?'#f4ffff':'#ffdb91')
        }
      }
    }else if(!flood){
      for(let j=-1;j<=1;j++){
        oval(c,j*8,1+j%2,4,3,'#42636b')
        oval(c,j*8,-1+j%2,4,2,snow?'#f2fafa':'#d3bf96')
        rect(j*8-2,-2+j%2,4,1,'#fff4ca')
      }
    }else for(let j=-1;j<=1;j++)rect(j*3-4,j*5,9,2,'#d9f7ee')
    c.restore()
  }
}
export function paint(map,season,flood){
  const surface=canvas(W,W),c=surface.getContext('2d')
  c.imageSmoothingEnabled=false
  const r=random(map.seed+13379),snow=season===3
  const {river,land}=ground(c,map,season,flood,r)
  const rect=(u,v,w,h,col)=>{c.fillStyle=col;c.fillRect(Math.floor(u),Math.floor(v),w,h)}
  const uc=i=>x(i)*T+8,vc=i=>y(i)*T+8
  const cx=uc(map.camp),cy=vc(map.camp)
  const garden=new Set(map.fruit),paths=new Set(),nav=navigatorFor(map)
  for(const site of [...map.fruit,map.bridge]){
    for(const i of nav(map.camp,site,{flood}))paths.add(i)
  }
  const trees=[],patterns=new Map()
  const dirt=snow?'#bdd3dc':'#baae66'
  // A broken footpath follows traversable cells, fading towards each grove.
  c.globalAlpha=.6
  for(const i of paths){
    if(map.tiles[i]===RIVER&&i!==map.bridge&&i!==map.ford)continue
    const u=uc(i),v=vc(i),wide=Math.hypot(u-cx,v-cy)<76?5:3
    for(const dir of [1,N]){
      if(!paths.has(i+dir)||map.tiles[i+dir]===RIVER&&i+dir!==map.bridge&&i+dir!==map.ford)continue
      for(let j=0;j<16;j++){
        if(map.tiles[i]===RIVER&&j<9||map.tiles[i+dir]===RIVER&&j>7)continue
        const a=u+(dir===1?j:Math.round(3*Math.sin((v+j)/19))),b=v+(dir===N?j:Math.round(3*Math.cos((u+j)/22)))
        oval(c,a,b,wide+Math.floor(r()*2),wide,dirt)
        oval(c,a,b-1,wide-1,wide-1,snow?'#c5d8dd':'#e4bf7e')
      }
    }
  }
  c.globalAlpha=1
  for(let j=0;j<28;j++){
    const a=j*Math.PI/14
    oval(c,cx+Math.cos(a)*32,cy+Math.sin(a)*21,17+Math.floor(r()*9),11+Math.floor(r()*6),snow?'#bfd4db':'#dfbb7b')
  }
  oval(c,cx,cy,43,28,snow?'#d0e1e4':'#e5c383')
  for(let j=0;j<180;j++){
    const a=r()*6.28,d=Math.sqrt(r())
    rect(cx+Math.cos(a)*48*d,cy+Math.sin(a)*31*d,1+Math.floor(r()*3),1,r()>.6?'#fff5bf80':'#83544445')
  }
  const sprite=(species,v)=>{
    const key=species*10+v
    if(!patterns.has(key))patterns.set(key,treeSprite(season,species,v))
    return patterns.get(key)
  }
  const p=meadow[season]
  for(let i=0;i<map.tiles.length;i++){
    const u=uc(i),v=vc(i),type=map.tiles[i]
    const rng=random(Math.imul(i+41,139379)+map.seed)
    if(type===SEA||type===RIVER){
      for(let j=0;j<3;j++){
        const a=u+Math.floor(rng()*16)-8,b=v+Math.floor(rng()*16)-8
        if(land[b*W+a]>.4&&river[b*W+a]<.6)continue
        if(rng()<.36)rect(a,b,2+Math.floor(rng()*6),1,rng()>.5?'#c0f9e950':'#10537c30')
      }
      continue
    }
    if(type===CLIFF){
      if(rng()<.45&&map.tiles[i-N]===CLIFF&&map.tiles[i-1]===CLIFF&&map.tiles[i+1]===CLIFF){
        const a=u-5+Math.round(rng()*10),b=v-18
        oval(c,a,b,8,3,'#2638404a')
        for(const [dx,dy,w] of [[0,-4,6],[5,-1,3],[-6,0,3]]){
          oval(c,a+dx,b+dy,w,w-1,snow?'#7195ac':'#6c6665')
          oval(c,a+dx-1,b+dy-2,w-1,w-2,snow?'#e1f1f5':'#aa9e89')
          rect(a+dx-2,b+dy-w,3,1,snow?'#fff':'#e1c99b')
        }
      }
      continue
    }
    if(type===BEACH||type===MUD){
      for(let j=0;j<4;j++)rect(u+rng()*14-7,v+rng()*14-7,2,1,j%2?'#ad71494a':'#fef7cb88')
      if(rng()<.07)oval(c,u,v,3,2,'#aa9078')
      if(type===BEACH&&!snow&&land[v*W+u]>.8&&rng()<.15){
        // Tiny scallops, pebbles and washed-up blades of eelgrass.
        rect(u-2,v+1,5,1,'#ae744d7a')
        if(rng()<.55){
          rect(u-2,v-1,5,2,'#d48460');rect(u-1,v-2,3,3,'#ffb588')
          rect(u-1,v-2,3,1,'#fff1ca');rect(u-2,v-1,1,1,'#ffe3af');rect(u,v-1,1,2,'#fff1d6')
          rect(u+3,v+2,2,1,'#bb8763');rect(u+3,v+1,2,1,'#ffe7ae')
        }else{
          rect(u-2,v,6,1,'#7f8953');rect(u-3,v-1,3,1,'#92a75c')
          rect(u-1,v-2,1,2,'#608856');rect(u+1,v-1,2,1,'#bec965')
        }
      }
      continue
    }
    const nearCamp=Math.hypot((u-cx)*.88,v-cy)
    const trail=paths.has(i)
    const nearGrove=map.fruit.some(site=>Math.abs(u-uc(site))<28&&Math.abs(v-vc(site)-13)<39)
    const overTrail=paths.has(i-N)||paths.has(i-2*N)
    if(type===FOREST&&!trail&&!nearGrove&&nearCamp>59&&!(v>cy&&v-cy<90&&Math.abs(u-cx)<54)&&rng()<.34){
      const species=rng()<(map.shore===2?.7:.35)?1:rng()<(map.shore===3?.48:.10)?2:0
      const scale=overTrail?.32+rng()*.10:.53+rng()*.37
      trees.push({u:u+Math.floor(rng()*12)-6,v:v+Math.floor(rng()*10)-5,species,scale,variant:Math.floor(rng()*6)})
      continue
    }
    if(nearCamp<46)continue
    if(trail){
      for(let j=0;j<6;j++)rect(u+rng()*14-7,v+rng()*14-7,2,1,j%2?'#a5714c70':'#f6eaad80')
      continue
    }
    const shore=[1,-1,N,-N].some(d=>map.tiles[i+d]===RIVER)
    const flowers=rng()<.063&&!snow
    const count=shore?6:flowers?8:rng()<.18?5:rng()>.7?1:0
    for(let j=0;j<count;j++){
      const a=u+Math.floor(rng()*18)-9,b=v+Math.floor(rng()*16)-8
      if(river[b*W+a]>.2)continue
      const h=shore?3+Math.floor(rng()*6):1+Math.floor(rng()*3)
      rect(a,b,3,1,p[1]);rect(a,b-h,1,h,p[2]);rect(a+2,b-h+1,1,h,p[4])
      rect(a-1,b-h,1,1,p[5])
      if(flowers&&j%2===0){
        const petal=season===2?'#ffefbd':i%4===1?'#fc9995':i%4===2?'#d6b4f2':'#fff7dc'
        rect(a-1,b-4,3,1,petal);rect(a,b-5,1,3,petal);rect(a,b-4,1,1,'#ffc64c')
      }
      if(shore&&j%4===0&&!snow)rect(a,b-h-3,2,4,'#8f543c')
    }
    if(!garden.has(i)&&rng()<.026){
      oval(c,u,v+1,6,2,'#314e495a')
      oval(c,u,v-1,4,3,'#6a7671');oval(c,u-1,v-2,3,2,snow?'#ffffff':'#aeb295')
      rect(u-3,v-4,3,1,'#e9d5a3')
    }
  }
  trees.sort((a,b)=>a.v-b.v)
  for(const {u,v,scale:s} of trees)oval(c,u+5,v,Math.round(26*s),Math.round(12*s),'#103e495b')
  for(const {u,v,species,scale:s,variant} of trees){
    const w=Math.round(64*s),h=Math.round(78*s)
    c.drawImage(sprite(species,variant),u-(w>>1),v-Math.round(h*.91),w,h)
  }
  const source=map.river[0]
  if(source!==undefined){
    const u=uc(source),v=vc(source)
    oval(c,u,v,14,9,snow?'#77959e':'#75685a')
    oval(c,u,v,12,8,'#80d6c9');oval(c,u,v-1,10,6,'#3998a3')
    for(let i=0;i<7;i++){
      const a=i*Math.PI/6
      const px=u+Math.round(Math.cos(a)*14),py=v+Math.round(Math.sin(a)*8)
      oval(c,px,py,3,3,'#656769');oval(c,px-1,py-2,3,2,snow?'#e8f4f1':'#b4ad96')
    }
  }
  crossings(c,map,flood,snow)
  return surface
}
