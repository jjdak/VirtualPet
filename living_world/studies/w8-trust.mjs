import { mkdir, writeFile } from 'node:fs/promises';
import { start, next, fork } from '../web/w7/timeline.mjs';
import { policy, ties, warmup, period, horizon, ids } from '../web/w8/relations.mjs';

function summarize(w) {
  const { windows, pairs, groups } = ties(w);
  const { multiple, switched, changedOffer } = w.social;
  const decisions = ids.reduce((n, id) => n + w.residents[id].chances, 0);
  const shares = ids.reduce((n, id) => n + w.residents[id].given, 0);
  // Store actual transfers and eligible encounters for each directed edge.
  const evidence = windows.map(win => Object.entries(win.edges).map(([key, e]) =>
    key + '=' + e.gifts + '/' + e.chances).sort().join(' '));
  return { pairs, groups, decisions, shares, multiple, switched, changedOffer, evidence };
}

const rows = Array.from({ length: 100 }, (_, i) => {
  const seed = 8001 + i;
  const pair = start(seed, policy);
  fork(pair, 'pooled', null);
  for (let t = 0; t < horizon; t++) next(pair);
  return { seed, individual: summarize(pair.actual), pooled: summarize(pair.other) };
});

function totals(mode) {
  const worlds = rows.map(row => row[mode]);
  const sum = key => worlds.reduce((n, w) => n + w[key], 0);
  return {
    worldsWithPairs: worlds.filter(w => w.pairs.length).length,
    pairs: worlds.flatMap(w => w.pairs).length,
    worldsWithGroups: worlds.filter(w => w.groups.length).length,
    groups: worlds.flatMap(w => w.groups).length,
    decisions: sum('decisions'), shares: sum('shares'), multiple: sum('multiple'),
    switched: sum('switched'), changedOffer: sum('changedOffer'),
  };
}

function overlap(key) {
  const shared = rows.filter(r => r.individual[key].length && r.pooled[key].length);
  return {
    both: shared.length,
    sameMembers: shared.filter(r => r.individual[key].some(set => r.pooled[key].includes(set))).length,
    onlyIndividual: rows.filter(r => r.individual[key].length && !r.pooled[key].length).length,
    onlyPooled: rows.filter(r => !r.individual[key].length && r.pooled[key].length).length,
    neither: rows.filter(r => !r.individual[key].length && !r.pooled[key].length).length,
  };
}

const results = { warmup, period, horizon, individual: totals('individual'), pooled: totals('pooled'),
  pairOverlap: overlap('pairs'), groupOverlap: overlap('groups') };
const directory = new URL('../../docs/sim/living-world/w8/review/', import.meta.url);
await mkdir(directory, { recursive: true });
await writeFile(new URL('trust.json', directory), JSON.stringify({
  results, format: 'AB=gifts/chances from A to B per completed period. Absent edge means no opportunity. Counts outside evidence cover all 3000 steps.', rows,
}, null, 2) + '\n');
console.log(results);
