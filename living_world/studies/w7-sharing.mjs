import { writeFile } from 'node:fs/promises';
import { birth, advance } from '../web/w7/survival.mjs';

const follow = 300;
const modes = ['natural', 'skip', 'forget'];

function observe(seed) {
  const w = birth(seed);
  while (w.tick < 600) {
    advance(w);
    const gift = w.decisions.find(d => d.to === 'B' && d.shared);
    if (!gift) continue;
    const row = { seed, tick: w.tick, helper: gift.from };
    for (const mode of modes) {
      const branch = birth(seed);
      while (branch.tick < w.tick - 1) advance(branch);
      advance(branch, { to: 'B', mode });
      const result = { chances: 0, helpedOriginal: 0, helpedOthers: 0 };
      for (let i = 0; i < follow; i++) {
        advance(branch);
        for (const d of branch.decisions) {
          if (d.from !== 'B') continue;
          result.chances++;
          if (d.shared) result[d.to === gift.from ? 'helpedOriginal' : 'helpedOthers']++;
        }
      }
      row[mode] = result;
    }
    return row;
  }
  return { seed, tick: null };
}

const records = Array.from({ length: 100 }, (_, i) => observe(7001 + i));
const matched = records.filter(r => r.tick !== null);
const given = r => r.helpedOriginal + r.helpedOthers;
const summary = {};
for (const mode of modes) {
  const rows = matched.map(r => r[mode]);
  const total = key => rows.reduce((n, r) => n + r[key], 0);
  const deltas = matched.map(r => given(r.natural) - given(r[mode]));
  summary[mode] = {
    noChance: rows.filter(r => !r.chances).length,
    anySharing: rows.filter(r => given(r) > 0).length,
    chances: total('chances'), original: total('helpedOriginal'), others: total('helpedOthers'),
    naturalGaveMore: deltas.filter(n => n > 0).length,
    equal: deltas.filter(n => n === 0).length,
    naturalGaveLess: deltas.filter(n => n < 0).length,
  };
}
const report = { search: 600, follow, matched: matched.length, summary, records };
await writeFile(new URL('../../docs/sim/living-world/w7/review/sharing.json', import.meta.url),
  JSON.stringify(report, null, 2) + '\n');
console.log({ matched: matched.length, summary });
