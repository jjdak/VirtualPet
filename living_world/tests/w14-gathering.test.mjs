import test from 'node:test';
import assert from 'node:assert/strict';
import { start, next, fork, recipe, rewind, restore } from '../web/w7/timeline.mjs';
import { lasting } from '../web/w10/learning.mjs';
import { policy as old, visible } from '../web/w13/reputation.mjs';
import { policy } from '../web/w14/gathering.mjs';
import { previewTrip } from '../web/w9/view.mjs';

function until(pair,tick) {
  while (pair.actual.tick < tick) next(pair);
  return pair;
}
function load(p) {
  const stream = restore(JSON.parse(JSON.stringify(recipe(p))),policy);
  let frame;
  do { frame = stream.next(); } while (!frame.done);
  return frame.value;
}
const events = (w,type) => w.rally.events.filter(e=>e.type===type);

test('only an active host can extend once, and the initial change is confined to the deadline',()=>{
  const p = start(176,policy);
  assert(!fork(p,'extend','B'));
  until(p,30);
  assert(!fork(p,'extend','C'));
  assert(fork(p,'extend','B'));
  assert(!fork(p,'food','B'));
  assert.equal(p.other.rally.active.B.end,36);
  assert.equal(p.actual.rally.active.B.end,39);
  const copy = structuredClone(p.actual);
  copy.rally.active.B.end -= 3;
  copy.input = null;
  assert.deepEqual(copy,p.other);
  assert.deepEqual(load(p),p);
  assert.deepEqual(until(rewind(p),49),until(p,49));
  assert.deepEqual(load(p),p);
  assert.equal(events(p.actual,'arrive')[0].members,'ABD');
  assert.equal(events(p.other,'alone')[0].host,'B');
});

test('a patient host still loses a guest who is tired of waiting',()=>{
  const p = until(start(1,policy),6);
  assert(fork(p,'extend','D'));
  until(p,17);
  assert(events(p.actual,'timeout').some(e=>e.id==='B'));
  assert.equal(events(p.actual,'depart').length,0);
  assert.equal(events(p.other,'arrive')[0].members,'BD');
});

test('hunger interrupts an existing promise, even with extra time',()=>{
  const p = until(start(1,policy),7);
  assert(fork(p,'extend','D'));
  const host = p.actual.residents.D;
  host.pack = 0;
  host.hunger = 66;
  next(p);
  assert.equal(host.phase,'outbound');
  assert.equal(host.rally,null);
  assert.equal(p.actual.residents.B.rally,null);
  assert.equal(events(p.actual,'hungry')[0].id,'D');
  assert(p.other.rally.active.D);
});

test('arriving at a door does not force the destination, and arriving together does not guarantee food',()=>{
  const p = until(start(3,policy),10);
  const w = p.actual;
  assert.equal(events(w,'met')[0].id,'A');
  assert.equal(events(w,'separate')[0].id,'A');
  assert.notEqual(w.residents.A.target,w.residents.B.target);
  until(p,32);
  const preview = previewTrip(p,1200);
  assert.equal(preview.begin,32);
  assert.equal(preview.departure,33);
  assert.equal(w.tick,32);
  until(p,45);
  const e = events(w,'arrive')[0];
  assert.equal(e.members,'ABD');
  assert.equal(e.empty,'AB');
  assert.equal(w.rally.windows.length,0);
});

test('same reply draw can produce a different answer when expectations are averaged',()=>{
  const p = until(start(3,policy),55);
  assert(fork(p,'neutral',null));
  next(p);
  const reply = side=>events(side,'invite').find(e=>e.tick===56 && e.id==='B');
  const left = reply(p.actual), right = reply(p.other);
  assert.equal(left.changed,true);
  assert.equal(left.yes,false);
  assert.equal(right.yes,true);
  assert.equal(left.mean,right.support);
  assert.equal(left.sample,right.sample);
  assert.deepEqual(load(p),p);
});

for (const mode of ['neutral','off']) {
  test(mode + ' preserves an open round and replays later activity',()=>{
    const p = until(start(3,policy),31);
    assert(fork(p,mode,null));
    assert.deepEqual(p.actual.rally.active,p.other.rally.active);
    assert.equal(p.other.rally.active.A.mode,'personal');
    const opened = p.other.rally.totals.open;
    until(p,45);
    assert.equal(events(p.other,'arrive')[0].members,'ABD');
    until(p,1800);
    if (mode==='off') assert.equal(p.other.rally.totals.open,opened);
    assert.deepEqual(until(rewind(p),1800),p);
    assert.deepEqual(load(p),p);
  });
}

