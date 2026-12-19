import {N,x,y,SEA,BEACH,MEADOW,FOREST,MUD,CLIFF,RIVER,adjacent} from '../core/routes.mjs'

// Pixel art in map space, cached until the season or river changes.
export const TILE=16
const palettes=[
 ['#a6c865','#b6d574','#92b555','#527f43','#76ac4a','#c1df73','#f9dfaa'],
 ['#8bb65c','#9bc567','#769d49','#326749','#4d934b','#95bc59','#f3d292'],
 ['#d2ac57','#e0bc6d','#bf9345','#944830','#d76530','#ffb242','#f2ce88'],
 ['#dbe7df','#ecf2e7','#bdced0','#436c6d','#73a09b','#e8f0e7','#d9dfc5']
]
export function paint(map,season,flood) {
  const surface=document.createElement('canvas')
  surface.width=surface.height=TILE*N
  const c=surface.getContext('2d')
  const rect=(u,v,w,h,color)=>{c.fillStyle=color;c.fillRect(Math.floor(u),Math.floor(v),w,h)}
  const [ground,sun,shadow,bark,leaf,light,sand]=palettes[season]
  const snow=season===3
  const {tiles,height,moisture}=map
  const land=i=>tiles[i]!==SEA && tiles[i]!==undefined
  const pix=(i,domain=0)=>{
    let s=(map.seed^Math.imul(i+1,2386739)^Math.imul(domain,5741779))>>>0
    s=Math.imul(s^s>>>15,0x85ebca6b)
    return ()=>{s=Math.imul(s^s>>>16,2246822507)>>>0;return (s>>>8)/16777216}
  }
  // Concentric shallow-water shelves and a short southern cliff face.
  const shelf=tiles.map(t=>t?0:9)
  for(let k=1;k<=4;k++) shelf.forEach((d,i)=>{
    if(d===9 && adjacent[i].some(j=>shelf[j]===k-1)) shelf[i]=k
  })
  shelf.forEach((d,i)=>{
    const u=x(i)*16,v=y(i)*16,r=pix(i,1)
    if(!d || d>4)return
    rect(u,v,16,16,['','#72c3ac','#45a399','#338a86','#2b7575'][d])
    if(r()>.44)rect(u+2,v+6,9,2,'#baeac064')
    if(d===1){
      if(land(i-64))rect(u,v,16,6,'#f6f1c6')
      if(land(i+64))rect(u,v+13,16,3,'#d0eed0')
      if(land(i-1))rect(u,v,3,16,'#d0eed0')
      if(land(i+1))rect(u+13,v,3,16,'#d0eed0')
    }
  })
  tiles.forEach((t,i)=>{
    if(!t)return
    const u=x(i)*16,v=y(i)*16,r=pix(i,2)
    const coast=shelf[i+64]===1||shelf[i-64]===1||shelf[i+1]===1||shelf[i-1]===1
    const grass=moisture[i]>129||height[i]>176?shadow:r()<.23?sun:ground
    if(!land(i+64) && t!==RIVER){
      rect(u,v+16,16,5,'#996c45');rect(u,v+16,14,3,'#d19b61')
    }
    rect(u,v,16,16,t===MUD?(snow?'#b0c6c5':'#b6aa70'):coast||t===BEACH?sand:grass)
    for(let k=0;k<4;k++) {
      const a=u+1+r()*12,b=v+1+r()*12
      rect(a,b,2+r()*3,2,k%2?'#faefa940':'#415a371a')
      if(!coast && k===1 && t!==BEACH && r()>.55){
        rect(a,b-2,1,3,'#56734078');rect(a+2,b-3,1,3,'#56734078')
        if(r()<.3)rect(a,b-4,3,2,snow?'#fafaff':'#fff4ad')
      }
    }
    if(t===MEADOW && r()<.075){
      for(let n=0;n<5;n++){
        const a=u+r()*13,b=v+r()*13
        rect(a,b,2,4,snow?'#b7cacc':'#828444')
        rect(a-1,b,4,2,snow?'#f9fffb':n%2?'#ffe499':'#f9f3ba')
      }
    }
    if(t===RIVER){
      rect(u,v,16,16,flood?'#337f91':snow?'#65a4aa':'#4bb0b0')
      for(const [d,dx,dy,w,h] of [[-64,0,0,16,3],[64,0,14,16,2],[-1,0,0,2,16],[1,14,0,2,16]])
        if(tiles[i+d]!==RIVER)rect(u+dx,v+dy,w,h,(d===-64 || d===-1)?'#387263':'#a7e1c0')
      rect(u+3,v+3+r()*9,6,2,'#a6e4db')
    }
  })
  function tree(u,v,r) {
    const pine=r()<.42
    const dark=pine?'#27594b':bark,middle=pine?'#3e7b57':leaf,top=pine?(snow?'#dce9da':'#81a954'):light
    rect(u-6,v-2,18,5,'#183c3445');rect(u-2,v-11,4,12,'#634927')
    if(pine){
      for(let k=0;k<3;k++){
        const w=9-2*k, h=v-10-6*k
        rect(u-w,h,2*w,6,dark);rect(u-w+1,h-2,w+2,5,middle)
        rect(u-w+3,h-4,w,4,top);rect(u-2,h-6,4,4,top)
      }
    }else{
      rect(u-7,v-18,15,12,dark);rect(u-10,v-15,20,7,dark)
      rect(u-10,v-16,16,7,middle);rect(u-7,v-21,15,10,middle)
      rect(u-5,v-23,10,6,top);rect(u-9,v-18,7,5,top)
      rect(u+3,v-13,4,3,top);rect(u-5,v-16,3,3,'#fff6b866')
    }
  }
  const clear=new Set([...map.fruit,...map.wood,map.camp,map.bridge,map.ford])
  tiles.forEach((t,i)=>{
    const u=x(i)*16,v=y(i)*16,r=pix(i,3)
    if(t===CLIFF){
      rect(u,v,16,16,'#586259');rect(u,v-6,16,16,'#848878');rect(u,v-6,5,15,'#a39f87')
      rect(u,v-9,16,8,snow?'#ffffff':'#bcba9b');rect(u+2,v-7,7,3,'#f2e6bd')
    }
    if(t===FOREST && !clear.has(i) && !clear.has(i-64) && tiles[i-64]!==RIVER && r()>.24)
      tree(u+7+r()*3,v+12+r()*4,r)
  })
  for (const i of [map.bridge,map.ford]){
    const u=x(i)*16+8,v=y(i)*16+8
    c.save();c.translate(u,v)
    if(tiles[i-1]===RIVER)c.rotate(Math.PI/2)
    if(i===map.bridge){
      rect(-14,-8,28,18,'#443f34');rect(-14,-6,28,11,'#dbb676')
      for(let a=-13;a<13;a+=5)rect(a,-5,4,9,'#ffdf9d')
      for(const a of [-14,-5,5,11])for(const b of [-10,5]){
        rect(a,b,4,6,'#676354');rect(a,b,4,3,'#efe2b9')
      }
    }else if(!flood){
      for(let k=-1;k<=1;k++){
        rect(k*7-3,-1+k%2,6,6,'#516763')
        rect(k*7-3,-3+k%2,6,5,'#f2dcaa')
      }
    }else for(let k=-1;k<=1;k++)rect(k*3-4,k*5,9,2,'#d9f7ee')
    c.restore()
  }
  return surface
}

