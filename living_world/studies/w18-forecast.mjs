import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { start, next, fork } from '../web/w7/timeline.mjs';
import { policy as old } from '../web/w17/evidence.mjs';
import { policy } from '../web/w18/forecast.mjs';

const horizon = 4200, modes = ['full','noSize','self','stay'];
const fields = ['full','noSize','noTime','local','overall','constant'];
const flags = ['early','ahead','switch','avoid','yieldCandidate'];
const zero = keys=>Object.fromEntries(keys.map(k=>[k,0]));
const sum = rows=>Object.fromEntries(Object.keys(rows[0]).map(k=>[k,rows.reduce((s,r)=>s+r[k],0)]));
function run(seed,mode) {
  const p = start(seed,policy), w = p.actual, f = w.forecast;
  f.mode = mode;
  const counts = zero(['departures','arrived','food','hungry','parties','together','doors','wait',...flags,'unfinished']);
  const errors = zero(fields);
  const groups = [0,1].map(()=>zero([...fields,'n','food']));
  while (w.tick<horizon) {
    next(p);
    for (const r of f.arrivals) {
      counts.arrived++;
      if (r.food) counts.food++;
      if (r.size>1) counts.together++;
      const group = groups[Number(r.size>1)];
      group.n++;
      if (r.food) group.food++;
      for (const k of fields) {
        const loss = ((k==='constant' ? 0.5 : r.ratings[k])-Number(r.food))**2;
        errors[k]+=loss;
        group[k]+=loss;
      }
    }
    for (const e of f.choices) {
      counts.doors++;
      counts[e.actual.kind]++;
      if (e.avoid) counts.avoid++;
      if (e.yieldCandidate) counts.yieldCandidate++;
    }
    for (const e of f.finished) if (e.ahead) counts.ahead++;
  }
  counts.parties = w.outings.completed;
  counts.unfinished = f.open.length;
  for (const r of Object.values(w.residents)) {
    counts.hungry+=r.hungrySteps;
    counts.departures+=r.tripCount;
  }
  assert.equal(counts.doors,counts.switch+counts.wait+counts.early);
  assert.equal(counts.arrived,w.stats.trips);
  assert.equal(counts.departures,counts.arrived+Object.keys(f.flights).length);
  if (mode==='stay') {
    const legacy = start(seed,old);
    while (legacy.actual.tick<horizon) next(legacy);
    const {forecast,...rest} = w;
    assert.deepEqual(rest,legacy.actual);
  }
  return {counts,...(mode==='full'?{errors,groups}:{})};
}

const kinds = ['stayOnce','sizeOnce','selfOnce'];
function replay(seed,event,kind) {
  const p = start(seed,policy);
  while (p.actual.tick<event.tick-1) next(p);
  assert(fork(p,kind,event.id));
  next(p);
  const [a,b] = p.tripPair;
  assert.equal(a.host,b.host);
  assert.equal(a.place,b.place);
  assert.deepEqual(a.options,b.options);
  assert.equal(a.actual.kind,event.actual.kind);
  assert.notEqual(a.actual.place+a.actual.kind,b.actual.place+b.actual.kind);
  for (let i=0;i<64 && !(a.end && b.end);i++) next(p);
  const {id,host,tick,place,avoid,yieldCandidate} = a;
  const result = e=>({choice:e.actual.kind,actor:e.trips[id],host:e.trips[host],ahead:e.ahead,end:e.end});
  return {id,host,tick,place,avoid,yieldCandidate,actual:result(a),other:result(b)};
}
function paired(seed) {
  const p = start(seed,policy), row = {seed};
  while (p.actual.tick<horizon) {
    next(p);
    for (const e of p.actual.forecast.choices) {
      if (e.actual.kind==='early') row.stayOnce ??= replay(seed,e,'stayOnce');
      if (e.avoid) row.sizeOnce ??= replay(seed,e,'sizeOnce');
      if (e.yieldCandidate) row.selfOnce ??= replay(seed,e,'selfOnce');
    }
  }
  return row;
}
const rows = Array.from({length:100},(_,i)=>{
  const seed = 18001+i;
  return {seed,...Object.fromEntries(modes.map(m=>[m,run(seed,m)]))};
});
const summary = {};
for (const mode of modes) {
  const counts = rows.map(r=>r[mode].counts);
  const worlds = Object.fromEntries(flags.map(k=>[k,counts.filter(c=>c[k]>0).length]));
  summary[mode] = {total:sum(counts),worlds};
}
const errors = rows.map(r=>r.full.errors);
const mse = sum(errors), versus = {};
for (const key of fields) {
  mse[key]/=summary.full.total.arrived;
  if (key==='full') continue;
  const better = errors.filter(r=>r.full<r[key]-1e-10).length;
  const worse = errors.filter(r=>r.full>r[key]+1e-10).length;
  versus[key] = {better,worse,equal:errors.length-better-worse};
}
summary.prediction = {mse,versus};
for (const [index,key] of ['solo','party'].entries()) {
  const {n,food,...loss} = sum(rows.map(r=>r.full.groups[index]));
  for (const field of fields) loss[field]/=n;
  summary.prediction[key] = {n,food,mse:loss};
}
const extra = Array.from({length:100},(_,i)=>paired(18101+i));
for (const kind of kinds) {
  const found = extra.map(r=>r[kind]).filter(Boolean);
  const done = found.filter(r=>r.actual.end && r.other.end);
  const n = test=>done.filter(r=>test(r.actual,r.other,r)).length;
  const sameHost = (a,b,r)=>a.host.place===b.host.place && a.host.place===r.place;
  summary[kind] = {found:found.length,done:done.length,
    ahead:n(a=>a.ahead),sameHost:n(sameHost),
    actorGain:n((a,b)=>a.actor.food && !b.actor.food),actorLoss:n((a,b)=>!a.actor.food && b.actor.food),
    hostGain:n((a,b)=>a.host.food && !b.host.food),hostLoss:n((a,b)=>!a.host.food && b.host.food),
    trade:n((a,b,r)=>sameHost(a,b,r) && b.actor.place===r.place && a.actor.place!==r.place &&
      a.host.food && !b.host.food && !a.actor.food && b.actor.food)};
}
const dir = new URL('../../docs/sim/living-world/w18/review/',import.meta.url);
await mkdir(dir,{recursive:true});
const format = 'A=阿禾 B=小岚 C=小苔 D=阿栗. Rows: squared error sums on completed real trips. Extra: first early departure vs stayOnce, crowd-sensitive switch vs sizeOnce, costly care-sensitive switch vs selfOnce. The same world may qualify for multiple comparisons. Gains and losses count actual food versus the alternative.';
const header = JSON.stringify({format,horizon,summary},null,2).slice(0,-2);
const lines = data=>'[\n    '+data.map(item=>JSON.stringify(item)).join(',\n    ')+'\n  ]';
await writeFile(new URL('forecast.json',dir),header+',\n  "rows": '+lines(rows)+',\n  "extra": '+lines(extra)+'\n}\n');
console.log(JSON.stringify(summary));
