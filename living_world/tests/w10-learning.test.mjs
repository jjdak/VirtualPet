import test from 'node:test';
import assert from 'node:assert/strict';
import { start, next, fork, seekHelp, restore, rewind, recipe } from '../web/w7/timeline.mjs';
import { policy as w9 } from '../web/w9/outings.mjs';
import { policy, lasting, chooseHost, followUp } from '../web/w10/learning.mjs';

function until(pair, tick) {
  while (pair.actual.tick < tick) next(pair);
}

function reload(pair) {
  const frames = restore(JSON.parse(JSON.stringify(recipe(pair))), policy);
  let frame;
  do { frame = frames.next(); } while (!frame.done);
  return frame.value;
}

test('wait costs settle once and each co-traveler learns their own harvest', () => {
  const pair = start(5, policy);
  const { B, C, D } = pair.actual.residents;
  assert.deepEqual(B.history, {});
  until(pair, 5);
  assert.equal(B.history.D.waits, 0);
  until(pair, 6);
  const before = B.history.D;
  assert.equal(before.waits, 1);
  assert.equal(before.steps, 1);
  assert.equal(before.delay, (1 / B.lastVisit.patience) / 3);
  until(pair, 13);
  assert.equal(before.trips, 0);
  until(pair, 14);
  assert.equal(before.waits, 1);
  assert.equal(before.harvest, -1 / 3);
  assert.equal(B.history.C.harvest, -1 / 3);
  assert.equal(C.history.B.harvest, 1 / 3);
  assert.equal(D.history.B.harvest, 1 / 3);
  assert.equal(before.empty, 1);
  assert.equal(C.history.B.empty, 0);
  next(pair);
  assert.equal(before.trips, 1);
});

test('wait, harvest and received food affect selection separately while every candidate remains reachable', () => {
  const w = start(7, policy).actual;
  const p = w.residents.B;
  p.familiar = { A: 3, C: 3 };
  function probability(mode = 'full') {
    w.learning.mode = mode;
    chooseHost(w, p, ['A','C'], 0.1, 'A');
    return p.visitChoice.rows[0].score;
  }
  assert.equal(probability(), 0.5);
  p.history.A.delay = 1;
  assert(probability() < 0.5 && probability() > 0);
  assert.equal(probability('noWait'), 0.5);
  p.history.A.delay = 0;
  p.history.A.harvest = -1;
  assert(probability() < 0.5);
  assert.equal(probability('noHarvest'), 0.5);
  p.history.A.harvest = 1;
  assert(probability() > 0.5);
  p.history.A.harvest = 0;
  p.support.A = { chances: 1, meals: 1 };
  assert(probability() > 0.5);
  assert.equal(probability('noShare'), 0.5);
  assert.deepEqual(w.residents.A.support, {});
});

test('seed 1 uses only pre-decision evidence and a frozen W9 alternative', () => {
  const pair = start(1, policy);
  until(pair, 200);
  assert(fork(pair, 'baseline', null));
  next(pair);
  const p = pair.actual.residents.B;
  const choice = structuredClone(p.visitChoice);
  assert.equal(choice.original, 'D');
  assert.equal(choice.host, 'C');
  assert.equal(p.visit.host, 'C');
  assert.equal(pair.other.residents.B.visit.host, 'D');
  const d = choice.rows.find(r => r.id === 'D');
  assert.deepEqual([d.steps, d.trips, d.empty, d.meals], [15, 1, 1, 1]);
  assert.equal(Math.round(d.base * 100), 44);
  assert.equal(Math.round(d.score * 100), 21);
  until(pair, 206);
  assert.deepEqual(p.visitChoice, choice);
});

test('a mid-wait branch retains existing visits, replays, and cannot contaminate W9', () => {
  const pair = start(5, policy);
  until(pair, 5);
  assert(fork(pair, 'baseline', null));
  assert(!fork(pair, 'food', 'A'));
  const past = structuredClone(pair.before);
  const repeat = rewind(pair);
  until(pair, 14);
  assert.equal(pair.other.residents.B.history.D.empty, 1);
  until(pair, 1800);
  until(repeat, 1800);
  assert.deepEqual(pair.before, past);
  assert.deepEqual(pair, repeat);
  assert.deepEqual(pair, reload(pair));
  assert.throws(() => restore(recipe(pair), w9).next());
  assert(!fork(start(5, w9), 'baseline', null));
});

test('without the new weights the same world reproduces W9 at all three boundaries', () => {
  const pair = start(23, policy), old = start(23, w9);
  fork(pair, 'baseline', null);
  for (const step of [1800, 3000, 4200]) {
    until(pair, step);
    until(old, step);
    assert.deepEqual(pair.other.outings, old.actual.outings);
    assert.deepEqual(pair.other.social, old.actual.social);
    assert.equal(pair.other.learning.switches, 0);
  }
  assert.deepEqual(lasting(pair.other.learning.periods, 'both'), ['AB']);
  assert.deepEqual(lasting(pair.actual.learning.periods, 'both'), []);
  until(pair, 5400);
  assert.deepEqual(pair.other.learning.periods.map(p => p.end), [3000,4200,5400]);
});

test('three complete periods must include the same members', () => {
  const p = [{both:['AB']},{both:['AB']},{both:['CD']}];
  assert.deepEqual(lasting(p.slice(0,2), 'both'), []);
  assert.deepEqual(lasting(p, 'both'), []);
  p[2].both.push('AB');
  assert.deepEqual(lasting(p, 'both'), ['AB']);
});

test('third period distinguishes zero chances from zero gifts even in a running fourth period', () => {
  const w = {
    learning: { periods: [{ both: ['AB'] }, { both: ['AB'] }, { end: 4200, both: [] }] },
    social: { windows: [
      { end: 4200, journeys: { AB: 3 }, edges: { BA: { chances: 2, gifts: 0 } } },
      { end: 5400, journeys: {}, edges: {} },
    ] },
  };
  assert.deepEqual(followUp(w), [{ key: 'AB', trips: 3,
    forward: { chances: 0, gifts: 0 }, reverse: { chances: 2, gifts: 0 } }]);
});

test('donations do not teach donor identity and all inherited forks restore', () => {
  for (const [kind, target] of [['food','B'],['hint','q'],['pooled',null],['solo',null],['forget'],['skip']]) {
    const pair = start(1, policy);
    if (target === undefined) assert(seekHelp(pair, kind));
    else assert(fork(pair, kind, target));
    if (kind === 'food') assert.deepEqual(pair.actual.residents.B.support, {});
    until(pair, 900);
    assert.deepEqual(reload(pair), pair);
  }
});
