import test from 'node:test';
import assert from 'node:assert/strict';
import { consider } from '../web/w7/survival.mjs';
import { start, next, fork, rewind, restore, recipe, seekHelp } from '../web/w7/timeline.mjs';
import { policy as w10 } from '../web/w10/learning.mjs';
import { ids } from '../web/w8/relations.mjs';
import { conditions, policy, probe, stable } from '../web/w11/help.mjs';

function until(pair, tick) {
  while (pair.actual.tick < tick) next(pair);
}
function reload(pair) {
  const replay = restore(JSON.parse(JSON.stringify(recipe(pair))), policy);
  let frame;
  do { frame = replay.next(); } while (!frame.done);
  return frame.value;
}

test('birth has no target preference and all probes are read-only', () => {
  const pair = start(1, policy);
  for (const t of [0, 82, 1800]) {
    until(pair, t);
    const snapshot = structuredClone(pair.actual);
    for (const id of ids) for (const key of Object.keys(conditions)) {
      const result = probe(pair.actual, id, key);
      if (!t) {
        assert.equal(result.leader, null);
        assert(result.rows.every(row => row.yes === result.neutral));
      }
      assert(!result.rows.some(r => r.id === id));
      assert.equal(result.rows.length, 3);
    }
    assert.deepEqual(pair.actual, snapshot);
  }
});

test('same eligibility and same draws reuse real giving decisions even when actual stocks differ', () => {
  const pair = start(1, policy);
  until(pair, 82);
  const w = pair.actual, p = w.residents.B;
  assert.equal(p.pack, 0);
  const result = probe(w, 'B');
  assert.deepEqual(result.rows.map(r => r.yes), [81,81,93]);
  assert.equal(result.neutral, 93);
  assert.equal(result.leader, 'D');
  for (const r of result.rows) {
    const estimate = (r.received + 1) / (r.asked + 3);
    const offers = Array.from({length:100}, (_, i) =>
      consider(w, { ...p, pack: 1, hunger: 30 }, { id: r.id, pack: 0, hunger: 90 }, estimate, (i + .5) / 100));
    assert.equal(offers.filter(d => d.offered).length, r.yes);
  }
  const before = structuredClone(result);
  Object.assign(w.residents.D, { x: 0, y: 0, pack: 3, hunger: 0 });
  Object.assign(p, { hunger: 100, lastAttempt: w.tick, pack: 3 });
  assert.deepEqual(probe(w, 'B'), before);
});

test('swapping directional experience moves the preference, pooled giving erases it', () => {
  const w = start(1, policy).actual;
  const p = w.residents.B;
  p.support.A = { chances: 5, meals: 0 };
  p.support.C = { chances: 5, meals: 5 };
  const before = probe(w, 'B');
  assert.equal(before.leader, 'C');
  [p.support.A, p.support.C] = [p.support.C, p.support.A];
  const after = probe(w, 'B');
  assert.equal(after.leader, 'A');
  assert.equal(before.rows[0].yes, after.rows[1].yes);
  assert.equal(before.rows[1].yes, after.rows[0].yes);
  assert.equal(before.neutral, after.neutral);
  assert.equal(probe(w, 'A').spread, 0);
  w.help.pooled = true;
  assert(probe(w, 'B').rows.every(r => r.yes === after.neutral));
  assert(w.social.individual);
  assert.equal(w.learning.mode, 'full');
});

test('same actual request can reverse under pooled giving and matched estimates do not count as gifts', () => {
  const pair = start(1, policy);
  until(pair, 98);
  assert(fork(pair, 'giving', null));
  assert(!fork(pair, 'hint', 'q'));
  const before = structuredClone(pair.before);
  for (let i = 0; i < 5; i++) probe(pair.other, 'B');
  next(pair);
  const a = pair.actual.decisions[0], b = pair.other.decisions[0];
  for (const key of ['from','to','pack','hunger','need','uncertainty']) assert.equal(a[key], b[key]);
  assert.equal(a.shared, false);
  assert.equal(b.shared, true);
  assert.equal(a.pooledOffer, b.offered);
  assert.equal(pair.actual.help.requests.BC.changed, 1);
  assert.deepEqual(pair.before, before);
  assert.deepEqual(reload(pair), pair);
  const again = rewind(pair);
  assert.deepEqual(again.actual, again.other);
  next(again);
  assert.deepEqual(again, pair);
  assert(!fork(start(1,w10),'giving',null));
  assert.throws(() => restore({ ...recipe(pair), version: 4 },w10).next());
});

test('three completed checkpoints require the same leader and roll forward without rewriting earlier frames', () => {
  const pair = start(1, policy);
  until(pair, 4199);
  const frames = pair.actual.help.frames;
  assert.equal(stable(frames, 'B'), null);
  next(pair);
  assert.equal(stable(frames, 'B'), 'C');
  assert.equal(stable([frames[0], {people:{ B: {leader:'D'} }}, frames[2]],'B'), null);
  const last = structuredClone(frames[2]);
  until(pair, 5400);
  assert.deepEqual(frames.map(f => f.tick), [3000,4200,5400]);
  assert.deepEqual(frames[1], last);
  assert.deepEqual(reload(pair), pair);
});

test('observations leave the entire W10 simulation unchanged', () => {
  const pair = start(23,policy), old = start(23,w10);
  for (const tick of [1800,3000,4200]) {
    until(pair,tick);
    until(old,tick);
    const {help, ...world} = pair.actual;
    assert.deepEqual(world,old.actual);
    const edges = Object.values(help.requests);
    assert.equal(edges.reduce((n,r) => n+r.changed,0),world.social.changedOffer);
    for (const id of ids) {
      const scores = probe(pair.actual,id).rows;
      assert.equal(scores.reduce((n,r) => n+r.chances,0),world.residents[id].chances);
      assert.equal(scores.reduce((n,r) => n+r.gifts,0),world.residents[id].given);
    }
  }
});

test('player food does not imply a donor and all prior interventions still replay', () => {
  for (const [kind,target] of [['food','B'],['hint','q'],['solo',null],['pooled',null],['baseline',null],['forget'],['skip']]) {
    const pair = start(1,policy);
    if (target === undefined) assert(seekHelp(pair,kind));
    else assert(fork(pair,kind,target));
    if (kind === 'food') assert.deepEqual(probe(pair.actual,'B'),probe(pair.other,'B'));
    until(pair,1850);
    assert.deepEqual(reload(pair),pair);
  }
});
