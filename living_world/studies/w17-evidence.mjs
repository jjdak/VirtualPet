import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
import { start,next,fork } from '../web/w7/timeline.mjs';
import { policy as old } from '../web/w16/advice.mjs';
import { policy } from '../web/w17/evidence.mjs';

const span = 4200, modes = ['local','half','full'];
const causes = ['stale','changed','late','tie','unknown'];
const columns = keys=>Object.fromEntries(keys.map(k=>[k,0]));
const total = rows=>Object.fromEntries(Object.keys(rows[0]).map(k=>[k,rows.reduce((s,r)=>s+r[k],0)]));
const forecasts = [...modes,'pooledLocal','pooledHarvest'];
const error = ()=>columns(forecasts);
function score(out,ratings,target) {
  for (const mode of forecasts) out[mode]+=(ratings[mode]-Number(target))**2;
}

function run(seed,mode) {
  const counts = columns(['offers','available','followed','arrivals','food','hungry','meals']);
  const causesSeen = columns(causes), stocked = columns(causes);
  const site = error(), harvest = error(), pending = {};
  // This evaluator runs after the residents have committed to a destination
  // and before the first harvest. No audit value enters either world.
  const audit = {...policy,prepareTrips(w) {
    policy.prepareTrips(w);
    for (const c of w.advice.choices) {
      if (!c.unique) continue;
      counts.offers++;
      const e = w.advice.edges[c.key];
      const own = Object.entries(w.advice.edges).filter(([key])=>key[0]===c.key[0]).map(([,v])=>v);
      const ratings = {local:c.personal,half:(1+e.food)/(3+e.food+(e.tries-e.food)/2),
        full:(1+e.food)/(3+e.tries),pooledLocal:c.combined,
        pooledHarvest:own.reduce((n,v)=>n+v.food,1)/own.reduce((n,v)=>n+v.tries,3)};
      const available = w.places[c.place].available;
      if (available) counts.available++;
      if (mode==='local') score(site,ratings,available);
      if (!c.followed) continue;
      counts.followed++;
      pending[c.key] = {ratings,available,tick:w.tick};
    }
  }};
  const p = start(seed,audit), w = p.actual;
  w.evidence.mode = mode;
  while (w.tick<2*span) {
    next(p);
    for (const r of w.advice.results) {
      const saved = pending[r.key];
      assert.equal(saved.tick,r.departure);
      delete pending[r.key];
      counts.arrivals++;
      if (mode==='local') score(harvest,saved.ratings,r.food);
      if (r.food) counts.food++;
      else {
        causesSeen[r.cause]++;
        if (saved.available) stocked[r.cause]++;
      }
    }
  }
  counts.hungry = Object.values(w.residents).reduce((n,r)=>n+r.hungrySteps,0);
  counts.meals = w.food.eaten;
  assert.equal(counts.followed,counts.arrivals+Object.keys(pending).length);
  assert.equal(counts.arrivals-counts.food,Object.values(causesSeen).reduce((n,x)=>n+x,0));
  if (mode==='full') {
    const legacy = start(seed,old);
    while (legacy.actual.tick<w.tick) next(legacy);
    const {advice,evidence,...body} = w;
    const {advice:previous,...baseline} = legacy.actual;
    assert.deepEqual(body,baseline);
    for (const [key,edge] of Object.entries(advice.edges))
      for (const field of ['tries','food','followed','decisions']) assert.equal(edge[field],previous.edges[key][field]);
  }
  return {counts,causesSeen,stocked,...(mode==='local' ? {site,harvest} : {})};
}

function check(seed) {
  const p = start(seed,policy);
  let miss;
  while (!miss && p.actual.tick<span) {
    next(p);
    miss = p.actual.advice.results.find(r=>r.weight===0);
  }
  if (!miss) return {seed};
  const key = miss.key;
  assert(fork(p,'charge',key));
  assert.deepEqual(p.actual.residents,p.other.residents);
  assert.deepEqual(p.actual.places,p.other.places);
  const row = {seed,key,tick:miss.tick,cause:miss.cause,local:miss.after,
    full:p.other.advice.edges[key].last.after,offers:0,matched:0,first:null};
  for (let i=1;i<=span;i++) {
    next(p);
    const a = p.actual.advice.choices.find(c=>c.unique && c.key===key);
    if (a) {
      row.offers++;
      const b = p.other.advice.choices.find(c=>c.unique && c.key===key && c.role===a.role && c.place===a.place);
      if (b) {
        row.matched++;
        if (!row.first && a.actual!==b.actual) {
          assert.equal(p.divergence.left,a);
          row.first = {tick:a.tick,place:a.place,role:a.role,left:a.actual,right:b.actual,
            listened:a.followed,chargedListened:b.followed};
        }
      }
    }
    if (row.first && p.divergence?.left.tick===row.first.tick) {
      for (const side of ['actual','other']) if (p.divergence[side]) row.first[side] = p.divergence[side];
    }
  }
  return row;
}

const rows = Array.from({length:100},(_,i)=>{
  const seed = 17001+i;
  return {seed,...Object.fromEntries(modes.map(m=>[m,run(seed,m)]))};
});
const summary = {};
for (const m of modes) {
  const data = rows.map(r=>r[m]);
  summary[m] = Object.fromEntries(['counts','causesSeen','stocked'].map(k=>[k,total(data.map(d=>d[k]))]));
}
for (const [field,key] of [['site','offers'],['harvest','arrivals']]) {
  const data = rows.map(r=>r.local[field]);
  const mse = total(data);
  for (const m of forecasts) mse[m]/=summary.local.counts[key];
  const versus = m=>data.reduce((out,d)=>{
    const gap = d.local-d[m];
    out[Math.abs(gap)<1e-10?'equal':gap<0?'better':'worse']++;
    return out;
  },columns(['better','equal','worse']));
  summary[field]={mse,vsHalf:versus('half'),vsFull:versus('full'),vsPooledLocal:versus('pooledLocal')};
}
const extra = Array.from({length:100},(_,i)=>check(17101+i));
const found = extra.filter(r=>r.key);
const first = found.map(r=>r.first).filter(Boolean);
const completed = first.filter(f=>f.actual && f.other);
summary.paired = {found:found.length,opportunity:found.filter(r=>r.offers).length,
  matched:found.filter(r=>r.matched).length,differ:first.length,
  listened:first.filter(f=>f.listened).length,chargedListened:first.filter(f=>f.chargedListened).length,
  completed:completed.length,onlyLocal:completed.filter(f=>f.actual.food && !f.other.food).length,
  onlyFull:completed.filter(f=>f.other.food && !f.actual.food).length,
  both:completed.filter(f=>f.actual.food && f.other.food).length,
  neither:completed.filter(f=>!f.actual.food && !f.other.food).length};
const dir = new URL('../../docs/sim/living-world/w17/review/',import.meta.url);
await mkdir(dir,{recursive:true});
const format = 'A=阿禾 B=小岚 C=小苔 D=阿栗. Ordered key: listener then speaker. Local, half, full refer to failure weight policies. Stocked counts misses where site had food at departure. Per-world site and harvest entries are squared error sums on local trajectories. Extra: first waived failure, only other side charges once.';
const header = JSON.stringify({format,span,summary},null,2).slice(0,-2);
const lines = data=>'[\n    '+data.map(item=>JSON.stringify(item)).join(',\n    ')+'\n  ]';
await writeFile(new URL('evidence.json',dir),header+',\n  "rows": '+lines(rows)+',\n  "extra": '+lines(extra)+'\n}\n');
console.log(JSON.stringify(summary));
