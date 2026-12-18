import { NAMES } from '../w6/world.mjs';

export const ids = Object.keys(NAMES);
export const warmup = 600;
export const period = 1200;
export const horizon = warmup + 2 * period;

// One success and two misses as the same prior for every ordered pair.
export function trust(person, otherId, directOnly = person.directOnly) {
  const record = person.support[otherId];
  const seen = directOnly ? null : person.witnessed?.[otherId];
  return (1 + (record?.meals ?? 0) + 0.5 * (seen?.meals ?? 0)) /
    (3 + (record?.chances ?? 0) + 0.5 * (seen?.chances ?? 0));
}

function initialize(w) {
  w.social = { individual: true, windows: [], multiple: 0, switched: 0, changedOffer: 0 };
  for (const p of Object.values(w.residents)) p.lastRequest = null;
}

function approach(w, guest, neighbors, fallback, roll) {
  const candidates = neighbors.map(p => ({ id: p.id, trust: trust(guest, p.id) }));
  // Positive weights keep all nearby candidates reachable. Equal probabilities
  // use the exact original draw, including the unaided first encounter.
  let selected = fallback.id;
  if (w.social.individual && candidates.some(c => c.trust !== candidates[0].trust)) {
    const total = candidates.reduce((sum, c) => sum + c.trust, 0);
    let threshold = roll * total;
    for (const candidate of candidates) {
      threshold -= candidate.trust;
      if (threshold < 0) {
        selected = candidate.id;
        break;
      }
    }
  }
  return { selected, candidates, fallback: fallback.id };
}

function estimate(w, donor, guest, pooled) {
  return w.social.individual ? trust(donor, guest.id) : pooled;
}

function record(w) {
  const social = w.social;
  if (w.tick > warmup && (w.tick - warmup - 1) % period === 0) {
    social.windows.push({ start: w.tick, end: w.tick + period - 1, edges: {} });
    if (social.windows.length > 3) social.windows.shift();
  }
  for (const d of w.decisions) {
    w.residents[d.to].lastRequest = d;
    if (d.approach.candidates.length > 1) social.multiple++;
    if (d.from !== d.approach.fallback) social.switched++;
    if (d.offered !== d.pooledOffer) social.changedOffer++;
    if (w.tick <= warmup || d.blocked) continue;
    const edges = social.windows.at(-1).edges;
    const edge = edges[d.from + d.to] ??= { chances: 0, gifts: 0 };
    edge.chances++;
    if (d.shared) edge.gifts++;
  }
}

export const policy = { version: 2, initialize, approach, estimate, record };

export function strongerInside(edges, group) {
  let inner = 0, outer = 0, insideGifts = 0, outsideGifts = 0;
  for (const [edge, counts] of Object.entries(edges)) {
    if (!group.includes(edge[0])) continue;
    if (group.includes(edge[1])) {
      inner += counts.chances;
      insideGifts += counts.gifts;
    } else {
      outer += counts.chances;
      outsideGifts += counts.gifts;
    }
  }
  return outer > 0 && inner > 0 && insideGifts * outer > outsideGifts * inner;
}

// Read-only observations, never inputs to a resident's decision.
export function ties(w) {
  const windows = w.social.windows.filter(win => win.end <= w.tick).slice(-2);
  const pairs = [], groups = [];
  if (windows.length === 2) {
    for (const a of ids) {
      for (const b of ids) {
        if (a < b && windows.every(({ edges }) => edges[a+b]?.gifts && edges[b+a]?.gifts))
          pairs.push(a+b);
      }
    }
    for (const outside of ids) {
      const group = ids.filter(id => id !== outside);
      const internal = pairs.filter(pair => !pair.includes(outside));
      if (internal.length === 3 && windows.every(win => strongerInside(win.edges, group))) {
        groups.push(group.join(''));
      }
    }
  }
  return { windows, pairs, groups };
}
