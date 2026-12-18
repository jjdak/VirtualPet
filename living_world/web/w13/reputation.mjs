import { consider } from '../w7/survival.mjs';
import { fork, next } from '../w7/timeline.mjs';
import { ids, period, warmup, trust } from '../w8/relations.mjs';
import { policy as trace } from '../w12/trace.mjs';

function initialize(w) {
  trace.initialize(w);
  w.reputation = {
    frames: [], observed: 0, shared: 0, offers: 0, changed: 0, encouraged: 0,
    error: 0, directError: 0, informed: 0, lastChange: null,
  };
  for (const p of Object.values(w.residents)) {
    p.directOnly = false;
    p.witnessed = {};
    p.lastSeen = null;
  }
}

// At range two there is at most one straight intermediate tile. For a
// diagonal, require at least one open route around the shared corner.
export function visible(map, observer, target) {
  const dx = target.x - observer.x, dy = target.y - observer.y;
  const distance = Math.abs(dx) + Math.abs(dy);
  if (distance < 2) return true;
  if (distance > 2) return false;
  const wall = (x,y) => map.walls.some(([a,b]) => a === x && b === y);
  if (dx && dy) return !wall(observer.x,target.y) || !wall(target.x,observer.y);
  return !wall(observer.x + dx/2, observer.y + dy/2);
}

// The requester forecasts the donor, while the donor independently
// estimates the requester's past willingness to help in the other direction.
function forecast(w, donor, guest) {
  return { mixed: trust(guest, donor.id, false), direct: trust(guest, donor.id, true) };
}

function audit(w, d) {
  if (d.blocked) return;
  const stats = w.reputation;
  stats.offers++;
  stats.error += (d.forecast.mixed - Number(d.shared)) ** 2;
  stats.directError += (d.forecast.direct - Number(d.shared)) ** 2;
  const donor = w.residents[d.from];
  const seen = donor.witnessed[d.to];
  if (!seen || donor.directOnly || !w.social.individual || w.help.pooled) return;
  stats.informed++;
  const direct = trust(donor, d.to, true);
  const choice = consider(w, { id:d.from, care:donor.care, pack:d.pack, hunger:d.hunger },
    { id:d.to, hunger:d.need }, direct);
  if (choice.offered === d.offered) return;
  stats.changed++;
  if (d.shared) stats.encouraged++;
  stats.lastChange = {
    tick: w.tick, from:d.from, to:d.to, shared:d.shared, direct, mixed:d.support,
    hunger:d.hunger, need:d.need, pack:d.pack, source:seen.last,
    seen:seen.chances, gifts:seen.meals,
  };
}

export function observe(w, d, miss) {
  if (d.blocked) return;
  const donor = w.residents[d.from], guest = w.residents[d.to];
  for (const viewer of Object.values(w.residents)) {
    if (viewer.id === miss || viewer === donor || viewer === guest ||
        !visible(w.map,viewer,donor) || !visible(w.map,viewer,guest)) continue;
    const record = viewer.witnessed[d.from] ??= { chances: 0, meals: 0 };
    const before = trust(viewer,d.from);
    record.chances++;
    w.reputation.observed++;
    if (d.shared) {
      record.meals++;
      w.reputation.shared++;
    }
    viewer.lastSeen = record.last = {
      tick:w.tick, viewer:viewer.id, from:d.from, to:d.to, shared:d.shared,
      before, after:trust(viewer,d.from),
    };
  }
}

const peers = id => ids.filter(other => other !== id);
const ahead = (a,b) => a - b >= 0.05 - 1e-12;

// These identities are derived solely for reporting. Residents never read
// other judges' rankings, a public score, or the group labels.
export function rankings(w, direct = false) {
  const leaders = {}, scores = {}, evidence = {};
  for (const id of ids) {
    const p = w.residents[id];
    scores[id] = {};
    evidence[id] = {};
    const only = direct || p.directOnly;
    const list = peers(id);
    for (const target of list) {
      scores[id][target] = trust(p,target,only);
      evidence[id][target] = Boolean(p.support[target]?.chances || (!only && p.witnessed[target]?.chances));
    }
    list.sort((a,b) => scores[id][b] - scores[id][a]);
    const [a,b] = list;
    leaders[id] = w.social.individual && evidence[id][a] && ahead(scores[id][a],scores[id][b]) ? a : null;
  }
  const circles = [];
  for (const outside of ids) {
    const group = peers(outside);
    if (w.social.individual && group.every(id => peers(id).every(peer => evidence[id][peer] &&
        (peer === outside || ahead(scores[id][peer], scores[id][outside]))))) circles.push(group.join(''));
  }
  return { leaders, circles };
}

