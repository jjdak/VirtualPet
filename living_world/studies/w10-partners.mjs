import { mkdir, writeFile } from 'node:fs/promises';
import { start, next } from '../web/w7/timeline.mjs';
import { warmup, period } from '../web/w8/relations.mjs';
import { policy, lasting, followUp } from '../web/w10/learning.mjs';

const modes = ['full', 'baseline', 'noWait', 'noHarvest', 'noShare'];
const horizon = warmup + 3 * period;
const metrics = ['travel', 'mutual', 'both', 'trios', 'groups'];
function run(seed, mode) {
  const pair = start(seed, policy);
  const w = pair.actual;
  w.learning.mode = mode;
  for (let t = 0; t < horizon; t++) next(pair);
  const { periods, switches } = w.learning;
  const { visits, waitedSteps, empty, completed, joined, trips } = w.outings;
  const sum = k => Object.values(w.residents).reduce((n, p) => n + p[k], 0);
  const inFlight = Object.values(w.residents).filter(p => p.party).length;
  return {
    visits, switches, waitedSteps, completed, arrivals: joined + trips - inFlight, empty,
    hungry: sum('hungrySteps'), eaten: w.food.eaten, shares: sum('given'),
    periods, thirdPeriod: followUp(w), firstTwo: lasting(periods.slice(0, 2), 'both', 2),
    ...Object.fromEntries(metrics.map(key => [key, lasting(periods, key)])),
  };
}

const rows = Array.from({ length: 100 }, (_, i) => {
  const seed = 10001 + i;
  return { seed, ...Object.fromEntries(modes.map(mode => [mode, run(seed, mode)])) };
});
function totalsFor(mode) {
  const worlds = rows.map(r => r[mode]);
  const totals = {};
  for (const [key, value] of Object.entries(worlds[0])) {
    if (key === 'periods' || key === 'thirdPeriod') continue;
    totals[key] = Array.isArray(value) ? {
      worlds: worlds.filter(w => w[key].length).length, count: worlds.flatMap(w => w[key]).length
    } : worlds.reduce((sum, w) => sum + w[key], 0);
  }
  return totals;
}
const totals = Object.fromEntries(modes.map(m => [m, totalsFor(m)]));
const paired = {};
for (const mode of modes.slice(1)) {
  const counts = { both: 0, fullOnly: 0, otherOnly: 0, neither: 0 };
  for (const r of rows) {
    const a = r.full.both.length, b = r[mode].both.length;
    counts[a ? b ? 'both' : 'fullOnly' : b ? 'otherOnly' : 'neither']++;
  }
  paired[mode] = counts;
}
const dir = new URL('../../docs/sim/living-world/w10/review/', import.meta.url);
await mkdir(dir, { recursive: true });
const report = { warmup, period, horizon, totals, paired };
// Keep one seed per line so cross-run changes remain reviewable.
await writeFile(new URL('partners.json', dir), JSON.stringify(report, null, 2).slice(0, -2) +
  ',\n  "rows": [\n    ' + rows.map(row => JSON.stringify(row)).join(',\n    ') + '\n  ]\n}\n');
console.log(JSON.stringify({ totals, paired }));
