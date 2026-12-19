import { policy as advice, rate } from '../w16/advice.mjs';

// The site clock is environmental state. Only the coarse appearance of a
// bare patch is exposed to a resident, and only on reaching that patch.
export const bands = [
  {min:0,max:3,name:'新鲜'}, {min:4,max:8,name:'稍干'},
  {min:9,max:15,name:'干枯'}, {min:16,max:Infinity,name:'陈旧'},
];

export function infer({departure,tick,saw,band}) {
  if (saw===tick) return 'tie';
  if (saw>departure && saw<tick) return 'late';
  const age = bands[band];
  if (age?.max < tick-departure) return 'changed';
  if (age?.min > tick-departure) return 'stale';
  return 'unknown';
}

function initialize(w) {
  advice.initialize(w);
  w.evidence = {mode:'local',bareSince:{},recent:{}};
}

function prepareTrips(w,atDoor) {
  // Growth precedes observation. A new harvest this tick leaves a new trace
  // even if the site was bare at the end of the preceding tick.
  for (const site of Object.values(w.places)) {
    if (site.available) delete w.evidence.bareSince[site.id];
  }
  advice.prepareTrips(w,atDoor);
  for (const [id,trip] of Object.entries(w.advice.pending)) {
    const sight = w.residents[id].seen[trip.place];
    if (sight?.tick===w.tick && sight.available) trip.saw = w.tick;
  }
}

function record(w,treatment) {
  const state = w.evidence;
  for (const site of Object.values(w.places)) {
    if (!site.available) state.bareSince[site.id] ??= w.tick;
  }
  advice.record(w,treatment);
  for (const result of w.advice.results) {
    if (result.food) continue;
    const {place,key,tick,departure,saw} = result;
    const age = tick-state.bareSince[place];
    const band = bands.findIndex(b=>age>=b.min && age<=b.max);
    const cause = infer({departure,tick,saw,band});
    const weight = state.mode==='full' ? 1 : state.mode==='half' ? 0.5 :
      cause==='stale' ? 1 : cause==='unknown' ? 0.5 : 0;
    const edge = w.advice.edges[key];
    edge.waived = (edge.waived ?? 0)+1-weight;
    const judgment = {band,cause,weight,after:rate(edge)};
    Object.assign(edge.last,judgment);
    Object.assign(result,judgment);
    state.recent[key[0]] = edge.last;
  }
}

function validComparison(action) {
  if (action.kind==='charge') return advice.validComparison({...action,kind:'omit'});
  if (action.kind==='full' || action.kind==='half') return action.target===null;
  return advice.validComparison(action);
}

function compare(w,action,apply=false) {
  const {kind,target} = action;
  if (!validComparison(action)) return false;
  if (kind==='full' || kind==='half') {
    if (apply) w.evidence.mode = kind;
    return true;
  }
  if (kind!=='charge' && kind!=='omit') return advice.compare(w,action,apply);
  const result = w.advice.results.find(e=>e.key===target && e.tick===w.tick && !e.food);
  if (!result || result.revised || (kind==='charge' ? result.weight===1 : result.weight===0)) return false;
  if (!apply) return true;
  const edge = w.advice.edges[target];
  const weight = kind==='charge' ? 1 : 0;
  edge.waived += result.weight-weight;
  const revised = {weight,after:rate(edge),revised:true};
  Object.assign(result,revised);
  Object.assign(edge.last,revised);
  return true;
}

export const policy = {...advice,version:11,initialize,prepareTrips,record,validComparison,compare};
