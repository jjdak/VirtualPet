import {ease,clamp} from './journey.mjs'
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
function frame(appearance,face,step,blink,carry,pose='stand',bend=0,glance=0){
  const i=appearance%8
  const key=[appearance,face,step,blink,carry,pose,bend,glance].join('.')
  if(cache.has(key))return cache.get(key)
  const img=document.createElement('canvas')
  img.width=32;img.height=40
  const c=img.getContext('2d')
  c.translate(16,38)
  const [ink,hair,shine,,,,skin]=styles[i]
  const [,,,shade,coat,trim]=styles[(i+Math.floor(appearance/8))%8]
  const outline='#362638',boot='#603c38',cream='#fff0c2',blush='#e78565'
  const r=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
  const round=(x,y,w,h,col)=>{
    r(x+2,y,w-4,h,col);r(x,y+2,w,h-4,col);r(x+1,y+1,w-2,h-2,col)
  }
  const side=face==='side',back=face==='up',s=side?2:0
  const sitting=pose==='sit'
  if(sitting){
    // Coat tails spread on the ground. Both soles point toward the fire.
    round(-8,-6,16,7,outline);r(-6,-5,12,5,shade)
  }else for(const foot of [-1,1]){
    const a=side?foot*(1+step)-2:foot*3-2
    const b=-5-Math.max(0,foot*step)
    r(a,b-1,4,6,outline);r(a+1,b,2,3,'#4e4956')
    r(a-1,b+2,5,3,outline);r(a,b+2,3,2,boot);r(a,b+2,3,1,'#c17a4e')
  }
  c.translate(side?Math.floor(bend/2):0,sitting?6:bend+(Math.abs(step)===2?-1:0))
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
    if(side&&sign===1||sitting||pose==='reach'||pose==='check')continue
    const a=side?-3-step:sign<0?-8:5
    const h=carry?-2:sign*step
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
  if(sitting){
    for(const sign of [-1,1]){
      const x=side?(sign<0?1:6):sign*4-2
      round(x,-11,6,6,outline);r(x+1,-10,4,3,'#806151')
      r(x,-8,6,3,outline);r(x+1,-8,4,2,'#b57649')
    }
  }
  c.translate(side?Math.floor(bend/2):0,pose==='check'?1:0)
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
    for(const eye of side?[5]:[-4,4]){
      const x=eye+glance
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
  // Draw the near sleeve over the cheek as the hand reaches for a twig.
  if(pose==='reach'){
    const y=-19+bend*2
    round(-3,-13,10,6,outline);r(-2,-12,8,4,coat)
    round(4,Math.min(-12,y),6,Math.abs(y+12)+6,outline)
    r(5,Math.min(-11,y+1),4,Math.abs(y+12)+3,trim)
    r(6,y,5,5,outline);r(7,y+1,3,3,skin)
  }else if(pose==='check'){
    round(-3,-13,10,6,outline);r(-2,-12,8,4,coat)
    r(5,-15,5,6,outline);r(6,-15,3,4,skin);r(6,-11,3,1,trim)
  }else if(sitting){
    round(-5,-13,side?12:10,6,outline);r(-4,-12,7,4,coat);r(-2,-11,5,2,trim)
    r(3,-12,3,3,skin);r(6,-12,2,2,skin)
  }
  if(appearance>=8){
    r(-7,-29,6,3,shade);r(-6,-30,2,5,trim);r(-6,-29,2,2,cream)
  }
  cache.set(key,img)
  return img
}
// Family members keep their own silhouette and contrasting coat across both
// timelines, even if their position in the population array has changed.
export const appearance=p=>p.id<8?p.id:8+(p.uid>>>0)%56
const portraits=[]
export function miniature(c,i,u,v,s,selected,walk){
  const h=Math.round(Math.max(9,Math.min(18,s*2.6))*(selected?1.2:1))
  const w=Math.round(.8*h),x=Math.round(u-w/2),y=Math.round(v-h)
  c.fillStyle='#1b31386e';c.fillRect(x+2,y+h-3,w-4,3)
  if(selected){
    c.fillStyle='#65452b';c.fillRect(x+w/2-3,y-5,7,5)
    c.fillStyle='#ffe989';c.fillRect(x+w/2-2,y-4,5,3)
  }
  c.drawImage(frame(i,'down',walk?2:0,false,false),x,y,w,h)
}
export function portrait(i){
  if(!portraits[i]){
    const img=frame(i,'down',0,false,false)
    portraits[i]='<img alt="" draggable="false" src="'+img.toDataURL()+'">'
  }
  return portraits[i]
}
// The moving bundle denotes one ration. Its direction distinguishes
// depositing from drawing, independently of what was found on this trip.
export function parcel(c,x,y,scale){
  const k=Math.max(.75,Math.min(scale/17,2.5))
  c.save();c.translate(Math.round(x),Math.round(y));c.scale(k,k)
  const r=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)}
  r(-4,-4,8,9,'#633a29');r(-5,-2,10,6,'#633a29')
  r(-4,-2,8,5,'#dd9349');r(-3,-3,6,5,'#ffdf8d')
  r(-2,-6,4,3,'#694531');r(-1,-6,2,2,'#ffebad')
  r(-3,-4,6,2,'#ad4633');r(-2,-2,1,3,'#fff3b7')
  c.restore()
}
function apple(c,x,y,colour){
  const r=(a,b,w,h,col)=>{c.fillStyle=col;c.fillRect(x+a,y+b,w,h)}
  r(-3,-2,7,5,'#572d2f');r(-2,-3,5,7,'#572d2f')
  r(-2,-2,5,5,colour);r(-1,-2,2,2,'#fff0aa')
  r(0,-5,1,3,'#4c3930');r(1,-5,3,2,'#90bb4f')
}
function basket(c,x,y,colour,n){
  const r=(a,b,w,h,col)=>{c.fillStyle=col;c.fillRect(x+a,y+b,w,h)}
  r(-7,-6,15,4,'#582f30');r(-6,-4,13,5,'#582f30')
  r(-5,-4,11,4,'#bf723c');r(-5,-2,11,1,'#f9b856')
  for(let i=-4;i<=4;i+=4)r(i,-4,1,4,'#e9a34c')
  if(n)apple(c,n>1?x-3:x,y-7,colour)
  if(n>1)apple(c,x+3,y-6,colour)
  r(-6,-6,13,2,'#ffcf70');r(-5,-4,11,1,'#864c32')
}
export function person(c,i,x,y,scale,dx,dy,now,m,selected,gaze,watching){
  const {action,progress=0,load=0}=m
  const moving=action==='walk'||action==='return'
  const t=now+i*791
  const beat=(t%8200)/8200
  let face='down',pose='stand',bend=0,left=false,glance=0
  if(moving){
    face=Math.abs(dx)>Math.abs(dy)?'side':dy<0?'up':'down'
    left=dx<0
  }else if(action==='gather'||action==='look'){
    face='side';left=m.faceLeft
    if(action==='gather'){
      pose='reach'
      bend=Math.round(4*ease((progress-.32)*2))
    }else{
      pose='check';bend=progress>.48?2:0
      glance=progress>.3&&progress<.65?-1:1
    }
  }else if(action==='offer'||action==='receive'){
    face='side';left=m.left
    pose=(action==='offer'?progress<.67:progress>.32)?'reach':'stand'
    bend=Math.round(3*Math.sin(Math.PI*progress))
  }else if(action==='work'){
    face='side';pose='reach';bend=Math.round(4*Math.abs(Math.sin(progress*2*Math.PI)))
  }else if(action==='unload'){
    face='side';left=gaze<0
    bend=Math.round(4*Math.sin(Math.PI*progress))
  }else if(action==='deposit'||action==='ready'){
    face='side';left=action==='deposit'||gaze<0
    pose=action==='deposit'&&progress<.46?'reach':'stand'
    bend=progress>.78?1:0
    if(m.packing&&progress>.27&&progress<.85){
      pose='reach';bend=Math.round(3*Math.sin(Math.PI*(progress-.27)/.58))
    }
  }else{
    // Unsynchronised pauses, with a glance at a nearby returning neighbour.
    left=gaze<0
    if(watching||beat<.27||m.byFire&&beat<.63)face='side'
    if(m.byFire&&beat>.55&&beat<.66){pose='reach';bend=Math.round(2*Math.sin((beat-.55)*28))}
    if(!watching&&beat>.09&&beat<.38)pose='sit'
    if(face==='down'&&beat>.68&&beat<.86)glance=Math.sign(gaze)
  }
  const step=moving?steps[Math.floor(m.pos*(m.stride??3)+i)%8]:0
  const blink=t%4361<148||(pose==='sit'&&beat>.29&&beat<.34)
  const art=frame(i,face,step,blink,load>0&&moving,pose,bend,glance)
  const k=Math.max(.73,Math.min(2.5,scale/18))
  c.save();c.translate(Math.round(x),Math.round(y))
  c.fillStyle='#17373166'
  c.beginPath();c.ellipse(1,0,10*k,3.4*k,0,0,Math.PI*2);c.fill()
  if(selected){
    c.strokeStyle='#ffef91';c.lineWidth=2
    c.beginPath();c.ellipse(0,0,12*k,4*k,0,0,Math.PI*2);c.stroke()
  }
  if(face==='side'&&left)c.scale(-1,1)
  const breath=!moving&&Math.sin(t/640)>.54?1:0
  c.drawImage(art,Math.round(-16*k),Math.round(-38*k)+breath,Math.round(32*k),Math.round(40*k)-breath)
  c.scale(k,k)
  if(action==='gather'){
    // One or two pieces detach from the bough and settle into the hamper.
    let landed=0
    for(let j=0;j<m.count;j++){
      const f=ease((progress-.19-.18*j)*1.85)
      if(f>=1)landed++
      else if(f>0)apple(c,13-Math.round(5*f)+j*4,-20+Math.round(13*f-4*Math.sin(Math.PI*f)),m.colour)
    }
    basket(c,10,0,m.colour,landed)
  }else if(m.packing&&progress>.20){
    basket(c,8,Math.round(-4*ease((progress-.63)*3)),null,0)
  }else if(action==='return'&&load){
    basket(c,face==='side'?7:face==='up'?8:0,-4+(Math.abs(step)===2?-1:0),m.colour,load)
  }else if(action==='unload'){
    basket(c,7+Math.round(ease(progress*1.5)*4),-4+Math.round(ease(progress*1.5)*5),m.colour,load)
  }else if(action==='rest'&&load&&m.elapsed<18){
    c.globalAlpha=clamp((18-m.elapsed)/5)
    basket(c,(face==='side'&&left)!==m.basketLeft?-11:11,1,m.colour,load)
  }
  c.restore()
  return k
}
