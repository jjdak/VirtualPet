import { NAMES, PLACES } from '../w6/world.mjs';
import { start, next, fork } from '../w7/timeline.mjs';
import { policy, possible, findRound, anchor, evidence } from './goals.mjs';
export { policy, finishPair } from './goals.mjs';

const $ = id=>document.getElementById(id);
const site = id=>PLACES[id].name;
const names = ids=>[...ids].map(id=>NAMES[id]).join('、');
const pct = value=>(value*100).toFixed(1)+'%';
function el(tag,text='') {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}
const currentProof = w=>w.goals.rounds.findLast(r=>r.arrived===w.tick && evidence(r).personal.length);

export const controls = {
  quiet:['听取这条建议','略过这条建议','右边只略过这一条建议。是否赴约、走到门口和其他人的提议都保留。'],
  mean:['按人听取建议','建议权重取平均','从下一场起，右边只在采纳不同地点时使用平均预期。'],
  announce:['双向商量','只报地点','右边从下一场起仍报目的地，召集人不采纳其他人的地点建议。'],
  legacy:['先报地点','临走再定','右边从下一场起沿用 W14，邀请时不报地点。'],
};

export function seek(w,move,kind) {
  for (let i=0;i<4200;i++) {
    move();
    if (kind==='offer') {
      const offer = possible(w).find(e=>e.tick===w.tick);
      if (offer) return {id:offer.id,message:NAMES[offer.id]+'有不同提议，还要看能否赶到。'};
    } else {
      const r = currentProof(w);
      if (r) return {id:r.host,message:'这趟同行中，换成平均预期，召集人就会另选去处。'};
    }
  }
  return {message:'又过了 4200 步，未找到这样的场景。'};
}

// A retrospective comparison retains the actual trajectory and its latest
// tick. Rebuild the fork when that guest spoke, before the route was chosen.
export function compareReply(pair,id) {
  const r = currentProof(pair.actual);
  if (!r) return fork(pair,'quiet',id) ? pair : null;
  const reply = evidence(r).personal.find(e=>e.id===id);
  if (!reply || pair.action) return null;
  const copy = start(pair.actual.seed,pair.policy);
  while (copy.actual.tick<reply.tick) next(copy);
  if (!fork(copy,'quiet',id)) return null;
  while (copy.actual.tick<pair.actual.tick) next(copy);
  return copy;
}

function display(w,source) {
  if (source) return findRound(w,source);
  const rounds = w.goals.rounds;
  return currentProof(w) ?? rounds.findLast(r=>r.replies.some(e=>e.yes && e.tick===w.tick && e.place!==r.proposal)) ??
    rounds.findLast(r=>r.arrived===w.tick || r.tick===w.tick) ?? rounds.at(-1);
}

function placeLabel(place) {
  const span = el('span',site(place));
  span.dataset.site = place;
  return span;
}

