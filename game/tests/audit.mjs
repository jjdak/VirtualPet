// Intentionally imports no production pathfinder, calendar, distance bands or neighbours.
import assert from 'node:assert/strict'
import { generate,canonical } from '../core/world.mjs'
import { createHash } from 'node:crypto'
import { pathToFileURL } from 'node:url'

function around(i) {
  const a=[]
  if(i%64>0) a.push(i-1)
  if(i%64<63) a.push(i+1)
  if(i>=64) a.push(i-64)
  if(i<4032) a.push(i+64)
  return a
}
const links=Array.from({length:4096},(_,i)=>around(i))
function explore(m,open) {
  const allowed=m.tiles.map((t,i)=>Number((t>=1 && t<=4) || open.includes(i)))
  const d=new Int16Array(4096).fill(-1)
  let front=[m.camp],count=0,steps=0
  d[m.camp]=0
  while(front.length) {
    const next=[]
    count+=front.length
    for(const i of front) for(const j of links[i]) if(allowed[j] && d[j]<0){
      d[j]=steps+1
      next.push(j)
    }
    front=next
    steps++
  }
  const ratio=count/allowed.reduce((a,b)=>a+b,0)
  if(open.length){
    assert(ratio>=.97)
    for(const i of [...m.births,...m.wood,...m.fruit,...open]) assert(d[i]>=0)
  }
  return {ratio,d}
}
export function inspect(m) {
  assert.equal(m.tiles.length,4096)
  const count=Array(7).fill(0)
  m.tiles.forEach((t,i)=>{
    assert(t<=6)
    if(links[i].length!==4) assert.equal(t,0)
    count[t]++
  })
  const land=1-count[0]/4096
  assert(land>=.4 && land<=.6 && count[3]>0)
  const {river,camp,births,wood,fruit,bridge,ford}=m
  assert(river.length>=16 && m.height[river[0]]>=165)
  assert.equal(count[6],river.length)
  assert.equal(new Set(river).size,river.length)
  river.forEach((i,k)=>{
    assert.equal(m.tiles[i],6)
    if(k) assert(links[i].includes(river[k-1]))
    assert.equal(links[i].filter(j=>m.tiles[j]===6).length,k===0||k===river.length-1?1:2)
  })
  const ocean=new Set([0])
  for(const i of ocean) for(const j of links[i]) if(m.tiles[j]===0) ocean.add(j)
  assert.equal(ocean.size,count[0])
  assert(links[river.at(-1)].some(j=>ocean.has(j)))
  for(const i of [bridge,ford]) {
    assert(river.includes(i))
    const banks=links[i].filter(j=>m.tiles[j]>=1 && m.tiles[j]<=4)
    assert.equal(banks.length,2)
    assert.equal(banks[0]+banks[1],2*i)
  }
  assert.deepEqual([births.length,fruit.length,wood.length],[8,6,3])
  assert.equal(new Set([camp,bridge,ford,...births,...fruit,...wood]).size,20)
  for(let v=-2;v<=2;v++) for(let u=-2;u<=2;u++) assert.equal(m.tiles[camp+u+v*64],2)
  for(const i of births) assert(Math.abs(i%64-camp%64)<=2 && Math.abs((i>>6)-(camp>>6))<=2)
  for(const i of wood) assert.equal(m.tiles[i],3)
  for(const i of fruit) assert([2,3].includes(m.tiles[i]))
  const hi=explore(m,[bridge]),lo=explore(m,[bridge,ford]),closed=explore(m,[])
  const distances=fruit.map(i=>hi.d[i])
  for(const [a,b] of [[5,10],[11,18],[19,28]]) assert.equal(distances.filter(d=>d>=a&&d<=b).length,2)
  const across=fruit.filter(i=>closed.d[i]<0 || closed.d[i]>hi.d[i]).length
  const saved=Math.max(...fruit.map(i=>hi.d[i]-lo.d[i]))
  const nearestWood=Math.min(...wood.map(i=>hi.d[i]))
  assert(across>=2 && saved>=4 && nearestWood<=12)
  return {land,forestCells:count[3],riverCells:river.length,coverage:Math.min(hi.ratio,lo.ratio),
    near:distances.slice(0,2),mid:distances.slice(2,4),far:distances.slice(4),
    across,saved,nearestWood}
}

export function digest(m) {
  return createHash('sha256').update(canonical(m)).digest('hex')
}
function audit() {
  const metrics={},retries=[],failures=[],maps=new Set(),attempts={},rejects={}
  let fallback=0
  for(let seed=1;seed<=1000;seed++) {
    try {
      const m=generate(seed)
      if(m.fallback) fallback++
      if(m.rejected.length) retries.push([seed,...m.rejected])
      for(const reason of m.rejected) rejects[reason]=(rejects[reason]??0)+1
      attempts[m.attempt+1]=(attempts[m.attempt+1]??0)+1
      maps.add(createHash('sha256').update(m.tiles).digest('hex'))
      const values=inspect(m)
      for(const [key,items] of Object.entries(values)) (metrics[key]??=[]).push(...[items].flat())
    } catch(e){ failures.push({seed,error:e.message}) }
  }
  for(const [key,a] of Object.entries(metrics)){
    metrics[key]={min:Math.min(...a),mean:Number((a.reduce((a,b)=>a+b,0)/a.length).toFixed(4)),max:Math.max(...a)}
  }
  console.log(JSON.stringify({seeds:[1,1000],distinctTiles:maps.size,attempts,rejects,retries,fallback,failures,metrics,
    fixtures:[0,1,84,150,4294967295].map(seed=>[seed,digest(generate(seed))])},null,2))
  assert.deepEqual(failures,[])
  assert(fallback<=10)
}
if(import.meta.url===pathToFileURL(process.argv[1]).href) audit()
