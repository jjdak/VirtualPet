// Pixel coordinates share a ground pivot. Buildings and groves are cached
// separately so every camera, including the overview, uses the same artwork.
const cache=new Map()
function sprite(key,draw){
  if(!cache.has(key)){
    const a=document.createElement('canvas')
    a.width=104;a.height=88
    const c=a.getContext('2d')
    c.translate(52,76)
    const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(Math.floor(x),Math.floor(y),w,h)}
    const oval=(x,y,w,h,col)=>{
      for(let j=-h;j<=h;j++){
        const r=Math.round(w*Math.sqrt(1-(j/(h+.35))**2))
        rect(x-r,y+j,2*r+1,1,col)
      }
    }
    draw(rect,oval)
    cache.set(key,a)
  }
  return cache.get(key)
}
function put(c,img,x,y,s){
  c.drawImage(img,Math.round(x-52*s),Math.round(y-76*s),Math.round(104*s),Math.round(88*s))
}
function cottage(r,o,snow){
  const edge='#493239',timber='#7c4833',gold='#ffc668',ivory='#ffe9ad'
  o(4,1,42,8,'#35283157')
  o(0,0,34,5,'#312b3b70')
  // Chimney and plaster over a stone footing.
  r(13,-61,10,23,edge);r(14,-61,7,19,'#b3664d')
  for(let j=0;j<4;j++)r(14+j%2*2,-58+j*4,5,2,'#e29b6c')
  r(11,-64,14,5,edge);r(12,-63,12,2,snow?'#f5ffff':'#e19a65')
  r(-33,-31,66,33,edge);r(-31,-27,62,27,'#b57a55')
  for(let j=0;j<10;j++)r(-30+6*j,-3,5,3,j%3?'#af9679':'#7e746b')
  r(-30,-23,60,18,'#f5c785');r(-29,-21,58,12,'#ffe3a5')
  for(const i of [-32,-12,9,29]){
    r(i,-26,3,25,edge);r(i,-23,2,20,timber);r(i,-19,1,14,'#ba7351')
  }
  r(-33,-28,66,6,edge);r(-32,-22,64,3,'#c07b4f')
  for(const a of [-24,17]){
    r(a-3,-18,14,12,edge);r(a-2,-17,12,10,'#a26245')
    r(a-1,-16,10,8,gold);r(a,-15,8,6,'#fff1a0')
    r(a+3,-16,2,8,timber);r(a-1,-13,10,1,timber)
    r(a-4,-7,16,2,'#703f30');r(a-3,-7,14,1,ivory)
    r(a-4,-5,16,4,'#83402d');r(a-3,-4,14,2,'#c6693a')
    for(let k=0;k<6;k++){
      o(a-3+k*3,-6-(k%2),2,2,'#4e8248')
      r(a-4+k*3,-8-k%2,2,2,k%2?'#ff9690':'#ffe291')
    }
  }
  // Overlapping courses of terracotta. Keep the sunny top-left edge.
  for(let j=0;j<8;j++){
    const w=20+j*3,y=-55+4*j
    r(-w-1,y,2*w+2,6,edge);r(-w,y,2*w,4,'#9a4138')
    r(-w+1,y,2*w-3,3,snow&&j<6?'#c5e0eb':'#d05a38')
    for(let a=-w+2;a<w-2;a+=5){
      const bright=(a*13+j*77)%7
      r(a,y,4,2,snow&&j<6?'#f8fcf2':bright>2?'#ed7b46':'#dc6539')
      r(a,y,1,3,snow&&j<6?'#e6f0ed':'#fb9a51')
    }
    r(-w,y,3,3,'#ffc579')
  }
  r(-23,-58,46,5,edge);r(-23,-57,46,2,snow?'#fffee9':'#ffae63')
  r(-41,-23,82,3,edge);r(-40,-23,80,1,'#f78d4a')
  if(snow)for(let a=-40;a<40;a+=4)r(a,-25,4,3+(a*a%3),'#eef5ed')
  // Timber gable, a tiny attic window, lintel and a deep front door.
  for(let j=0;j<17;j++){
    r(-j-2,-42+j,5+2*j,2,edge)
    if(j>2)r(-j+1,-42+j,2*j-1,2,'#ffdc92')
  }
  for(let j=0;j<18;j++){
    r(-j-3,-44+j,4,3,timber);r(j,-44+j,4,3,edge)
    r(-j-3,-45+j,4,2,snow?'#f7faf0':'#ffb455')
    r(j,-45+j,4,2,snow?'#dbebef':'#f18042')
  }
  o(0,-31,5,5,edge);o(0,-31,3,3,gold);r(0,-34,1,7,timber);r(-3,-31,7,1,timber)
  r(-9,-24,18,23,timber);r(-7,-21,14,22,edge)
  r(-5,-19,10,18,'#814831');r(-4,-18,7,17,'#a5613d')
  for(let i=-4;i<=4;i+=3)r(i,-18,1,17,'#693d31')
  r(-3,-16,6,5,edge);r(-2,-15,4,3,'#ffcb64');r(2,-8,2,2,ivory)
  for(let j=0;j<3;j++){
    r(-9-j*2,j*2,18+j*4,3,edge)
    r(-8-j*2,j*2,16+j*4,2,j%2?'#b98f65':'#dfb37b')
  }
  for(const i of [-10,10]){
    r(i-2,-22,5,9,edge);r(i-3,-20,7,5,'#ee7835');r(i-1,-20,3,5,'#ffea7a')
  }
}
function fence(r,o,snow){
  for(const y of [-8,-4]){
    r(-19,y,39,4,'#683f31');r(-19,y,39,2,'#d49859')
  }
  for(const a of [-19,-6,7,17]){
    r(a,-13,4,15,'#6f4433');r(a,-12,2,11,'#b47b43');r(a-1,-14,5,3,snow?'#fff9e9':'#ffd281')
    r(a+1,-8,1,1,'#383340')
  }
  for(const a of [-17,-3,12]){
    o(a,0,6,2,'#395744');o(a-2,-2,3,3,'#69944c');r(a-3,-4,3,2,snow?'#fff':'#ced65a')
  }
}
function supplies(r,o){
  o(1,1,14,4,'#33483970')
  for(const [i,j] of [[-11,-9],[0,-11],[-6,-19]]){
    r(i,j,12,11,'#563a32');r(i+1,j+1,10,8,'#b87442')
    r(i+1,j+1,10,2,'#f1b964');r(i+2,j+2,1,7,'#dfa059');r(i+8,j+2,1,7,'#dfa059')
    for(let n=0;n<5;n++)r(i+3+n,j+8-n,2,1,'#fac772')
  }
  o(8,-2,7,4,'#78452d');o(8,-4,7,3,'#d6994a')
  for(const a of [4,8,12])o(a,-6+a%3,2,2,'#db4c36')
}
export function camp(c,x,y,scale,snow,now,behind){
  const k=Math.max(.47,Math.min(scale/16,2.45))
  const roofY=y-1.04*scale
  if(behind)c.globalAlpha=.52
  put(c,sprite('home'+snow,(r,o)=>cottage(r,o,snow)),x,roofY,k*.92)
  c.globalAlpha=1
  const rail=sprite('rail'+snow,(r,o)=>fence(r,o,snow))
  for(const side of [-1,1])put(c,rail,x+side*3.35*scale,y-1.22*scale,k*.7)
  put(c,sprite('supplies',supplies),x-2.7*scale,y-.93*scale,k*.78)
  const hotX=x+16*k,hotY=roofY-58*k
  for(let j=0;j<7;j++){
    const t=(now/3700+j/7)%1,w=(3+t*6)*k
    c.globalAlpha=(1-t)*.48;c.fillStyle='#fff6db'
    c.fillRect(Math.round(hotX+(Math.sin(t*8)*3+t*12)*k),Math.round(hotY-t*41*k),w,w*.78)
  }
  c.globalAlpha=1
  c.save();c.translate(Math.round(x),Math.round(y+scale*.83));c.scale(k,k)
  const r=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
  for(let i=0;i<10;i++){
    const a=Math.round(Math.cos(i*.628)*9),b=Math.round(Math.sin(i*.628)*4)
    r(a-2,b-1,5,4,'#504441');r(a-1,b-1,4,2,i%2?'#ae8a66':'#d2ae76')
  }
  r(-6,-4,13,5,'#753927')
  const glow=c.createRadialGradient(0,-6,0,0,-6,22)
  glow.addColorStop(0,'#fff191c0');glow.addColorStop(1,'#ffb43a00')
  r(-22,-28,44,44,glow)
  for(let j=-2;j<=2;j++){
    const h=Math.round(10+Math.sin(now/145+j)*2-Math.abs(j)*2)
    r(2*j-1,-h,3,h,'#f66324');r(2*j,-h+2,2,h-2,'#ffb12c')
  }
  r(-2,-5,5,5,'#fff59b');r(-1,-7,2,4,'#fffed3')
  for(let i=0;i<5;i++){
    const t=(now/1650+i*.2)%1
    r(Math.round(Math.sin(i+t*8)*4),Math.round(-8-t*15),1,2,'#ffdf6c')
  }
  c.restore()
}
export const fruit=['#f75343','#b2de46','#ffb534','#b486ef','#ff9045','#de3765']
export function grove(c,i,x,y,scale,snow,stock=6){
  const count=Math.min(6,stock)
  const img=sprite('grove'+i+snow+count,(r,o)=>{
    o(2,2,18,5,'#173c415e')
    r(-4,-24,9,28,'#523638');r(-3,-22,4,24,'#8f5839');r(-3,-12,1,11,'#e09751')
    const layers=[[-11,-17,9],[10,-18,10],[1,-19,12],[-7,-26,9],[7,-27,10],[0,-33,8]]
    for(const [a,b,d] of layers){
      o(a,b,d+1,d-1,'#173f3f');o(a,b-2,d,d-2,'#277250')
      o(a-1,b-4,d-2,d-4,'#6aa24d');o(a-2,b-5,d-4,2,snow?'#ebfaf1':'#acd361')
    }
    for(const [a,b] of [[-13,-19],[-6,-29],[5,-32],[12,-22],[1,-19],[-6,-13]].slice(0,count)){
      o(a,b,4,4,'#553635');o(a,b-1,3,3,fruit[i])
      r(a-1,b-3,2,2,'#fff5b3');r(a,b-6,3,2,'#d3e665')
    }
    // A coloured ribbon identifies a bare tree even before tomorrow's growth.
    r(-4,-10,9,3,'#593e35');r(-4,-10,8,2,fruit[i]);r(3,-9,3,5,fruit[i])
    for(const a of [-9,10]){o(a,2,6,3,'#356847');o(a-1,0,4,2,'#9ebe4e')}
  })
  put(c,img,x,y,scale)
}

