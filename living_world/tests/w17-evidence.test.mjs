import test from 'node:test';
import assert from 'node:assert/strict';
import { start, next, fork, recipe, rewind, restore } from '../web/w7/timeline.mjs';
import { policy as previous, rate, estimate } from '../web/w16/advice.mjs';
import { bands, infer, policy } from '../web/w17/evidence.mjs';
import { compareMiss, harvest, seek } from '../web/w17/view.mjs';

function until(pair,tick) {
  while (pair.actual.tick<tick) next(pair);
  return pair;
}
function replay(data) {
  const stream = restore(JSON.parse(JSON.stringify(data)),policy);
  let result;
  do { result = stream.next(); } while (!result.done);
  return result.value;
}

test('four coarse trace bands are contiguous and overlapping departure times remain uncertain',()=>{
  for (let age=0;age<=100;age++) assert.equal(bands.filter(b=>b.min<=age && age<=b.max).length,1);
  for (const [band,b] of bands.entries()) {
    for (const elapsed of [b.min,b.max].filter(Number.isFinite))
      assert.equal(infer({departure:11,tick:11+elapsed,band}),'unknown');
  }
  assert.equal(infer({departure:8,tick:17,band:1}),'changed');
  assert.equal(infer({departure:8,tick:16,band:2}),'stale');
  assert.equal(infer({departure:8,tick:17,band:-1}),'unknown');
});

test('only a positive sighting on this trip can distinguish late arrival from a simultaneous harvest',()=>{
  const trip = {departure:30,tick:40,band:0};
  assert.equal(infer({...trip,saw:40}),'tie');
  assert.equal(infer({...trip,saw:39}),'late');
  for (const saw of [undefined,20,30,41]) assert.equal(infer({...trip,saw}),'changed');
});

test('bare ground resets when food regrows and a new depletion leaves a fresh mark',()=>{
  const w = start(36,policy).actual;
  w.evidence.bareSince.p = 0;
  w.tick = 33;
  policy.prepareTrips(w);
  assert(!Object.hasOwn(w.evidence.bareSince,'p'));
  Object.assign(w.places.p,{stock:0,available:false});
  policy.record(w);
  assert.equal(w.evidence.bareSince.p,33);
});

test('same visible band gives the same evaluation despite different hidden depletion times',()=>{
  const base = until(start(36,policy),1645);
  const run = age=>{
    const p = {...base,actual:structuredClone(base.actual)};
    const w = p.actual;
    assert.equal(w.places.p.stock,0);
    w.evidence.bareSince.p = 1646-age;
    next(p);
    return w.advice.edges.CB.last;
  };
  const result = run(4);
  assert.deepEqual(run(8),result);
  assert.equal(result.cause,'changed');
  assert.equal(result.saw,undefined);
  assert.equal(result.band,1);
  assert(!Object.hasOwn(result,'bareSince'));
  assert.equal(run(9).cause,'unknown');
});

test('the observer can see food without knowing the outcome until actually arriving',()=>{
  const p = until(start(1,policy),4566);
  const w = p.actual, a = w.advice;
  assert.equal(a.pending.D.key,'DB');
  assert.equal(a.pending.D.saw,undefined);
  const before = {...a.edges.DB};
  for (let tick=4567;tick<=4570;tick++) {
    next(p);
    assert.equal(a.pending.D.saw,tick);
  }
  assert.equal(w.residents.D.seen.q.available,true);
  next(p);
  assert.equal(w.residents.D.seen.q.available,false);
  assert.equal(a.pending.D.saw,4570);
  assert.equal(a.edges.DB.tries,before.tries);
  until(p,4572);
  const edge = a.edges.DB;
  assert.equal(edge.last.cause,'late');
  assert.equal(edge.last.weight,0);
  assert.equal(edge.tries,before.tries+1);
  assert.equal(edge.food,before.food);
  assert.equal(rate(edge),rate(before));
});

test('the same initial rating changes by zero, half or one failure depending on evidence',()=>{
  const p = start(1,policy);
  const a = p.actual.advice;
  for (const e of Object.values(a.edges)) assert.equal(rate(e),1/3);
  for (const [tick,key,cause,weight] of [[128,'BD','unknown',0.5],[639,'DC','tie',0],[3439,'AB','stale',1]]) {
    until(p,tick);
    const r = a.edges[key].last;
    assert.deepEqual([r.tick,r.cause,r.weight,r.after],[tick,cause,weight,1/(3+weight)]);
    assert.equal(a.edges[key].tries,1);
  }
});

