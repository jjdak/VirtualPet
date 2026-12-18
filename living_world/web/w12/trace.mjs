import { consider } from '../w7/survival.mjs';
import { ids, trust } from '../w8/relations.mjs';
import { policy as help, probe } from '../w11/help.mjs';

export const checkpoints = [0, 60, 300, 1200, 2400, 4200];
export const horizon = checkpoints.at(-1);

const returns = () => ({ chances: 0, firstChance: null, gifts: 0, firstGift: null });
const counts = () => ({ received: 0, fromLan: 0 });

function startTrace(pair) {
  const others = ids.filter(id => id !== 'B' && id !== pair.helper);
  return {
    origin: pair.actual.tick, helper: pair.helper, elapsed: 0,
    remembered: returns(), omitted: returns(), flips: 0, firstFlip: null,
    others: Object.fromEntries(others.map(id => [id, {
      remembered: counts(), omitted: counts(), first: null, direct: null,
    }])),
    samples: [], firstDifference: null, firstEqualAfterDifference: null,
    reappeared: null, lastDifference: null, differentSteps: 0,
  };
}

// Only subtract the first meal from B's support evidence. This is a
// local intervention, keeping even later interactions with the helper.
function withoutMeal(p, id) {
  const { chances, meals } = p.support[id];
  if (meals < 1) throw Error('缺少原始受助记忆');
  return { ...p, support: { ...p.support, [id]: { chances: chances - 1, meals: meals - 1 } } };
}

function score(w, id) {
  return probe(w, 'B').rows.find(r => r.id === id).yes;
}

function sample(pair, trace) {
  const { actual, other, helper } = pair;
  const a = actual.residents.B, b = other.residents.B;
  const signature = [a, b].map(p => {
    const s = p.support[helper];
    const seen = p.witnessed?.[helper];
    if (seen) return [s?.chances ?? 0, s?.meals ?? 0, seen.chances, seen.meals].join('/');
    return [s?.chances ?? 0, s?.meals ?? 0].join('/');
  }).join('|');
  // W13 can change the prediction through a witnessed event too.
  if (trace.signature !== signature) {
    const adjusted = { ...actual, residents: { ...actual.residents, B: withoutMeal(a, helper) } };
    trace.current = { remembered: score(actual, helper), omitted: score(other, helper),
      without: score(adjusted, helper) };
    trace.signature = signature;
  }
  const t = trace.elapsed;
  const { remembered, omitted } = trace.current;
  if (remembered !== omitted) {
    trace.firstDifference ??= t;
    if (trace.firstEqualAfterDifference !== null) trace.reappeared ??= t;
    trace.differentSteps++;
    trace.lastDifference = t;
  } else if (trace.firstDifference !== null) {
    trace.firstEqualAfterDifference ??= t;
  }
  if (checkpoints.includes(t)) trace.samples.push({ t, ...trace.current });
}

function recordReturn(w, trace, side) {
  const d = w.decisions.find(d => d.from === 'B' && d.to === trace.helper && !d.blocked);
  if (!d) return;
  const r = trace[side];
  r.chances++;
  r.firstChance ??= trace.elapsed;
  if (!d.shared) return;
  r.gifts++;
  r.firstGift ??= trace.elapsed;
  if (side !== 'remembered') return;
  // B cannot also be a requester in this step. Its own support record
  // is unchanged, but its pack and hunger must be read before the gift.
  const p = w.residents.B;
  const donor = { id: d.from, pack: d.pack, hunger: d.hunger, care: p.care };
  const guest = { id: d.to, hunger: d.need };
  const support = trust(withoutMeal(p, trace.helper), trace.helper);
  const alternative = consider(w, donor, guest, support);
  if (!alternative.offered) {
    trace.flips++;
    trace.firstFlip ??= { t: trace.elapsed, pack: d.pack, hunger: d.hunger, need: d.need,
      support: d.support, without: support };
  }
}

function source(w, id, counters) {
  const gift = w.decisions.find(d => d.shared && d.to === id);
  if (!gift) return null;
  counters.received++;
  if (gift.from === 'B') counters.fromLan++;
  return gift.from;
}

function afterStep(pair) {
  if (pair.action?.kind !== 'forget') return;
  const trace = pair.trace ??= startTrace(pair);
  const t = pair.actual.tick - trace.origin;
  if (t > horizon) return;
  trace.elapsed = t;
  sample(pair, trace);
  if (!t) return;
  recordReturn(pair.actual, trace, 'remembered');
  recordReturn(pair.other, trace, 'omitted');
  for (const [id, row] of Object.entries(trace.others)) {
    const remembered = source(pair.actual, id, row.remembered);
    const omitted = source(pair.other, id, row.omitted);
    if (remembered === omitted) continue;
    row.first ??= { t, remembered, omitted };
    if (remembered === 'B' || omitted === 'B') row.direct ??= { t, remembered, omitted };
  }
}

export const policy = { ...help, version: 6, afterStep };
