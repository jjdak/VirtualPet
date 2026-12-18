import test from 'node:test';
import assert from 'node:assert/strict';
import { decide } from '../web/w6/world.mjs';
import { start, next, fork, recipe, rewind, restore } from '../web/w7/timeline.mjs';
import { policy as previous } from '../web/w14/gathering.mjs';
import { policy, possible, evidence, finishPair } from '../web/w15/goals.mjs';
import { compareReply } from '../web/w15/view.mjs';

function until(p,tick) {
  while (p.actual.tick<tick) next(p);
  return p;
}
function load(p) {
  const stream = restore(JSON.parse(JSON.stringify(recipe(p))),policy);
  let frame;
  do { frame = stream.next(); } while (!frame.done);
  return frame.value;
}

test('a proposal is not a trip, and a prediction does not consume the player hint',()=>{
  const w = start(80,policy).actual;
  w.hint = {status:'pending',tick:0,place:'p'};
  const snapshot = structuredClone(w);
  decide(w,w.residents.B);
  assert.deepEqual(w,snapshot);
  const p = until(start(80,policy),4);
  assert.equal(p.actual.residents.C.tripCount,0);
  assert.equal(p.actual.rally.active.C.talk.proposal,'q');
  assert.deepEqual(possible(p.actual).map(v=>v.id),['A']);
  assert(!fork(p,'quiet','D'));
  assert(!fork(p,'quiet','C'));
  assert(fork(p,'quiet','A'));
  assert(!fork(p,'extend','C'));
  assert.deepEqual(load(p),p);
});

test('changing one proposal preserves other speakers, acceptance and the trip to the door',()=>{
  const p = until(start(2,policy),4);
  const [first,second] = possible(p.actual);
  assert(fork(p,'quiet',second.id));
  assert.deepEqual(possible(p.other)[0],first);
  assert.equal(possible(p.other)[1].quiet,true);
  assert.equal(second.quiet,undefined);
  for (const id of ['A','B','C','D']) assert.deepEqual(p.actual.residents[id],p.other.residents[id]);
  const [a,b] = finishPair(p);
  assert.deepEqual(a.replies.map(e=>e.present),b.replies.map(e=>e.present));
  assert.equal(a.tick,b.tick);
  assert.equal(a.solo,b.solo);
  assert.equal(a.replies.find(v=>v.id===second.id).without,b.final);
});

test('guest advice can change the route without any personal advantage',()=>{
  const p = until(start(80,policy),4);
  assert(fork(p,'quiet','A'));
  const [a,b] = finishPair(p);
  assert.deepEqual([a.proposal,a.solo,a.final,a.members,a.arrived],['q','q','p','AC',13]);
  assert.deepEqual([b.final,b.members,b.arrived],['q','ACD',22]);
  assert.equal(evidence(a).pivotal.length,1);
  assert.equal(evidence(a).personal.length,0);
  assert.equal(p.actual.goals.totals.shared,1);
  assert.equal(p.other.goals.totals.shared,0);
  assert.deepEqual(until(rewind(p),22),p);
  assert.deepEqual(load(p),p);
});

test('a guest can disagree at departure and the host can arrive alone',()=>{
  const p = until(start(1,policy),6);
  fork(p,'quiet','B');
  const [a,b] = finishPair(p);
  assert(a.changed);
  assert.equal(a.members,'D');
  assert.equal(a.arrived,18);
  assert.equal(a.replies[0].final,'r');
  assert.equal(b.members,'BD');
  assert.equal(p.actual.goals.totals.shared,0);
});

test('withdrawn guests contribute no advice, and waiting alone can change an earlier plan',()=>{
  const p = until(start(1,policy),26);
  fork(p,'quiet','D');
  const [a,b] = finishPair(p);
  const reply = a.replies.find(e=>e.id==='D');
  assert.equal(reply.present,false);
  assert.equal(reply.weight,undefined);
  assert.equal(a.final,b.final);
  const q = until(start(3,policy),28);
  fork(q,'quiet','D');
  const [c,d] = finishPair(q);
  assert.notEqual(c.proposal,c.final);
  assert.equal(c.final,c.solo);
  assert.equal(c.final,d.final);
  assert.deepEqual(c.backers,[]);
});

