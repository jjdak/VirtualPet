import test from 'node:test';
import assert from 'node:assert/strict';
import { start, next, fork, rewind, restore, recipe, seekHelp } from '../web/w7/timeline.mjs';
import { policy as w8, ids } from '../web/w8/relations.mjs';
import { policy, companions } from '../web/w9/outings.mjs';
import { previewTrip } from '../web/w9/view.mjs';

function until(pair, tick) {
  while (pair.actual.tick < tick) next(pair);
}

function load(pair) {
  const replay = restore(JSON.parse(JSON.stringify(recipe(pair))), policy);
  let frame;
  do { frame = replay.next(); } while (!frame.done);
  return frame.value;
}

test('residents start unfamiliar; a shared door can yield a real three-person trip and empty basket', () => {
  const pair = start(5, policy);
  const w = pair.actual;
  for (const p of Object.values(w.residents)) assert.deepEqual(p.familiar, {});
  const snapshot = structuredClone(w);
  const preview = previewTrip(pair, 100);
  assert.deepEqual(snapshot, w);
  assert.equal(preview.begin, 4);
  until(pair, 4);
  assert.equal(w.residents.B.visit.host, 'D');
  assert.equal(w.residents.C.visit.host, 'D');
  assert(w.residents.B.visit.nearby >= 3);
  next(pair);
  assert.equal(w.residents.B.visit.waited, 1);
  assert.equal(w.residents.B.party, null);
  for (let t = 6; t < 14; t++) {
    next(pair);
    for (const id of ['B', 'C', 'D']) {
      const p = w.residents[id];
      assert.equal(p.party.members, 'BCD');
      assert.equal(p.x, w.residents.D.x);
      assert.equal(p.y, w.residents.D.y);
      assert.equal(p.target, 'p');
    }
    assert.equal(w.outings.completed, 0);
  }
  next(pair);
  const arrival = w.outings.events.at(-1);
  assert.equal(arrival.type, 'arrive');
  assert.equal(arrival.empty, 'B');
  assert.equal(w.outings.completed, 1);
  assert.deepEqual(companions(w).trios, []);
});

test('visits use real tiles; hunger, refusal, timeout and independent routes remain possible', () => {
  const pair = start(12, policy);
  const w = pair.actual;
  const observed = new Set();
  for (let i = 0; i < 3000; i++) {
    const previous = ids.map(id => [w.residents[id].x, w.residents[id].y]);
    next(pair);
    for (const e of w.outings.events) if (e.tick === w.tick) observed.add(e.type);
    for (const [i, id] of ids.entries()) {
      const p = w.residents[id];
      assert(Math.abs(previous[i][0] - p.x) + Math.abs(previous[i][1] - p.y) <= 1);
      assert(!w.map.walls.some(([x,y]) => p.x === x && p.y === y));
      if (p.visit) assert(p.visit.waited <= p.visit.patience && p.phase === 'rest');
      if (p.party) {
        const leader = w.residents[p.party.host];
        assert.equal(leader.x, p.x);
        assert.equal(leader.y, p.y);
        assert.equal(leader.nextMove, p.nextMove);
      }
    }
    const food = Object.values(w.places).reduce((n, p) => n + p.stock, 0) +
      Object.values(w.residents).reduce((n, p) => n + p.pack, 0);
    assert.equal(food + w.food.eaten, w.food.initial + w.food.grown);
  }
  for (const type of ['wait', 'hungry', 'timeout', 'decline', 'different', 'arrive']) assert(observed.has(type), type);
  const o = w.outings;
  assert.equal(o.visits, o.joined + o.left + o.declined + ids.filter(id => w.residents[id].visit).length);
});

test('solo from birth reproduces the W8 trust simulation and never counts incidental arrivals', () => {
  const pair = start(12, policy), control = start(12, w8);
  fork(pair, 'solo', null);
  for (let t = 1; t <= 3000; t++) {
    next(pair);
    next(control);
    for (const id of ids) {
      const p = pair.other.residents[id], q = control.actual.residents[id];
      assert(p.x === q.x && p.y === q.y && p.hunger === q.hunger && p.pack === q.pack && p.given === q.given);
    }
  }
  assert.equal(pair.other.outings.visits, 0);
  assert.equal(pair.other.outings.completed, 0);
  assert.deepEqual(pair.other.social.windows.map(s => s.edges), control.actual.social.windows.map(s => s.edges));
});

test('switching to solo mid-wait or mid-trip honors existing commitments and replay is independent', () => {
  for (const tick of [5, 9]) {
    const pair = start(5, policy);
    until(pair, tick);
    assert(fork(pair, 'solo', null));
    const before = structuredClone(pair.before);
    const replay = rewind(pair);
    assert.deepEqual(replay.actual, replay.other);
    until(pair, 14);
    assert.equal(pair.other.outings.completed, 1);
    until(pair, 670);
    until(replay, 670);
    assert.equal(pair.other.outings.visits, before.outings.visits);
    assert.deepEqual(pair.before, before);
    assert.deepEqual(replay, pair);
    assert.deepEqual(load(pair), pair);
    assert.throws(() => restore(recipe(pair), w8).next());
  }
});

test('gift, reminder, pooled experience and natural help replays recover the same visits', () => {
  for (const [kind, target] of [['food', 'B'], ['hint', 'q'], ['pooled', null], ['forget'], ['skip']]) {
    const pair = start(1, policy);
    if (target === undefined) assert(seekHelp(pair, kind));
    else assert(fork(pair, kind, target));
    assert(!fork(pair, 'solo', null));
    const preview = previewTrip(rewind(pair), 600);
    assert(preview);
    until(pair, 700);
    assert.deepEqual(load(pair), pair);
  }
});

test('only completed windows count; three pair records alone cannot qualify as a joint trio', () => {
  const pair = start(14, policy);
  until(pair, 2999);
  assert.deepEqual(companions(pair.actual).journeys, []);
  next(pair);
  assert.deepEqual(companions(pair.actual).journeys, ['AB']);
  for (const win of pair.actual.social.windows) win.journeys = { AB: 2, AC: 2, BC: 2 };
  assert.deepEqual(companions(pair.actual).trios, []);
  for (const win of pair.actual.social.windows) win.journeys.ABC = 1;
  assert.deepEqual(companions(pair.actual).trios, ['ABC']);
});
