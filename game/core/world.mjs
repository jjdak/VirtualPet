import {N,AREA,SEA,BEACH,MEADOW,FOREST,MUD,CLIFF,RIVER,x,y,distance,adjacent,field} from './routes.mjs'

export const WORLD_GEN=1
export const bands=[[5,10],[11,18],[19,28]]
const cells=Array.from({length:AREA},(_,i)=>i)
function random(seed,attempt,domain) {
  let v=seed ^ Math.imul(attempt+1,0x9e3779b1) ^ Math.imul(domain,0x85ebca6b)
  return () => {
    v=(v+0x6d2b79f5)|0
    let t=Math.imul(v^v>>>15,1|v)
    t^=t+Math.imul(t^t>>>7,61|t)
    return ((t^t>>>14)>>>0)/4294967296
  }
}
function shuffle(a,rng) {
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(rng()*(i+1))
    ;[a[i],a[j]]=[a[j],a[i]]
  }
  return a
}
function noise(rng,step) {
  const side=Math.ceil(N/step)+1
  const grid=Array.from({length:side*side},()=>rng()*2-1)
  const mix=(a,b,f)=>a+(b-a)*f*f*(3-2*f)
  return i=>{
    const u=x(i)/step,v=y(i)/step,l=Math.floor(u),t=Math.floor(v),k=t*side+l
    return mix(mix(grid[k],grid[k+1],u-l),mix(grid[k+side],grid[k+side+1],u-l),v-t)
  }
}
function terrain(seed,attempt) {
  const coarse=noise(random(seed,attempt,1),12), fine=noise(random(seed,attempt,2),5)
  const wet=noise(random(seed,attempt,3),9), patch=noise(random(seed,attempt,4),4)
  const height=new Uint8Array(AREA), moisture=new Uint8Array(AREA), tiles=new Uint8Array(AREA)
  for(const i of cells) {
    const r=((x(i)-31.5)**2+(y(i)-31.5)**2)/AREA
    height[i]=Math.max(0,Math.round(96+548*(0.158-r+0.072*coarse(i)+0.024*fine(i))))
    moisture[i]=Math.round(128+86*wet(i)+40*patch(i))
    if (adjacent[i].length===4 && height[i]>96) {
      tiles[i]=height[i]>203 ? CLIFF : height[i]<109 ?
        (moisture[i]>150?MUD:BEACH) : moisture[i]>141 ? FOREST : MEADOW
    }
  }
  // Only edge-connected water is ocean. Drain enclosed low spots as mud flats,
  // otherwise a spring can terminate in a pond without reaching the coast.
  const ocean=new Uint8Array(AREA), queue=[0]
  ocean[0]=1
  for(const i of queue) for(const j of adjacent[i]) if(!ocean[j] && tiles[j]===SEA){
    ocean[j]=1
    queue.push(j)
  }
  for(const i of cells) if(tiles[i]===SEA && !ocean[i]) tiles[i]=MUD
  return {height,moisture,tiles}
}

// Priority flood. Bucket k contains cells draining through a lowest saddle of
// elevation k. FIFO within a level and fixed neighbour order resolve flat areas.
function drainage({tiles,height}) {
  const buckets=Array.from({length:256},()=>[])
  const receiver=new Int16Array(AREA).fill(-1)
  for(const i of cells) if(tiles[i]===SEA){
    receiver[i]=i
    if(adjacent[i].some(j=>tiles[j]!==SEA)) buckets[0].push(i)
  }
  for(let k=0;k<256;k++) for(const i of buckets[k]) {
    for(const j of adjacent[i]) if(receiver[j]===-1) {
      receiver[j]=i
      buckets[Math.max(k,height[j])].push(j)
    }
  }
  return receiver
}

function carve(map) {
  const {tiles,height}=map, receiver=drainage(map)
  const peaks=cells.filter(i=>height[i]>=165 && tiles[i]!==SEA)
    .sort((a,b)=>height[b]-height[a] || a-b)
  for(const start of peaks.slice(0,48)) {
    const river=[]
    for(let i=start; tiles[i]!==SEA; i=receiver[i]) river.push(i)
    if (river.length<16 || river.some((i,k)=>adjacent[i].some(j=>{
      const at=river.indexOf(j)
      return at>=0 && Math.abs(at-k)>1
    }))) continue
    const crossings=river.filter((i,k)=>{
      if(k<2 || k>river.length-3) return false
      const delta=i-river[k-1]
      if(river[k+1]-i!==delta) return false
      const side=Math.abs(delta)===1?N:1
      return [i-side,i+side].every(j=>tiles[j]>SEA && tiles[j]<CLIFF)
    })
    if (!crossings.some(i=>crossings.some(j=>distance(i,j)>=6))) continue
    for(const i of river) tiles[i]=RIVER
    map.river=river
    return crossings
  }
  return []
}

