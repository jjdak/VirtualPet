import { mkdir, writeFile } from 'node:fs/promises';
import { start, next } from '../web/w7/timeline.mjs';
import { horizon, warmup, period } from '../web/w8/relations.mjs';
import { companions, policy } from '../web/w9/outings.mjs';

const modes = ['familiar', 'solo', 'uniform'];

function run(seed, mode) {
  const pair = start(seed, policy);
  const w = pair.actual;
  w.outings.mode = mode;
  for (let i = 0; i < horizon; i++) next(pair);
  const { windows, pairs, groups, journeys, trios } = companions(w);
  const { visits, multiple, changedHost, met, waits, waitedSteps, declined, left,
    joined, trips, completed, empty } = w.outings;
  const sum = field => Object.values(w.residents).reduce((n, p) => n + p[field], 0);
  return {
    visits, multiple, changedHost, met, waits, waitedSteps, declined, left,
    joined, trips, completed, empty, eaten: w.food.eaten, hungrySteps: sum('hungrySteps'),
    given: sum('given'), pairs, groups, journeys, trios, both: pairs.filter(p => journeys.includes(p)),
    evidence: windows.map(win => ({
      outings: win.journeys,
      gifts: Object.fromEntries(Object.entries(win.edges).map(([key, e]) => [key, [e.gifts, e.chances]])),
    })),
  };
}

const rows = Array.from({length: 100}, (_, i) => {
  const seed = 9001 + i;
  return { seed, ...Object.fromEntries(modes.map(mode => [mode, run(seed, mode)])) };
});
function summarize(mode) {
  const worlds = rows.map(row => row[mode]);
  const result = {};
  for (const key of Object.keys(worlds[0])) {
    if (key === 'evidence') continue;
    if (Array.isArray(worlds[0][key])) {
      result[key] = { worlds: worlds.filter(w => w[key].length).length, count: worlds.flatMap(w => w[key]).length };
    } else result[key] = worlds.reduce((total, w) => total + w[key], 0);
  }
  return result;
}
const totals = Object.fromEntries(modes.map(mode => [mode, summarize(mode)]));
const directory = new URL('../../docs/sim/living-world/w9/review/', import.meta.url);
await mkdir(directory, { recursive: true });
const result = { horizon, warmup, period, totals,
  format: 'Each completed window lists joint arrivals by member set and directed gifts as [portions, opportunities]. Other counters cover all 3000 steps. Empty counts individual failed harvests on joint arrivals.',
  rows };
await writeFile(new URL('foraging.json', directory), JSON.stringify(result, null, 2) + '\n');
console.log(totals);
