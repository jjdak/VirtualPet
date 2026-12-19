import { draw, decide, depart, moveToward } from '../w6/world.mjs';
import { outlook } from '../w7/survival.mjs';
import { ids, trust, warmup, period } from '../w8/relations.mjs';
import { prepareTrips, travelTogether } from '../w9/outings.mjs';
import { chooseHost } from '../w10/learning.mjs';
import { policy as witness, visible } from '../w13/reputation.mjs';

const at = (a,b) => a.x === b.x && a.y === b.y;
const hungry = p => p.pack === 0 && p.hunger >= 68;
const free = p => p.phase === 'rest' && !p.visit && !p.rally && !hungry(p);
const people = w => Object.values(w.residents);
const peers = p => ids.filter(id => id !== p.id);

function initialize(w) {
  witness.initialize(w);
  w.rally = {
    mode:'personal', active:{}, events:[], windows:[], current:{},
    totals:{ open:0, invite:0, yes:0, no:0, met:0, wait:0, timeout:0, hungry:0,
      separate:0, full:0, alone:0, depart:0, arrive:0, trio:0, gained:0, lost:0 },
  };
  for (const p of people(w)) p.rally = null;
}

function log(w, m, type, details = {}) {
  const {events,totals} = w.rally;
  totals[type]++;
  events.push({tick:w.tick, start:m.start, host:m.host, type, ...details});
  if (events.length > 60) events.shift();
}

function score(w,p,id,mode) {
  if (!w.social.individual) return outlook(p);
  if (mode === 'neutral') return peers(p).reduce((sum,key) => sum + trust(p,key),0) / (ids.length-1);
  return trust(p,id);
}

function candidates(w, host, asked) {
  return people(w).filter(p => p !== host && free(p) && !asked.includes(p.id) &&
    host.familiar[p.id] >= 3 && visible(w.map,host,p));
}

// Choose locally among familiar residents. Never read the reputation board.
// A round keeps its original rules even if the player changes future rounds.
function invite(w,m,talk) {
  const host = w.residents[m.host];
  const pool = candidates(w,host,m.asked);
  while (pool.length && m.guests.length < 2) {
    const weights = pool.map(p => Math.sqrt(host.familiar[p.id]) * score(w,host,p.id,m.mode));
    let roll = draw(w.seed,'call',host.id,w.tick,m.asked.length) * weights.reduce((a,b)=>a+b,0);
    const index = weights.findIndex(weight => (roll -= weight) < 0);
    const [p] = pool.splice(index,1);
    m.asked.push(p.id);
    const support = score(w,p,host.id,m.mode);
    const mean = score(w,p,host.id,'neutral');
    const sample = draw(w.seed,'reply',w.tick,host.id,p.id);
    const reply = talk?.reply(w,m,p);
    const accept = belief => sample < 0.36 + p.care*0.5 + belief*0.85 - p.hunger/300 + (reply?.adjustment ?? 0);
    const yes = accept(support);
    if (reply) reply.yes = yes;
    const changed = yes !== accept(mean);
    if (changed) w.rally.totals[yes ? 'gained' : 'lost']++;
    log(w,m,'invite',{id:p.id, support, mean, sample, yes, changed});
    log(w,m,yes ? 'yes' : 'no',{id:p.id, changed});
    if (!yes) continue;
    p.rally = host.id;
    p.nextMove = w.tick + p.traits.speed;
    m.guests.push({id:p.id, arrived:null, patience:2 + Math.round(5*p.care + 5*support)});
  }
}

function open(w,host,talk) {
  if (!free(host) || host.readyAt > w.tick || !candidates(w,host,[]).length) return;
  if (draw(w.seed,'gather',w.tick,host.id) >= 0.33 + host.care*0.55) return;
  const m = {host:host.id, start:w.tick, end:w.tick+4+Math.round(6*host.care),
    mode:w.rally.mode, guests:[], asked:[]};
  host.rally = host.id;
  w.rally.active[host.id] = m;
  log(w,m,'open',{end:m.end});
  talk?.open(w,m,host);
  invite(w,m,talk);
}

// Release an individual exactly once, from their physical tile.
function leave(w,m,p,reason,decision) {
  p.rally = null;
  log(w,m,reason,{id:p.id});
  depart(w,p,decision);
}

