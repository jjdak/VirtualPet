import { decide } from '../w6/world.mjs';
import { outlook } from '../w7/survival.mjs';
import { next } from '../w7/timeline.mjs';
import { ids, trust } from '../w8/relations.mjs';
import { policy as gathering, prepareGatherings } from '../w14/gathering.mjs';

function initialize(w) {
  gathering.initialize(w);
  w.goals = { mode:'personal', rounds:[], totals:{
    invited:0, replies:0, counter:0, present:0, considered:0,
    aligned:0, changed:0, split:0, adopted:0, shared:0, pivotal:0,
    personal:0, peer:0, allFed:0, guestChanged:0,
  }};
}

function open(w,m,host) {
  const mode = w.goals.mode;
  if (mode === 'legacy') return;
  // Proposing a site does not consume a hint, start a trip, or reveal scores.
  const proposal = decide(w,host).place;
  m.talk = { host:host.id, start:w.tick, mode, proposal, replies:[] };
  w.goals.rounds.push(m.talk);
  if (w.goals.rounds.length > 24) w.goals.rounds.shift();
}

function reply(w,m,p) {
  const r = m.talk;
  if (!r) return;
  const place = decide(w,p).place;
  const adjustment = place === r.proposal ? 0.12 : -0.06;
  const response = {tick:w.tick,id:p.id,place,adjustment};
  r.replies.push(response);
  return response;
}

export function possible(w) {
  return Object.values(w.rally.active).flatMap(m => {
    const r = m.talk;
    if (!r || r.mode === 'announce') return [];
    return r.replies.filter(e=>e.yes && e.place!==r.proposal && m.guests.some(g=>g.id===e.id));
  });
}

export function findRound(w,source) {
  return w.goals.rounds.findLast(r=>r.host===source.host && r.start===source.start);
}

export function anchor(pair) {
  if (pair.action?.kind!=='quiet') return null;
  const p = pair.before.residents[pair.action.target];
  return pair.before.rally.active[p.rally].talk;
}

export function finishPair(pair,move=()=>next(pair)) {
  const source = anchor(pair);
  for (let i=0;i<=48;i++) {
    const rounds = [pair.actual,pair.other].map(w=>findRound(w,source));
    if (rounds.every(r=>r?.arrived)) return rounds;
    move();
  }
  throw Error('超出本场集合与抵达的时限');
}

const modes = ['mean','announce','legacy'];
function validComparison({kind,target}) {
  return kind === 'quiet' ? ids.includes(target) : modes.includes(kind) && target === null;
}

function compare(w,action,apply=false) {
  if (!validComparison(action)) return false;
  if (action.kind === 'quiet') {
    const reply = possible(w).find(e=>e.id===action.target);
    if (!reply) return false;
    if (apply) reply.quiet = true;
  } else if (apply) w.goals.mode = action.kind;
  return true;
}

// All re-evaluations use the same tick, eligibility, exploration draw and
// memory. Each counterproposal contributes independently, with no vote quota.
function resolve(w,host,voices) {
  const weights = {};
  for (const v of voices) weights[v.place] = (weights[v.place] ?? 0) + 0.12 + 0.48*v.weight;
  return decide(w,host,null,weights);
}

