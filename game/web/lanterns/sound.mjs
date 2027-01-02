// "Tide marks" — an original, sparse chamber miniature. The audio clock runs
// independently of journey speed. One cycle includes eight silent measures.
const voicings=[
  [38,57,64,66],[35,54,61,69],[31,54,59,66],[33,52,59,62],
  [35,57,62,66],[30,52,57,64],[31,50,57,59],[33,55,59,64],
  [38,54,61,69],[33,52,59,66],[35,54,62,69],[31,54,59,64],
  [28,50,55,62],[33,52,59,61],[38,57,62,66],[38,52,57,64]
]
const reeds=[
  [[2,76],[4.5,73]],[[1,69]],[[3,71],[4,74]],[],
  [[.5,78],[3,76]],[[2,73],[4.5,69]],[[1,71],[3,66]],[],
  [[2,69],[3.5,76]],[[.5,78],[3,83]],[[2,81],[4,78]],[[3,74]],
  [[1,76],[4,71]],[[1.5,73],[4.5,69]],[[0,66]],[]
]
const frequency=n=>440*2**((n-69)/12)
const clamp=x=>Math.max(0,Math.min(1,x))
export function soundscape(ctx,output){
  const bus=(to,v)=>{
    const gain=ctx.createGain();gain.gain.value=v;gain.connect(to);return gain
  }
  const limit=ctx.createDynamicsCompressor()
  limit.threshold.value=-6;limit.knee.value=5;limit.ratio.value=10
  limit.attack.value=.004;limit.release.value=.23
  limit.connect(output)
  const mixer=bus(limit,2.6)
  const air=bus(mixer,.55),foley=bus(mixer,.70),score=bus(mixer,.40),music=bus(score,1)
  const space=ctx.createConvolver(),rate=ctx.sampleRate
  const impulse=ctx.createBuffer(2,Math.floor(rate*2.2),rate)
  for(let k=0;k<2;k++){
    const data=impulse.getChannelData(k)
    for(let j=0;j<data.length;j++)data[j]=(2*Math.random()-1)*(1-j/data.length)**4
  }
  space.buffer=impulse
  music.connect(space);space.connect(bus(score,.25))
  const noise=ctx.createBuffer(1,rate*7,rate),samples=noise.getChannelData(0)
  for(let j=0;j<samples.length;j++)samples[j]=Math.random()*2-1
  function noiseNode(to,freq,loop=false){
    const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter()
    source.buffer=noise;source.loop=loop;filter.frequency.value=freq
    filter.type='bandpass';filter.Q.value=.78
    source.connect(filter);filter.connect(to)
    return source
  }
  const bed=freq=>{
    const volume=bus(air,0),source=noiseNode(volume,freq,true)
    source.start(0,Math.random()*5)
    return volume.gain
  }
  const wind=bed(320),stream=bed(1680),leaves=bed(3400)
  function mix(key,amount){
    const level=({air,foley,music:score})[key]
    level.gain.setTargetAtTime(clamp(amount),ctx.currentTime,.04)
  }
  function envelope(to,time,volume,rise,tail,pan){
    const stereo=ctx.createStereoPanner()
    stereo.pan.value=pan
    stereo.connect(to)
    const g=bus(stereo,0)
    g.gain.setValueAtTime(0,time)
    g.gain.linearRampToValueAtTime(volume,time+rise)
    g.gain.exponentialRampToValueAtTime(.00001,time+rise+tail)
    return g
  }
  function tone(to,hz,time,volume,rise,tail,pan=0,type='sine'){
    const note=ctx.createOscillator()
    note.type=type;note.frequency.value=hz
    note.connect(envelope(to,time,volume,rise,tail,pan))
    note.start(time);note.stop(time+rise+tail+.02)
  }
  function brush(to,hz,time,volume,tail,pan=0){
    const node=noiseNode(envelope(to,time,volume,.006,tail,pan),hz)
    node.start(time,Math.random()*5);node.stop(time+tail+.02)
  }
  function pluck(n,at,v,pan){
    const hz=frequency(n)
    tone(music,hz,at,v,.013,4.8,pan)
    tone(music,hz*2.003,at,v*.25,.005,1.9,pan)
    tone(music,hz*3.009,at,v*.08,.009,.65,pan)
    brush(music,1200,at,v*.24,.13,pan)
  }
  function phrase(index,time,s){
    const k=index%24
    if(k>=16)return
    const [root,a,b,c]=voicings[k],beat=.72
    const night=s.cal.slot&&s.phase>.5,cold=s.cal.season===3
    const softness=cold?.58:night?.68:1
    tone(music,frequency(root),time,.101*softness,.63,6.3,-.06)
    if(!cold){
      tone(music,frequency(a),time,.033,1.1,5.8,.21,'triangle')
      tone(music,frequency(b)*.998,time,.033,1.4,5.3,-.24)
    }
    const notes=k%3===2?[b,a,c]:[a,c,b]
    for(const [j,offset] of [0,1.5,3.5].entries()){
      if(j===2&&(night||cold||k%4===3))continue
      pluck(notes[j],time+beat*offset,(j===0?.105:.074)*softness,(j-1)*.26)
    }
    if(!night||k%2===0)for(const [offset,n] of reeds[k]){
      const at=time+offset*beat
      if(s.fire<10||cold)pluck(n,at,.067*softness,.2)
      else{
        tone(music,frequency(n),at,.059,.23,1.95,-.28)
        tone(music,frequency(n)*2.001,at,.007,.14,.96,.21)
      }
    }
    if(s.river<6&&!cold)pluck(c+12,time+beat*5,.036,-.35)
  }
  let measure=0,next=ctx.currentTime+.08,step=-1,action,trip,person,fx=0,pop=0,last=-1
  function frame(s){
    const now=ctx.currentTime
    if(now-last<.04)return
    last=now
    const {cal,motion:m,travel,pan,event:e}=s
    const near=clamp(1-s.distance/24),fire=clamp(1-s.fire/15)
    wind.setTargetAtTime((cal.flood?.14:.067)+.02*Math.sin(now*.53),now,.35)
    stream.setTargetAtTime(.092*clamp(1-s.river/12),now,.4)
    leaves.setTargetAtTime(cal.flood?.045:s.wood?.019:.003,now,.65)
    if(now>pop&&fire>.05){
      pop=now+.18+Math.random()*1.6
      brush(air,2150+Math.random()*2560,now,.11*fire,.075+Math.random()*.1)
    }
    if(now+.11>=next){
      next=Math.max(next,now+.02)
      phrase(measure++,next,s)
      next+=6*.72
    }
    if(travel!==trip||person!==s.id){trip=travel;person=s.id;step=-1;action=null}
    if(!travel?.running||!e)return
    const foot=Math.floor(m.pos*2.5)
    if((m.action==='walk'||m.action==='return')&&foot!==step&&now>fx&&near>.03){
      fx=now+.25;step=foot
      brush(foley,s.bridge?830:s.wood?2200:680,now,.105*near,.16,pan)
      tone(foley,s.bridge?183:83,now,.049*near,.003,.16,pan)
      if(s.bridge)tone(foley,402,now,.024*near,.002,.22,pan)
    }
    if(action!==m.action){
      action=m.action
      if(['offer','receive','deposit','unload'].includes(action)){
        brush(foley,1640,now,.14*near,.51,pan)
        tone(foley,156,now+.18,.085*near,.007,.24,pan)
      }
      if(action==='gather'||action==='work'){
        brush(foley,2510,now,.14*near,.67,pan)
        for(let j=0;j<(e.got||1);j++)tone(foley,action==='work'?128:325+j*65,now+.1+j*.17,.087*near,.009,.32,pan,'triangle')
      }
    }
  }
  function touch(){
    const at=ctx.currentTime
    tone(foley,938,at,.072,.015,1.7)
    tone(foley,1898,at,.018,.007,.65)
    brush(foley,4100,at,.055,.4)
  }
  return {mix,frame,touch}
}
export function ambience(button){
  let ctx,scene,enabled=false
  const sliders=['air','foley','music']
  for(const key of sliders){
    const input=document.getElementById(key)
    try{
      const level=localStorage.getItem('island-volume-'+key)
      if(level!=null)input.value=level
    }catch{}
    input.oninput=()=>{
      scene?.mix(key,input.valueAsNumber/100)
      try{localStorage.setItem('island-volume-'+key,input.value)}catch{}
    }
  }
  async function sync(){
    if(!ctx)return
    if(enabled&&!document.hidden)await ctx.resume()
    else await ctx.suspend()
  }
  button.onclick=async()=>{
    try{
      if(!ctx){
        ctx=new AudioContext();scene=soundscape(ctx,ctx.destination)
        for(const key of sliders)document.getElementById(key).oninput()
      }
      enabled=!enabled;await sync()
      button.setAttribute('aria-pressed',enabled)
      button.textContent='岛上声音 · '+(enabled?'开':'关')
      if(enabled)scene.touch()
    }catch{enabled=false;button.textContent='此处无法播放声音';button.disabled=true}
  }
  document.addEventListener('visibilitychange',sync)
  const frame=s=>scene.frame(s)
  frame.enabled=()=>enabled&&!document.hidden
  return {frame,touch:()=>{if(enabled)scene.touch()}}
}

