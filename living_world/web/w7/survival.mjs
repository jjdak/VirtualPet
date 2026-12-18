import { createWorld, draw, NAMES, PLACES, step, suggest } from '../w6/world.mjs';

export const CAPACITY = 3;
const ids = Object.keys(NAMES);
const MEAL = 34;
const HUNGRY = 60;
const near = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) <= 1;

export function birth(seed) {
  const w = createWorld(seed);
  w.food = { initial: 0, grown: 0, eaten: 0, donated: 0 };
  w.encounters = [];
  w.decisions = [];
  for (const site of Object.values(w.places)) {
    site.stock = 2 + Math.floor(draw(seed, 'stock', site.id) * 3);
    site.available = true;
    w.food.initial += site.stock;
  }
  for (const p of Object.values(w.residents)) {
    p.hunger = 18 + Math.floor(44 * draw(seed, 'hunger', p.id));
    p.pack = Math.floor(2 * draw(seed, 'pack', p.id));
    w.food.initial += p.pack;
    p.care = 0.2 + 0.5 * draw(seed, 'care', p.id);
    p.support = {};
    p.given = 0;
    p.chances = 0;
    p.received = 0;
    p.to = {};
    p.lastMeal = null;
    p.lastHelp = null;
    p.lastChoice = null;
    p.lastAttempt = -10;
    p.hungrySteps = 0;
  }
  return w;
}

function eat(w, p) {
  p.hunger = Math.max(0, p.hunger - MEAL);
  p.lastMeal = w.tick;
  w.food.eaten++;
}

function prepare(w) {
  for (const s of Object.values(w.places)) {
    // The same weather and growth windows apply to both timelines.
    if (s.available && (w.tick + s.y + s.x) % 14 === 0 && s.stock < 5) {
      s.stock++;
      w.food.grown++;
    }
    s.available = s.stock > 0;
  }
  for (const p of Object.values(w.residents)) {
    p.hunger = Math.min(100, p.hunger + 2);
    if (p.hunger >= HUNGRY && p.pack > 0) {
      p.pack--;
      eat(w, p);
    }
    if (p.hunger >= HUNGRY) p.hungrySteps++;
    if (p.phase !== 'rest') continue;
    if (p.pack >= 2 && p.hunger < 44) p.readyAt = Math.max(p.readyAt, w.tick + 1);
    if (p.hunger >= HUNGRY) p.readyAt = Math.min(p.readyAt, w.tick);
  }
}

function harvest(w, p, place) {
  const site = w.places[place];
  const meal = p.hunger >= 32 || p.pack === CAPACITY;
  const count = Math.min(site.stock, 2, CAPACITY - p.pack + Number(meal));
  site.stock -= count;
  site.available = site.stock > 0;
  p.pack += count;
  if (meal) {
    p.pack--;
    eat(w, p);
  }
}

const rules = {
  prepare, harvest,
  order(w, people) {
    // Resolve arrivals at the last portion without a permanent first resident.
    const priority = p => draw(w.seed, 'arrival', w.tick, p.id);
    return people.sort((a, b) => priority(a) - priority(b));
  },
};

export function outlook(p) {
  const history = Object.values(p.support);
  const helped = history.reduce((sum, record) => sum + record.meals, 0);
  const chances = history.reduce((sum, record) => sum + record.chances, 0);
  return (1 + helped) / (3 + chances);
}

function rememberContact(p, id, shared) {
  const record = p.support[id] ??= { chances: 0, meals: 0 };
  record.chances++;
  if (shared) record.meals++;
}

// Real encounters draw by identity. Matched requests pass the same draw
// for each guest after holding eligibility and physical conditions fixed.
export function consider(w, donor, guest, support, roll = draw(w.seed, 'choice', donor.id, guest.id, w.tick)) {
  const urgency = (guest.hunger - HUNGRY) / (100 - HUNGRY);
  const risk = (donor.pack === 1 ? 0.85 : 0.36) + donor.hunger / 120 - 0.65 * support;
  const value = donor.care + 0.48 * urgency;
  const uncertainty = (roll - 0.5) * 0.36;
  return {
    tick: w.tick, from: donor.id, to: guest.id, pack: donor.pack,
    hunger: donor.hunger, need: guest.hunger, support, risk, value, uncertainty,
    offered: value + uncertainty > risk,
  };
}

function meet(w, intervention, policy) {
  const people = Object.values(w.residents);
  const visitors = people.filter(p => p.pack === 0 && p.hunger >= HUNGRY);
  const available = people.filter(p => p.pack > 0 && p.hunger < HUNGRY && w.tick - p.lastAttempt >= 4);
  const priority = p => p.hunger + draw(w.seed, 'encounter', p.id, w.tick);
  visitors.sort((a, b) => priority(b) - priority(a));
  for (const guest of visitors) {
    const neighbors = available.filter(p => near(p, guest));
    if (!neighbors.length) continue;
    const roll = draw(w.seed, 'neighbor', guest.id, w.tick);
    const fallback = neighbors[Math.floor(roll * neighbors.length)];
    const approach = policy?.approach(w, guest, neighbors, fallback, roll);
    const donor = approach ? w.residents[approach.selected] : fallback;
    available.splice(available.indexOf(donor), 1);
    const pooled = outlook(donor);
    const forecast = policy?.forecast?.(w, donor, guest);
    const support = policy ? policy.estimate(w, donor, guest, pooled) : pooled;
    const choice = consider(w, donor, guest, support);
    if (forecast) choice.forecast = forecast;
    if (policy) {
      choice.approach = approach;
      choice.pooled = pooled;
      choice.pooledOffer = consider(w, donor, guest, pooled).offered;
    }
    const treatment = intervention?.to === guest.id ? intervention.mode : null;
    choice.blocked = choice.offered && treatment === 'skip';
    choice.shared = choice.offered && !choice.blocked;
    donor.lastAttempt = w.tick;
    donor.chances++;
    donor.lastChoice = choice;
    w.decisions.push(choice);
    w.encounters.push(choice);
    if (w.encounters.length > 48) w.encounters.shift();
    if (choice.blocked) continue;
    if (!(choice.shared && treatment === 'forget')) rememberContact(guest, donor.id, choice.shared);
    if (!choice.shared) continue;
    donor.pack--;
    donor.given++;
    donor.to[guest.id] = (donor.to[guest.id] ?? 0) + 1;
    guest.received++;
    guest.lastHelp = choice;
    eat(w, guest);
  }
}

export function advance(w, intervention, policy) {
  w.decisions = [];
  if (!step(w, rules, policy)) return false;
  meet(w, intervention, policy);
  policy?.record(w, intervention);
  return true;
}

export function intervene(w, action) {
  if (w.input || !action || w.tick !== action.tick) return false;
  if (action.kind === 'extend' && w.rally && Object.hasOwn(w.rally.active, action.target)) {
    w.rally.active[action.target].end += 3;
  } else if (action.kind === 'hint' && Object.hasOwn(PLACES, action.target)) {
    if (!suggest(w, action.target)) return false;
  } else if (action.kind === 'food' && Object.hasOwn(NAMES, action.target)) {
    const p = w.residents[action.target];
    if (p.pack >= CAPACITY) return false;
    w.food.donated++;
    if (p.hunger >= HUNGRY) eat(w, p);
    else p.pack++;
  } else return false;
  w.input = { ...action };
  return true;
}
