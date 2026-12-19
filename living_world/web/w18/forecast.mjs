import { PLACES, moveToward, decide } from '../w6/world.mjs';
import { advance } from '../w7/survival.mjs';
import { ids } from '../w8/relations.mjs';
import { policy as prior } from '../w17/evidence.mjs';

const once = {stayOnce:'stay',sizeOnce:'noSize',selfOnce:'self'};
const modes = ['noSize','self','stay'];
function initialize(w) {
  prior.initialize(w);
  w.forecast = {mode:'full',memory:Object.fromEntries(ids.map(id=>[id,{}])),
    flights:{},arrivals:[],choices:[],open:[],finished:[],last:{},override:null};
}

// Follow the same obstacle-aware path as movement, without touching a person.
export function distance(from,place) {
  const point = {x:from.x,y:from.y}, target = PLACES[place];
  let cells = 0;
  while (point.x!==target.x || point.y!==target.y) {
    if (++cells>108) throw Error('路线不通');
    moveToward(point,place);
  }
  return cells;
}

function keys(place,steps,size) {
  const time = steps<=8 ? 'short' : 'long';
  return ['all',place,place+time,place+size,place+time+size];
}
function smooth(row,base,strength) {
  return row ? (row.food+strength*base)/(row.n+strength) : base;
}
export function predict(memory,place,steps,size) {
  const [all,site,time,group,cell] = keys(place,steps,size).map(k=>memory[k]);
  const overall = smooth(all,0.5,4);
  const local = smooth(site,overall,6);
  const noSize = smooth(time,local,8), noTime = smooth(group,local,8);
  const full = smooth(cell,(noSize+noTime)/2,12);
  return {overall,local,noSize,noTime,full,n:cell?.n ?? 0,food:cell?.food ?? 0};
}

function learn(memory,trip,food) {
  for (const key of keys(trip.place,trip.steps,trip.size)) {
    const row = memory[key] ??= {food:0,n:0};
    row.n++;
    if (food) row.food++;
  }
}

// Only a newly arrived guest can reconsider, while the gathering is still
// open. These are estimates under the announced plan, never future trips.
function atDoor(w,p,host,place) {
  const f = w.forecast;
  const solo = decide(w,p);
  if (solo.method!=='score' || solo.hint || solo.place!==place) return;
  const memory = f.memory[p.id];
  const pace = Math.max(p.traits.speed,host.traits.speed);
  function option(kind,site,speed,size) {
    const cells = distance(p,site), steps = cells*speed;
    return {kind,place:site,cells,steps,size,
      forecast:predict(memory,site,steps,size),preference:solo.known[site].score};
  }
  const wait = option('wait',place,pace,2);
  const early = option('early',place,p.traits.speed,1);
  const options = [wait,early];
  for (const site of Object.keys(PLACES)) {
    if (site!==place && solo.known[site].eligible) options.push(option('switch',site,p.traits.speed,1));
  }
  // The guest estimates the host's chance from their own experience of
  // sharing a destination versus travelling alone. No access to host memory.
  const alone = predict(memory,place,wait.cells*host.traits.speed,1);
  for (const o of options) o.peer = o.place===place ? wait.forecast : alone;
  const care = p.care*(1-p.hunger/100);
  function choose(mode) {
    if (mode==='stay') return wait;
    const field = mode==='noSize' ? 'noSize' : 'full';
    const score = o=>o.forecast[field]+0.2*o.preference+(o===wait ? 0.08 : 0)+
      (mode==='self' ? 0 : care*o.peer[field]);
    return options.reduce((best,o)=>score(o)>score(best) ? o : best);
  }
  const mode = f.override?.id===p.id ? f.override.mode : f.mode;
  const actual = choose(mode), selfish = choose('self'), noSize = choose('noSize');
  const switched = actual.kind==='switch';
  const avoid = switched && noSize.place===place;
  const yieldCandidate = switched && selfish.place===place &&
    actual.forecast.full<selfish.forecast.full && actual.peer.full>selfish.peer.full;
  const event = {tick:w.tick,id:p.id,host:host.id,place,mode,options,care,
    actual,selfish,noSize,avoid,yieldCandidate,trips:{}};
  f.choices.push(event);
  f.open.push(event);
  f.last[p.id] = event;
  if (actual===wait) return;
  // An early departure precedes the final proposal. It cannot credit an
  // unspoken recommendation, consume a pending hint or change exploration.
  const adjustments = Object.fromEntries(options.slice(1).map(o=>[o.place,
    5*(o.forecast[mode==='noSize'?'noSize':'full']+
      (mode==='self'?0:care*o.peer[mode==='noSize'?'noSize':'full']))]));
  const decision = decide(w,p,null,adjustments);
  if (decision.place!==actual.place) throw Error('出发与预判不一致');
  return decision;
}