function choose(w,m,host,reason,routes) {
  const r = m.talk;
  if (!r) return;
  const others = ids.filter(id=>id!==host.id);
  const belief = id=>routes ? routes.estimate(w,host,id) : w.social.individual ? trust(host,id) : outlook(host);
  const mean = others.reduce((sum,id)=>sum+belief(id),0)/others.length;
  const present = reason === 'hungry' ? [] : m.guests.filter(g=>g.arrived!==null).map(g=>g.id);
  const solo = decide(w,host);
  const voices = [];
  for (const e of r.replies) {
    e.present = present.includes(e.id);
    if (!e.present) continue;
    e.solo = decide(w,w.residents[e.id]).place;
    if (e.quiet || r.mode==='announce' || e.place===r.proposal) continue;
    e.weight = r.mode === 'mean' || m.mode === 'neutral' ? mean : belief(e.id);
    voices.push(e);
  }
  const plan = voices.length ? resolve(w,host,voices) : solo;
  Object.assign(r,{tick:w.tick, solo:solo.place, final:plan.place, mean, reason,
    changed:plan.place!==solo.place, arrived:null});
  for (const v of voices) {
    const substitute = weight => resolve(w,host,voices.map(e=>e===v ? {...e,weight} : e)).place;
    v.without = resolve(w,host,voices.filter(e=>e!==v)).place;
    v.average = substitute(mean);
    routes?.assess(w,host,v.id,v.place,plan.place,v.without,v.weight,substitute,
      'counter',voices.filter(e=>e.place===v.place).length===1,r.mode==='personal' && m.mode!=='neutral');
    v.alternatives = {};
    if (w.social.individual && r.mode==='personal' && m.mode!=='neutral') {
      for (const id of others) {
        if (id===v.id || !(host.support[id]?.chances || (!host.directOnly && host.witnessed[id]?.chances))) continue;
        v.alternatives[id] = {weight:belief(id), place:substitute(belief(id))};
      }
    }
  }
  return plan;
}

function depart(w,m,entries) {
  const r = m.talk;
  if (!r) return;
  const t = w.goals.totals;
  r.members = entries.map(e=>e.person.id).sort().join('');
  for (const e of r.replies) {
    t.invited++;
    if (!e.yes) continue;
    t.replies++;
    if (e.place!==r.proposal) t.counter++;
    if (!e.present) continue;
    t.present++;
    e.final = w.residents[e.id].target ?? r.final;
    if (e.solo!==e.final) t.guestChanged++;
    if (e.weight!==undefined) t.considered++;
  }
  // A fresh independent plan may already differ from the announcement.
  // Do not attribute such drift to any one guest.
  r.backers = r.replies.filter(e=>e.weight!==undefined && e.place===r.final &&
    r.solo===r.proposal && r.changed);
  if (r.changed) t.changed++;
  if (r.changed && !r.replies.some(e=>e.weight!==undefined && e.place===r.final && r.members.includes(e.id))) t.split++;
  if (r.backers.length) t.adopted++;
}

export function evidence(r) {
  const together = r.backers.filter(e=>r.members.includes(e.id));
  const pivotal = together.filter(e=>e.without!==r.final);
  const personal = pivotal.filter(e=>e.average!==r.final);
  const peer = personal.filter(e=>Object.values(e.alternatives).some(a=>a.place!==r.final));
  return {together,pivotal,personal,peer};
}

function record(w,treatment) {
  gathering.record(w,treatment);
  const {rounds,totals:t} = w.goals;
  // The W14 travel log covers parties only. Follow a solo host to the
  // same trip's harvest as well, without counting it as shared travel.
  for (const id of ids) {
    const trip = w.residents[id].trips.at(-1);
    if (trip?.arrived!==w.tick) continue;
    const r = rounds.findLast(r=>r.host===id && r.tick===trip.departure && r.members===id);
    if (!r) continue;
    r.arrived = w.tick;
    r.empty = trip.reward===0 ? id : '';
  }
  for (let i=w.rally.events.length-1;i>=0;i--) {
    const e = w.rally.events[i];
    if (e.tick!==w.tick) break;
    if (e.type!=='arrive') continue;
    const r = rounds.findLast(r=>r.host===e.host && r.start===e.start);
    if (!r) continue;
    r.arrived = w.tick;
    r.empty = e.empty;
    if (r.solo===r.final && r.replies.every(v=>!r.members.includes(v.id) || v.solo===r.final)) t.aligned++;
    const proof = evidence(r);
    if (!proof.together.length) continue;
    t.shared++;
    if (!r.empty) t.allFed++;
    for (const key of ['pivotal','personal','peer']) if (proof[key].length) t[key]++;
  }
}

const talk = {open,reply,choose,depart};
export function prepareGoals(w,routes,atDoor) {
  prepareGatherings(w,{...talk,guest:routes.guest,atDoor,
    choose:(world,m,host,reason)=>choose(world,m,host,reason,routes)});
}
export const policy = { ...gathering, version:9, initialize, validComparison, compare,
  prepareTrips:w=>prepareGatherings(w,talk), record };
