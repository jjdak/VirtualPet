import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { start, next, seekHelp } from '../web/w7/timeline.mjs';
import { policy, horizon, checkpoints } from '../web/w12/trace.mjs';
import { testReturn } from '../web/w12/return-check.mjs';

const dir = new URL('../../docs/sim/living-world/w12/review/', import.meta.url);
const old = JSON.parse(await readFile(new URL('../../w11/review/help.json', dir))).followUp;

function run(seed, previous) {
  const pair = start(seed, policy);
  const found = seekHelp(pair, 'forget', 4200);
  if (previous) {
    assert.equal(previous.seed, seed);
    assert.equal(previous.tick, found ? pair.actual.tick : null);
  }
  if (!found) return { seed, trace: null };
  if (previous) {
    assert.equal(pair.helper, previous.helper);
    assert.equal(pair.trace.current.remembered, previous.remembered);
    assert.equal(pair.trace.current.omitted, previous.omitted);
  }
  const baseline = pair.actual.residents.B.to[pair.helper] ?? 0;
  const received = Object.fromEntries(Object.keys(pair.trace.others).map(id => [id,pair.actual.residents[id].received]));
  for (let i = 0; i < horizon; i++) next(pair);
  const { signature, current, ...trace } = pair.trace;
  for (const [side,w] of [['remembered', pair.actual], ['omitted', pair.other]]) {
    assert.equal(trace[side].gifts, (w.residents.B.to[pair.helper] ?? 0) - baseline);
    for (const [id, row] of Object.entries(trace.others)) {
      assert.equal(row[side].received, w.residents[id].received - received[id]);
    }
  }
  return { seed, trace };
}

function results(rows) {
  const traces = rows.map(r => r.trace).filter(Boolean);
  const count = test => traces.filter(test).length;
  const total = read => traces.reduce((sum, r) => sum + read(r), 0);
  const others = r => Object.values(r.others);
  const firstThird = r => Math.min(...others(r).map(v => v.first?.t ?? Infinity));
  const side = key => ({
    opportunity: count(r => r[key].chances),
    gifts: total(r => r[key].gifts),
    returned: count(r => r[key].gifts),
    noGiftDespiteOpportunity: count(r => r[key].chances && !r[key].gifts),
  });
  return {
    pairs: traces.length, missing: rows.length - traces.length,
    remembered: side('remembered'), omitted: side('omitted'),
    both: count(r => r.remembered.gifts && r.omitted.gifts),
    onlyRemembered: count(r => r.remembered.gifts && !r.omitted.gifts),
    onlyOmitted: count(r => !r.remembered.gifts && r.omitted.gifts),
    neither: count(r => !r.remembered.gifts && !r.omitted.gifts),
    earlier: count(r => r.remembered.gifts && r.omitted.gifts && r.remembered.firstGift < r.omitted.firstGift),
    later: count(r => r.remembered.gifts && r.omitted.gifts && r.remembered.firstGift > r.omitted.firstGift),
    more: count(r => r.remembered.gifts > r.omitted.gifts),
    fewer: count(r => r.remembered.gifts < r.omitted.gifts),
    localFlips: total(r => r.flips), worldsWithFlip: count(r => r.flips),
    thirdChanged: count(r => Number.isFinite(firstThird(r))),
    thirdReceivedDifferentTotal: count(r => others(r).some(v => v.remembered.received !== v.omitted.received)),
    thirdDirect: count(r => others(r).some(v => v.direct)),
    thirdBeforeEitherReturn: count(r => firstThird(r) < Math.min(r.remembered.firstGift ?? Infinity, r.omitted.firstGift ?? Infinity)),
    thirdWithoutReturn: count(r => !r.remembered.gifts && !r.omitted.gifts && Number.isFinite(firstThird(r))),
    alwaysDifferent: count(r => r.differentSteps === horizon + 1),
    neverDifferent: count(r => r.firstDifference === null),
    reappeared: count(r => r.reappeared !== null),
    samples: checkpoints.map((t,i) => {
      const sample = r => r.samples[i];
      return { t,
        higher: count(r => sample(r).remembered > sample(r).omitted),
        lower: count(r => sample(r).remembered < sample(r).omitted),
        localHigher: count(r => sample(r).remembered > sample(r).without),
        localMean: total(r => sample(r).remembered - sample(r).without) / traces.length,
      };
    }),
  };
}

const fresh = Array.from({length:100}, (_,i) => run(12001+i));
const extension = old.map(row => run(row.seed, row));
const summary = { fresh: results(fresh), extension: results(extension) };
const checks = fresh.filter(row => row.trace?.firstFlip).map(testReturn);
const intervention = { example: testReturn(run(5)), checks,
  changed: checks.filter(r => r.first).length,
  matchingFirst: checks.filter(r => r.first?.match).length,
  changedTotals: checks.filter(r => r.gave.some((n,i) => r.kept[i] !== n)).length };
const head = { horizon, summary, intervention,
  format: 'Times t are relative to the actual meal at origin. A=阿禾 B=小岚 C=小苔 D=阿栗. Scores are counts out of 100. without removes only that meal from the remembered history. Third-person events name the giver on each side, null if no gift. Missing origin means no help in the initial 4200 steps.' };
const lines = rows => rows.map(row => JSON.stringify(row)).join(',\n    ');
await mkdir(dir, { recursive: true });
await writeFile(new URL('one-meal.json', dir), JSON.stringify(head,null,2).slice(0,-2) +
  ',\n  "fresh": [\n    ' + lines(fresh) + '\n  ],\n  "extension": [\n    ' + lines(extension) + '\n  ]\n}\n');
console.log(JSON.stringify(summary));
