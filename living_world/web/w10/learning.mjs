import { outlook } from '../w7/survival.mjs';
import { ids, trust, warmup, period, strongerInside } from '../w8/relations.mjs';
import { policy as outings, prepareTrips } from '../w9/outings.mjs';

function initialize(w) {
  outings.initialize(w);
  w.learning = { mode: 'full', switches: 0, periods: [] };
  for (const p of Object.values(w.residents)) {
    p.history = {};
    p.visitChoice = null;
  }
}

function memory(p, id) {
  return p.history[id] ??= { waits: 0, steps: 0, delay: 0, trips: 0, empty: 0, harvest: 0 };
}

// Only use evidence available before departure. The original W9 choice
// comes from the same resident, world state and draw, even after a fork.
export function chooseHost(w, p, ids, roll, original) {
  const mode = w.learning.mode;
  const rows = ids.map(id => {
    const past = memory(p, id);
    const help = w.social.individual ? trust(p, id) : outlook(p);
    const base = Math.sqrt(p.familiar[id]) * help;
    const wait = mode === 'noWait' ? 0 : past.delay;
    const food = mode === 'noHarvest' ? 0 : past.harvest;
    const score = mode === 'baseline' ? base :
      (mode === 'noShare' ? Math.sqrt(p.familiar[id]) : base) * Math.exp(1.2 * food - 1.4 * wait);
    return { id, ...past, help, meals: p.support[id]?.meals ?? 0, chances: p.support[id]?.chances ?? 0, base, score };
  });
  const total = rows.reduce((sum, row) => sum + row.score, 0);
  const baseTotal = rows.reduce((sum, row) => sum + row.base, 0);
  let left = roll * total;
  const host = rows.find(row => (left -= row.score) < 0)?.id ?? original;
  for (const row of rows) {
    row.score /= total;
    row.base /= baseTotal;
  }
  p.visitChoice = { tick: w.tick, original, host, rows, baseline: mode === 'baseline' };
  if (host !== original) w.learning.switches++;
  return host;
}

function learn(w) {
  for (const p of Object.values(w.residents)) {
    const v = p.lastVisit;
    if (p.visit || !v || v.settled) continue;
    v.settled = true;
    // A hungry resident who turned back en route never saw the door.
    if (!v.met && !v.waited) continue;
    const past = memory(p, v.host);
    past.waits++;
    past.steps += v.waited;
    past.delay += (v.waited / v.patience - past.delay) / 3;
  }
  for (let i = w.outings.events.length - 1; i >= 0; i--) {
    const e = w.outings.events[i];
    if (e.tick !== w.tick) break;
    if (e.type !== 'arrive') continue;
    for (const id of e.members) {
      const empty = e.empty.includes(id);
      for (const other of e.members) {
        if (other === id) continue;
        const past = memory(w.residents[id], other);
        past.trips++;
        if (empty) past.empty++;
        past.harvest += ((empty ? -1 : 1) - past.harvest) / 3;
      }
    }
  }
}

const pairs = ids.flatMap((a, i) => ids.slice(i + 1).map(b => a + b));
const triples = ids.map(id => ids.filter(i => i !== id).join(''));

function summarize(w) {
  const win = w.social.windows.at(-1);
  const { journeys, edges } = win;
  const travel = pairs.filter(key => journeys[key] >= 2);
  const mutual = pairs.filter(([a,b]) => edges[a+b]?.gifts && edges[b+a]?.gifts);
  const groups = triples.filter(group => strongerInside(edges, group) &&
    mutual.filter(([a,b]) => group.includes(a) && group.includes(b)).length === 3);
  return { end: win.end, travel, mutual, both: travel.filter(k => mutual.includes(k)),
    trios: triples.filter(key => journeys[key] > 0), groups };
}

export function lasting(periods, field, count = 3) {
  if (periods.length < count) return [];
  const recent = periods.slice(-count);
  return recent[0][field].filter(key => recent.every(p => p[field].includes(key)));
}

// Keep a missing opportunity distinct from deciding not to give.
export function followUp(w) {
  const periods = w.learning.periods;
  if (periods.length < 3) return [];
  const last = w.social.windows.find(win => win.end === periods[2].end);
  const edge = key => last.edges[key] ?? { chances: 0, gifts: 0 };
  return lasting(periods.slice(0, 2), 'both', 2).map(key => ({
    key, trips: last.journeys[key] ?? 0, forward: edge(key), reverse: edge(key[1] + key[0]),
  }));
}

function record(w) {
  outings.record(w);
  learn(w);
  if (w.tick > warmup && (w.tick - warmup) % period === 0) {
    w.learning.periods.push(summarize(w));
    if (w.learning.periods.length > 3) w.learning.periods.shift();
  }
}

export const policy = { ...outings, version: 4, initialize, prepareTrips: w => prepareTrips(w, chooseHost), record };
