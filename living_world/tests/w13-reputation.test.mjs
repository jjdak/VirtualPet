import test from 'node:test';
import assert from 'node:assert/strict';
import { start, next, seekHelp, fork, rewind, restore, recipe } from '../web/w7/timeline.mjs';
import { ids, trust } from '../web/w8/relations.mjs';
import { policy as old } from '../web/w12/trace.mjs';
import { testReturn } from '../web/w12/return-check.mjs';
import { policy, visible, observe, rankings, consensus, seekWitness } from '../web/w13/reputation.mjs';

function until(pair, tick) {
  while (pair.actual.tick < tick) next(pair);
  return pair;
}
function load(pair) {
  const generator = restore(JSON.parse(JSON.stringify(recipe(pair))), policy);
  let result;
  do { result = generator.next(); } while (!result.done);
  return result.value;
}

test('everyone starts equal, no ties win, and a witnessed response has half weight', () => {
  const {actual:w} = start(1,policy);
  for (const p of Object.values(w.residents)) {
    for (const id of ids) if (id !== p.id) assert.equal(trust(p,id),1/3);
  }
  assert.deepEqual(rankings(w),{leaders:{A:null,B:null,C:null,D:null},circles:[]});
  const b = w.residents.B;
  b.witnessed.A = {chances:1, meals:1};
  assert.equal(trust(b,'A'),3/7);
  assert.equal(trust(b,'A',true),1/3);
  assert.equal(rankings(w).leaders.B,'A');
  b.support.A = {chances:1,meals:0};
  assert.equal(trust(b,'A'),1/3);
  assert.equal(trust(b,'A',true),1/4);
  assert.equal(rankings(w).leaders.B,null);
});

test('two steps, an open corner, and visibility of both participants are required', () => {
  const eye = {x:2,y:2};
  const map = {walls:[[3,2]]};
  assert(visible(map,eye,{x:2,y:4}));
  assert(!visible(map,eye,{x:2,y:5}));
  assert(!visible(map,eye,{x:4,y:2}));
  assert(visible(map,eye,{x:3,y:3}));
  map.walls.push([2,3]);
  assert(!visible(map,eye,{x:3,y:3}));
  const {actual:w} = start(1,policy);
  w.map = {walls:[]};
  for (const [id,x] of Object.entries({A:3,B:2,C:4,D:1})) Object.assign(w.residents[id],{x,y:2});
  const d = {from:'A',to:'C',shared:true};
  observe(w,{...d,blocked:true});
  assert.equal(w.reputation.observed,0);
  observe(w,d);
  assert.equal(w.reputation.observed,1);
  for (const id of ['A','C','D']) assert.deepEqual(w.residents[id].witnessed,{});
  assert.deepEqual(w.residents.B.support,{});
  assert.equal(w.residents.B.lastSeen.after,3/7);
  observe(w,{...d,shared:false});
  assert.equal(w.residents.B.lastSeen.before,3/7);
  assert.equal(w.residents.B.lastSeen.after,1.5/4);
  assert.equal(w.reputation.shared,1);
});

test('forecasts use the pre-request record and one sighting does not rewrite physical events', () => {
  const p = start(22,policy);
  assert(!fork(p,'miss','B'));
  assert(seekWitness(p,'B'));
  assert.equal(p.witness.tick,36);
  assert.equal(p.witness.viewer,'B');
  assert.deepEqual(p.actual.decisions,p.other.decisions);
  assert.deepEqual(p.actual.food,p.other.food);
  for (const id of ids) {
    const a = p.actual.residents[id], b = p.other.residents[id];
    assert.deepEqual(a.support,b.support);
    assert.deepEqual([a.x,a.y,a.pack,a.hunger],[b.x,b.y,b.pack,b.hunger]);
    if (id !== 'B') assert.deepEqual(a.witnessed,b.witnessed);
  }
  assert.deepEqual(p.other.residents.B.witnessed,{});
  assert.equal(p.actual.decisions[0].forecast.mixed,trust(p.before.residents.C,'A'));
  assert.notEqual(p.actual.decisions[0].forecast.mixed,trust(p.actual.residents.C,'A'));
  assert(!seekWitness(p,'D'));
  assert(!fork(p,'direct',null));
  assert.deepEqual(until(rewind(p),36),p);
});

for (const [seed,tick,gives] of [[22,323,true],[18,52,false]]) {
  test('one observation changes a later real choice, seed ' + seed, () => {
    const p = start(seed,policy);
    assert(seekWitness(p,'B'));
    until(p,tick-1);
    assert(!p.effect);
    next(p);
    assert.equal(p.effect.tick,tick);
    assert.equal(p.effect.shared,gives);
    assert.equal(p.effect.other,!gives);
    assert.equal(p.effect.mixed > p.effect.without,gives);
    assert.equal(p.effect.without,1/3);
    assert.equal(p.actual.decisions.find(d=>d.from==='B' && d.to===p.witness.from).shared,gives);
    assert.deepEqual(load(p),p);
    assert.deepEqual(until(rewind(p),tick),p);
    const event = p.effect;
    until(p,1800);
    assert.equal(p.effect,event);
    assert.deepEqual(load(p),p);
  });
}

