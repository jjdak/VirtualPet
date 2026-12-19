import test from 'node:test';
import assert from 'node:assert/strict';
import { start, next, fork, rewind, recipe, restore } from '../web/w7/timeline.mjs';
import { policy as old } from '../web/w17/evidence.mjs';
import { compareMiss } from '../web/w17/view.mjs';
import { policy, distance, predict } from '../web/w18/forecast.mjs';
import { compareDoor, finish, seek } from '../web/w18/view.mjs';

function until(p,tick) {
  while (p.actual.tick<tick) next(p);
  return p;
}
function replay(data) {
  const stream = restore(JSON.parse(JSON.stringify(data)),policy);
  let frame;
  do { frame = stream.next(); } while (!frame.done);
  return frame.value;
}

test('forecast starts neutral and uses the actual path around walls',()=>{
  const p = {x:6,y:2};
  assert.equal(distance(p,'p'),6);
  assert.deepEqual(p,{x:6,y:2});
  const w = start(2,policy).actual;
  for (const m of Object.values(w.forecast.memory))
    for (const n of [1,2,3]) assert.equal(predict(m,'q',16,n).full,0.5);
});

test('departure freezes predictions and only a completed trip trains its owner',()=>{
  const p = until(start(1,policy),3), f = p.actual.forecast;
  const flight = f.flights.A;
  assert.equal(flight.steps,6);
  assert.equal(flight.ratings.full,0.5);
  until(p,8);
  assert.deepEqual(f.memory.A,{});
  next(p);
  assert.equal(f.arrivals[0].tick,9);
  assert.equal(f.arrivals[0].ratings.full,0.5);
  assert.deepEqual(f.memory.A.all,{n:1,food:1});
  assert.deepEqual(f.memory.C,{});
  assert.equal(f.flights.C.steps,16);
  next(p);
  assert.equal(f.memory.A.all.n,1);
  assert.equal(f.flights.A,undefined);
});

test('same party can learn opposite outcomes and travel time matches actual pace',()=>{
  const p = until(start(1,policy),51), f = p.actual.forecast;
  const before = ['A','B'].map(id=>predict(f.memory[id],'r',6,2));
  next(p);
  for (const [i,id] of ['A','B'].entries()) {
    const arrival = f.arrivals.find(a=>a.id===id);
    assert.equal(arrival.size,2);
    assert.equal(arrival.food,id==='A');
    assert.deepEqual(arrival.ratings,before[i]);
    const after = predict(f.memory[id],'r',6,2);
    assert.equal(after.n,before[i].n+1);
    assert.equal(after.food,before[i].food+Number(id==='A'));
  }
  let mixed = 0;
  while (p.actual.tick<4200) {
    next(p);
    for (const a of f.arrivals) {
      assert.equal(a.tick-a.departure,a.steps);
      if (a.size>1 && a.steps>8 && p.actual.residents[a.id].traits.speed===1) mixed++;
    }
  }
  assert(mixed>0);
});

test('ignoring one input removes just that distinction and leaves the observation table intact',()=>{
  const m = {p:{n:6,food:3},pshort:{n:2,food:2},p2:{n:3,food:0}};
  const snapshot = structuredClone(m);
  const a = predict(m,'p',8,1), b = predict(m,'p',8,2), c = predict(m,'p',9,2);
  assert.equal(a.noSize,b.noSize);
  assert.equal(b.noTime,c.noTime);
  assert(a.full>b.full && b.full>c.full);
  assert.deepEqual(m,snapshot);
});

test('a remote stock change and the host’s private harvest record do not change the guest forecast',()=>{
  const p = until(start(1,policy),1896);
  const q = {...p,actual:structuredClone(p.actual)};
  q.actual.places.q.stock = 0;
  q.actual.forecast.memory.D.all.food = 0;
  next(p);
  next(q);
  const event = pair=>pair.actual.forecast.choices.find(e=>e.id==='B');
  assert(event(p)?.avoid);
  assert.deepEqual(event(p),event(q));
});

