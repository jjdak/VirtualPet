import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {generate} from '../core/world.mjs'
import {navigatorFor,field,adjacent,calendar,RIVER,SEA,MEADOW} from '../core/routes.mjs'
import {inspect,digest} from './audit.mjs'

const report=JSON.parse(readFileSync(new URL('../../docs/game/g1/review/maps.json',import.meta.url)))
test('v1 reference maps, including uint32 limits and two rejection classes',()=>{
  for(const [seed,key] of report.fixtures) assert.equal(digest(generate(seed)),key)
  for(const invalid of [-1,2**32,3.14,NaN,Infinity,'12',null]) assert.throws(()=>generate(invalid))
  for(const n of [-1,1.5,33]) assert.throws(()=>generate(1,n))
})
test('fallback is certified even under a forced retry limit',()=>{
  const m=generate(84,1)
  assert(m.fallback)
  assert.deepEqual(m.rejected,['coast'])
  inspect(m)
  assert.deepEqual(m.tiles,generate(1).tiles)
})
test('season warning, closure and recovery repeat across years',()=>{
  for(let day=1;day<=72;day++){
    const c=calendar(day), n=(day-1)%24+1
    assert.equal(c.warning,n===7)
    assert.equal(c.flood,[8,9,10].includes(n))
    assert.equal(c.season,Math.ceil(n/6)-1)
    assert.equal(c.date,(n-1)%6+1)
  }
  assert.throws(()=>calendar(0))
})
test('tide invalidates routes, no jumps or wet entry, every target restores',()=>{
  for(let seed=1;seed<=100;seed++) {
    const m=generate(seed),route=navigatorFor(m)
    const banks=adjacent[m.ford].filter(i=>m.tiles[i]!==RIVER)
    const high=calendar(8), low=calendar(11)
    for(const i of banks){
      assert.deepEqual(route(m.ford,i,high),[m.ford,i])
      assert.deepEqual(route(i,m.ford,high),[])
      assert.deepEqual(route(i,m.ford,low),[i,m.ford])
    }
    for(const i of [...m.fruit,...m.wood]){
      const path=route(m.camp,i,low)
      const detour=route(m.camp,i,high)
      assert(!detour.includes(m.ford))
      assert(detour.length>=path.length && path.length>1)
      for(const p of [path,detour]) {
        assert.equal(p[0],m.camp)
        assert.equal(p.at(-1),i)
        assert(p.slice(1).every((j,k)=>adjacent[p[k]].includes(j)))
      }
      assert.deepEqual(route(m.camp,i,low),path)
    }
  }
})
test('both crossings closed, unreachable banks and bridge restoration',()=>{
  const tiles=new Uint8Array(4096).fill(SEA)
  tiles.set([MEADOW,RIVER,MEADOW],2000)
  const m={tiles,bridge:2001,ford:3000},route=navigatorFor(m)
  assert.deepEqual(route(2000,2002),[2000,2001,2002])
  assert.deepEqual(route(2000,2002,{flood:true,broken:true}),[])
  assert.deepEqual(route(2001,2002,{flood:true,broken:true}),[2001,2002])
  assert.deepEqual(route(2000,2002,{flood:true}),[2000,2001,2002])
  assert.deepEqual(route(2000,0),[])
})
test('independent audit catches invalid placements and broken rivers',()=>{
  for(const mutate of [m=>m.fruit.fill(m.camp),m=>m.wood.splice(1),m=>m.river.reverse(),m=>m.tiles[m.bridge]=SEA]){
    const m=generate(87)
    mutate(m)
    assert.throws(()=>inspect(m))
  }
})
test('route caches are isolated and survive eviction',()=>{
  const a=generate(48),b=generate(87),first=navigatorFor(a),second=navigatorFor(b)
  const d=field(a,a.camp,{})
  for(let i=0;i<4096;i+=31){
    assert.equal(first(a.camp,i).length,d[i]+1)
    assert.deepEqual(second(b.camp,b.camp),[b.camp])
  }
  assert.equal(first(a.camp,a.bridge).length,d[a.bridge]+1)
})