test('one reclassification changes just the listener’s rating and preserves actual experience',()=>{
  const p = until(start(36,policy),1646);
  assert(!fork(p,'omit','CB'));
  assert(!fork(p,'charge','BC'));
  assert(fork(p,'charge','CB'));
  assert(!fork(p,'charge','CB'));
  const {advice:a,evidence:x,...left} = p.actual, {advice:b,evidence:y,...right} = p.other;
  assert.deepEqual(left,right);
  assert.deepEqual(x.bareSince,y.bareSince);
  assert.equal(x.mode,y.mode);
  assert.deepEqual([a.edges.CB.tries,b.edges.CB.tries],[1,1]);
  assert.deepEqual([rate(a.edges.CB),rate(b.edges.CB)],[1/3,1/4]);
  for (const key in a.edges) if (key!=='CB') assert.deepEqual(a.edges[key],b.edges[key]);
  assert.deepEqual(replay(recipe(p)),p);
  const back = rewind(p);
  assert.deepEqual(back.actual,back.other);
  next(back);
  next(p);
  assert.deepEqual(back,p);
});

test('skipping an uncertain failure retains harvest counts and directional isolation',()=>{
  const p = until(start(1,policy),128);
  assert(fork(p,'omit','BD'));
  const q = p.other.advice.edges.BD;
  assert.equal(q.tries,1);
  assert.equal(q.waived,1);
  assert.equal(rate(q),1/3);
  assert.equal(rate(p.actual.advice.edges.BD),1/3.5);
  assert.deepEqual(p.actual.residents,p.other.residents);
  assert.deepEqual(replay(recipe(until(p,500))),p);
});

test('the same local policy can lead to either a better or a worse paired harvest',()=>{
  for (const [seed,tick,id,decision,better] of [[36,1646,'C',4643,true],[53,3105,'B',3927,false]]) {
    const original = until(start(seed,policy),tick+1);
    const p = compareMiss(original,id,'charge');
    assert.equal(p.action.tick,tick);
    assert.deepEqual(p.actual,original.actual);
    const found = seek(p,()=>next(p),'compare-choice');
    assert.equal(found.id,id);
    assert.equal(p.actual.tick,decision);
    const d = p.divergence;
    assert(d.left.followed && !d.right.followed);
    assert.equal(d.left.place,d.right.place);
    assert.equal(d.left.role,d.right.role);
    assert.equal(d.actual,undefined);
    assert(harvest(p,()=>next(p)));
    assert.deepEqual([d.actual.food,d.other.food],[better,!better]);
    assert.deepEqual(replay(recipe(p)),p);
  }
});

test('full penalties match W16, and pooled advice discounts only this listener’s waived losses',()=>{
  const p = start(36,policy);
  assert(fork(p,'full',null));
  const {evidence,advice,...world} = until(p,5000).other;
  const {advice:old,...legacy} = until(start(36,previous),5000).actual;
  assert.deepEqual(world,legacy);
  assert.equal(evidence.mode,'full');
  for (const k in old.edges) assert.equal(rate(advice.edges[k]),rate(old.edges[k]));
  const q = until(start(1,policy),639);
  assert(fork(q,'combined',null));
  const w = q.other;
  const edges = ['DA','DB','DC'].map(k=>w.advice.edges[k]);
  const expected = edges.reduce((n,e)=>n+e.food,1)/edges.reduce((n,e)=>n+e.tries-(e.waived??0),3);
  for (const peer of ['A','B','C']) assert.equal(estimate(w,w.residents.D,peer),expected);
});

test('an invalid comparison or an earlier version cannot invent a missed trip',()=>{
  const data = recipe(start(1,policy));
  for (const [kind,target] of [['charge','AA'],['charge','BD'],['half','B'],['full','AB']])
    assert.throws(()=>replay({...data,action:{kind,target,tick:0}}),/分支/);
  assert.throws(()=>replay({...data,version:10}),/存档/);
});
