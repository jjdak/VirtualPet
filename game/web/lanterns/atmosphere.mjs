// Light follows the recorded meal, never wall-clock time. Wind, ripples and
// embers drift while paused. There are still just two decisions per day.
export function atmosphere(c,width,height,cal,phase,active,now,scale,camps){
  const t=active?phase:0
  const fog=cal.slot?0:.12*Math.max(0,1-2*t)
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
  c.globalAlpha=.24*Math.sin(Math.PI*dusk)
  c.fillStyle='#e77838';c.fillRect(0,0,width,height)
  if(dusk>0){
    c.globalAlpha=.57*dusk;c.fillStyle='#10254e';c.fillRect(0,0,width,height)
    c.globalCompositeOperation='screen'
    for(const [x,y] of camps){
      c.globalAlpha=.65*dusk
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

// Optional, local filtered noise. No samples, microphone, or music.
export function ambience(button){
  let ctx,wind,fire,enabled=false
  function sound(frequency,gain){
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),volume=ctx.createGain()
    const buffer=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate),data=buffer.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(frequency>1000?(Math.random()<.00085?1:.018):1)
    source.buffer=buffer;source.loop=true
    filter.type='lowpass';filter.frequency.value=frequency
    volume.gain.value=gain
    source.connect(filter).connect(volume).connect(ctx.destination);source.start()
    return {volume,filter}
  }
  const sync=async()=>{
    if(!ctx)return
    if(enabled&&!document.hidden)await ctx.resume()
    else await ctx.suspend()
  }
  button.onclick=async()=>{
    try{
      if(!ctx){ctx=new AudioContext();wind=sound(420,.12);fire=sound(3700,.18)}
      enabled=!enabled;await sync()
      button.textContent='风与篝火 · '+(enabled?'开':'关')
      button.setAttribute('aria-pressed',String(enabled))
    }catch{button.textContent='此处无法播放环境音';button.disabled=true}
  }
  document.addEventListener('visibilitychange',sync)
  return cal=>{
    if(!ctx||!wind)return
    wind.filter.frequency.setTargetAtTime(cal.flood?960:cal.slot?280:450,ctx.currentTime,.5)
    fire.volume.gain.setTargetAtTime(cal.slot ? .26 : .12,ctx.currentTime,.5)
  }
}
