import assert from 'node:assert/strict';
import test from 'node:test';
import { birth, advance, CAPACITY, outlook } from '../web/w7/survival.mjs';
import { fork, next, start, recipe, rewind, restore, seekHelp } from '../web/w7/timeline.mjs';

function restored(pair) {
  const iterator = restore(JSON.parse(JSON.stringify(recipe(pair))));
  let frame;
  do { frame = iterator.next(); } while (!frame.done);
  return frame.value;
}

test('food is conserved across harvests, gifts, regrowth and crowded encounters', () => {
  let crowded = 0;
  for (let seed = 1; seed <= 12; seed++) {
    const pair = start(seed);
    fork(pair, 'food', 'A');
    const w = pair.actual;
    for (let tick = 0; tick < 800; tick++) {
      next(pair);
      const people = Object.values(w.residents);
      const sites = Object.values(w.places);
      assert(people.every(p => p.hunger >= 0 && p.hunger <= 100 && p.pack >= 0 && p.pack <= CAPACITY));
      assert(sites.every(s => s.stock >= 0 && s.stock <= 5 && s.available === (s.stock > 0)));
      const food = sites.reduce((sum, s) => sum + s.stock, 0) + people.reduce((sum, p) => sum + p.pack, 0);
      assert.equal(food + w.food.eaten, w.food.initial + w.food.grown + w.food.donated);
      const participants = w.decisions.flatMap(d => [d.from, d.to]);
      assert.equal(new Set(participants).size, participants.length);
      if (w.decisions.length > 1) crowded++;
      for (const d of w.decisions) {
        const donor = w.residents[d.from], guest = w.residents[d.to];
        assert(Math.abs(donor.x - guest.x) + Math.abs(donor.y - guest.y) <= 1);
        assert.equal(donor.pack, d.pack - Number(d.shared));
        assert.equal(guest.hunger, d.need - (d.shared ? 34 : 0));
      }
    }
  }
  assert(crowded > 0);
});

test('a hungry resident uses their own reserve first and an empty one can depart early', () => {
  const w = birth(1);
  for (const p of Object.values(w.residents)) {
    p.hunger = 58;
    p.pack = 0;
    p.readyAt = 20;
  }
  w.residents.A.pack = 1;
  advance(w);
  assert.equal(w.residents.A.hunger, 26);
  assert.equal(w.residents.A.pack, 0);
  assert.equal(w.residents.A.phase, 'rest');
  assert.equal(w.residents.B.phase, 'outbound');
});

test('one gift or hint at an arbitrary tick leaves an independent waiting world', () => {
  for (const [kind, id] of [['food', 'D'], ['hint', 'r']]) {
    const pair = start(13);
    for (let i = 0; i < 4; i++) next(pair);
    const snapshot = structuredClone(pair.actual);
    assert(fork(pair, kind, id));
    assert(!fork(pair, 'food', 'B'));
    assert.deepEqual(pair.other, snapshot);
    assert.deepEqual(restored(pair), pair);
    if (kind === 'food') {
      assert.equal(pair.actual.food.donated, 1);
      assert.equal(pair.actual.residents.D.received, 0);
      assert.deepEqual(pair.actual.residents.D.support, {});
    } else assert.equal(pair.actual.hint.place, id);
    const replay = rewind(pair);
    for (let i = 0; i < 650; i++) {
      next(pair);
      next(replay);
      advance(snapshot);
    }
    assert.deepEqual(pair.other, snapshot);
    assert.deepEqual(replay, pair);
    assert.deepEqual(restored(pair), pair);
  }
});

test('no natural help in the search window leaves the world available for intervention', () => {
  const pair = start(7);
  assert(!seekHelp(pair, 'forget'));
  assert.equal(pair.actual.tick, 600);
  assert.equal(pair.action, null);
  assert.equal(pair.other, null);
  assert(fork(pair, 'hint', 'q'));
});

test('skip suppresses exactly one transfer, forget omits only its successful update', () => {
  const normal = start(1), skip = start(1), forget = start(1);
  assert(seekHelp(skip, 'skip'));
  assert(seekHelp(forget, 'forget'));
  for (let i = 0; i < 197; i++) next(normal);
  assert.deepEqual(normal.actual, skip.actual);
  assert.deepEqual(skip.actual, forget.actual);
  assert.equal(skip.other.residents.A.pack, skip.actual.residents.A.pack + 1);
  assert.equal(skip.other.residents.B.hunger, skip.actual.residents.B.hunger + 34);
  const copy = structuredClone(forget.other);
  copy.residents.B.support = forget.actual.residents.B.support;
  assert.deepEqual(copy, forget.actual);
  assert(outlook(forget.actual.residents.B) > outlook(forget.other.residents.B));
  for (const pair of [skip, forget]) {
    const replay = rewind(pair);
    assert.deepEqual(replay.actual, replay.other);
    for (let i = 0; i < 13; i++) next(replay);
    for (let i = 0; i < 12; i++) next(pair);
    assert.deepEqual(replay, pair);
    assert.deepEqual(restored(pair), pair);
  }
  const [a, b] = [forget.actual, forget.other].map(w => w.residents.B.lastChoice);
  assert.equal(a.to, 'C');
  for (const field of ['tick', 'from', 'to', 'pack', 'hunger', 'need', 'uncertainty']) assert.equal(a[field], b[field]);
  assert(a.shared && !b.shared);
  assert(skip.other.residents.B.lastChoice.shared);
});

test('invalid actions, forged encounters and full packs cannot fork a world', () => {
  const pair = start(1);
  pair.actual.residents.B.pack = CAPACITY;
  for (const [kind, id] of [['food', 'B'], ['hint', 'invalid'], ['skip', 'B']]) assert(!fork(pair, kind, id));
  assert.equal(pair.actual.input, null);
  for (const action of [{ tick: 0, kind: 'skip', target: 'B' }, {tick: -1, kind: 'food', target: 'C'}])
    assert.throws(() => restore({ version: 1, seed: 1, tick: 2, action }).next());
});
