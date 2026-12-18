import test from 'node:test';
import assert from 'node:assert/strict';
import { start, next, seekHelp, fork, rewind, restore, recipe } from '../web/w7/timeline.mjs';
import { probe, policy as old } from '../web/w11/help.mjs';
import { policy, horizon, checkpoints } from '../web/w12/trace.mjs';
import { jump } from '../web/w12/view.mjs';
import { testReturn } from '../web/w12/return-check.mjs';

function meal(seed, rules = policy) {
  const pair = start(seed, rules);
  assert(seekHelp(pair, 'forget', horizon));
  return pair;
}
function advance(pair, steps) {
  for (let i = 0; i < steps; i++) next(pair);
}
function load(pair) {
  const iterator = restore(JSON.parse(JSON.stringify(recipe(pair))), policy);
  let state;
  do { state = iterator.next(); } while (!state.done);
  return state.value;
}

test('only B learns differently at the real transfer; no earlier return or third gift counted', () => {
  const pair = meal(5);
  const {actual, other, trace} = pair;
  assert.equal(trace.origin, 404);
  assert.equal(trace.helper, 'C');
  assert.equal(trace.elapsed, 0);
  assert.deepEqual(actual.food, other.food);
  assert.deepEqual(trace.current, {remembered:32, omitted:5, without:5});
  assert.equal(trace.remembered.gifts, 0);
  assert.deepEqual(Object.keys(trace.others), ['A','D']);
  assert.equal(trace.others.A.remembered.received, 0);
  assert.equal(actual.residents.B.received, other.residents.B.received);
  assert.equal(actual.residents.B.support.C.meals, (other.residents.B.support.C?.meals ?? 0) + 1);
  assert(!fork(pair,'food','B'));
});

test('a paired placebo with identical histories stays identical', () => {
  const pair = meal(5);
  const placebo = rewind(pair);
  // Advance both worlds normally through the meal, then attach the same
  // observer to measure two exact copies instead of changing the memory.
  placebo.action = null;
  placebo.pending = false;
  next(placebo);
  placebo.action = pair.action;
  policy.afterStep(placebo);
  advance(placebo,horizon);
  assert.deepEqual(placebo.actual,placebo.other);
  assert.equal(placebo.trace.differentSteps,0);
  assert.deepEqual(placebo.trace.remembered,placebo.trace.omitted);
  assert(Object.values(placebo.trace.others).every(r => !r.first));
});

test('opportunities, transfers and local flips are separate from later third-party effects', () => {
  const pair = meal(5);
  const trace = pair.trace;
  advance(pair,536);
  assert.equal(trace.remembered.firstChance,536);
  assert.equal(trace.remembered.firstGift,null);
  advance(pair,28);
  assert.equal(trace.remembered.firstGift,564);
  assert.equal(trace.omitted.gifts,0);
  assert.equal(trace.firstFlip.t,564);
  assert.equal(trace.firstFlip.support,0.4);
  assert.equal(trace.firstFlip.without,0.25);
  assert.equal(trace.others.D.first,null);
  advance(pair,334);
  assert.equal(trace.omitted.firstGift,745);
  assert.deepEqual(trace.others.D.first,{t:898,remembered:'C',omitted:null});
  assert.equal(trace.others.D.direct,null);
  const snapshot = structuredClone(trace);
  const check = testReturn({seed:5,trace,before:pair.before});
  assert.deepEqual(check.first,{t:898,id:'D',gave:'C',kept:null,match:true});
  assert.deepEqual(trace,snapshot);
  assert.deepEqual(pair,load(pair));
});

test('third person can be affected before any return, and equal scores need not imply equal behavior', () => {
  const pair = meal(23);
  advance(pair,51);
  assert.equal(pair.trace.others.D.first.t,51);
  assert.equal(pair.trace.remembered.gifts + pair.trace.omitted.gifts,0);
  advance(pair,horizon - 51);
  assert.equal(pair.trace.differentSteps,0);
  assert.equal(pair.trace.remembered.firstGift,1227);
  assert.equal(pair.trace.omitted.firstGift,null);
});

test('convergence followed by divergence is retained and samples equal uncached probes', () => {
  const pair = meal(9);
  for (let t=0;t<=horizon;t++) {
    if (t) next(pair);
    const {current} = pair.trace;
    const read = w => probe(w,'B').rows.find(r => r.id === pair.helper).yes;
    assert.equal(current.remembered,read(pair.actual));
    assert.equal(current.omitted,read(pair.other));
    assert(current.without <= current.remembered);
  }
  assert.equal(pair.trace.firstEqualAfterDifference,795);
  assert.equal(pair.trace.reappeared,1109);
  assert.equal(pair.trace.lastDifference,horizon);
  assert.deepEqual(pair.trace.samples.map(s=>s.t),checkpoints);
  const done = structuredClone(pair.trace);
  advance(pair,200);
  assert.deepEqual(pair.trace,done);
});

test('event navigation keeps the latest state and replay rebuilds only known events', () => {
  const pair = meal(5);
  assert.equal(jump(pair,'third').view.trace.elapsed,898);
  jump(pair,'end');
  const latest = structuredClone(pair.trace);
  const early = jump(pair,'gift').view;
  assert.equal(early.trace.elapsed,564);
  assert.equal(early.trace.others.D.first,null);
  assert.deepEqual(pair.trace,latest);
  assert.deepEqual(pair,load(pair));
  const replay = rewind(pair);
  advance(replay,horizon + 1);
  assert.deepEqual(pair,replay);
  assert.deepEqual(Object.keys(recipe(pair)),['version','seed','tick','action']);
  assert.throws(() => restore(recipe(pair),old).next());
});

test('missing meals or returns are not created by seeking', () => {
  const pair = start(7,policy);
  assert(!seekHelp(pair,'forget',horizon));
  assert(!pair.trace && !pair.action);
  const none = meal(3);
  assert(jump(none,'gift').missing);
  assert(jump(none,'third').missing);
  assert.equal(none.trace.elapsed,horizon);
});

test('trace is independent of both W11 worlds and other player interventions', () => {
  for (const pair of [meal(5),meal(1)]) {
    const control = meal(pair.actual.seed,old);
    advance(pair,horizon);
    advance(control,horizon);
    for (const key of ['actual','other','before']) assert.deepEqual(pair[key],control[key]);
  }
  for (const [kind,target] of [['food','B'],['hint','q'],['giving',null],['solo',null],['baseline',null],['pooled',null],['skip','B']]) {
    const pair = start(1,policy);
    if (kind==='skip') assert(seekHelp(pair,kind));
    else assert(fork(pair,kind,target));
    advance(pair,300);
    assert(!pair.trace);
    assert.deepEqual(load(pair),pair);
  }
});
