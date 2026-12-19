import { decide } from '../w6/world.mjs';
import { outlook } from '../w7/survival.mjs';
import { ids, trust } from '../w8/relations.mjs';
import { policy as goals, prepareGoals } from '../w15/goals.mjs';

function initialize(w) {
  goals.initialize(w);
  const edges = {};
  for (const from of ids) for (const to of ids) if (from!==to) {
    edges[from+to] = {tries:0, food:0, last:null, contact:null, help:null, decisions:0, followed:0};
  }
  w.advice = {mode:'separate',edges,pending:{},choices:[],results:[],contacts:[],lastSplit:null};
}

export const rate = e => (1+e.food)/(3+e.tries-(e.waived ?? 0));
const others = p => ids.filter(id=>id!==p.id);
const goodwill = (w,p,id)=>w.social.individual ? trust(p,id) : outlook(p);
function pooled(w,p) {
  const records = others(p).map(id=>w.advice.edges[p.id+id]);
  return rate({food:records.reduce((sum,e)=>sum+e.food,0),
    tries:records.reduce((sum,e)=>sum+e.tries-(e.waived ?? 0),0)});
}

export function estimate(w,p,id) {
  if (w.advice.mode==='kindness') return goodwill(w,p,id);
  if (w.advice.mode==='combined') return pooled(w,p);
  return rate(w.advice.edges[p.id+id]);
}

// Only the route decision changes. The social decision to visit, invite,
// share or wait still uses the original encounter evidence.
function guest(w,p,host,plan,role,mode) {
  const weight = mode==='neutral' ?
    others(p).reduce((sum,id)=>sum+estimate(w,p,id),0)/others(p).length : estimate(w,p,host.id);
  const choose = value=>decide(w,p,{place:plan.place,host:host.id,weight:0.12+0.48*value});
  const decision = choose(weight);
  assess(w,p,host.id,plan.place,decision.place,decide(w,p).place,weight,
    value=>choose(value).place,role,true,mode!=='neutral');
  return decision;
}

function assess(w,p,id,place,actual,without,weight,substitute,role,unique,individual) {
  const a = w.advice, key = p.id+id, e = a.edges[key];
  const personal = rate(e), help = goodwill(w,p,id), combined = pooled(w,p);
  const last = e.last;
  const afterMiss = Boolean(last && !last.food);
  const followed = unique && actual===place && without!==place;
  const restored = afterMiss ? substitute(last.before) : null;
  const changed = afterMiss && unique && individual && a.mode==='separate' &&
    actual!==place && restored===place;
  const contact = afterMiss && e.contact?.tick>last.tick ? e.contact : null;
  const social = Boolean(changed && contact && e.help);
  const leader = social && w.social.individual && p.support[id]?.meals>0 &&
    others(p).every(peer=>peer===id || help-trust(p,peer)>=0.05-1e-12);
  const choice = {tick:w.tick,key,role,place,actual,without,weight,personal,combined,help,
    unique,followed,afterMiss,restored,changed,social,leader,contact,gift:e.help,last};
  a.choices.push(choice);
  e.decisions++;
  if (social) a.lastSplit = choice;
  if (!followed) return;
  if (a.pending[p.id]) throw Error('同一趟行程有多条归因');
  e.followed++;
  a.pending[p.id] = {key,role,place,departure:w.tick,personal,combined,help};
}

const routes = {estimate,guest,assess};
function prepareTrips(w,atDoor) {
  const a = w.advice;
  a.choices = [];
  a.contacts = [];
  a.results = [];
  prepareGoals(w,routes,atDoor);
  const contact = (from,to,kind)=>{
    const e = a.edges[from+to];
    e.contact = {tick:w.tick,key:from+to,kind};
    a.contacts.push({...e.contact,last:e.last,gift:e.help});
  };
  for (const p of Object.values(w.residents))
    if (p.lastVisit?.start===w.tick) contact(p.id,p.lastVisit.host,'visit');
  for (let i=w.rally.events.length-1;i>=0;i--) {
    const event = w.rally.events[i];
    if (event.tick!==w.tick) break;
    if (event.type==='invite') contact(event.host,event.id,'invite');
  }
}

function record(w,treatment) {
  goals.record(w,treatment);
  const a = w.advice;
  for (const d of w.decisions) {
    if (d.shared && !(treatment?.mode==='forget' && treatment.to===d.to))
      a.edges[d.to+d.from].help = {tick:w.tick};
  }
  for (const [id,source] of Object.entries(a.pending)) {
    const trip = w.residents[id].trips.at(-1);
    if (trip.departure!==source.departure || trip.place!==source.place) throw Error('建议与行程不一致');
    if (trip.arrived!==w.tick) continue;
    const e = a.edges[source.key];
    const before = rate(e), previous = e.last;
    const food = trip.reward!==0;
    e.tries++;
    if (food) e.food++;
    e.last = {...source,tick:w.tick,food,before,after:rate(e)};
    a.results.push({...e.last,previous});
    delete a.pending[id];
  }
}

function validComparison(action) {
  const {kind,target} = action;
  if (kind==='omit') return typeof target==='string' && /^[A-D]{2}$/.test(target) && target[0]!==target[1];
  if (kind==='kindness' || kind==='combined') return target===null;
  return goals.validComparison(action);
}

// Both worlds actually went to the site. The other one keeps its food,
// social and location memories and skips only this speaker's route update.
function compare(w,action,apply=false) {
  if (!validComparison(action)) return false;
  const {kind,target} = action;
  if (kind==='omit') {
    const result = w.advice.results.find(e=>e.key===target && !e.food && e.tick===w.tick);
    if (!result || result.omitted) return false;
    if (apply) {
      const edge = w.advice.edges[target];
      edge.tries--;
      edge.last = result.previous;
      result.omitted = true;
    }
    return true;
  }
  if (kind==='kindness' || kind==='combined') {
    if (apply) w.advice.mode = kind;
    return true;
  }
  return goals.compare(w,action,apply);
}

// Keep only the current matched departure on the timeline. It is reconstructed
// from the recipe and never becomes part of either resident's observations.
function afterStep(pair) {
  goals.afterStep(pair);
  if (pair.action?.kind!=='omit' && pair.action?.kind!=='charge') return;
  const key = pair.action.target;
  const left = pair.actual.advice.choices.find(c=>c.key===key && c.unique);
  if (left) {
    const right = pair.other.advice.choices.find(c=>c.key===key && c.unique &&
      c.role===left.role && c.place===left.place);
    if (right && right.actual!==left.actual) pair.divergence = {left,right};
    else delete pair.divergence;
  }
  const d = pair.divergence;
  if (!d) return;
  if (d.actual && d.other) {
    delete pair.divergence;
    return;
  }
  for (const side of ['actual','other']) {
    const trip = pair[side].residents[key[0]].trips.at(-1);
    if (trip.departure===d.left.tick && trip.arrived===pair.actual.tick)
      d[side] = {tick:trip.arrived,place:trip.place,food:trip.reward!==0};
  }
}

export const policy = {...goals,version:10,initialize,prepareTrips,record,validComparison,compare,afterStep};
