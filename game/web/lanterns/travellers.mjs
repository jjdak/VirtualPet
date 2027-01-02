// The roster and the moving sprites use the same miniature, including its hair,
// scarf and keepsake. The screen pivot is always between the two boots.
const styles=[
  ['#282638','#41384a','#675365','#b5532f','#f78d36','#ffcf60','#ffe0ad'],
  ['#442c30','#713c2e','#995438','#216075','#399eab','#76ded3','#edb17f'],
  ['#512e26','#90462b','#c87136','#417041','#80b446','#cada66','#ffce94'],
  ['#402438','#733c42','#b16245','#a73730','#ee6141','#ffa962','#f6b384'],
  ['#22233b','#31375a','#505880','#343f86','#657ed3','#a5caf1','#f5c4a0'],
  ['#54283d','#863b4d','#b65b61','#a8365d','#df6580','#ffa6a6','#ffd4a2'],
  ['#472936','#713832','#b5673c','#a55c2d','#e4a63b','#ffe18b','#ce865e'],
  ['#28243c','#453354','#755174','#6b4186','#9866c2','#e2a1df','#ffce9e']
]
const cache=new Map()
const steps=[0,1,2,1,0,-1,-2,-1]
function frame(i,face,step,blink,carry){
  const key=[i,face,step,blink,carry].join('.')
  if(cache.has(key))return cache.get(key)
  const img=document.createElement('canvas')
  img.width=32;img.height=40
  const c=img.getContext('2d')
  c.translate(16,38)
  const [ink,hair,shine,shade,coat,trim,skin]=styles[i]
  const outline='#362638',boot='#603c38',cream='#fff0c2',blush='#e78565'
  const r=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
  const round=(x,y,w,h,col)=>{
    r(x+2,y,w-4,h,col);r(x,y+2,w,h-4,col);r(x+1,y+1,w-2,h-2,col)
  }
  const side=face==='side',back=face==='up',s=side?2:0
  for(const foot of [-1,1]){
    const a=side?foot*(1+step)-2:foot*3-2
    const b=-5-Math.max(0,foot*step)
    r(a,b-1,4,6,outline);r(a+1,b,2,3,'#4e4956')
    r(a-1,b+2,5,3,outline);r(a,b+2,3,2,boot);r(a,b+2,3,1,'#c17a4e')
  }
  c.translate(0,Math.abs(step)===2?-1:0)
  if(i===5||i===7){
    // Tied, trailing locks.
    for(const sign of [-1,1]){
      round(sign*7-3,-23,6,15,ink)
      r(sign*7-2,-20,3,9,hair);r(sign*7-1,-17,1,5,shine)
    }
  }
  if(side||back){
    round(-10,-16,9,11,outline);r(-9,-14,6,8,'#ad6235');r(-8,-15,5,3,'#e7a655')
  }
  // Cape and turned cuffs.
  round(-6,-16,13,13,outline)
  r(-5,-14,11,9,shade);r(-4,-13,8,7,coat);r(-3,-13,4,6,trim)
  r(-6,-7,13,3,outline);r(-5,-7,11,2,coat);r(-4,-6,8,1,trim)
  for(const sign of [-1,1]){
    if(side&&sign===1)continue
    const a=side?-3-step:sign<0?-8:5
    const h=carry?-3:sign*step
    round(a,-13+h,5,8,outline);r(a+1,-12+h,3,4,coat)
    r(a+1,-9+h,3,1,trim);r(a+1,-8+h,3,2,skin)
  }
  r(-5,-15,11,3,shade);r(-4,-15,9,2,cream)
  if(!back){
    r(-1+s,-13,3,2,cream);r(1+s,-11,1,4,shade)
    r(2+s,-10,1,1,cream);r(2+s,-8,1,1,cream)
    if(!side){r(4,-13,2,7,'#794632');r(0,-9,6,4,'#764132');r(1,-9,4,2,'#d48a41');r(2,-8,1,1,'#ffcf69')}
  }else{
    round(-6,-15,12,10,outline);r(-5,-14,10,7,'#995030');r(-4,-14,8,4,'#da9246');r(-1,-11,2,3,trim)
  }
  if(carry&&!back){
    r(-6+s,-11,12,6,'#603b31');r(-5+s,-10,10,4,'#d88c41');r(-5+s,-9,10,1,'#ffe08f')
    r(-4+s,-12,4,3,'#e4573e');r(1+s,-13,4,4,'#ffb338')
  }
  // The hair silhouette varies independently from colour.
  if(i===0||i===2||i===7)round(-10,-27,21,14,ink)
  if(i===3||i===6)round(-8,-33,11,9,ink)
  if(i===5){
    for(const x of [-11,4]){round(x,-33,8,9,ink);round(x+1,-32,6,7,hair);r(x+2,-31,3,2,shine)}
  }
  round(-9,-29,19,15,outline)
  round(-9,-30,19,14,ink)
  round(-8,-29,17,12,hair)
  r(-5,-30,11,2,hair);r(-4,-31,6,2,ink)
  if(!back){
    const left=side?-3:-6
    round(left,-25,side?12:14,12,'#c47c55')
    round(left,-24,side?12:14,10,skin)
    r(left+2,-15,side?9:10,1,skin)
    r(left-1,-21,2,4,skin)
    for(const x of side?[5]:[-4,4]){
      r(x,-21,2,blink?1:4,'#352439')
      if(!blink){r(x,-21,1,1,'#fff7df');r(x,-18,1,1,'#845644')}
      r(x-1,-17,3,1,blush)
    }
    r(s+1,-16,1,1,'#a85848')
    r(-7,-27,15,4,hair);r(-7,-24,3,4,hair)
    if(i===4||i===1){
      for(let q=0;q<4;q++)r(-9+q*4,-29-q%2*2,4,6,ink)
      r(-5,-26,9,3,hair);r(-6,-24,5,2,hair);r(0,-24,2,2,hair)
    }else if(i===2||i===5){
      for(let q=-8;q<8;q+=4)round(q,-27+q%3,6,5,hair)
      r(-2,-24,4,2,hair)
    }else{
      r(-7,-24,5,3,hair);r(-1,-24,3,2,hair);r(4,-24,4,2,hair)
      r(-8,-22,2,6,hair)
    }
    if(!side)r(7,-24,2,7,hair)
    if(side){r(-8,-25,6,8,hair);r(-8,-23,3,7,ink);r(-3,-20,3,3,skin)}
  }else{
    r(-7,-22,15,7,hair);r(-6,-17,13,2,ink);r(-6,-19,3,3,hair);r(2,-18,3,3,hair)
  }
  r(-5,-28,7,2,shine);r(-7,-26,3,1,shine);r(3,-27,3,1,shine)
  if(i===0){
    // Short bob, gold four-petal pin.
    r(-8,-24,5,2,trim);r(-7,-25,2,4,trim);r(-7,-24,2,2,'#fff5cf')
    r(7,-20,2,5,ink)
  }
  if(i===1){
    r(-9,-26,18,3,shade);r(-8,-26,17,2,trim);r(-11,-26,4,4,coat);r(-12,-24,3,3,trim)
  }
  if(i===2){
    r(1,-32,1,5,'#53732e');round(-4,-34,6,5,shade);r(-3,-34,4,2,trim)
    r(2,-33,4,3,coat);r(4,-34,3,2,trim)
  }
  if(i===3){
    round(-8,-35,10,7,outline);round(-7,-34,8,5,hair);r(-6,-33,5,1,shine)
    r(-8,-30,8,2,coat);r(-9,-30,3,5,trim);r(-11,-29,3,3,coat)
  }
  if(i===4){
    r(4,-29,5,3,coat);r(6,-31,2,4,trim);r(4,-28,3,1,cream)
    if(!back&&!side)for(const x of [-6,2]){
      r(x,-22,6,1,ink);r(x,-21,1,4,ink);r(x+5,-21,1,4,ink);r(x,-17,6,1,ink);r(-1,-21,4,1,ink)
    }
  }
  if(i===5){r(-10,-28,5,2,trim);r(5,-28,5,2,trim)}
  if(i===6){
    round(-9,-32,18,7,shade);r(-7,-32,14,5,coat);r(-5,-32,8,1,trim)
    r(-9,-28,18,2,'#b74f2f');r(-12,-26,25,3,outline);r(-11,-26,23,2,trim)
  }
  if(i===7){
    r(-8,-29,16,2,coat);r(4,-31,6,5,shade);r(5,-30,4,4,trim);r(6,-29,2,2,cream)
  }
  cache.set(key,img)
  return img
}
const portraits=[]
export function portrait(i){
  if(!portraits[i]){
    const img=frame(i,'down',0,false,false)
    portraits[i]='<img alt="" draggable="false" src="'+img.toDataURL()+'">'
  }
  return portraits[i]
}
export function person(c,i,x,y,scale,dx,dy,now,carry,selected){
  const moving=Math.abs(dx)+Math.abs(dy)>.001
  const face=!moving?'down':Math.abs(dx)>Math.abs(dy)?'side':dy<0?'up':'down'
  const t=now+i*791
  const frameIndex=moving?steps[Math.floor(t/90)%8]:0
  const blink=t%4361<148
  const art=frame(i,face,frameIndex,blink,carry)
  const k=Math.max(.73,Math.min(2.5,scale/18))
  c.save();c.translate(Math.round(x),Math.round(y))
  c.fillStyle='#17373166'
  c.beginPath();c.ellipse(1,0,10*k,3.4*k,0,0,Math.PI*2);c.fill()
  if(selected){
    c.strokeStyle='#ffef91';c.lineWidth=2
    c.beginPath();c.ellipse(0,0,12*k,4*k,0,0,Math.PI*2);c.stroke()
  }
  if(face==='side'&&dx<0)c.scale(-1,1)
  const breath=!moving&&Math.sin(t/640)>.54?1:0
  c.drawImage(art,Math.round(-16*k),Math.round(-38*k)+breath,Math.round(32*k),Math.round(40*k)-breath)
  c.restore()
  return k
}
