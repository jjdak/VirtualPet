// Standalone design probe. No game imports or production dependencies.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

const require = createRequire(resolve(process.env.G0_PROBE_DIR, 'package.json'))
const { createNoise2D } = require('simplex-noise')
const PF = require('pathfinding')
const ROT = require('rot-js')
const versions = Object.fromEntries(['simplex-noise', 'pathfinding', 'rot-js', 'heap'].map(name =>
  [name, require('./node_modules/' + name + '/package.json').version]))
const N = 64, area = N * N
const cells = Array.from({ length: area }, (_, i) => i)
const x = i => i % N, y = i => Math.floor(i / N)
const inside = (a,b) => a >= 0 && a < N && b >= 0 && b < N
function random(seed) {
  let state = seed >>> 0
  return () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296)
}
function valueNoise(rng) {
  const lattice = cells.map(() => 2 * rng() - 1)
  const mix = (a,b,f) => a + (b-a) * f * f * (3 - 2*f)
  return (a,b) => {
    const l = Math.floor(a), t = Math.floor(b)
    const row = j => mix(lattice[j*N+l], lattice[j*N+l+1], a-l)
    return mix(row(t), row(t+1), b-t)
  }
}
function island(factory, seed) {
  const sample = factory(random(seed))
  return cells.map(i => {
    const u = (x(i)+0.5)/N, v = (y(i)+0.5)/N
    const height = 0.158 - (u-0.5)**2 - (v-0.5)**2 + 0.068*sample(u*5,v*5) + 0.024*sample(u*13,v*13)
    return height > 0
  })
}
function distances(open, goal) {
  const d = new Int16Array(area).fill(-1)
  const queue = [goal]
  d[goal] = 0
  for (let h = 0; h < queue.length; h++) {
    const i = queue[h]
    for (const j of [i-N,i+1,i+N,i-1]) {
      if (open[j] && d[j] === -1 && Math.abs(x(i)-x(j)) < 2) {
        queue.push(j)
        d[j] = d[i]+1
      }
    }
  }
  return d
}
function terrain(factory) {
  const land = [], connected = [], unique = new Set()
  let accepted = 0
  for (let seed=1; seed<=100; seed++) {
    const open = island(factory, seed)
    assert.deepEqual(open, island(factory, seed))
    assert(open[32*N+32])
    unique.add(open.map(Number).join(''))
    const count = open.filter(Boolean).length
    const reached = distances(open, 32*N+32).filter(v => v >= 0).length
    land.push(count)
    connected.push(Math.floor(10000*reached/count))
    if (count >= area*0.4 && count <= area*0.6 && reached >= count*0.97) accepted++
  }
  assert.equal(unique.size, 100)
  return { accepted, distinct:unique.size, landCells:[Math.min(...land),Math.max(...land)], minCentralShareBps:Math.min(...connected) }
}
// Same goal, eight starts, three orthogonal solvers. Compare distances, not tie paths.
const goal = 32*N+48
const paths = { grids:0, requests:0, unreachable:0, totalReachableSteps:0, mismatches:0 }
for (let seed=1; seed<=50; seed++) {
  const rng = random(seed)
  const starts = Array.from({length:8}, (_,i) => (4+7*i)*N + 15)
  const base = cells.map(i => x(i) !== 32 && rng() > 0.16)
  for (const p of [...starts,goal]) base[p] = true
  for (let i=15; i<=48; i++) base[32*N+i] = i !== 32
  for (const bridge of [true,false]) {
    const open = base.slice()
    open[32*N+32] = bridge
    const d = distances(open, goal)
    assert.equal(d[starts[4]], bridge ? 33 : -1)
    const grid = new PF.Grid(N,N)
    for (const i of cells) grid.setWalkableAt(x(i),y(i),open[i])
    const astar = new PF.AStarFinder({ diagonalMovement: PF.DiagonalMovement.Never })
    const rot = new ROT.Path.Dijkstra(x(goal),y(goal),(a,b) => inside(a,b) && open[b*N+a],{ topology:4 })
    paths.grids++
    for (const p of starts) {
      const a = astar.findPath(x(p),y(p),x(goal),y(goal),grid.clone()).length-1
      let b = -1
      rot.compute(x(p),y(p),() => b++)
      paths.requests++
      if (a !== d[p] || b !== d[p]) paths.mismatches++
      if (d[p] < 0) paths.unreachable++
      else paths.totalReachableSteps += d[p]
    }
  }
}
assert.equal(paths.mismatches, 0)
// Ideal pooled, unbounded inventory. No travel, spoilage, deaths or construction.
function budget(percent) {
  let balance = 16
  const ends = [20,22,26,4].map(rate => {
    balance += Math.floor(rate*6*percent/100)-8*2*6
    return balance
  })
  return { percent, ends }
}
// Two extreme harvest policies, ignoring travel, storage limits and daily timing.
// Rotate remainders by day. A depleted patch loses one unit on the next day only.
function harvest(leaveOne) {
  const stock = Array(6).fill(0)
  const penalty = Array(6).fill(false)
  let picked = 0, lost = 0
  const balances = []
  for (let day=0;day<24;day++) {
    const total = [20,22,26,4][Math.floor(day/6)]
    for (let i=0;i<6;i++) {
      const quota = Math.floor(total/6) + Number((i+day)%6 < total%6)
      const growth = Math.min(10-stock[i], Math.max(0,quota-Number(penalty[i])))
      lost += quota-growth
      stock[i] += growth
      const take = Math.max(0,stock[i]-Number(leaveOne))
      stock[i] -= take
      picked += take
      penalty[i] = take > 0 && stock[i] === 0
    }
    if (day%6===5) balances.push(16+picked-(day+1)*16)
  }
  const remaining = stock.reduce((sum,n)=>sum+n,0)
  assert.equal(picked+lost+remaining,432)
  return {picked,lost,remaining,balances}
}
console.log(JSON.stringify({versions,terrain:{value:terrain(valueNoise),simplex:terrain(createNoise2D)},paths,
  pooledFood:[80,85,90,100].map(budget), harvest:{empty:harvest(false),reserve:harvest(true)}}, null, 2))