function finish(w,m,reason,talk) {
  const host = w.residents[m.host];
  host.rally = null;
  delete w.rally.active[host.id];
  const plan = talk?.choose(w,m,host,reason) ?? decide(w,host);
  const entries = [{person:host, decision:plan}];
  if (reason) log(w,m,reason,{id:host.id});
  for (const g of m.guests) {
    const p = w.residents[g.id];
    if (g.arrived === null || reason === 'hungry') {
      leave(w,m,p,'separate');
      continue;
    }
    const weight = 0.12 + 0.48 * score(w,p,host.id,m.mode);
    const decision = talk?.guest?.(w,p,host,plan,'gather',m.mode) ??
      decide(w,p,{place:plan.place, host:host.id, weight});
    if (decision.place !== plan.place) {
      leave(w,m,p,'separate',decision);
      continue;
    }
    p.rally = null;
    entries.push({person:p,decision});
  }
  talk?.depart(w,m,entries);
  if (entries.length === 1) return leave(w,m,host,'alone',plan);
  travelTogether(w,host,entries,m.start);
  log(w,m,'depart',{members:host.party.members,place:plan.place});
}

function progress(w,m,talk) {
  const host = w.residents[m.host];
  if (hungry(host)) return finish(w,m,'hungry',talk);
  m.guests = m.guests.filter(g => {
    const p = w.residents[g.id];
    if (hungry(p) || (g.arrived !== null && w.tick-g.arrived >= g.patience)) {
      leave(w,m,p,hungry(p) ? 'hungry' : 'timeout');
      return false;
    }
    if (g.arrived === null && w.tick >= p.nextMove) {
      moveToward(p,host.id);
      p.nextMove = w.tick + p.traits.speed;
      if (at(p,host)) {
        g.arrived = w.tick;
        log(w,m,'met',{id:p.id});
      }
    }
    return true;
  });
  if (m.guests.length === 2 && m.guests.every(g => g.arrived !== null)) {
    log(w,m,'full');
    return finish(w,m,null,talk);
  }
  if (w.tick >= m.end) return finish(w,m,'timeout',talk);
  const guest = m.guests.length===1 && m.guests[0];
  if (guest && guest.arrived===w.tick && m.talk && talk?.atDoor) {
    const p = w.residents[guest.id];
    const decision = talk.atDoor(w,p,host,m.talk.proposal);
    if (decision) {
      m.guests.pop();
      leave(w,m,p,'separate',decision);
    }
  }
  invite(w,m,talk);
  if (w.tick === m.start+1) log(w,m,'wait');
}

function gather(w,talk) {
  if (w.rally.mode === 'off' && !Object.keys(w.rally.active).length) return;
  const priority = id => draw(w.seed,'gather-order',w.tick,id);
  const order = [...ids].sort((a,b)=>priority(a)-priority(b));
  for (const id of order) if (w.rally.active[id]) progress(w,w.rally.active[id],talk);
  if (w.rally.mode === 'off' || w.outings.mode === 'solo') return;
  for (const id of order) open(w,w.residents[id],talk);
}

function record(w,treatment) {
  witness.record(w,treatment);
  const r = w.rally;
  for (let i=w.outings.events.length-1;i>=0;i--) {
    const e = w.outings.events[i];
    if (e.tick !== w.tick) break;
    if (e.type !== 'arrive' || !e.rally) continue;
    log(w,{host:e.host,start:e.rally},'arrive',{members:e.members,place:e.place,empty:e.empty});
    if (e.members.length === 3) {
      r.totals.trio++;
      if (w.tick > warmup) r.current[e.members] = (r.current[e.members] ?? 0) + 1;
    }
  }
  if (w.tick > warmup && (w.tick-warmup)%period === 0) {
    r.windows.push({end:w.tick, counts:r.current, trios:Object.keys(r.current)});
    if (r.windows.length > 3) r.windows.shift();
    r.current = {};
  }
}

export function prepareGatherings(w,talk) {
  prepareTrips(w,chooseHost,world => gather(world,talk),talk?.guest);
}

export const policy = { ...witness, version:8, initialize,
  prepareTrips:w => prepareGatherings(w), record };
