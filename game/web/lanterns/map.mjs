import {atmosphere} from './atmosphere.mjs'
import {x,y,N,SEA,CLIFF} from '../../core/routes.mjs'
import {places,route} from '../../core/residents.mjs'
import {clock} from '../../core/lanterns.mjs'
import {terrain,footprints,homestead,beacon,ripples} from './shores.mjs'
import {camp,grove,fruit,settlement} from './camp.mjs'
import {person,parcel,appearance,miniature} from './travellers.mjs'
import {journey,orchardPlaces,timeAt,ease} from './journey.mjs'

// Leave the roof and door clear. First position is beside the east fire pit.
const resting=[[2.73,.90],[1.98,2.53],[.38,3.18],[-1.37,2.98],[-2.74,1.76],[-3.73,.15],[-1.10,.85],[3.67,-.52]]
// A different seed can put a river immediately beside the fire. Keep each
// resident's usual spot if possible, then fit displaced feet on nearby land.
export function campSpots(map){
  const land=(u,v)=>{
    const i=map.camp+Math.round(u)+(map.side??N)*Math.round(v)
    return map.tiles[i]>SEA&&map.tiles[i]<CLIFF&&!map.fruit.includes(i)
  }
  const dry=(u,v)=>{
    for(let step=1;step<12;step++){
      const a=u*step/12,b=v*step/12
      if(!land(a,b)||!land(a,b-.22)||!land(a,b+.22))return false
    }
    return [-.36,.36].every(dx=>[-.22,.22].every(dy=>land(u+dx,v+dy)))
  }
  const spots=resting.map(([u,v])=>dry(u,v)?[u,v]:null)
  for(const [i,[a,b]] of resting.entries()){
    if(spots[i])continue
    let best=Infinity
    for(let v=-2;v<=5;v+=.25)for(let u=-5;u<=5;u+=.25){
      if(v<.5&&Math.abs(u)<2.8||Math.hypot(u,v-.73)<1||!dry(u,v))continue
      const d=Math.hypot(u-a,v-b)
      if(d<best&&spots.every((p,j)=>j===i||!p||Math.hypot(p[0]-u,p[1]-v)>=1.62)){
        best=d;spots[i]=[u,v]
      }
    }
    spots[i]??=resting[i]
  }
  return spots
}
// A small marker above the selected traveller leaves room for the other seven.
// The travelling fruit count comes from the resolved route, not the next plan.
function marker(c,u,v,site,n,now){
  const top=Math.round(v+1.5*Math.sin(now/360))
  c.save()
  c.translate(Math.round(u),top)
  if(n===undefined){
    for(const [y,w] of [[0,6],[2,4],[4,2]]){
      c.fillStyle='#704729';c.fillRect(-w-1,y-1,w*2+2,5)
      c.fillStyle='#ffdf7b';c.fillRect(-w,y,w*2,2)
    }
  }else{
    c.fillStyle='#173b37'
    c.beginPath();c.roundRect(-15,-12,30,18,7);c.fill()
    if(n===0){c.fillStyle='#fff0be';c.fillRect(-4,-4,8,2)}
    for(let i=0;i<n;i++){
      const a=i*12-(n-1)*6
      c.fillStyle=fruit[site];c.fillRect(a-4,-6,8,8)
      c.fillStyle='#fff6b6';c.fillRect(a-2,-5,2,2)
      c.fillStyle='#bed767';c.fillRect(a,-9,4,3)
    }
  }
  c.restore()
}
function groveLabel(c,name,u,v){
  c.font='600 12px system-ui'
  c.fillStyle='#ffe09a';c.beginPath();c.roundRect(u-20,v-11,40,22,7);c.fill()
  c.fillStyle='#4b3422';c.textAlign='center';c.textBaseline='middle';c.fillText(name,u,v)
}
const mix=(a,b,n)=>a+(b-a)*n

