import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { start, next, fork } from '../web/w7/timeline.mjs';
import { policy as old } from '../web/w15/goals.mjs';
import { policy } from '../web/w16/advice.mjs';

const span = 4200, modes = ['separate','combined','kindness'];
const block = () => ({offers:0, followed:0, resolved:0, food:0, postMiss:0, postFollow:0,
  changed:0, social:0, leaders:0, seeks:0, invites:0, hungry:0, meals:0});
const sum = (rows,key)=>rows.reduce((n,r)=>n+r[key],0);
const combine = rows=>Object.fromEntries(Object.keys(block()).map(key=>[key,sum(rows,key)]));

function run(seed,mode) {
  const p = start(seed,policy), w = p.actual, a = w.advice;
  a.mode = mode;
  const halves = [block(),block()], scores = {personal:0,combined:0,help:0};
  const cases = [], misses = new Set(), repeated = new Set(), resumed = new Set();
  const changes = {};
  const streak = {}, groups = [0,1,2].map(()=>({offers:0,followed:0}));
  const pairs = Object.entries(a.edges).map(([key,edge])=>({key,edge,
    halves:[0,1].map(()=>({offers:0,followed:0}))}));
  for (let i=1;i<=span*2;i++) {
    next(p);
    const row = halves[i<=span ? 0 : 1];
    for (const e of a.contacts) {
      if (e.kind==='visit') row.seeks++;
      else row.invites++;
    }
    for (const c of a.choices) {
      if (!c.unique) continue;
      const half = pairs.find(p=>p.key===c.key).halves[i<=span ? 0 : 1];
      half.offers++;
      if (c.followed) half.followed++;
      const group = groups[Math.min(2,streak[c.key] ?? 0)];
      group.offers++;
      if (c.followed) group.followed++;
      row.offers++;
      if (c.followed) row.followed++;
      if (!c.afterMiss) continue;
      row.postMiss++;
      if (c.followed) row.postFollow++;
      repeated.add(c.key+c.last.tick);
      if (c.contact && c.gift) resumed.add(c.key+c.last.tick);
      if (!c.changed) continue;
      row.changed++;
      changes[c.key] = (changes[c.key] ?? 0)+1;
      if (c.social) {
        row.social++;
        if (c.leader) row.leaders++;
        cases.push(c);
      }
    }
    for (const e of a.results) {
      streak[e.key] = e.food ? 0 : (streak[e.key] ?? 0)+1;
      row.resolved++;
      if (e.food) row.food++;
      else misses.add(e.key+e.tick);
      for (const key of Object.keys(scores)) scores[key]+=(e[key]-Number(e.food))**2;
    }
    if (i%span===0) {
      if (i===span) for (const p of pairs) p.gift = p.edge.help?.tick;
      row.hungry = Object.values(w.residents).reduce((n,r)=>n+r.hungrySteps,0);
      row.meals = w.food.eaten;
      if (i>span) {
        row.hungry -= halves[0].hungry;
        row.meals -= halves[0].meals;
      }
    }
  }
  if (mode==='kindness') {
    const legacy = start(seed,old);
    while (legacy.actual.tick<w.tick) next(legacy);
    const {advice,...body} = w;
    assert.deepEqual(body,legacy.actual);
  }
  const totals = combine(halves);
  assert.equal(totals.followed,totals.resolved+Object.keys(a.pending).length);
  assert.equal(totals.resolved,sum(Object.values(a.edges),'tries'));
  assert.equal(totals.food,sum(Object.values(a.edges),'food'));
  const continuing = mode==='separate' ? pairs.filter(p=>p.gift && p.edge.contact?.tick>span)
    .map(({key,gift,edge,halves})=>({key,gift,contact:edge.contact.tick,halves})) : undefined;
  return {halves, scores, misses:misses.size, repeated:repeated.size, resumed:resumed.size,
    changes,cases,groups,continuing};
}