test('disabling gatherings reproduces W13 and old saves reject new actions',()=>{
  const p = start(11,policy), prior = start(11,old);
  assert(fork(p,'off',null));
  assert.throws(()=>restore(recipe(p),old).next());
  assert.throws(()=>restore({...recipe(p),action:{kind:'extend',tick:0,target:'A'}},policy).next());
  until(p,4200);
  until(prior,4200);
  const copy = structuredClone(p.other);
  delete copy.rally;
  for (const person of Object.values(copy.residents)) delete person.rally;
  assert.deepEqual(copy,prior.actual);
});

test('a sustained trio requires actual arrivals in all three complete time windows',()=>{
  const p = start(14044,policy);
  fork(p,'neutral',null);
  until(p,4199);
  assert.deepEqual(lasting(p.other.rally.windows,'trios'),[]);
  next(p);
  assert.deepEqual(lasting(p.other.rally.windows,'trios'),['BCD']);
  assert.deepEqual(lasting(p.other.learning.periods,'trios'),['BCD']);
  assert.deepEqual(lasting(p.actual.learning.periods,'trios'),[]);
  until(p,5400);
  assert.deepEqual(p.other.rally.windows.map(win=>win.end),[3000,4200,5400]);
  assert.deepEqual(load(p),p);
});

test('unfamiliar or distant people are not recruited, and aggregate rankings are not inputs',()=>{
  const a = start(3,policy), b = start(3,policy);
  until(a,3);
  for (const p of Object.values(a.actual.residents)) p.familiar = {};
  next(a);
  assert.equal(a.actual.rally.totals.open,0);
  const c = until(start(3,policy),1800);
  c.actual.reputation.frames[0].active.circles = ['ABC','ABD'];
  assert.deepEqual(until(c,5400),until(b,5400));
});

test('no teleport, duplicate commitment or missing food, with independent arrival accounting',()=>{
  for (const seed of [1,2,3,9,14,176]) {
    const p = start(seed,policy);
    const w = p.actual;
    const residents = Object.values(w.residents);
    const arrivals = {};
    for (let i=1;i<=4200;i++) {
      const before = residents.map(a=>({x:a.x,y:a.y}));
      next(p);
      const held = new Set();
      for (const m of Object.values(w.rally.active)) {
        assert(m.end>w.tick);
        assert(m.guests.length<=2);
        assert.equal(new Set(m.asked).size,m.asked.length);
        for (const id of [m.host,...m.guests.map(g=>g.id)]) {
          assert(!held.has(id));
          held.add(id);
          const person = w.residents[id];
          assert.equal(person.phase,'rest');
          assert.equal(person.rally,m.host);
          assert(!person.visit && !person.party);
        }
      }
      for (const [j,a] of residents.entries()) {
        assert(Math.abs(a.x-before[j].x)+Math.abs(a.y-before[j].y)<=1);
        assert.equal(Boolean(a.rally),held.has(a.id));
        assert(a.pack>=0 && a.pack<=3);
      }
      for (const e of w.rally.events.slice(-16).filter(e=>e.tick===i)) {
        if (e.type==='invite') {
          assert(visible(w.map,w.residents[e.host],w.residents[e.id]));
          assert(w.residents[e.host].familiar[e.id]>=3);
        }
        if (e.type==='arrive' && e.members.length===3 && i>600) {
          const key = Math.ceil((i-600)/1200)*1200+600;
          const counts = arrivals[key] ??= {};
          counts[e.members] = (counts[e.members] ?? 0)+1;
        }
      }
      const food = residents.reduce((sum,a)=>sum+a.pack,0)+Object.values(w.places).reduce((sum,s)=>sum+s.stock,0);
      assert.equal(food+w.food.eaten,w.food.initial+w.food.grown+w.food.donated);
    }
    for (const frame of w.rally.windows) assert.deepEqual(frame.counts,arrivals[frame.end]??{});
    assert(w.rally.events.length<=60);
  }
});
