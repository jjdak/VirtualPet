import { decide, depart, draw, moveToward } from '../w6/world.mjs';
import { outlook } from '../w7/survival.mjs';
import { ids, policy as trustPolicy, trust, ties, warmup } from '../w8/relations.mjs';

const samePlace = (a, b) => a.x === b.x && a.y === b.y;
const ready = (w, p) => p.phase === 'rest' && !p.visit && !p.rally && p.readyAt <= w.tick;
const urgent = p => p.pack === 0 && p.hunger >= 68;
const expectation = (w, p, id) => w.social.individual ? trust(p, id) : outlook(p);

function initialize(w) {
  trustPolicy.initialize(w);
  w.outings = {
    mode: 'familiar', events: [], visits: 0, met: 0, waits: 0, waitedSteps: 0,
    left: 0, declined: 0, joined: 0, trips: 0, completed: 0, empty: 0,
    multiple: 0, changedHost: 0,
  };
  for (const p of Object.values(w.residents)) {
    p.familiar = {};
    p.visit = null;
    p.party = null;
    p.lastVisit = null;
  }
}

function log(w, type, data) {
  const events = w.outings.events;
  events.push({ tick: w.tick, type, ...data });
  if (events.length > 40) events.shift();
}

function notice(w) {
  // Only time spent within one tile is observable. No access to a distant
  // resident's location or expected time of return when choosing a visit.
  for (const a of Object.values(w.residents)) {
    for (const b of Object.values(w.residents)) {
      if (a === b || Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 1) continue;
      a.familiar[b.id] = (a.familiar[b.id] ?? 0) + 1;
    }
  }
}

function startVisit(w, p, chooseHost) {
  if (urgent(p) || draw(w.seed, 'visit', p.id, w.tick) >= 0.32 + p.care * 0.45) return;
  const candidates = ids.filter(id => p.familiar[id] >= 3);
  if (!candidates.length) return;
  const roll = draw(w.seed, 'destination-home', p.id, w.tick);
  const fallback = candidates[Math.floor(roll * candidates.length)];
  let host = fallback;
  if (w.outings.mode === 'familiar') {
    const weights = candidates.map(id => Math.sqrt(p.familiar[id]) * expectation(w, p, id));
    let remainder = roll * weights.reduce((sum, value) => sum + value, 0);
    for (const [i, weight] of weights.entries()) {
      remainder -= weight;
      if (remainder < 0) {
        host = candidates[i];
        break;
      }
    }
  }
  if (chooseHost) host = chooseHost(w, p, candidates, roll, host);
  const visit = {
    host, start: w.tick, met: false, waited: 0, patience: 3 + Math.round(5 * p.care),
    nearby: p.familiar[host], trust: expectation(w, p, host), fallback,
  };
  p.visit = visit;
  p.lastVisit = visit;
  p.nextMove = w.tick + p.traits.speed;
  w.outings.visits++;
  if (candidates.length > 1) w.outings.multiple++;
  if (host !== fallback) w.outings.changedHost++;
  log(w, 'seek', { actor: p.id, host });
}

function leave(w, p, reason) {
  log(w, reason, { actor: p.id, host: p.visit.host });
  if (reason === 'decline') w.outings.declined++;
  else w.outings.left++;
  p.visit = null;
  depart(w, p);
}

function setOut(w, host, guests, guestChoice) {
  const plan = decide(w, host);
  const entries = [{ person: host, decision: plan }];
  for (const p of guests) {
    const accepts = draw(w.seed, 'welcome', w.tick, host.id, p.id) < 0.54 + 0.45 * expectation(w, host, p.id);
    if (!accepts) {
      leave(w, p, 'decline');
      continue;
    }
    const decision = guestChoice?.(w,p,host,plan,'visit') ?? decide(w, p, {
      place: plan.place, host: host.id, weight: 0.12 + 0.48 * expectation(w, p, host.id),
    });
    if (decision.place !== plan.place) {
      log(w, 'different', { actor: p.id, host: host.id, place: decision.place });
      w.outings.declined++;
      p.visit = null;
      depart(w, p, decision);
      continue;
    }
    entries.push({ person: p, decision });
  }
  if (entries.length === 1) {
    depart(w, host, plan);
    return;
  }
  travelTogether(w, host, entries);
}

