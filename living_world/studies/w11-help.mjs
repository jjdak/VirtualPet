import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { start, next, fork } from '../web/w7/timeline.mjs';
import { ids, warmup, period } from '../web/w8/relations.mjs';
import { conditions, policy, probe, samples, gap, stable } from '../web/w11/help.mjs';

const ticks = [1, 2, 3].map(i => warmup + i * period);
const keys = Object.keys(conditions);
const byResident = fn => Object.fromEntries(ids.map(id => [id, fn(id)]));

function snapshot(w, condition) {
  return { tick: w.tick, people: byResident(id => condition === 'last'
    ? w.help.frames.at(-1).people[id] : probe(w, id, condition)) };
}

function report(frames) {
  const last = frames.at(-1).people;
  const preference = byResident(id => stable(frames, id));
  const steady = ids.filter(id => preference[id]);
  const favorite = id => last[id].rows.find(r => r.id === preference[id]);
  const known = ids.filter(id => frames.every(f => f.people[id].rows.every(r => r.asked > 0)));
  const mutual = steady.filter(id => id < preference[id] && preference[preference[id]] === id);
  return {
    steady: steady.map(id => id + preference[id]),
    mutual: mutual.map(id => id + preference[id]),
    known, knownSteady: steady.filter(id => known.includes(id)),
    favoredHelped: steady.filter(id => favorite(id).received > 0),
    favoredUnknown: steady.filter(id => !favorite(id).asked),
    noChanceToGive: steady.filter(id => !favorite(id).chances),
    lastLeaders: ids.filter(id => last[id].leader),
    lastDifferent: ids.filter(id => last[id].spread > 0),
    // Each row is a snapshot in fixed ABCD order, skipping the donor.
    evidence: frames.map(f => byResident(id => {
      const { rows, neutral } = f.people[id];
      return [neutral, ...rows.map(r => r.yes)];
    })),
  };
}

function details(observations) {
  const frames = observations.last;
  const result = Object.fromEntries(keys.map(k => [k, report(observations[k])]));
  result.history = frames.map(f => byResident(id => f.people[id].rows.map(r =>
    [r.asked, r.received, r.chances, r.gifts, r.changed])));
  return result;
}

function run(seed) {
  const pair = start(seed, policy);
  fork(pair, 'giving', null);
  const sides = ['actual', 'other'];
  const data = Object.fromEntries(sides.map(side => [side, Object.fromEntries(keys.map(k => [k, []]))]));
  for (const tick of ticks) {
    while (pair.actual.tick < tick) next(pair);
    for (const side of sides) {
      for (const k of keys) data[side][k].push(snapshot(pair[side], k));
    }
  }
  return { seed, individual: details(data.actual), pooledGiving: details(data.other) };
}

const rows = Array.from({length:100}, (_, i) => run(11001 + i));
function totals(side) {
  const result = {};
  for (const k of keys) {
    const observations = rows.map(r => r[side][k]);
    result[k] = { worlds: observations.filter(o => o.steady.length).length };
    for (const field of ['steady','mutual','known','knownSteady','favoredHelped','favoredUnknown',
      'noChanceToGive','lastLeaders','lastDifferent']) {
      result[k][field] = observations.reduce((n, o) => n + o[field].length, 0);
    }
  }
  const edges = rows.flatMap(r => Object.values(r[side].history.at(-1)).flat());
  for (const [i,key] of ['chances','gifts','changed'].entries()) {
    result[key] = edges.reduce((n, edge) => n + edge[i+2], 0);
  }
  return result;
}

const summary = { individual: totals('individual'), pooledGiving: totals('pooledGiving') };
const revisit = [10005,10041,10056].map((seed,i) => {
  const pair = start(seed,policy);
  while (pair.actual.tick < ticks.at(-1)) next(pair);
  const w = pair.actual;
  const [a,b] = ['AC','AD','CD'][i];
  return { seed, directions: [a+b,b+a].map(edge => ({
    edge, real: w.social.windows.at(-1).edges[edge] ?? { chances: 0, gifts: 0 },
    scores: w.help.frames.map(f => f.people[edge[0]].rows.find(r => r.id === edge[1]).yes),
    neutral: probe(w,edge[0]).neutral, leader: probe(w,edge[0]).leader,
  })) };
});
// Follow-up on disjoint seeds. Stop immediately after one real meal,
// before the two residents' memories can affect a later action.
function oneMeal(seed) {
  const pair = start(seed, policy);
  while (pair.actual.tick < ticks.at(-1)) {
    next(pair);
    if (!pair.actual.decisions.some(d => d.shared && d.to === 'B')) continue;
    const replay = start(seed, policy);
    while (replay.actual.tick < pair.actual.tick - 1) next(replay);
    assert(fork(replay, 'forget', 'B'));
    next(replay);
    const { actual, other, helper } = replay;
    assert.deepEqual(actual, pair.actual);
    assert.deepEqual(actual.food, other.food);
    for (const id of ids) {
      const physical = w => {
        const p = w.residents[id];
        return [p.x, p.y, p.hunger, p.pack, p.given, p.received];
      };
      assert.deepEqual(physical(actual), physical(other));
    }
    const remembered = probe(actual, 'B').rows, omitted = probe(other, 'B').rows;
    for (const [i,r] of remembered.entries()) if (r.id !== helper) assert.deepEqual(r, omitted[i]);
    const score = rows => rows.find(r => r.id === helper).yes;
    return { seed, tick: actual.tick, helper, remembered: score(remembered), omitted: score(omitted) };
  }
  return { seed, tick: null };
}
const followUp = Array.from({length:100}, (_, i) => oneMeal(11101 + i));
const header = {
  ticks, samples, gap, donorHunger: 30, conditions, summary, revisit, followUp,
  format: 'A=阿禾 B=小岚 C=小苔 D=阿栗. Evidence by tick then donor: [same-history pooled count, three offers in ABCD order excluding donor]. History in same order: [asked other, received, asked by other, given, changed vs pooled]. Counts are cumulative. known requires asking all peers by the first sample. Edges go from donor to guest.',
};
const dir = new URL('../../docs/sim/living-world/w11/review/', import.meta.url);
await mkdir(dir, {recursive:true});
await writeFile(new URL('help.json', dir), JSON.stringify(header, null, 2).slice(0,-2) +
  ',\n  "rows": [\n    ' + rows.map(row => JSON.stringify(row)).join(',\n    ') + '\n  ]\n}\n');
console.log(JSON.stringify({summary,revisit}));