test('retrospective fork isolates a real suggestion and follows even the solo harvest',()=>{
  const p = until(start(15021,policy),1373);
  const r = p.actual.goals.rounds.find(r=>r.start===1363);
  const [v] = evidence(r).personal;
  assert.equal(v.id,'C');
  assert.equal(v.average,'p');
  assert.equal(v.alternatives.A.place,'p');
  assert.equal(v.alternatives.D.place,'p');
  const q = compareReply(p,'C');
  assert.deepEqual(p.actual,q.actual);
  assert.equal(p.action,null);
  const [a,b] = finishPair(q);
  assert.deepEqual([a.members,a.empty,a.arrived],['BC','B',1373]);
  assert.deepEqual([b.members,b.empty,b.arrived],['B','',1375]);
  assert.equal(a.solo,b.final);
  assert.deepEqual(load(q),q);
});

test('exploration and a known empty destination override even strong suggestions',()=>{
  const w = start(5,policy).actual, p = w.residents.B;
  p.traits.curiosity=1;
  const place = decide(w,p).place;
  assert.equal(decide(w,p,null,{q:999}).place,place);
  p.traits.curiosity=0;
  p.seen.q={available:false,tick:w.tick};
  assert.notEqual(decide(w,p,null,{q:999}).place,'q');
});

for (const kind of ['mean','announce','legacy']) {
  test(kind+' applies only to future meetings, survives rewind and does not change old saves',()=>{
    const p = until(start(80,policy),4);
    assert(fork(p,kind,null));
    assert.equal(p.other.rally.active.C.talk.mode,'personal');
    until(p,13);
    assert.deepEqual(p.actual.goals.rounds[0],p.other.goals.rounds[0]);
    until(p,1300);
    assert.deepEqual(load(p),p);
    assert.deepEqual(until(rewind(p),1300),p);
    assert.throws(()=>restore(recipe(p),previous).next());
  });
}

test('legacy matches W14 and invalid cross-version or fabricated speakers cannot be loaded',()=>{
  const p = start(1,policy), old = start(1,previous);
  fork(p,'legacy',null);
  assert.throws(()=>restore({...recipe(p),action:{kind:'quiet',tick:0,target:'B'}},policy).next());
  assert(!fork(old,'quiet','A'));
  until(p,4200);
  until(old,4200);
  const w = structuredClone(p.other);
  delete w.goals;
  assert.deepEqual(w,old.actual);
});

test('an arrival counts once, logs stay bounded and food stays conserved',()=>{
  for (const seed of [80,15021,15068,15098]) {
    const p = start(seed,policy), w = p.actual;
    let shared=0, personal=0;
    for (let i=1;i<=4200;i++) {
      next(p);
      for (const r of w.goals.rounds.filter(r=>r.arrived===w.tick)) {
        if (r.solo!==r.proposal || r.final===r.solo) continue;
        const joins = r.replies.filter(v=>v.present && v.place===r.final && r.members.includes(v.id));
        if (joins.length) shared++;
        if (joins.some(v=>v.average!==r.final && v.without!==r.final)) personal++;
      }
      assert.equal(w.goals.totals.shared,shared);
      assert.equal(w.goals.totals.personal,personal);
      const stock = Object.values(w.places).reduce((n,s)=>n+s.stock,0);
      const packs = Object.values(w.residents).reduce((n,a)=>n+a.pack,0);
      assert.equal(stock+packs+w.food.eaten,w.food.initial+w.food.grown+w.food.donated);
      assert(w.goals.rounds.length<=24);
    }
  }
});