export function icon(c,kind,u,v,scale) {
  c.save();c.translate(Math.round(u),Math.round(v));c.scale(scale,scale)
  const r=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)}
  r(-10,3,21,5,'#15393155')
  if(kind==='camp'){
    r(-12,-10,24,16,'#5d4132');r(-10,-9,20,13,'#f9d192');r(-4,-5,7,10,'#78503a')
    for(let k=0;k<5;k++){r(-15+3*k,-10-3*k,30-6*k,4,'#85402b');r(-14+3*k,-11-3*k,26-6*k,3,'#d66135')}
    r(5,-6,4,5,'#fff9ad');r(-5,4,9,2,'#fff0be')
  }else if(kind==='fruit'){
    r(-9,-5,18,10,'#234937');r(-6,-9,12,15,'#234937')
    r(-7,-4,13,6,'#559334');r(-5,-7,8,6,'#96bf46')
    for(const [a,b] of [[-6,-3],[0,-7],[2,-1]]){
      r(a,b,5,5,'#af2f24');r(a,b,4,4,'#ff5839');r(a,b,2,2,'#fff0a4')
    }
  }else{
    for(const [a,b] of [[-9,0],[-2,0],[-5,-6]]){
      r(a,b,10,6,'#66442f');r(a+1,b,6,5,'#bb7d42');r(a+6,b,5,5,'#ffdc96');r(a+7,b+1,2,2,'#9f6334')
    }
  }
  c.restore()
}
