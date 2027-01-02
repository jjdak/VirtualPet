// Light follows the recorded meal, never wall-clock time. Wind, ripples and
// embers drift while paused. There are still just two decisions per day.
export function atmosphere(c,width,height,cal,phase,active,now,scale,camps){
  const t=active?phase:0
  const fog=cal.slot?0:.18*Math.max(0,1-2*t)
  if(fog){
    const mist=c.createLinearGradient(0,0,0,height)
    mist.addColorStop(0,'#fdf6d9');mist.addColorStop(.72,'#eefad900')
    c.globalAlpha=fog;c.fillStyle=mist;c.fillRect(0,0,width,height)
  }
  if(cal.flood){
    c.globalAlpha=.34;c.fillStyle='#cceffa'
    for(let i=0;i<110;i++){
      const u=(width+i*997-(now/18)%width)%width,v=(i*137+now/3)%height
      c.fillRect(u,v,1,7);c.fillRect(u-1,v+7,1,3)
    }
  }
  c.globalAlpha=1
  if(!cal.slot)return
  const dusk=Math.max(0,Math.min(1,(t-.36)*2))
  if(dusk>0){
    const horizon=c.createLinearGradient(0,0,width,height*.6)
    horizon.addColorStop(0,'#e69862');horizon.addColorStop(.46,'#af6782');horizon.addColorStop(1,'#436293')
    c.globalAlpha=.26*Math.sin(Math.PI*dusk)
    c.fillStyle=horizon;c.fillRect(0,0,width,height)
  }
  c.globalAlpha=.24*Math.sin(Math.PI*dusk)
  c.fillStyle='#e77838';c.fillRect(0,0,width,height)
  if(dusk>0){
    const blue=c.createLinearGradient(0,0,0,height)
    blue.addColorStop(0,'#113b68');blue.addColorStop(.6,'#192e57');blue.addColorStop(1,'#171e45')
    c.globalAlpha=.63*dusk;c.fillStyle=blue;c.fillRect(0,0,width,height)
    c.globalCompositeOperation='screen'
    for(const [x,y] of camps){
      c.globalAlpha=.8*dusk
      const radius=scale*(3.6+Math.sin(now/140)*.09)
      const g=c.createRadialGradient(x,y,0,x,y,radius)
      g.addColorStop(0,'#ffb138');g.addColorStop(.38,'#e97a2e86');g.addColorStop(1,'#f7943200')
      c.fillStyle=g;c.fillRect(x-radius,y-radius,radius*2,radius*2)
      c.globalAlpha=.92*dusk
      for(let i=0;i<8;i++){
        c.fillStyle=i%2?'#fff988':'#ffda8c'
        c.fillRect(x+scale*(Math.sin(i*17+now/5100)*4),y+scale*(Math.sin(i+now/1900)*2),2,2)
      }
    }
    c.globalCompositeOperation='source-over'
  }
  c.globalAlpha=1
}