function check(seed) {
  const p = start(seed,policy);
  let miss;
  while (p.actual.tick<span && !miss) {
    next(p);
    miss = p.actual.advice.results.find(r=>!r.food);
  }
  if (!miss) return {seed};
  const key = miss.key;
  assert(fork(p,'omit',key));
  assert.deepEqual(p.actual.residents,p.other.residents);
  assert.deepEqual(p.actual.food,p.other.food);
  let first = null;
  const side = ()=>({asks:0,follow:0,contacts:0});
  const heard = side(), omitted = side();
  function observe(w,row) {
    row.contacts+=w.advice.contacts.filter(e=>e.key===key).length;
    const c = w.advice.choices.find(e=>e.key===key && e.unique);
    if (c) {
      row.asks++;
      if (c.followed) row.follow++;
    }
    return c;
  }
  for (let n=1;n<=span;n++) {
    next(p);
    const a = observe(p.actual,heard), b = observe(p.other,omitted);
    if (!first && a && b && a.place===b.place && a.role===b.role && a.actual!==b.actual)
      first = {tick:a.tick,place:a.place,heard:a.actual,omitted:b.actual,
        reversed:a.actual!==a.place && b.actual===b.place,social:a.social};
  }
  return {seed,key,tick:miss.tick,heard,omitted,first};
}

const rows = Array.from({length:100},(_,i)=>{
  const seed = 16001+i;
  return {seed,...Object.fromEntries(modes.map(mode=>[mode,run(seed,mode)]))};
});
const extra = Array.from({length:100},(_,i)=>check(16101+i));
const summary = {};
for (const mode of modes) {
  const data = rows.map(row=>row[mode]);
  const halves = [0,1].map(i=>combine(data.map(d=>d.halves[i])));
  const total = combine(halves);
  const groups = [0,1,2].map(i=>{
    const entries = data.map(d=>d.groups[i]);
    return {offers:sum(entries,'offers'),followed:sum(entries,'followed')};
  });
  assert.equal(sum(groups,'offers'),total.offers);
  assert.equal(sum(groups,'followed'),total.followed);
  const error = Object.fromEntries(['personal','combined','help'].map(k=>
    [k,sum(data.map(r=>r.scores),k)/total.resolved]));
  const worlds = {};
  for (const field of ['postMiss','changed','social','leaders']) worlds[field] = data.filter(d=>sum(d.halves,field)).length;
  worlds.repeatChange = data.filter(d=>Object.values(d.changes).some(n=>n>=2)).length;
  worlds.repeatSocial = data.filter(d=>new Set(d.cases.map(c=>c.key)).size<d.cases.length).length;
  summary[mode] = {total,halves,groups,error,worlds,misses:sum(data,'misses'),repeated:sum(data,'repeated'),resumed:sum(data,'resumed')};
}
const found = extra.filter(r=>r.key);
const continuing = rows.flatMap(r=>r.separate.continuing);
const comparable = p=>p.halves.every(h=>h.offers>=2);
const trends = continuing.filter(comparable).map(({halves:[a,b]})=>Math.sign(b.followed*a.offers-a.followed*b.offers));
summary.trends = {continuing:continuing.length,compared:trends.length,
  worlds:rows.filter(r=>r.separate.continuing.some(comparable)).length,
  fewer:trends.filter(t=>t<0).length,same:trends.filter(t=>t===0).length,more:trends.filter(t=>t>0).length};
summary.extra = {found:found.length,opportunity:found.filter(r=>r.heard.asks).length,
  first:found.filter(r=>r.first).length,reversed:found.filter(r=>r.first?.reversed).length,
  social:found.filter(r=>r.first?.social).length,
  fewer:found.filter(r=>r.heard.follow<r.omitted.follow).length,
  more:found.filter(r=>r.heard.follow>r.omitted.follow).length};
const dir = new URL('../../docs/sim/living-world/w16/review/',import.meta.url);
await mkdir(dir,{recursive:true});
const format = 'A=阿禾 B=小岚 C=小苔 D=阿栗. Key = listener then speaker. Offers count unambiguous suggestions at departure. Followed requires a different choice without that suggestion. Repeated counts misses followed by another unambiguous recommendation before another result from that speaker. Changed, social and leaders are personal-policy checks only. Groups index consecutive misses by ordered pair (0, 1, 2 or more). Trends compare ordered pairs with food received in the first half, active contact in the second and at least two offers per half. Extra follows the first failed advice in each independent seed.';
const header = JSON.stringify({format,span,summary},null,2).slice(0,-2);
const lines = data=>'[\n    '+data.map(item=>JSON.stringify(item)).join(',\n    ')+'\n  ]';
await writeFile(new URL('advice.json',dir),header+',\n  "rows": '+lines(rows)+',\n  "extra": '+lines(extra)+'\n}\n');
console.log(JSON.stringify(summary));
