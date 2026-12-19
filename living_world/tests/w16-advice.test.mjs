import test from 'node:test';
import assert from 'node:assert/strict';
import { start, next, fork, recipe, rewind, restore } from '../web/w7/timeline.mjs';
import { ids, trust } from '../web/w8/relations.mjs';
import { policy as previous } from '../web/w15/goals.mjs';
import { policy, estimate, rate } from '../web/w16/advice.mjs';
import { compareMiss, harvest, seek } from '../web/w16/view.mjs';

function until(pair,tick) {
  while (pair.actual.tick<tick) next(pair);
  return pair;
}
function replay(data) {
  const stream = restore(JSON.parse(JSON.stringify(data)),policy);
  let frame;
  do { frame = stream.next(); } while (!frame.done);
  return frame.value;
}

test('all twelve directed relationships start equal and learn independently',()=>{
  const w = start(4,policy).actual;
  assert.equal(Object.keys(w.advice.edges).length,12);
  for (const from of ids) for (const to of ids) if (from!==to) {
    const p = w.residents[from];
    assert.equal(trust(p,to),1/3);
    assert.equal(estimate(w,p,to),1/3);
    assert.equal(w.advice.edges[from+to].help,null);
  }
  const p = w.residents.B;
  p.support.A = {meals:2,chances:2};
  assert.equal(trust(p,'A'),3/5);
  assert.equal(estimate(w,p,'A'),1/3);
  w.advice.edges.BA.tries++;
  assert.equal(estimate(w,p,'A'),1/4);
  assert.equal(trust(p,'A'),3/5);
  assert.equal(estimate(w,p,'D'),1/3);
  assert.equal(estimate(w,w.residents.A,'B'),1/3);
});

test('duplicate proposals, agreement by coincidence, refusals and absent speakers get no credit',()=>{
  const p = until(start(2,policy),6);
  const a = p.actual.advice;
  assert.deepEqual(a.choices.filter(c=>!c.unique).map(c=>c.key).sort(),['AB','AC']);
  assert(a.choices.some(c=>c.unique && c.actual===c.place && c.without===c.place));
  assert(a.choices.some(c=>c.actual!==c.place));
  assert(a.choices.every(c=>!c.followed));
  assert.deepEqual(a.pending,{});
  const w = until(start(1,policy),34).actual;
  const r = w.goals.rounds.at(-1);
  assert.equal(r.host,'B');
  assert(r.replies.some(e=>e.id==='D' && e.yes && e.present===false));
  assert(!w.advice.choices.some(c=>c.key==='BD'));
});

test('counterproposals are credited exactly once at the listener’s own arrival',()=>{
  const p = until(start(4,policy),545), a = p.actual.advice;
  assert.equal(a.pending.D.role,'counter');
  assert.equal(a.pending.D.key,'DB');
  until(p,550);
  assert.equal(a.edges.DB.tries,0);
  next(p);
  assert.equal(a.pending.D,undefined);
  assert.equal(a.edges.DB.food,1);
  assert.equal(rate(a.edges.DB),1/2);
  assert.equal(a.edges.DB.last.tick,551);
  assert(!fork(p,'omit','DB'));
  next(p);
  assert.equal(a.edges.DB.tries,1);
  assert.equal(a.results.length,0);
});

test('the guide finding food does not count as a harvest by the listener',()=>{
  const w = until(start(4,policy),1061).actual;
  const e = w.advice.edges.BA;
  assert.equal(e.last.role,'gather');
  assert.notEqual(w.residents.A.trips.at(-1).reward,0);
  assert.equal(w.residents.B.trips.at(-1).reward,0);
  assert.deepEqual([e.tries,e.food,e.last.before,e.last.after],[1,0,1/3,1/4]);
});