test('reputation needs the same judges over all three checkpoints', () => {
  const frame = ids => ({active:{leaders:Object.fromEntries([...ids].map(key => [key,'A'])),circles:[]}});
  const f = [frame('BC'),frame('CD'),frame('BD')];
  assert.deepEqual(consensus(f).common,[]);
  f[1] = frame('BCD');
  f[2] = frame('BC');
  assert.deepEqual(consensus(f.slice(1)).common,[]);
  assert.deepEqual(consensus(f).common,[{target:'A',judges:'BC'}]);
  assert.deepEqual(consensus(f).unanimous,[]);
});

test('missing external evidence rules out a circle, and a five point lead qualifies', () => {
  const {actual:w} = start(8,policy);
  for (const id of ['A','B','C']) {
    const p = w.residents[id];
    for (const other of ids) if (other !== id)
      p.support[other] = {chances:17,meals:other==='D' ? 4 : 5};
  }
  const full = {active:rankings(w)};
  assert.deepEqual(consensus([full,full,full]).circles,['ABC']);
  delete w.residents.A.support.D;
  const absent = {active:rankings(w)};
  assert.deepEqual(consensus([full,absent,full]).circles,[]);
  w.residents.A.support.D = {chances:17,meals:5};
  assert.deepEqual(rankings(w).circles,[]);
});

test('direct control keeps witnesses private and matches prior policy, including after restore', () => {
  const p = start(5,policy), prior = start(5,old);
  assert(fork(p,'direct',null));
  until(p,4200);
  until(prior,4200);
  assert(p.other.reputation.observed > 0);
  assert.equal(p.other.reputation.changed,0);
  for (const field of ['social','learning','food','help']) assert.deepEqual(p.other[field],prior.actual[field]);
  for (const id of ids) assert.deepEqual(p.other.residents[id].support,prior.actual.residents[id].support);
  assert.deepEqual(load(p),p);
  assert.throws(()=>restore(recipe(p),old).next());
  assert.throws(()=>restore({...recipe(p),action:{kind:'miss',target:'B',tick:0}},policy).next());
  assert(!fork(prior,'direct',null));
});

test('long runs retain three frames, and measurement has no feedback into decisions', () => {
  const a = start(12,policy), b = start(12,policy);
  until(a,1800);
  a.actual.reputation.frames[0].active.leaders.B = 'D';
  until(a,5400);
  until(b,5400);
  assert.deepEqual(a.actual.reputation.frames.map(f=>f.tick),[3000,4200,5400]);
  assert.deepEqual(a,b);
});

test('a late switch retains early checkpoints and both sets of memories', () => {
  const p = until(start(22,policy),1910);
  const snapshot = structuredClone(p.actual);
  assert(fork(p,'direct',null));
  assert.deepEqual(p.other.reputation.frames,snapshot.reputation.frames);
  for (const id of ids) {
    assert.deepEqual(p.other.residents[id].witnessed,snapshot.residents[id].witnessed);
    assert(p.other.residents[id].directOnly);
    assert(!p.actual.residents[id].directOnly);
  }
  until(p,4200);
  assert.deepEqual(p.before,snapshot);
  assert.deepEqual(until(rewind(p),4200),p);
  assert.deepEqual(load(p),p);
});

test('encounter summaries count directed requests separately from gifts and group arrivals', () => {
  const {actual:w} = until(start(13096,policy),4200);
  assert.deepEqual(consensus(w.reputation.frames).circles,['BCD']);
  for (const [i,window] of w.social.windows.entries()) {
    const keys = ['BC','CB','BD','DB','CD','DC'];
    const record = w.reputation.frames[i].encounters.find(e=>e.group==='BCD');
    assert.equal(record.asked,keys.filter(k=>window.edges[k]?.chances).length);
    assert.equal(record.helped,keys.filter(k=>window.edges[k]?.gifts).length);
    assert.equal(record.trips,window.journeys.BCD ?? 0);
  }
});

test('W12 single-return check replays with W13 witnesses and leaves the fork intact', () => {
  const p = start(2,policy);
  assert(seekHelp(p,'forget',4200));
  until(p,p.trace.origin+4200);
  assert(p.trace.firstFlip);
  const check = testReturn({seed:2,trace:p.trace,before:p.before,rules:policy});
  assert.equal(check.tick,p.trace.origin+p.trace.firstFlip.t);
  assert.deepEqual(load(p),p);
});
