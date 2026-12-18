import { start, next } from '../w7/timeline.mjs';
import { policy } from './trace.mjs';

// Exploratory replay. Change only B's estimate at the first return that
// required the remembered meal. Both worlds retain the original memory.
export function testReturn({seed, trace, before, rules = policy}) {
  const {helper, origin, firstFlip, others} = trace;
  const tick = origin + firstFlip.t;
  const original = start(seed, rules);
  if (before) original.actual = structuredClone(before);
  while (original.actual.tick < tick - 1) next(original);
  const modified = { ...original, actual: structuredClone(original.actual), policy: {
    ...rules,
    estimate(w, donor, guest, pooled) {
      return donor.id === 'B' && guest.id === helper ? firstFlip.without :
        rules.estimate(w, donor, guest, pooled);
    },
  } };
  next(original);
  next(modified);
  modified.policy = rules;
  const offer = p => p.actual.decisions.find(d => d.from === 'B' && d.to === helper);
  if (!offer(original)?.shared || offer(modified)?.shared !== false) throw Error('回赠未能重现');
  for (const key of ['hunger','need','pack','uncertainty']) {
    if (offer(original)[key] !== offer(modified)[key]) throw Error('回赠条件不一致');
  }
  const memory = p => JSON.stringify(p.actual.residents.B.support);
  if (memory(original) !== memory(modified)) throw Error('复查改写了受助记忆');
  const ids = Object.keys(others);
  const firstTime = Math.min(...Object.values(others).map(r => r.first?.t ?? Infinity));
  const giver = (p,id) => p.actual.decisions.find(d => d.shared && d.to === id)?.from ?? null;
  const totals = p => ids.map(id => p.actual.residents[id].received);
  const initial = totals(original);
  let first = null;
  while (original.actual.tick < origin + trace.elapsed) {
    next(original);
    next(modified);
    if (first) continue;
    for (const id of ids) {
      const gave = giver(original, id), kept = giver(modified, id);
      if (gave === kept) continue;
      const t = original.actual.tick - origin;
      const event = others[id].first;
      first = { t, id, gave, kept, match: t === firstTime && event?.t === t &&
        event.remembered === gave && event.omitted === kept };
      break;
    }
  }
  const after = p => totals(p).map((n,i) => n - initial[i]);
  return { seed, tick, ids, first, gave: after(original), kept: after(modified) };
}
