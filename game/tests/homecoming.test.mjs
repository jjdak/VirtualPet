import test from 'node:test'
import {strict as assert} from 'node:assert'
import {advance,create,light,replay,rewind,recipe,seek} from '../core/crossing/timeline.mjs'
import {weigh,mutual} from '../core/crossing/visits.mjs'
import {check} from './g4/crossing.mjs'
import {YEAR,DAY,found} from '../core/residents.mjs'

test('name and ancestry never determine willingness, prior help and recent receipts have different persistence',()=>{
  const p={generosity:60,curiosity:20}
  const memory={shared:1,taught:1,meet:1,received:1,last:0}
  const value=(mode,tick,m=memory)=>weigh(mode,m,p,{miss:1},tick,70)
  assert(value('news',0).margin<0)
  assert(value('roots',0).margin<0)
  assert(value('ties',0).margin>0)
  assert.equal(value('ties',20*YEAR).recent,0)
  assert.equal(value('ties',20*YEAR).old,22)
  assert(value('ties',0,{...memory,received:0}).margin<0)
})
test('the two-way threshold needs distinct years, elapsed time and actual delivery',()=>{
  const gift=(y,side)=>({tick:y*YEAR+8,side,sent:true,person:'p'+side,target:'p'+(1-side)})
  const events=[gift(0,0),gift(1,1),gift(2,1),gift(4,0)]
  assert(!mutual(events).lasting)
  events.push({...gift(6,0),sent:false})
  assert(!mutual(events).lasting)
  events.push(gift(7,0))
  assert(mutual(events).lasting)
  assert.equal(mutual(events).returns,4)
  assert(!mutual([gift(0,0),gift(0,0),gift(2,1),gift(7,1)]).lasting)
})
test('the first migrant keeps direct evidence, excluding support invented from strangers',()=>{
  const pair=advance(create(3,'ties'),DAY)
  const f=seek(pair,'main','move')
  const r=pair.main,t=r.trips[0],src=r.camps[t.side],p=src.residents[t.from],q=r.camps[f.side].residents[f.id]
  for(const other of src.residents){
    const c=q.contacts[other.identity]
    assert.equal(c?.shared??0,p.bonds[other.id]??0)
    assert.equal(c?.taught??0,p.lessons.filter(l=>l.teacher===other.id).length)
  }
  assert.notEqual(q.contacts,p.contacts)
  const e=seek(pair,'main','home')
  const trip=r.calls.history.at(-1)
  assert.equal(pair.tick,103759)
  assert.equal(e.id,q.id)
  assert.deepEqual([trip.shared,trip.taught,trip.base,trip.old,trip.draw],[30,2,46,36,59])
  assert(trip.sent&&trip.home&&trip.base<=trip.draw)
  assert.equal(src.residents[trip.to].contacts[q.identity].received,1)
  check(r)
})
test('a visitor cannot act locally or be cued. A missed contact returns the whole load except fare',()=>{
  const p=advance(create(3,'ties'),103751),r=p.main
  const stock=r.camps[0].basket
  advance(p,1)
  const e=r.calls.active,source=r.camps[e.side],visitor=source.residents[e.from]
  assert.equal(e.cargo,1)
  assert(visitor.away)
  assert(!light(p,e.side,e.from,found(source)[0]))
  const snapshot=structuredClone(visitor)
  check(r)
  advance(p,3)
  assert.deepEqual(visitor,snapshot)
  const dest=r.camps[1-e.side]
  dest.residents[e.to].pos=dest.map.fruit[0]
  const before=source.life.netFood
  const away=dest.life.netFood
  advance(p,4)
  assert(!visitor.away&&!e.met&&!e.sent)
  assert.equal(source.life.netFood,before+1)
  assert.equal(dest.life.netFood,away)
  assert(stock>=10)
  check(r)
})
test('cue, independent waiting branch, in-flight save, import and rewind preserve personal ledgers',()=>{
  const p=advance(create(3,'ties'),103752)
  assert.deepEqual(replay(recipe(p)),p)
  assert(p.main.calls.active)
  const before=structuredClone(p)
  const q=p.main.camps[1].residents.find(a=>a.alive&&a.age>=5)
  assert(light(p,1,q.id,found(p.main.camps[1])[0]))
  advance(p,10)
  assert.deepEqual(p.other,advance(structuredClone(before),10).main)
  assert.notEqual(p.main.calls.history,p.other.calls.history)
  assert.deepEqual(replay(JSON.parse(JSON.stringify(recipe(p)))),p)
  assert.deepEqual(rewind(p),before)
  check(p.main);check(p.other)
})