test('an early departure counts as getting ahead only at a shared destination',()=>{
  for (const [seed,expected] of [[1,false],[22,true]]) {
    const p = start(seed,policy);
    const e = seek(p,()=>next(p),'early');
    assert.equal(e.end,undefined);
    assert(finish(p,e.id,()=>next(p)));
    assert.equal(e.ahead,expected);
    if (expected) assert.equal(e.trips[e.host].arrived-e.trips[e.id].arrived,5);
    else assert.notEqual(e.trips[e.id].place,e.trips[e.host].place);
  }
});

test('a size-sensitive switch is distinct from a costly change for the host',()=>{
  const p = until(start(1,policy),1897);
  const e = p.actual.forecast.last.B;
  assert(e.avoid && !e.yieldCandidate);
  assert.equal(compareDoor(p,'B','selfOnce'),null);
  const q = compareDoor(p,'B','sizeOnce');
  assert.deepEqual(q.actual,p.actual);
  const [a,b] = q.tripPair;
  assert.deepEqual(a.options,b.options);
  assert.equal(a.actual.place,'r');
  assert.equal(b.actual.kind,'wait');
  assert.equal(q.other.forecast.override,null);
  assert(finish(q,'B',()=>next(q)));
  assert.equal(b.trips.B.place,'p');
  assert.deepEqual(replay(recipe(q)),q);
});

test('one change to care can reverse both harvests without a preassigned relationship',()=>{
  const p = until(start(18144,policy),3665);
  const q = compareDoor(p,'C','selfOnce');
  const [a,b] = q.tripPair;
  assert(a.yieldCandidate && !b.yieldCandidate);
  assert.deepEqual(a.options,b.options);
  assert(a.actual.forecast.full<b.actual.forecast.full);
  assert(a.actual.peer.full>b.actual.peer.full);
  assert.equal(a.host,b.host);
  assert.equal(q.other.forecast.mode,'full');
  assert.deepEqual(q.actual,p.actual);
  assert(!fork(q,'self',null));
  assert(finish(q,'C',()=>next(q)));
  assert.deepEqual([a.trips.C.food,a.trips.D.food,b.trips.C.food,b.trips.D.food],[false,true,true,false]);
  assert.equal(a.trips.D.place,b.trips.D.place);
  assert.equal(a.trips.D.arrived,b.trips.D.arrived);
  assert.deepEqual(replay(recipe(q)),q);
  const back = rewind(q);
  assert.equal(back.tripPair,undefined);
  assert.deepEqual(back.actual,back.other);
  assert.deepEqual(until(back,3676),q);
});

test('holding a guest once replays the complete choice even after the trip ends',()=>{
  const p = until(start(22,policy),3410);
  const q = compareDoor(p,'A','stayOnce');
  assert.deepEqual(q.actual,p.actual);
  assert.equal(q.tripPair[1].actual.kind,'wait');
  assert(q.tripPair.every(e=>e.end));
  assert.deepEqual(replay(recipe(q)),q);
});

test('passive mode matches W17 including exploration, advice and hunger',()=>{
  const p = start(1,policy);
  assert(fork(p,'stay',null));
  const {forecast,...world} = until(p,4200).other;
  assert.deepEqual(world,until(start(1,old),4200).actual);
  assert(forecast.memory.B.all.n>0);
});

test('retrospective W17 controls keep W18 rules and compact saves',()=>{
  const p = compareMiss(until(start(1,policy),128),'B','omit');
  assert.equal(recipe(p).version,12);
  assert.deepEqual(Object.keys(recipe(p)),['version','seed','tick','action']);
  assert.deepEqual(replay(recipe(until(p,170))),p);
});

test('a forged one-step comparison needs a real matching guest and choice',()=>{
  const data = recipe(start(1,policy));
  for (const [kind,target] of [['selfOnce','B'],['stayOnce','C'],['sizeOnce','X'],['noSize','B']])
    assert.throws(()=>replay({...data,action:{kind,target,tick:0}}),/分支/);
  assert.throws(()=>replay({...data,version:11}),/存档/);
});