export function makeMap(canvas,select,onSound){
  let zoom=1,offset=[0,0],drag,dragged=false,lastScale=16,travel,wear=[],lastRow
  let lastCenter,prevTime=0,soft=false
  const px=()=>scene?.w.map.side??64
  const c=canvas.getContext('2d')
  let camera='home',scene,key,base,spots,hit=[],started=0,span=0,paths=[],placesAtTree=[],longest=0,width,height,dpr
  const resize=()=>{
    const box=canvas.getBoundingClientRect()
    dpr=Math.min(2,devicePixelRatio||1);width=box.width;height=box.height
    canvas.width=Math.round(width*dpr);canvas.height=Math.round(height*dpr)
  }
  const observer=new ResizeObserver(resize)
  observer.observe(canvas)
  resize()
  function update(g,id,site,mode,ms,choosing,spotlight=false,sync,goal){
    if(scene&&(mode!==camera||scene.choosing!==choosing||scene.w.map.seed!==g.main.sim.w.map.seed||scene.w.map.side!==g.main.sim.w.map.side)){
      zoom=1;offset=[0,0];soft=!!scene&&!choosing&&!scene.choosing&&scene.w.map.seed===g.seed
    }
    camera=mode
    const w=g.main.sim.w,latest=g.log.at(-1)
    if(ms!==undefined&&!(travel&&travel===sync?.travel)){
      travel=sync?.travel
      if(lastRow!==latest){wear=footprints(g);lastRow=latest}
      span=ms;started=sync?.start??performance.now()
      placesAtTree=ms?orchardPlaces(w.map,latest.main.residents):[]
      paths=ms?latest.main.residents.map(e=>e?route(w,e.home??w.map.camp,e.target??w.map.fruit[e.site],w.water):null):[]
      longest=Math.max(sync?.longest??0,...paths.map(p=>p?p.length-1:0))
    }
    scene={g,id,site,w,latest,choosing,spotlight,goal}
  }
  function render(now){
    const {g,id,site,w,latest,choosing}=scene
    const quiet=scene.spotlight||canvas.parentElement.classList.contains("quiet")
    const phase=travel?Math.min(.999999,travel.phase):span?Math.min(1,(now-started)/span):1
    const dt=Math.min(70,now-prevTime);prevTime=now
    const cal=clock(phase<1||g.review?Math.max(0,g.t-1):g.t)
    const {map}=w
    const n=map.side??64,coord=i=>[i%n+.5,Math.floor(i/n)+.5]
    const idKey=[map.seed,n,cal.season,cal.flood].join('/')
    if(key!==idKey){base=terrain(map,cal.season,cal.flood);spots=campSpots(map);key=idKey}
    const focus=w.residents[id]
    // The preparation window and the evening rest have a fixed share of a
    // slow day. Everyone uses one field clock even on an inter-island trip.
    const tick=travel?(phase<.07?-6+phase/.07*6:phase<.88?(phase-.07)/.81*(2*longest+6):
      (2*longest+6)+(phase-.88)/.12*13):timeAt(phase,longest)
    const replay=phase<1&&latest
    const origin=i=>(replay&&latest.main.residents[i]?.home)||w.residents[i].home||map.camp
    const rest=(i,arrived=false)=>{
      const home=arrived?w.residents[i].home:origin(i)
      if(home===map.camp&&i<8)return spots[i]
      const j=w.residents.filter(p=>p.id<i&&p.alive&&(arrived?p.home:origin(p.id))===home&&(home!==map.camp||p.id>=8)).length
      return [(j%3-1)*1.42,(home===map.camp?4.4:1.2)+Math.floor(j/3)*1.6]
    }
    const motions=w.residents.map(({id:i})=>{
      const path=paths[i],e=latest?.main.residents[i]
      const idle={action:'idle',pos:0}
      if(!path||!replay)return idle
      const motion=journey(e,path.length-1,tick)
      if(e.task==='stay')return idle
      if(motion.action==='look'&&e.task&&e.task!=='forage')motion.action='work'
      if(e.task==='move'&&tick>=e.distance)motion.action='rest'
      motion.faceLeft=placesAtTree[i][0]>0
      motion.colour=fruit[e.site]
      motion.count=e.got
      motion.basketLeft=rest(i)[0]>0
      return motion
    })
    const routePos=(i,t=tick)=>{
      const path=paths[i],d=(path?.length??1)-1
      const [u,v]=coord(origin(i))
      let [rx,ry]=rest(i)
      if(travel&&motions[i].action==='rest'&&origin(i)===map.camp&&latest.main.residents[i]?.task!=='move'){
        const elapsed=motions[i].elapsed??0
        // A short step towards the fire and back. Stay inside the tested camp
        // clearing and leave the path untouched until the basket is put down.
        const step=ease((elapsed-7)/5)*ease((1-phase)/.095)
        const sweep=Math.sin(travel.visual/8500+i)*step
        const nx=rx*(1-.16*step)+.29*sweep,ny=ry*(1-.13*step)+.18*sweep
        const atHome=origin(i)+Math.round(nx)+n*Math.round(ny)
        if(map.tiles[atHome]>SEA&&map.tiles[atHome]<CLIFF){rx=nx;ry=ny}
      }
      if(!replay||!d)return [u+rx,v+ry]
      const a=Math.PI*2*i/8+.12
      const e=latest.main.residents[i]
      let pos=e.task==='move'?Math.max(0,Math.min(d,t)):t===tick?motions[i].pos:journey(latest.main.residents[i],d,t).pos
      // Stagger long crossings along the path. Fade the offset out before
      // picking so the model's arrival order and ties stay intact.
      if(map.side&&d>15){
        const peers=paths.slice(0,i).filter(p=>p?.[0]===path[0]&&p[5]===path[5]).length
        const spread=Math.min(peers*1.32,d*.25)
        pos-=spread*ease(pos/(spread*2+2))*ease((d-pos)/(spread*2+2))
      }
      const j=Math.floor(pos),q=pos-j
      const [sx,sy]=coord(path[j]),[ex,ey]=coord(path[j+1]??path[j])
      const leave=ease(pos/Math.min(3.5,d)),arrive=ease(1-(d-pos)/Math.min(2.5,d))
      const [gx,gy]=e.task==='move'?rest(i,true):placesAtTree[i]
      const lane=map.side?.24:.52
      return [mix(u+rx,mix(sx,ex,q)+mix(lane*Math.cos(a),gx,arrive),leave),
        mix(v+ry,mix(sy,ey,q)+mix(lane*Math.sin(a),gy,arrive),leave)]
    }
    const points=[map.camp,...map.fruit,...(w.village?[...w.village.houses,...w.village.plots].map(h=>h.cell):[])].map(coord)
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
    const minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys)
    let scale=Math.min((width-58)/(maxX-minX+4),(height-129)/(maxY-minY+5),28)
    let cx=(minX+maxX)/2,cy=(minY+maxY)/2-1.2
    // Keep the groves inside the clear part of the screen during a preview.
    if(choosing&&camera==='home'){
      const narrow=width<=790&&height>510
      const right=narrow?width:width-Math.min(352,width*.57)
      const panel=canvas.parentElement.querySelector('#power')?.getBoundingClientRect()
      const bottom=narrow?Math.max(132,(panel?.top||height-365)-10):height-85
      const top=narrow?70:65
      scale=Math.min(scale,(right-44)/(maxX-minX+3),Math.max(70,bottom-top-42)/(maxY-minY+2))
      cx=(minX+maxX)/2+(width-right)/2/scale
      cy=(minY+maxY)/2+(height-top-bottom-28)/2/scale
    }
    if(!choosing&&camera==='home'&&width<=600&&height>width){
      // Use the island overview or the light picker for distant groves.
      scale=Math.max(scale,Math.min(19,width/22))
      cx=x(map.camp)+.5;cy=y(map.camp)-.35
    }
    if(map.side&&choosing){
      // Centre the entire crossing in the unobscured rectangle, independent
      // of how far a particular randomly placed orchard is from its shore.
      const panel=canvas.parentElement.querySelector('#power')?.getBoundingClientRect()
      const narrow=width<=790&&height>510
      const bottom=narrow?(panel?.top??height-360)-8:height-90
      const right=narrow?width:(panel?.left??width-335)-8
      const top=narrow?66:84
      scale=Math.max(1,Math.min((right-15)/n,(bottom-top)/n))
      cx=n/2+(width-right)/2/scale
      cy=n/2+(height-top-bottom)/2/scale
    }
    if(map.side&&camera==='home'&&!choosing){
      scale=Math.min(24,Math.max(15,width/48));[cx,cy]=coord(map.camp);cy-=.8
    }
    if(camera==='wide'){scale=Math.min(width-8,height-90)/n;cx=cy=n/2}
    if(camera==='follow'){
      scale=Math.max(26,Math.min(52,width/15))
      const center=focus.alive||replay&&paths[id]?routePos(id):coord(map.camp)
      // Ease into corners and stops without changing the resident's path.
      if(replay&&paths[id]){
        const before=routePos(id,tick-1.15),after=routePos(id,tick+1.15)
        for(let axis=0;axis<2;axis++)center[axis]=.5*center[axis]+.25*(before[axis]+after[axis])
      }
      cx=center[0];cy=center[1]
      cy-=1
    }
    if(!choosing){
      scale=Math.max(1,Math.min(72,scale*zoom))
      cx=Math.max(0,Math.min(n,cx+offset[0]));cy=Math.max(0,Math.min(n,cy+offset[1]))
    }
    if(soft&&lastCenter&&!choosing){
      const f=1-Math.exp(-dt/84)
      cx=mix(lastCenter[0],cx,f);cy=mix(lastCenter[1],cy,f);scale=mix(lastCenter[2],scale,f)
      if(Math.abs(lastCenter[2]-scale)<.015)soft=false
    }
    lastScale=scale;lastCenter=[cx,cy,scale]
    const X=x=>(x-cx)*scale+width/2,Y=y=>(y-cy)*scale+height/2
    const at=i=>coord(i).map((v,j)=>j?Y(v):X(v))
    c.setTransform(dpr,0,0,dpr,0,0);c.imageSmoothingEnabled=false
    const ocean=c.createLinearGradient(0,0,width*.35,height)
    ocean.addColorStop(0,'#247e8b');ocean.addColorStop(.58,'#1b6d81');ocean.addColorStop(1,'#135570')
    c.fillStyle=ocean;c.fillRect(0,0,width,height)
    for(let i=0;i<240;i++){
      const u=(i*103.13+4*Math.sin(now/1600+i))%width,v=(i*i*1.73)%height
      c.fillStyle=i%2?'#bcebc33b':'#92d7ca30';c.fillRect(u,v,3+i%12,1.7)
    }
    c.drawImage(base,X(0),Y(0),n*scale,n*scale)
    if(scale>6)for(const [a,b,strength] of wear){
      const u=X(a),v=Y(b)
      if(u<0||v<0||u>width||v>height)continue
      c.fillStyle=cal.season===3?'#728eaa':'#d7af70';c.globalAlpha=.22*strength
      c.beginPath();c.ellipse(u,v,scale*.63,scale*.28,.1,0,Math.PI*2);c.fill()
    }
    c.globalAlpha=1
    // Broad drifting patches of shade cross the ground, beneath the sprites.
    const radius=Math.min(width,height)*.45
    for(let i=0;i<4;i++){
      const a=((i*.29+now/130000)%1)*(width+radius*2)-radius
      const b=(.26+.61*(i%2)+Math.sin(i*7+now/19000)*.14)*height
      const shade=c.createRadialGradient(a,b,0,a,b,radius)
      shade.addColorStop(0,'#153d5490');shade.addColorStop(.54,'#17445950');shade.addColorStop(1,'#15404f00')
      c.globalAlpha=.45;c.fillStyle=shade;c.fillRect(a-radius,b-radius,2*radius,2*radius)
    }
    c.globalAlpha=1
    if(cal.slot){c.fillStyle='#d26a2428';c.fillRect(0,0,width,height)}
    // Ripples follow the actual river cells. Leave both crossings legible.
    for(const [j,cell] of map.river.entries()){
      if(cell===map.bridge||cell===map.ford||map.bridges?.includes(cell)||map.fords?.includes(cell))continue
      const [u,v]=at(cell),phase=now/730+j*2.31
      const a=Math.sin(phase)
      if(a<0)continue
      c.fillStyle='#c0ffffa0'
      c.fillRect(Math.round(u+Math.cos(j*3.74)*scale*.18),Math.round(v+Math.sin(phase*.5)*scale*.25),Math.ceil(scale*.21*a),1.5)
      if(a>.84)c.fillRect(Math.round(u-4),Math.round(v+3),3,1)
    }
    const dark=cal.slot&&replay?ease((phase-.48)*2.35):0
    ripples(c,map,at,scale,now,cal.flood,dark)
    const [cxp,cyp]=at(map.camp)
    const k=Math.max(map.side ? .29 : .56,Math.min(2.1,scale/19))
    const village=travel&&phase<.86?travel.before:w.village
    if(village)settlement(c,village,at,scale,cal.season===3,g.t-1)
    const target=quiet?undefined:phase<1&&paths[id]?latest.main.residents[id].site:site
    const track=quiet||travel&&phase>.075?[]:phase<1&&paths[id]?paths[id]:target!=null?route(w,origin(id),map.fruit[target],cal):scene.goal!=null?route(w,origin(id),scene.goal,cal):[]
    if(track.length>1){
      const weight=Math.max(1.6,Math.min(2.8,scale*.19))
      c.save();c.beginPath();c.lineJoin=c.lineCap='round'
      for(const i of track)c.lineTo(...at(i))
      c.strokeStyle='#43332785';c.lineWidth=weight+2;c.stroke()
      c.lineWidth=weight;c.strokeStyle='#ffeb94';c.setLineDash([weight,weight*3])
      c.lineDashOffset=-now/125;c.stroke()
      // A travelling spark follows the very same edges as the residents.
      const pos=now/1050*Math.max(2,(track.length-1)/6)%(track.length-1)
      const j=Math.floor(pos),[a,b]=at(track[j]),[u,v]=at(track[j+1])
      const sx=Math.round(mix(a,u,pos-j)),sy=Math.round(mix(b,v,pos-j))
      c.translate(sx,sy);c.fillStyle='#ffbc4399';c.fillRect(-4,-4,8,8)
      c.fillStyle='#fffbc6';c.fillRect(-1,-5,2,10);c.fillRect(-5,-1,10,2)
      c.restore()
    }
    hit=[]
    for(const [i,cell] of map.fruit.entries()){
      const [u,v]=at(cell)
      if(i===target&&(!travel||phase<.075)){
        c.strokeStyle='#ffed97';c.lineWidth=3
        c.beginPath();c.arc(u,v-18*k,25*k+Math.sin(now/360)*2,0,Math.PI*2);c.stroke()
      }
      let count=w.stock?.[i]
      if(travel){
        if(tick<0)count=travel.stock[i]
        else for(const [j,e] of latest.main.residents.entries())
          if(e?.site===i&&tick<paths[j].length+2)count+=e.got
      }
      grove(c,i,u,v,k,cal.season===3,count)
      if(choosing&&i===target)groveLabel(c,places[i],u,v-41*k-11)
      if(map.side&&scale<9&&i!==target){
        c.fillStyle='#163539';c.fillRect(u-4,v-7,9,9)
        c.fillStyle=fruit[i];c.fillRect(u-3,v-6,7,7)
        c.fillStyle='#fff6ce';c.fillRect(u-2,v-5,2,2)
      }
      hit.push({u,v:v-15*k,r:Math.max(19,k*23),site:i})
      if(choosing&&i===target)hit.push({u,v:v-41*k-11,r:19,site:i})
    }
    const behind=phase<1&&w.residents.some(p=>{
      const [u,v]=routePos(p.id)
      return Math.abs(X(u)-cxp)<2.3*scale&&Y(v)<cyp-.6*scale&&Y(v)>cyp-4.8*scale
    })
    camp(c,cxp,cyp,scale,cal.season===3,now,behind)
    if(scale>11)homestead(c,cxp,cyp,k,now,village?.timber??0,cal.season===3)
    for(const [j,m] of motions.entries())if(travel){
      if(m.action==='rest'&&m.elapsed>7)m.byFire=true
      if(m.action==='walk'||m.action==='return')m.stride=Math.max(3,Math.min(10,170/(longest+1)))
      if(m.action==='ready'&&latest.main.residents[j]?.task==='forage')m.packing=true
    }
    for(const [i,m] of motions.entries()){
      if(!travel||tick>=0)continue
      const event=latest.main.residents[i]
      const other=event?.give??event?.from
      if(other!=null){
        m.action=event.give!=null?'offer':'receive';m.progress=ease(1+tick/6);m.left=routePos(other)[0]<routePos(i)[0]
      }
    }
    if(travel?.running&&onSound&&!onSound.enabled()&&['gather','look'].includes(motions[id].action)&&!travel.gathered){
      travel.gathered=true
      onSound.onGather?.(motions[id].count)
    }
    if(onSound?.enabled()){
      const focus=routePos(id),listener=[cx,cy]
      const dist=i=>Math.hypot(...coord(i).map((v,j)=>v-listener[j]))
      const step=paths[id]?.[Math.round(motions[id].pos)]??origin(id)
      const bridge=step===map.bridge||map.bridges?.includes(step)||map.piers?.some(p=>p.cells.includes(step))
      onSound({cal,phase,fire:Math.hypot(cxp-width/2,cyp-height/2)/scale,
        river:Math.min(...map.river.map(dist)),wood:map.tiles[step]===3,bridge,
        pan:Math.max(-1,Math.min(1,(X(focus[0])/width-.5)*2)),distance:Math.hypot(focus[0]-listener[0],focus[1]-listener[1]),
        motion:motions[id],id,event:replay&&latest.main.residents[id],travel})
    }
    if(!w.village&&g.t>=48&&g.log[47]?.main.alive===8&&scale>=10){
      c.beginPath()
      for(let j=0;j<8;j++){
        const u=cxp+(j-3.5)*scale*.82,v=cyp-5.6*scale+.65*scale*Math.sin(j*Math.PI/7)
        c.lineTo(u,v)
      }
      c.strokeStyle='#79462c';c.lineWidth=1.8;c.stroke()
      for(let j=0;j<8;j++){
        const u=cxp+(j-3.5)*scale*.82,v=cyp-5.6*scale+.65*scale*Math.sin(j*Math.PI/7)
        c.fillStyle='#8e4028';c.fillRect(u-3,v-1,6,12)
        c.fillStyle='#f48637';c.fillRect(u-4,v+1,8,8)
        c.fillStyle='#ffe795';c.fillRect(u-2,v+2,4,6)
      }
    }
    const people=w.residents.filter(p=>replay?latest.main.residents[p.id]:p.alive).map(p=>{
      const [u,v]=routePos(p.id);return {p,u:X(u),v:Y(v)}
    }).sort((a,b)=>a.p.id===id?1:b.p.id===id?-1:a.v-b.v)
    for(const {p,u,v} of people){
      const i=p.id,m=motions[i],e=latest?.main.residents[i]
      const [a,b]=routePos(i,tick+.12)
      // People at the fire glance at a neighbour who is setting down a basket.
      const nearby=people.find(o=>o.p!==p&&motions[o.p.id].action==='unload'&&
        Math.hypot(o.u-u,o.v-v)<scale*3)
      const gaze=nearby&&m.action!=='unload'?nearby.u-u:cxp-u
      const child=replay?e?.child:p.child||p.age<12
      if(scale<9&&map.side){
        miniature(c,appearance(p),u,v,scale,i===id&&!quiet,Math.floor(m.pos*3)%2)
        hit.push({u,v:v-5,r:9,id:p.id});continue
      }
      const size=person(c,appearance(p),u,v,child?scale*.62:scale,X(a)-u,Y(b)-v,travel?travel.visual:now,m,i===id&&(!quiet||scene.spotlight),gaze,!!nearby)
      if(m.action==='work'){
        c.fillStyle='#503228';c.fillRect(u-9,v-39*size,18,13)
        c.fillStyle='#ffe690';c.textAlign='center';c.font='bold 11px system-ui'
        c.fillText(({plant:'苗',wood:'木',build:'建'})[e.task]??'',u,v-39*size+11)
      }
      if((travel?travel.people[i]?.miss:p.miss)>0&&p.id!==id){
        c.fillStyle='#953f22';c.fillRect(u+9*size,v-31*size,5,10)
        c.fillStyle='#ffe89a';c.fillRect(u+9*size+1.5,v-31*size+1,2,5);c.fillRect(u+9*size+1.5,v-31*size+7,2,2)
      }
      if(p.id===id&&!quiet){
        marker(c,u,v-34*size-9,e?.site,e?.site!=null&&(m.action==='return'||m.action==='unload')?e.got:undefined,now)
      }
      hit.push({u,v:v-15*size,r:Math.max(13,size*14),id:p.id})
    }
    if(signal&&!quiet){
      const age=Math.max(0,(now-signal.start)/1600)
      const point=people.find(o=>o.p.id===signal.id)
      if(age>=1)signal=null
      else if(point){
        const {u,v}=point
        const t=matchMedia('(prefers-reduced-motion: reduce)').matches?0:ease(age)
        c.save()
        c.globalAlpha=Math.min(1,(1-age)*4)
        c.strokeStyle='#ffdd84';c.lineWidth=2
        const r= Math.min(36,scale*.63)+t*14
        c.beginPath();c.ellipse(u,v,r,r*.42,0,0,Math.PI*2);c.stroke()
        if(signal.text){
          const top=v-Math.min(104,scale*2.1)-17-t*10
          c.font='bold 14px system-ui';c.textAlign='center'
          const w=c.measureText(signal.text).width+20
          c.fillStyle='#183b36';c.beginPath();c.roundRect(u-w/2,top-17,w,25,10);c.fill()
          c.fillStyle='#ffe298';c.fillText(signal.text,u,top)
        }
        c.restore()
      }
    }
    // Stored grain comes from the old bag before departure. A draw happens
    // at mealtime, after everyone has returned. Never animate a refused request.
    if(replay&&!(map.side&&scale<8))for(const {p,u,v} of people){
      const e=latest.main.residents[p.id],m=motions[p.id]
      if(e?.give!=null&&tick<0){
        const other=people.find(o=>o.p.id===e.give)
        const f=ease(1+tick/6)
        if(other)parcel(c,mix(u,other.u,f),mix(v,other.v,f)-scale*(.6+Math.sin(Math.PI*f)),scale)
      }
      const draw=e?.drew&&tick>=2*longest+13
      if(m.action!=='deposit'&&!draw)continue
      const progress=draw?1-(tick-2*longest-13)/6:m.progress
      const f=ease(progress),h=scale*Math.sin(Math.PI*f)
      parcel(c,mix(u,cxp-2.7*scale,f),mix(v-.62*scale,cyp-1.42*scale,f)-h,scale)
    }
    if(cal.season<2&&scale>11){
      // Small insects stay within a few steps of their home groves.
      for(const [i,cell] of map.fruit.entries()){
        const [u,v]=at(cell),t=now/1130+i*33
        const a=Math.round(u+scale*(2.1*Math.sin(t*.61)+.39*Math.cos(t*1.32)))
        const b=Math.round(v+scale*(.91*Math.cos(t*.87)+.42*Math.sin(t*1.2)-.4))
        const spread=Math.round(1.6+1.2*Math.sin(t*12))
        c.fillStyle='#473732';c.fillRect(a,b,2,3)
        c.fillStyle=i%2?'#ffd377':'#fff5d9'
        c.fillRect(a-spread,b-1,spread,3);c.fillRect(a+2,b-2,spread,4)
      }
    }
    if(cal.season===3||cal.season===0||cal.season===2){
      c.fillStyle=['#ffe4ddbd','','#f998417e','#fffdf4d0'][cal.season]
      for(let i=0;i<(cal.season===3?100:20);i++){
        const u=(i*153+Math.sin(now/1570+i)*22+width)%width
        c.fillRect(u,(now/(cal.season===3?33:75)+i*97.8)%height,3+i%3,2+i%2)
      }
    }
    if(phase<1&&latest?.light?.kind==='rain'){
      const [a,b]=at(map.fruit[latest.light.site])
      for(let i=0;i<32;i++){
        c.fillStyle='#d6f6ff';c.fillRect(a-27+i*31%57,b-62+(now/6+i*15.1)%65,2,8)
      }
    }
    atmosphere(c,width,height,cal,phase,!!replay,now,scale,[[cxp,cyp+.64*scale],[cxp,cyp-1.9*scale],...(village?.houses.filter(h=>h.work===4).map(h=>at(h.cell))??[])])
    for(const {cells,vertical} of map.piers??[])for(const [j,i] of [cells[0],cells.at(-1)].entries()){
      const [u,v]=at(i)
      beacon(c,u+(vertical?.64*scale:0),v+(vertical?0:-.58*scale),scale,now,dark,!!j)
    }
    const dusk=c.createRadialGradient(width*.49,height*.49,Math.min(width,height)*.25,width*.5,height*.5,Math.hypot(width,height)*.56)
    dusk.addColorStop(0,'#0b2e3600');dusk.addColorStop(1,cal.slot?'#2d1d3b85':'#082b3869')
    c.fillStyle=dusk;c.fillRect(0,0,width,height)
    const shade=c.createLinearGradient(0,0,0,height)
    shade.addColorStop(0,'#102e3557');shade.addColorStop(.21,'#102e3100');shade.addColorStop(.78,'#102e3100');shade.addColorStop(1,'#102e3545')
    c.fillStyle=shade;c.fillRect(0,0,width,height)
  }
  let prev=0,animation,signal
  function frame(now){
    if(scene&&!document.hidden&&now-prev>=(travel||soft||span&&now-started<span?15:40)){render(now);prev=now}
    animation=requestAnimationFrame(frame)
  }
  animation=requestAnimationFrame(frame)
  update.signal=(id,text)=>{signal={id,text,start:performance.now()}}
  update.clear=()=>{scene=null}
  update.dispose=()=>{cancelAnimationFrame(animation);observer.disconnect();scene=null}
  update.resetCamera=()=>{zoom=1;offset=[0,0];soft=true}
  update.zoom=f=>{if(scene&&!scene.choosing){zoom=Math.max(.3,Math.min(10,zoom*f));soft=true}}
  if(onSound){
    canvas.style.touchAction='none'
    canvas.addEventListener('wheel',e=>{e.preventDefault();update.zoom(Math.exp(-Math.sign(e.deltaY)*.18))},{passive:false})
    canvas.addEventListener('pointerdown',e=>{
      dragged=false
      if(scene&&!scene.choosing){drag=[e.clientX,e.clientY,...offset];canvas.setPointerCapture(e.pointerId)}
    })
    canvas.addEventListener('pointermove',e=>{
      if(!drag)return
      const dx=e.clientX-drag[0],dy=e.clientY-drag[1]
      if(Math.hypot(dx,dy)<5&&!dragged)return
      dragged=true;soft=false
      offset=[drag[2]-dx/lastScale,drag[3]-dy/lastScale].map(n=>Math.max(-px(),Math.min(px(),n)))
    })
    for(const key of ['pointercancel','pointerup'])canvas.addEventListener(key,()=>{drag=null})
  }
  canvas.addEventListener('click',e=>{
    if(dragged){dragged=false;return}
    const b=canvas.getBoundingClientRect()
    const distance=h=>Math.hypot(e.clientX-b.left-h.u,e.clientY-b.top-h.v)
    const result=hit.filter(h=>distance(h)<=h.r).sort((a,b)=>distance(a)-distance(b))[0]
    if(onSound&&!result){
      const ring=document.createElement('i')
      ring.className='map-tap';ring.style.left=e.clientX+'px';ring.style.top=e.clientY+'px'
      canvas.parentElement.append(ring)
      setTimeout(()=>ring.remove(),480)
    }
    select(result)
  })
  return update
}
