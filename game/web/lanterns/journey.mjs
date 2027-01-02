import {N,SEA,CLIFF} from '../../core/routes.mjs'
// Presentation only. All travellers use one clock so equal arrival times and
// the order of gathering are preserved, even when a short trip finishes early.
export const workTicks=6
const lead=6,tail=13
export const clamp=t=>Math.min(1,Math.max(0,t))
export const ease=t=>clamp(t)**2*(3-2*clamp(t))
export function timeAt(phase,longest){
  return phase*(lead+2*longest+workTicks+tail)-lead
}
export function journey(e,d,t){
  const end=2*d+workTicks
  if(t<0)return {action:e.paid?'deposit':'ready',progress:clamp(1+t/lead),pos:0}
  if(t<d)return {action:'walk',pos:t}
  if(t<d+workTicks)return {action:e.got?'gather':'look',progress:(t-d)/workTicks,pos:d}
  if(t<end)return {action:'return',pos:end-t,load:e.got}
  const elapsed=t-end
  if(e.got&&elapsed<6)return {action:'unload',progress:elapsed/6,pos:0,load:e.got}
  return {action:'rest',pos:0,load:e.got,elapsed}
}

// Prefer the lower branches, then make room around the trunk. Never move a
// traveller out over the water to make a crowded tree easier to read.
const branches=[[-1.12,.62],[1.12,.62],[-1.28,-.72],[1.28,-.72],
  [-.6,1.48],[.6,1.48],[-1.52,1.5],[1.52,1.5],[-1,0],[1,0],[0,1],[0,-1],[0,0]]
export function orchardPlaces(map,events){
  const taken=new Map()
  return events.map(e=>{
    if(!e)return null
    if(e.site==null)return [0,.65]
    const used=taken.get(e.site)??[]
    const dry=([x,y])=>{
      const i=map.fruit[e.site]+Math.round(x)+(map.side??N)*Math.round(y)
      return map.tiles[i]>SEA&&map.tiles[i]<CLIFF
    }
    const choices=branches.filter(dry)
    const open=choices.find(([x,y])=>used.every(([a,b])=>Math.hypot(x-a,y-b)>1.08))
    const spot=open??choices[used.length%choices.length]
    used.push(spot)
    taken.set(e.site,used)
    return spot
  })
}