function prepareTrips(w) {
  const f = w.forecast;
  f.choices = [];
  f.finished = [];
  f.arrivals = [];
  prior.prepareTrips(w,atDoor);
  f.override = null;
}

function record(w,treatment) {
  const f = w.forecast;
  // Movement begins only on a later tick. Capture every actual departure,
  // including unaccompanied trips, before applying any arrival feedback.
  for (const p of Object.values(w.residents)) {
    const trip = p.trips.at(-1);
    if (trip?.departure!==w.tick) continue;
    const size = p.party?.members.length ?? 1;
    const steps = distance(p,trip.place)*(p.party?.pace ?? p.traits.speed);
    const ratings = predict(f.memory[p.id],trip.place,steps,size);
    f.flights[p.id] = {id:p.id,place:trip.place,departure:w.tick,size,steps,ratings};
    for (const e of f.open) if (e.id===p.id || e.host===p.id)
      e.trips[p.id] ??= {departure:w.tick,place:trip.place,size};
  }
  for (const [id,flight] of Object.entries(f.flights)) {
    const trip = w.residents[id].trips.at(-1);
    if (trip.arrived!==w.tick) continue;
    if (flight.departure+flight.steps!==w.tick) throw Error('路程预测与抵达时刻不符');
    const food = trip.reward!==0;
    learn(f.memory[id],flight,food);
    f.arrivals.push({...flight,food,tick:w.tick});
    for (const e of f.open) {
      const log = e.trips[id];
      if (log?.departure===trip.departure) Object.assign(log,{arrived:w.tick,food});
    }
    delete f.flights[id];
  }
  f.open = f.open.filter(e=>{
    const a = e.trips[e.id], b = e.trips[e.host];
    if (!a?.arrived || !b?.arrived) return true;
    e.ahead = e.actual.kind==='early' && a.place===b.place &&
      a.departure<b.departure && a.arrived<b.arrived;
    e.end = w.tick;
    f.finished.push(e);
    return false;
  });
  prior.record(w,treatment);
}

export function eligible(e,kind) {
  if (kind==='sizeOnce') return e.avoid;
  if (kind==='selfOnce') return e.yieldCandidate;
  return kind==='stayOnce' && e.actual.kind!=='wait';
}
function validComparison(action) {
  if (Object.hasOwn(once,action.kind)) return ids.includes(action.target);
  if (modes.includes(action.kind)) return action.target===null;
  return prior.validComparison(action);
}
function compare(w,action,apply=false) {
  if (!validComparison(action)) return false;
  const {kind,target} = action;
  if (modes.includes(kind)) {
    if (apply) w.forecast.mode = kind;
    return true;
  }
  if (!Object.hasOwn(once,kind)) return prior.compare(w,action,apply);
  if (!apply) {
    const preview = structuredClone(w);
    advance(preview,null,policy);
    return preview.forecast.choices.some(e=>e.id===target && eligible(e,kind));
  }
  w.forecast.override = {id:target,mode:once[kind]};
  return true;
}

function afterStep(pair) {
  prior.afterStep(pair);
  if (pair.action && Object.hasOwn(once,pair.action.kind) && pair.actual.tick===pair.action.tick+1) {
    const find = w=>w.forecast.choices.find(e=>e.id===pair.action.target);
    pair.tripPair = [find(pair.actual),find(pair.other)];
  }
}

export const policy = {...prior,version:12,initialize,prepareTrips,record,validComparison,compare,afterStep};