test('omitting the second failure preserves site, hunger, help, first failure and all other edges',()=>{
  const p = until(start(4,policy),4461);
  assert(!fork(p,'omit','AB'));
  assert(fork(p,'omit','BA'));
  assert(!fork(p,'combined',null));
  const {advice:a,...left} = p.actual, {advice:b,...right} = p.other;
  assert.deepEqual(left,right);
  assert.equal(a.edges.BA.last.role,'visit');
  assert.equal(b.edges.BA.last.tick,1061);
  assert.equal(rate(a.edges.BA),1/5);
  assert.equal(rate(b.edges.BA),1/4);
  assert.deepEqual(a.edges.BA.help,b.edges.BA.help);
  for (const key of Object.keys(a.edges)) if (key!=='BA') assert.deepEqual(a.edges[key],b.edges[key]);
  assert.deepEqual(replay(recipe(p)),p);
});

test('a past helper is sought again and remains first for help, yet the same offer is declined',()=>{
  const p = start(4,policy);
  assert.equal(seek(p,()=>next(p),'split').id,'B');
  const c = p.actual.advice.lastSplit;
  assert.deepEqual([c.tick,c.key,c.last.tick,c.contact.tick,c.gift.tick],[7378,'BA',4461,6802,7193]);
  assert(c.changed && c.social && c.leader);
  assert.equal(c.contact.kind,'visit');
  assert.deepEqual([c.actual,c.place,c.restored],['r','q','q']);
  const pair = compareMiss(p,'B');
  assert.deepEqual(pair.actual,p.actual);
  assert.equal(pair.other.advice.choices.find(e=>e.key==='BA').followed,true);
  assert.equal(pair.other.residents.B.target,'q');
  assert.deepEqual(replay(recipe(pair)),pair);
  const back = rewind(pair);
  assert.deepEqual(back.actual,back.other);
  assert.equal(seek(back,()=>next(back),'revisit').id,'B');
  assert.equal(back.actual.tick,4586);
  assert.equal(seek(back,()=>next(back),'compare-choice').id,'B');
  assert.deepEqual(back,pair);
});

test('a matched comparison reveals each harvest only upon arrival and expires after both arrive',()=>{
  const p = compareMiss(until(start(5,policy),2647),'D');
  assert.equal(p.divergence.actual,undefined);
  until(p,2654);
  assert.deepEqual(p.divergence.actual,{tick:2654,place:'p',food:true});
  assert.equal(p.divergence.other,undefined);
  assert(harvest(p,()=>next(p)));
  assert.deepEqual(p.divergence.other,{tick:2655,place:'q',food:false});
  assert.deepEqual(replay(recipe(p)),p);
  next(p);
  assert.equal(p.divergence,undefined);
});

test('pooled advice shares outcomes within one listener only and retains personal social beliefs',()=>{
  const p = until(start(4,policy),1061);
  assert(fork(p,'combined',null));
  const w = p.other, b = w.residents.B;
  assert.deepEqual(b.support,p.actual.residents.B.support);
  for (const id of ['A','C','D']) assert.equal(estimate(w,b,id),2/5);
  assert.equal(estimate(p.actual,p.actual.residents.B,'A'),1/4);
  assert.equal(estimate(w,w.residents.C,'B'),1/3);
  assert.deepEqual(replay(recipe(until(p,1350))),p);
});

test('using food-sharing experience as advice reproduces the W15 baseline',()=>{
  const p = start(17,policy);
  assert(fork(p,'kindness',null));
  const {advice,...w} = until(p,2500).other;
  assert.equal(advice.mode,'kindness');
  assert.deepEqual(w,until(start(17,previous),2500).actual);
});

test('fabricated learning skips and extra comparison targets cannot be restored',()=>{
  const data = recipe(start(4,policy));
  for (const [kind,target] of [['omit','BB'],['omit','BA'],['omit','BZ'],['combined','A'],['kindness','A']])
    assert.throws(()=>replay({...data,action:{kind,target,tick:0}}),/分支/);
  assert.throws(()=>replay({...data,version:9}),/存档/);
});