function dryCamp(map,i) {
  if (x(i)<3 || x(i)>=61 || y(i)<3 || y(i)>=61) return false
  for(let v=-2;v<=2;v++) for(let u=-2;u<=2;u++) {
    if (![FOREST,MEADOW].includes(map.tiles[i+u+v*N])) return false
  }
  return true
}

function place(map,crossings,rng) {
  const {tiles}=map
  const land=cells.filter(i=>tiles[i]===FOREST || tiles[i]===MEADOW)
  const camps=shuffle(land.filter(i=>dryCamp(map,i)),rng)
  const usable=cells.filter(i=>tiles[i]>SEA && tiles[i]<CLIFF).length
  let tried=0
  for(const ford of shuffle(crossings,rng)) {
    const bridges=crossings.filter(j=>distance(j,ford)>=6 && distance(j,ford)<=12)
    const near=camps.filter(i=>distance(i,ford)>=4 && distance(i,ford)<=8)
    for(const bridge of shuffle(bridges,rng)) for(const camp of near.slice(0,4)) {
      if (++tried>18) return false
      Object.assign(map,{camp,bridge,ford})
      const high=field(map,camp,{flood:true})
      if (high.reduce((n,v)=>n+(v>=0),0)<(usable+1)*0.97) continue
      const low=field(map,camp,{})
      const shut=field(map,camp,{flood:true,broken:true})
      const across=i=>shut[i]===-1 || shut[i]>high[i]
      const sites=shuffle(land.filter(i=>high[i]>=5 && high[i]<=28),rng)
      const shortcut=sites.find(i=>across(i) && high[i]-low[i]>=4)
      if(shortcut===undefined) continue
      const fruit=[shortcut]
      const room=i=>fruit.every(j=>distance(i,j)>=5)
      const band=i=>bands.findIndex(([a,b])=>high[i]>=a && high[i]<=b)
      const other=sites.find(i=>across(i) && room(i))
      if(other===undefined) continue
      fruit.push(other)
      for(let k=0;k<3;k++) for(const i of sites) {
        if(fruit.filter(j=>band(j)===k).length===2) break
        if(band(i)===k && room(i)) fruit.push(i)
      }
      if(fruit.length!==6) continue
      const wood=[]
      for(const i of sites.filter(i=>tiles[i]===FOREST).sort((a,b)=>(high[a]>12)-(high[b]>12))) {
        if(room(i) && wood.every(j=>distance(i,j)>=7)) wood.push(i)
        if(wood.length===3) break
      }
      if(wood.length!==3 || high[wood[0]]>12) continue
      const births=[-N-1,-N,-N+1,-1,1,N-1,N,N+1].map(d=>camp+d)
      for(let v=-2;v<=2;v++) for(let u=-2;u<=2;u++) tiles[camp+u+v*N]=MEADOW
      Object.assign(map,{births,fruit:fruit.sort((a,b)=>high[a]-high[b]),wood})
      return true
    }
  }
  return false
}

function candidate(seed,attempt) {
  const map=terrain(seed,attempt)
  const land=map.tiles.reduce((n,t)=>n+(t!==SEA),0)
  if(land<AREA*.40 || land>AREA*.60) return 'coast'
  const crossings=carve(map)
  if(!crossings.length) return 'river'
  if(!place(map,crossings,random(seed,attempt,5))) return 'sites'
  return map
}

export function generate(seed, limit=32) {
  if(!Number.isInteger(seed) || seed<0 || seed>0xffffffff) throw RangeError('种子应为 0 到 4294967295 的整数')
  if(!Number.isInteger(limit) || limit<0 || limit>32) throw RangeError('尝试次数无效')
  const rejected=[]
  for(let attempt=0;attempt<limit;attempt++){
    const map=candidate(seed,attempt)
    if(typeof map!=='string') return {...map,version:WORLD_GEN,seed,attempt,rejected,fallback:false}
    rejected.push(map)
  }
  const backup=candidate(1,0)
  if(typeof backup==='string') throw Error('保底地形未通过校验')
  return {...backup,version:WORLD_GEN,seed,attempt:limit,rejected,fallback:true}
}

export function canonical(map) {
  return JSON.stringify({...map,tiles:[...map.tiles],height:[...map.height],moisture:[...map.moisture]})
}
