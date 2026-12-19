export const N = 64, AREA = N*N
export const [SEA, BEACH, MEADOW, FOREST, MUD, CLIFF, RIVER] = [0,1,2,3,4,5,6]
export const x = i => i % N, y = i => i >> 6
export const distance = (i,j) => Math.abs(x(i)-x(j)) + Math.abs(y(i)-y(j))
export const adjacent = Array.from({length:AREA}, (_,i) =>
  [i-N,i+1,i+N,i-1].filter(j => j>=0 && j<AREA && distance(i,j)===1))

export function calendar(day) {
  if (!Number.isSafeInteger(day) || day<1) throw RangeError('无效日期')
  const season = Math.floor((day-1)/6)%4, date = (day-1)%6+1
  return {season, date, warning:season===1 && date===1, flood:season===1 && date>=2 && date<=4}
}

export function passable(map, i, {flood=false, broken=false}) {
  if (i===map.ford) return !flood
  if (i===map.bridge) return !broken
  return map.tiles[i] > SEA && map.tiles[i] < CLIFF
}

// Reverse BFS. The same table answers every start for this target and water level.
export function field(map, target, state) {
  const d = new Int16Array(AREA).fill(-1)
  if (!passable(map,target,state)) return d
  const queue = new Uint16Array(AREA)
  queue[0]=target
  d[target]=0
  for (let head=0, end=1; head<end; head++) {
    const i=queue[head]
    for (const j of adjacent[i]) if (d[j]===-1 && passable(map,j,state)) {
      d[j]=d[i]+1
      queue[end++]=j
    }
  }
  return d
}

export function navigatorFor(map) {
  let epoch=-1
  const cache = new Map()
  return (start,goal,state={}) => {
    const now = (state.flood?2:0) + (state.broken?1:0)
    if (epoch!==now) { cache.clear(); epoch=now }
    if (!cache.has(goal)) {
      if (cache.size>=24) cache.delete(cache.keys().next().value)
      cache.set(goal,field(map,goal,state))
    }
    const d=cache.get(goal), path=[start]
    if (d[start]===-1) {
      // Someone caught on a closing crossing may only step off onto a dry bank.
      if (!(start===map.ford && state.flood || start===map.bridge && state.broken)) return []
      const exits=adjacent[start].filter(j=>map.tiles[j]!==RIVER && d[j]>=0)
      if (!exits.length) return []
      path.push(exits.sort((a,b)=>d[a]-d[b])[0])
    }
    if (d[path.at(-1)]===undefined) return []
    while (path.at(-1)!==goal) {
      const i=path.at(-1)
      path.push(adjacent[i].find(j=>d[j]===d[i]-1))
    }
    return path
  }
}