export function consensus(frames, field = 'active') {
  const result = { common: [], unanimous: [], mutual: [], circles: [] };
  if (frames.length !== 3) return result;
  const stable = {};
  for (const id of ids) {
    const target = frames[0][field].leaders[id];
    if (target && frames.every(f => f[field].leaders[id] === target)) stable[id] = target;
  }
  for (const id of ids) {
    const judges = peers(id).filter(key => stable[key] === id);
    if (judges.length >= 2) result.common.push({ target:id, judges:judges.join('') });
    if (judges.length === 3) result.unanimous.push(id);
    if (stable[id] && id < stable[id] && stable[stable[id]] === id) result.mutual.push(id + stable[id]);
  }
  result.circles = frames[0][field].circles.filter(c => frames.every(f => f[field].circles.includes(c)));
  return result;
}

// Capture opportunities while the just-completed social window is still
// available. A missing direction cannot yield a reciprocal exchange.
function activity(window, group) {
  const edges = Object.entries(window.edges).filter(([[a,b]]) => group.includes(a) && group.includes(b));
  return {
    group, asked:edges.length, helped:edges.filter(([,d]) => d.gifts > 0).length,
    trips:window.journeys[group] ?? 0,
  };
}

function record(w, intervention) {
  // All decisions precede observations, including simultaneous exchanges.
  for (const d of w.decisions) audit(w,d);
  for (const d of w.decisions) observe(w,d,intervention?.miss);
  trace.record(w);
  if (w.tick > warmup && (w.tick - warmup) % period === 0) {
    const frames = w.reputation.frames;
    const active = rankings(w);
    const encounters = active.circles.map(group => activity(w.social.windows.at(-1),group));
    frames.push({ tick:w.tick, active, direct:rankings(w,true), encounters });
    if (frames.length > 3) frames.shift();
  }
}

export function seekWitness(pair, id, limit = period) {
  if (pair.action || !ids.includes(id) || !pair.actual.reputation) return false;
  const preview = { ...pair, actual:structuredClone(pair.actual) };
  for (let i=0;i<limit;i++) {
    next(preview);
    if (preview.actual.residents[id].lastSeen?.tick === preview.actual.tick) {
      if (!fork(pair,'miss',id)) throw Error('无法重现旁观时刻');
      next(pair);
      return true;
    }
    next(pair);
  }
  return false;
}

function afterStep(pair) {
  trace.afterStep(pair);
  if (pair.action?.kind !== 'miss') return;
  const w = pair.actual;
  const viewer = w.residents[pair.action.target];
  const event = pair.witness ??= viewer.lastSeen;
  if (pair.effect || event.tick === w.tick) return;
  const d = w.decisions.find(d => d.from === viewer.id && d.to === event.from);
  if (!d) return;
  // Recalculate this decision without just that one observation.
  const seen = viewer.witnessed[event.from];
  const reduced = { chances:seen.chances - 1, meals:seen.meals - Number(event.shared) };
  const support = trust({ ...viewer, witnessed:{ [event.from]:reduced } },event.from);
  const donor = { id:d.from, hunger:d.hunger, pack:d.pack, care:viewer.care };
  const alternative = consider(w,donor,{ id:d.to, hunger:d.need },support);
  if (d.offered !== alternative.offered) {
    const other = pair.other.decisions.find(item => item.from === d.from && item.to === d.to);
    pair.effect = { tick:w.tick, shared:d.shared, mixed:d.support, without:support, other:other?.shared ?? null };
  }
}

export const policy = { ...trace, version:7, initialize, forecast, record, afterStep };
