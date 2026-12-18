import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { start, next, fork } from '../web/w7/timeline.mjs';
import { ids, warmup, period } from '../web/w8/relations.mjs';
import { lasting } from '../web/w10/learning.mjs';
import { policy, consensus, seekWitness } from '../web/w13/reputation.mjs';

const ticks = [1,2,3].map(n => warmup + n * period);

function evidence(w) {
  const edges = {};
  for (const id of ids) for (const target of ids) {
    if (id === target) continue;
    const p = w.residents[id], direct = p.support[target], seen = p.witnessed[target];
    edges[id + target] = [direct?.chances ?? 0, direct?.meals ?? 0, seen?.chances ?? 0, seen?.meals ?? 0];
  }
  return edges;
}

function report(w, history) {
  const {frames, observed, shared, offers, changed, encouraged, informed, error, directError} = w.reputation;
  const actions = Object.fromEntries(['travel','mutual','both','trios','groups'].map(key =>
    [key,lasting(w.learning.periods,key)]));
  return {
    observed, shared, offers, changed, encouraged, informed, error, directError,
    anyTrio:w.learning.periods.some(p => p.trios.length), anyGroup:w.learning.periods.some(p => p.groups.length),
    gifts: Object.values(w.residents).reduce((n,p) => n+p.given,0),
    ...consensus(frames), local: consensus(frames,'direct').common, actions, frames, history,
  };
}

function run(seed) {
  const pair = start(seed,policy);
  fork(pair,'direct',null);
  const mixed = [], direct = [];
  for (const tick of ticks) {
    while (pair.actual.tick < tick) next(pair);
    mixed.push(evidence(pair.actual));
    direct.push(evidence(pair.other));
  }
  return { seed, mixed: report(pair.actual,mixed), direct: report(pair.other,direct) };
}

const rows = Array.from({length:100},(_,i) => run(13001+i));
function summarize(key) {
  const worlds = rows.map(r => r[key]);
  const result = {};
  for (const field of ['observed','shared','offers','gifts','informed','changed','encouraged','error','directError']) {
    result[field] = worlds.reduce((n,w) => n + w[field],0);
  }
  result.brierMixed = result.error / result.offers;
  result.brierDirect = result.directError / result.offers;
  result.betterForecast = worlds.filter(w => w.error < w.directError).length;
  result.changedWorlds = worlds.filter(w => w.changed).length;
  for (const field of ['common','unanimous','mutual','circles','local','travel','both','trios','groups']) {
    const lists = worlds.map(w => w[field] ?? w.actions[field]);
    result[field] = {worlds:lists.filter(list => list.length).length,count:lists.flat().length};
  }
  result.sharingPairs = worlds.filter(w => w.actions.mutual.length).length;
  result.anyTrio = worlds.filter(w => w.anyTrio).length;
  result.anyGroup = worlds.filter(w => w.anyGroup).length;
  result.trustAndAction = worlds.filter(w => w.mutual.some(key => w.actions.both.includes(key))).length;
  return result;
}
const paired = {both:0, mixedOnly:0, directOnly:0, neither:0, sameTarget:0};
for (const {mixed,direct} of rows) {
  const a = mixed.common.length, b = direct.common.length;
  paired[a ? b ? 'both' : 'mixedOnly' : b ? 'directOnly' : 'neither']++;
  if (mixed.common.some(r => direct.common.some(s => s.target === r.target))) paired.sameTarget++;
}
function oneWitness(seed) {
  const pair = start(seed,policy);
  if (!seekWitness(pair,'B',ticks.at(-1))) return {seed, event:null};
  const {actual,other,witness} = pair;
  for (const id of ids) {
    const a = actual.residents[id], b = other.residents[id];
    assert.deepEqual(a.support,b.support);
    assert.deepEqual([a.x,a.y,a.hunger,a.pack],[b.x,b.y,b.hunger,b.pack]);
    if (id !== 'B') assert.deepEqual(a.witnessed,b.witnessed);
  }
  assert.deepEqual(actual.food,other.food);
  assert.deepEqual(other.residents.B.witnessed,{});
  let different = null;
  for (let i=1;i<=period;i++) {
    next(pair);
    const decision = w => w.decisions.find(d => d.from === 'B' && d.to === witness.from);
    const left = decision(actual), right = decision(other);
    if (left && right && left.shared !== right.shared) different ??= actual.tick;
  }
  return {seed,event:witness,effect:pair.effect ?? null,different};
}
const followUp = Array.from({length:100},(_,i) => oneWitness(13101+i));
const summary = {mixed:summarize('mixed'), direct:summarize('direct'), paired,
  followUp: { witnessed:followUp.filter(r => r.event).length, gave:followUp.filter(r => r.event?.shared).length,
    changed:followUp.filter(r => r.effect).length, different:followUp.filter(r => r.different).length }};
const dir = new URL('../../docs/sim/living-world/w13/review/',import.meta.url);
await mkdir(dir,{recursive:true});
const header = {ticks, summary, followUp,
  format:'A=阿禾 B=小岚 C=小苔 D=阿栗. History at each tick: observer+target -> [personal requests, received, witnessed requests, witnessed gifts]. Local recomputes ranks using only personal experience on the same trajectory. Brier totals use all eligible requests on the named trajectory. Actions use three full periods.'};
await writeFile(new URL('reputation.json',dir),JSON.stringify(header,null,2).slice(0,-2) +
  ',\n  "rows": [\n    ' + rows.map(r => JSON.stringify(r)).join(',\n    ') + '\n  ]\n}\n');
console.log(JSON.stringify(summary));
