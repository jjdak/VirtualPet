import { consider, outlook } from '../w7/survival.mjs';
import { ids, warmup, period } from '../w8/relations.mjs';
import { policy as learning } from '../w10/learning.mjs';

export const conditions = {
  last: { pack: 1, need: 90 },
  spare: { pack: 2, need: 90 },
  lessUrgent: { pack: 1, need: 70 },
};
export const samples = 100;
export const gap = 10;

function initialize(w) {
  learning.initialize(w);
  w.help = { pooled: false, requests: {}, frames: [] };
}

function estimate(w, donor, guest, pooled) {
  return w.help.pooled ? pooled : learning.estimate(w, donor, guest, pooled);
}

// Each trial starts at the offer decision with one eligible neighbor and
// no competing request. No inventory, RNG state or memories are changed.
function count(w, donor, guest, support) {
  let yes = 0;
  for (let i = 0; i < samples; i++) {
    if (consider(w, donor, guest, support, (i + 0.5) / samples).offered) yes++;
  }
  return yes;
}

export function probe(w, id, condition = 'last') {
  const p = w.residents[id];
  const { pack, need } = conditions[condition];
  const donor = { id, care: p.care, hunger: 30, pack };
  const pooled = outlook(p);
  const neutral = count(w, donor, { hunger: need, pack: 0 }, pooled);
  const rows = ids.filter(other => other !== id).map(other => {
    const guest = { id: other, hunger: need, pack: 0 };
    const support = estimate(w, p, guest, pooled);
    const record = p.support[other];
    const request = w.help.requests[id + other];
    return {
      id: other, yes: count(w, donor, guest, support),
      asked: record?.chances ?? 0, received: record?.meals ?? 0,
      chances: request?.chances ?? 0, gifts: p.to[other] ?? 0, changed: request?.changed ?? 0,
    };
  });
  const [first, second, last] = [...rows].sort((a,b) => b.yes - a.yes);
  return { rows, neutral, leader: first.yes - second.yes >= gap ? first.id : null,
    spread: first.yes - last.yes };
}

export function stable(frames, id) {
  const key = frames[0]?.people[id].leader;
  return frames.length === 3 && key && frames.every(f => f.people[id].leader === key) ? key : null;
}

function record(w) {
  learning.record(w);
  for (const d of w.decisions) {
    if (d.blocked) continue;
    const edge = w.help.requests[d.from + d.to] ??= { chances: 0, changed: 0 };
    edge.chances++;
    if (d.offered !== d.pooledOffer) edge.changed++;
  }
  if (w.tick <= warmup || (w.tick - warmup) % period !== 0) return;
  const people = Object.fromEntries(ids.map(id => [id, probe(w, id)]));
  w.help.frames.push({ tick: w.tick, people });
  if (w.help.frames.length > 3) w.help.frames.shift();
}

export const policy = { ...learning, version: 5, initialize, estimate, record };