// Short interaction effects are independent of the optional island soundtrack.
// Create only on a gesture. A silent browser must never block the action.
export function controls(button,icon){
  let ctx,active=true
  try{active=localStorage.getItem('lanterns-clicks')!=='off'}catch{}
  const show=()=>{
    button.setAttribute('aria-pressed',active)
    button.title='操作音 · '+(active?'开':'关')
    button.innerHTML=icon(active?'audible':'muted')
  }
  function cue(key='tap'){
    const level=document.getElementById('foley').valueAsNumber/100
    if(!active||document.hidden||!level)return
    try{
      ctx??=new AudioContext()
      if(ctx.state==='suspended')ctx.resume().catch(()=>{})
      const [hz,tail,volume]=({
        tap:[420,.075,.075],person:[680,.14,.085],place:[840,.16,.075],
        confirm:[1170,.42,.097],back:[265,.12,.07],arrive:[525,.35,.096],warn:[186,.23,.092]
      })[key]
      const at=ctx.currentTime
      for(const ratio of [1,2.63]){
        const o=ctx.createOscillator(),g=ctx.createGain()
        o.frequency.setValueAtTime(hz*ratio,at)
        o.frequency.exponentialRampToValueAtTime(hz*ratio*.81,at+tail)
        g.gain.setValueAtTime(0,at)
        g.gain.linearRampToValueAtTime(volume*level/ratio,at+.003)
        g.gain.exponentialRampToValueAtTime(.00001,at+tail)
        o.connect(g);g.connect(ctx.destination);o.start(at);o.stop(at+tail+.01)
      }
    }catch{active=false;show()}
  }
  button.onclick=()=>{
    active=!active;show()
    try{localStorage.setItem('lanterns-clicks',active?'on':'off')}catch{}
    if(active)cue('confirm')
    else ctx?.suspend().catch(()=>{})
  }
  show()
  document.addEventListener('visibilitychange',()=>{if(document.hidden)ctx?.suspend().catch(()=>{})})
  return cue
}
