import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { start, next, fork } from '../web/w7/timeline.mjs';
import { warmup, period } from '../web/w8/relations.mjs';
import { lasting } from '../web/w10/learning.mjs';
import { policy as previous } from '../web/w14/gathering.mjs';
import { policy, possible, evidence, finishPair } from '../web/w15/goals.mjs';

const end = warmup+3*period;
const modes = ['personal','mean','announce','legacy'];
const sum = values=>values.reduce((a,b)=>a+b,0);
const harvest = [];
function outcome(r) {
  return {place:r.final,members:r.members,arrived:r.arrived,empty:r.empty};
}

function checkHarvest(seed,round,reply) {
  const copy = start(seed,policy);
  while (copy.actual.tick<reply.tick) next(copy);
  assert(fork(copy,'quiet',reply.id));
  const [a,b] = finishPair(copy);
  assert.deepEqual(a,round);
  assert.equal(b.final,reply.without);
  assert.equal(a.tick,b.tick);
  assert.equal(a.solo,b.solo);
  harvest.push({seed,host:a.host,guest:reply.id,at:reply.tick,departure:a.tick,
    heard:outcome(a),ignored:outcome(b)});
}

function run(seed,mode) {
  const p = start(seed,policy), w = p.actual;
  w.goals.mode = mode;
  let first = null, counted = 0;
  for (let step=1;step<=end;step++) {
    next(p);
    if (w.goals.totals.shared===counted) continue;
    for (const r of w.goals.rounds) {
      if (r.arrived!==step || !r.changed || r.solo!==r.proposal ||
          !r.replies.some(v=>v.weight!==undefined && v.place===r.final && r.members.includes(v.id))) continue;
      counted++;
      const [reply] = evidence(r).personal;
      if (reply) {
        first ??= r;
        checkHarvest(seed,r,reply);
      }
    }
    assert.equal(counted,w.goals.totals.shared);
  }
  if (mode==='legacy') {
    const old = start(seed,previous);
    while (old.actual.tick<end) next(old);
    const copy = structuredClone(w);
    delete copy.goals;
    assert.deepEqual(copy,old.actual);
  }
  const totals = w.goals.totals;
  assert(totals.peer<=totals.personal && totals.personal<=totals.pivotal &&
    totals.pivotal<=totals.shared && totals.shared<=totals.adopted && totals.adopted<=totals.changed);
  return { ...totals, meetings:w.rally.totals.open, arrivals:w.rally.totals.arrive,
    trios:sum(w.social.windows.flatMap(win=>Object.entries(win.journeys).filter(([k])=>k.length===3).map(([,n])=>n))),
    stable:lasting(w.learning.periods,'trios'), hungry:sum(Object.values(w.residents).map(p=>p.hungrySteps)), first };
}

function follow(seed) {
  const p = start(seed,policy);
  let reply;
  while (p.actual.tick<end && !reply) {
    next(p);
    reply = possible(p.actual)[0];
  }
  if (!reply) return {seed};
  assert(fork(p,'quiet',reply.id));
  const [a,b] = finishPair(p);
  const v = a.replies.find(e=>e.id===reply.id);
  assert.equal(a.tick,b.tick);
  assert.equal(a.solo,b.solo);
  if (v.weight!==undefined) assert.equal(v.without,b.final);
  else assert.equal(a.final,b.final);
  return {seed,host:a.host,start:a.start,proposal:a.proposal,guest:reply.id,reply:reply.place,
    at:reply.tick,departure:a.tick,solo:a.solo,present:v.present,
    heard:outcome(a),ignored:outcome(b),
    shared:evidence(a).together.some(e=>e.id===reply.id) && Boolean(a.arrived),
    personal:evidence(a).personal.some(e=>e.id===reply.id) && Boolean(a.arrived)};
}

const rows = Array.from({length:100},(_,i)=>{
  const seed = 15001+i;
  return {seed,...Object.fromEntries(modes.map(mode=>[mode,run(seed,mode)]))};
});
const extra = Array.from({length:100},(_,i)=>follow(15101+i));
const summary = {};
for (const mode of modes) {
  const data = rows.map(r=>r[mode]);
  const result = summary[mode] = {};
  for (const [key,value] of Object.entries(data[0]))
    if (typeof value==='number') result[key] = sum(data.map(d=>d[key]));
  result.worlds = Object.fromEntries(['changed','shared','personal','peer','trios'].map(k=>[k,data.filter(r=>r[k]).length]));
  result.worlds.stable = data.filter(r=>r.stable.length).length;
  if (mode==='personal') continue;
  result.paired = {};
  for (const field of ['shared','trios','arrivals']) {
    const tally = result.paired[field] = {more:0,same:0,fewer:0};
    for (const r of rows) {
      const delta = r.personal[field]-r[mode][field];
      tally[delta>0?'more':delta<0?'fewer':'same']++;
    }
  }
}
const found = extra.filter(r=>r.host);
summary.firstReply = {found:found.length,present:found.filter(r=>r.present).length,
  changed:found.filter(r=>r.heard.place!==r.ignored.place).length,
  shared:found.filter(r=>r.shared).length,personal:found.filter(r=>r.personal).length,
  togetherOnlyHeard:found.filter(r=>r.heard.members.includes(r.guest)&&!r.ignored.members.includes(r.guest)).length,
  togetherOnlyIgnored:found.filter(r=>!r.heard.members.includes(r.guest)&&r.ignored.members.includes(r.guest)).length};
const dir = new URL('../../docs/sim/living-world/w15/review/',import.meta.url);
await mkdir(dir,{recursive:true});
const format = 'A=阿禾 B=小岚 C=小苔 D=阿栗. p=青禾地 q=紫穗地 r=红果地. Trio counts use arrivals after warmup. Other totals cover all steps. Reply counts close on host departure. Legacy has no proposal counters. First is the first personal example in that seed. Extra follows the first accepted counterproposal per seed to the end of both rounds.';
const header = JSON.stringify({format,end,summary,harvest},null,2).slice(0,-2);
const lines = data=>'[\n    '+data.map(item=>JSON.stringify(item)).join(',\n    ')+'\n  ]';
await writeFile(new URL('goals.json',dir),header+',\n  "rows": '+lines(rows)+',\n  "extra": '+lines(extra)+'\n}\n');
console.log(summary);