// A plot keeps its sowing date. The second season's harvest goes to the store.
export function settlement(c,v,at,scale,snow,t){
  const k=Math.max(.42,scale/16)
  for(const plot of v.plots){
    const stage=plot.due==null?0:Math.max(1,Math.min(3,1+Math.floor((12+t-plot.due)/4)))
    const img=sprite('plot'+stage+snow,(r,o)=>{
      o(2,2,24,13,'#26433255')
      r(-20,-12,41,24,'#633e32');r(-19,-11,39,22,snow?'#cadada':'#d08a53')
      for(let j=-8;j<=8;j+=8){
        r(-18,j,37,4,'#905737');r(-18,j,37,1,'#694134')
        for(let x=-15;x<=15;x+=6){
          if(stage){
            const h=2+stage*2
            r(x,j-h,2,h+2,'#425637');r(x-2,j-h+2,2,3,'#80963a')
            r(x+2,j-h,3,2,'#bddd52')
            if(stage===3){r(x-1,j-h-3,3,6,'#ffd55d');r(x,j-h-3,2,2,'#ffefaa')}
          }
        }
      }
      for(const x of [-20,18]){r(x,-16,3,28,'#6f4535');r(x,-16,2,25,'#f0c278')}
    })
    put(c,img,...at(plot.cell),k)
  }
  for(const [i,h] of v.houses.entries()){
    const [x,y]=at(h.cell)
    if(h.work===4){
      const img=sprite('cabin'+i+snow,(r,o)=>{
        cottage(r,o,snow)
        r(-27,-36,7,9,i?'#336474':'#82354a');r(-25,-35,3,5,'#ffdc84')
      })
      put(c,img,x,y,k*.62)
    }else if(h.work||v.timber){
      put(c,sprite('frame'+h.work,(r,o)=>{
        o(0,1,22,7,'#263c3866')
        for(const x of [-18,15]){
          r(x,-6-h.work*6,4,9+h.work*6,'#633826');r(x,-6-h.work*6,2,8+h.work*6,'#df9853')
        }
        for(let j=0;j<=h.work;j++){
          r(-18,-j*6,37,6,'#703728');r(-17,-j*6,35,4,'#c87d44');r(-17,-j*6,33,1,'#ffcb83')
        }
      }),x,y,k)
    }
  }
}