export function travelTogether(w, host, entries, rally) {
  const members = entries.map(e => e.person.id).sort().join('');
  const pace = Math.max(...entries.map(e => e.person.traits.speed));
  const party = { members, pace, place: entries[0].decision.place, departure: w.tick, host: host.id };
  if (rally) party.rally = rally;
  for (const { person, decision } of entries) {
    person.visit = null;
    depart(w, person, decision);
    person.party = party;
    person.nextMove = w.tick + pace;
  }
  w.outings.joined += entries.length - 1;
  w.outings.trips++;
  log(w, 'depart', party);
}

export function prepareTrips(w, chooseHost, gather, guestChoice) {
  const people = Object.values(w.residents);
  // Resolve prior commitments before making new ones. Everyone at a door
  // on the same tick has a chance to join the same departure.
  const doors = new Map();
  for (const p of people) {
    const visit = p.visit;
    if (!visit) continue;
    if (urgent(p)) {
      leave(w, p, 'hungry');
      continue;
    }
    const home = w.map.homes[visit.host];
    if (!samePlace(p, home) && w.tick >= p.nextMove) {
      moveToward(p, visit.host);
      p.nextMove = w.tick + p.traits.speed;
    }
    if (!samePlace(p, home)) continue;
    const host = w.residents[visit.host];
    const present = host.phase === 'rest' && !host.visit && samePlace(host, home);
    if (present && !visit.met) {
      visit.met = true;
      w.outings.met++;
      log(w, 'meet', { actor: p.id, host: host.id });
    }
    if (present && ready(w, host)) {
      if (!doors.has(host)) doors.set(host, []);
      doors.get(host).push(p);
    } else if (visit.waited >= visit.patience) {
      leave(w, p, 'timeout');
    } else {
      if (visit.waited === 0) {
        w.outings.waits++;
        log(w, 'wait', { actor: p.id, host: host.id });
      }
      visit.waited++;
      w.outings.waitedSteps++;
    }
  }
  for (const [host, guests] of doors) setOut(w, host, guests, guestChoice);
  gather?.(w);
  if (w.outings.mode !== 'solo') {
    for (const p of people) if (ready(w, p)) startVisit(w, p, chooseHost);
  }
}

function complete(w, party) {
  const members = [...party.members].map(id => w.residents[id]);
  const arrived = members.every(p => p.trips.at(-1).arrived === w.tick && p.target === party.place);
  if (!arrived) throw Error('同行者抵达时刻或地点不一致');
  const empty = members.filter(p => p.trips.at(-1).reward === 0).map(p => p.id).join('');
  w.outings.completed++;
  w.outings.empty += empty.length;
  log(w, 'arrive', { ...party, empty });
  for (const p of members) p.party = null;
  if (w.tick <= warmup) return;
  const window = w.social.windows.at(-1);
  // Count arrivals, not invitations, and never infer a trio from three
  // unrelated pair trips. Keep pair counts even in a larger party.
  for (const group of combinations(party.members)) {
    window.journeys[group] = (window.journeys[group] ?? 0) + 1;
  }
}

function combinations(members) {
  const result = [];
  for (let i = 0; i < members.length; i++) {
    for (let j = i + 1; j < members.length; j++) {
      result.push(members[i] + members[j]);
      for (let k = j + 1; k < members.length; k++) result.push(members[i] + members[j] + members[k]);
    }
  }
  return result;
}

function record(w) {
  trustPolicy.record(w);
  notice(w);
  if (w.tick > warmup) w.social.windows.at(-1).journeys ??= {};
  for (const p of Object.values(w.residents)) {
    if (p.party && p.phase === 'homebound') complete(w, p.party);
  }
}

export function companions(w) {
  const result = ties(w);
  const journeys = [], trios = [];
  if (result.windows.length === 2) {
    for (const group of combinations(ids.join(''))) {
      const pair = group.length === 2;
      if (result.windows.every(win => win.journeys[group] >= (pair ? 2 : 1))) {
        (pair ? journeys : trios).push(group);
      }
    }
  }
  return { ...result, journeys, trios };
}

export const policy = { ...trustPolicy, version: 3, initialize, prepareTrips, record };