function panel(w,label,source) {
  const box = el('div');
  const r = display(w,source);
  box.append(el('b',label));
  if (!r) {
    box.append(el('p',w.goals.mode==='legacy'?'临出发才决定地点，可在下方看集合经过。':'还没人提议。可以先听听大家想去哪里。'));
    return box;
  }
  const host = NAMES[r.host];
  const line = el('p',r.start+' 步 · '+host+'提议去');
  line.append(placeLabel(r.proposal));
  box.append(line);
  for (const e of r.replies) {
    const row = el('p',NAMES[e.id]);
    if (!e.yes) row.append('婉拒了邀请');
    else if (e.place===r.proposal) row.append('也想去那里');
    else row.append('更想去',placeLabel(e.place));
    if (e.quiet) row.append(' · 这条建议被略过');
    if (e.yes && e.present===false) row.append(' · 未参与选址');
    box.append(row);
  }
  if (!r.tick) {
    box.append(el('small','还在等候，出发前仍可能改变主意。'));
    return box;
  }
  const route = el('div');
  route.className = 'route';
  for (const [title,key] of [['邀请时','proposal'],['临走独自选','solo'],['实际出发','final']]) {
    const stage = el('div');
    stage.append(el('small',title),placeLabel(r[key]));
    route.append(stage);
  }
  box.append(route);
  const proof = evidence(r);
  const basis = w.advice && w.advice.mode!=='kindness' ? '路线预期' : '分粮预期';
  for (const e of r.replies.filter(e=>e.present)) {
    box.append(el('small',NAMES[e.id]+'独自选会去'+site(e.solo)+'，最终去'+site(e.final)+'。'));
  }
  if (r.changed) {
    const reason = r.solo===r.proposal ? '听了建议后改道。' : '等待中原计划已变，建议又改变了选择。';
    box.append(el('p',host+reason));
  } else if (r.solo!==r.proposal) box.append(el('p',host+'自己也会改变原计划。'));
  else if (r.members.length>1 && r.replies.every(e=>!r.members.includes(e.id) || e.solo===r.final))
    box.append(el('p','即使各自选择，同行的人也会去同一个地方。'));
  if (r.arrived && proof.together.length) {
    for (const e of proof.together) {
      const detail = el('p',NAMES[e.id]+'的建议 · 单独去掉会去'+site(e.without)+'。'+
        (e.weight===r.mean ? '对这人的'+basis+'刚好等于平均值 '+pct(r.mean)+'。' :
          '把对这人的'+basis+'从 '+pct(e.weight)+' 换为平均值 '+pct(r.mean)+'，会去'+site(e.average)+'。'));
      if (proof.personal.includes(e)) detail.className='decisive';
      box.append(detail);
    }
  }
  const outcome = r.arrived && r.members.length===1 ? r.tick+' 步 · '+host+'独自出发，'+r.arrived+' 步抵达'+site(r.final)+(r.empty?'，扑空':'，采到了食物') :
    r.arrived ? r.arrived+' 步 · '+names(r.members)+'一起抵达'+site(r.final)+
    (r.empty?'，'+names(r.empty)+'扑空':'，每人都有收获') :
    r.tick+' 步 · '+(r.members.length===1 ? host+'独自出发' : names(r.members)+'结伴上路');
  box.append(el('strong',outcome));
  return box;
}

export function render(pair,labels) {
  const w = pair.actual, t = w.goals.totals;
  const found = currentProof(w);
  const replies = found ? evidence(found).personal : possible(w);
  const picker = $('speaker'), last = picker.value;
  picker.replaceChildren(...replies.map(e=>new Option(NAMES[e.id]+' · '+site(e.place),e.id)));
  if (replies.some(e=>e.id===last)) picker.value=last;
  picker.hidden = replies.length<2;
  $('quiet').disabled = !replies.length;
  $('quiet').textContent = replies.length===1 ? '对照略过'+NAMES[replies[0].id]+'的建议' : '对照略过一条建议';
  $('goal-note').textContent = found ? '可以回到当时，只让另一边略过这条建议。' :
    replies.length ? '两边都会赴约。只让一边忽略这条地点建议，会一起走吗？' :
    '先听一条不同提议，或直接找一次因个人信任而改道的同行。';
  const original = anchor(pair);
  $('outcome').hidden = !original;
  let pinned = null;
  if (original) {
    const rounds = [w,pair.other].map(side=>findRound(side,original));
    const over = rounds.every(r=>!r || (r.arrived && r.arrived<w.tick));
    if (!over) pinned = original;
    $('outcome').textContent = over ? '回看这次对照' : '看两边结果';
  }
  $('goal-count').textContent = (pair.other?'左边 · ':'')+'采纳后同行 '+t.shared+' 趟 · 个人信任改变选择 '+t.personal+' 趟';
  $('plans').replaceChildren(...labels.map((label,i)=>panel(i?pair.other:w,label,pinned)));
}
