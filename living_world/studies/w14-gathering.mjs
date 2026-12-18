import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { start, next } from '../web/w7/timeline.mjs';
import { ids, warmup, period } from '../web/w8/relations.mjs';
import { lasting } from '../web/w10/learning.mjs';
import { policy as w13, consensus } from '../web/w13/reputation.mjs';
import { policy } from '../web/w14/gathering.mjs';

const modes = ['personal','neutral','off'];
const end = warmup + 3*period;
const total = (items,fn) => items.reduce((sum,item) => sum+fn(item),0);
const hunger = w => total(Object.values(w.residents),p=>p.hungrySteps);

function run(pair,until) {
  while (pair.actual.tick < until) next(pair);
  return pair.actual;
}

function report(w,initialHunger) {
  const r = w.rally, t = r.totals;
  assert.equal(t.open,t.alone+t.depart+Object.keys(r.active).length);
  assert.equal(t.invite,t.yes+t.no);
  assert.equal(t.depart-t.arrive,ids.filter(id=>w.residents[id].party?.rally && w.residents[id].party.host===id).length);
  const windows = w.social.windows.map((win,i) => {
    assert.equal(win.end,r.windows[i].end);
    const all = Object.fromEntries(Object.entries(win.journeys).filter(([key])=>key.length===3));
    for (const [key,n] of Object.entries(r.windows[i].counts)) assert(n<=all[key]);
    return {end:win.end,all,called:r.windows[i].counts};
  });
  return { totals:t, hungry:hunger(w)-initialHunger, windows,
    stable:lasting(w.learning.periods,'trios'), called:lasting(r.windows,'trios'),
    partners:lasting(w.learning.periods,'both'), mutual:lasting(w.learning.periods,'mutual'),
    groups:lasting(w.learning.periods,'groups'), circles:consensus(w.reputation.frames).circles };
}

function trial(seed,follow=false) {
  const base = start(seed,policy);
  base.actual.rally.mode = 'off';
  const row = {seed};
  if (follow) {
    run(base,end);
    const groups = consensus(base.actual.reputation.frames).circles;
    assert.equal(groups.length,1);
    row.original = groups[0];
  }
  const initial = hunger(base.actual);
  for (const mode of modes) {
    const pair = {...base,actual:structuredClone(base.actual)};
    pair.actual.rally.mode = mode;
    const w = run(pair,follow ? end+3*period : end);
    if (mode === 'off') {
      const reference = run(start(seed,w13),w.tick);
      const comparable = structuredClone(w);
      delete comparable.rally;
      for (const id of ids) delete comparable.residents[id].rally;
      assert.deepEqual(comparable,reference);
    }
    row[mode] = report(w,initial);
  }
  return row;
}

function summarize(data) {
  const summary = {};
  for (const mode of modes) {
    const rows = data.map(d=>d[mode]);
    const result = summary[mode] = {};
    for (const key of Object.keys(rows[0].totals)) result[key] = total(rows,r=>r.totals[key]);
    result.hungrySteps = total(rows,r=>r.hungry);
    result.hungryFraction = result.hungrySteps/(rows.length*end*ids.length);
    for (const field of ['all','called']) {
      const counts = rows.map(row=>total(row.windows,f=>total(Object.values(f[field]),n=>n)));
      result[field+'Trips'] = total(counts,n=>n);
      result[field+'Worlds'] = counts.filter(Boolean).length;
    }
    for (const field of ['stable','called','partners','mutual','groups','circles'])
      result[field] = rows.filter(r=>r[field].length).length;
    result.sameCircle = rows.filter(r=>r.stable.some(key=>r.circles.includes(key))).length;
  }
  for (const mode of ['neutral','off']) {
    const paired = summary['vs_'+mode] = {};
    for (const key of ['stable','any']) {
      const yes = r=>key==='stable'?r.stable.length:r.windows.some(f=>Object.keys(f.all).length);
      const tally = paired[key] = {both:0,personalOnly:0,controlOnly:0,neither:0};
      for (const row of data) {
        const a = yes(row.personal), b = yes(row[mode]);
        tally[a ? b ? 'both' : 'personalOnly' : b ? 'controlOnly' : 'neither']++;
      }
    }
  }
  return summary;
}

const rows = Array.from({length:100},(_,i)=>trial(14001+i));
const follow = [13067,13082,13089,13096].map(seed=>trial(seed,true));
const summary = summarize(rows);
const dir = new URL('../../docs/sim/living-world/w14/review/',import.meta.url);
await mkdir(dir,{recursive:true});
const format = 'A=阿禾 B=小岚 C=小苔 D=阿栗. Totals and hungry person-steps include warmup for new worlds. Windows are arrival counts in three complete periods, all trios vs those formed by calls. Follow-up starts with W13 at tick 4200 and reports only subsequent activity.';
const data = JSON.stringify({format,summary},null,2).slice(0,-2);
const lines = items => '[\n    '+items.map(row=>JSON.stringify(row)).join(',\n    ')+'\n  ]';
await writeFile(new URL('gathering.json',dir),data+',\n  "follow": '+lines(follow)+',\n  "rows": '+lines(rows)+'\n}\n');
console.log(summary);
