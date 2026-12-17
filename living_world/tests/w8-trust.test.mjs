import test from 'node:test';
import assert from 'node:assert/strict';
import { start, next, fork, rewind, restore, recipe, seekHelp } from '../web/w7/timeline.mjs';
import { trust, ties, policy, ids, horizon } from '../web/w8/relations.mjs';

function until(pair, tick) {
  while (pair.actual.tick < tick) next(pair);
}
function reload(pair) {
  const iterator = restore(JSON.parse(JSON.stringify(recipe(pair))), policy);
  let frame;
  do { frame = iterator.next(); } while (!frame.done);
  return frame.value;
}

test('all 12 directions begin equal; evidence only changes its own direction', () => {
  const w = start(12, policy).actual;
  for (const id of ids) {
    for (const other of ids.filter(peer => peer !== id)) assert.equal(trust(w.residents[id], other), 1 / 3);
  }
  const { A, B, C } = w.residents;
  B.support.A = { chances: 3, meals: 3 };
  B.support.C = { chances: 3, meals: 0 };
  assert(trust(B, 'A') > trust(B, 'C'));
  assert.equal(trust(A, 'B'), 1 / 3);
  assert.equal(policy.approach(w, B, [A, C], C, 0.7).selected, 'A');
  assert.equal(policy.approach(w, B, [A, C], C, 0.99).selected, 'C');
});

test('seed 5 changes the request without guaranteeing a meal', () => {
  const pair = start(5, policy);
  fork(pair, 'pooled', null);
  until(pair, 140);
  const d = pair.actual.residents.C.lastRequest;
  assert.equal(d.tick, 140);
  assert.equal(d.from, 'B');
  assert.equal(d.approach.fallback, 'A');
  assert.equal(pair.other.residents.C.lastRequest.from, 'A');
  assert.equal(d.shared, false);
  assert.equal(d.approach.candidates.length, 2);
  assert(trust(pair.actual.residents.C, 'B') < d.approach.candidates[1].trust);
});

test('the pooled comparison reproduces W7 movements and sharing, food balances in both worlds', () => {
  const original = start(12);
  const pair = start(12, policy);
  assert(fork(pair, 'pooled', null));
  for (let i = 0; i < horizon; i++) {
    next(pair);
    next(original);
    const choices = w => w.decisions.map(d => [d.from, d.to, d.shared]);
    assert.deepEqual(choices(original.actual), choices(pair.other));
    for (const id of ids) {
      const a = original.actual.residents[id], b = pair.other.residents[id];
      assert(a.x === b.x && a.y === b.y && a.hunger === b.hunger && a.pack === b.pack);
    }
    for (const w of [pair.actual, pair.other]) {
      const food = Object.values(w.places).reduce((n, p) => n + p.stock, 0) +
        Object.values(w.residents).reduce((n, p) => n + p.pack, 0);
      assert.equal(food + w.food.eaten, w.food.initial + w.food.grown);
    }
    if (i < horizon - 1) assert.equal(ties(pair.actual).pairs.length, 0);
  }
  assert.deepEqual(ties(pair.actual).pairs, ['AB', 'BD']);
  assert.deepEqual(ties(pair.other).pairs, ['AB']);
  assert.deepEqual(reload(pair), pair);
});

test('only sustained triangles with internal and external opportunities qualify', () => {
  const w = start(1, policy).actual;
  w.tick = horizon;
  const edges = {};
  for (const key of ['AB', 'BA', 'AC', 'CA', 'BC', 'CB']) edges[key] = {chances: 2, gifts: 1};
  w.social.windows = [{end: 1800, edges}, {end: horizon, edges: structuredClone(edges)}];
  assert.deepEqual(ties(w).groups, []);
  for (const win of w.social.windows) win.edges.AD = {chances: 1, gifts: 0};
  assert.deepEqual(ties(w).groups, ['ABC']);
  edges.AD.gifts = 1;
  assert.deepEqual(ties(w).groups, []);
  edges.AD.gifts = 0;
  edges.BC.gifts = 0;
  assert.deepEqual(ties(w).groups, []);
  assert(!ties(w).pairs.includes('BC'));
});

test('late branching, interventions, rewind and bounded period history are reproducible', () => {
  for (const [kind, target] of [['pooled', null], ['food', 'B'], ['hint', 'r']]) {
    const pair = start(12, policy);
    until(pair, 489);
    assert(fork(pair, kind, target));
    assert(!fork(pair, 'food', 'D'));
    const replay = rewind(pair);
    assert.deepEqual(replay.actual, replay.other);
    assert.deepEqual(reload(pair), pair);
    until(pair, 5900);
    until(replay, 5900);
    assert.deepEqual(replay, pair);
    assert.deepEqual(reload(pair), pair);
    assert.equal(pair.actual.social.windows.length, 3);
    assert.deepEqual(ties(pair.actual).windows.map(w => w.end), [4200, 5400]);
  }
});

test('one omitted transfer or learning update replays and W7 saves stay separate', () => {
  const noGift = start(12, policy);
  assert.equal(seekHelp(noGift, 'forget'), false);
  assert.equal(noGift.action, null);
  for (const kind of ['skip', 'forget']) {
    const pair = start(1, policy);
    assert(seekHelp(pair, kind));
    assert.deepEqual(reload(pair), pair);
    assert.throws(() => restore(recipe(pair)).next());
    assert.throws(() => restore(recipe(start(12)), policy).next());
  }
});
