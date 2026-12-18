import { NAMES, PLACES } from '../w6/world.mjs';
import { next } from '../w7/timeline.mjs';
import { companions } from './outings.mjs';
export { policy } from './outings.mjs';

const names = ids => [...ids].map(id => NAMES[id]).join('、');
const node = (type, label) => {
  const n = document.createElement(type);
  n.textContent = label;
  return n;
};

export function focus(p) {
  if (p.party) {
    const withWhom = names(p.party.members.replace(p.id, ''));
    return { cue: 'together', summary: '正和' + withWhom + '一起去' + PLACES[p.target].name + '。' };
  }
  if (!p.visit) return null;
  const v = p.visit;
  return v.waited
    ? { cue: 'wait', summary: '在' + NAMES[v.host] + '家门口等了 ' + v.waited + ' 步。' }
    : { cue: 'seek', summary: '正去找' + NAMES[v.host] + '一起出发。' };
}

export function visitNote(v) {
  return '第 ' + v.start + ' 步去找' + NAMES[v.host] + '。此前在附近相处了 ' + v.nearby +
    ' 步，预期向对方求助有 ' + Math.round(v.trust * 100) + '% 的机会收到粮。这次最多等 ' +
    v.patience + ' 步，实际等了 ' + v.waited + ' 步。';
}

function describe(e) {
  const actor = NAMES[e.actor], host = NAMES[e.host];
  switch (e.type) {
    case 'seek': return actor + '动身去找' + host;
    case 'meet': return actor + '在门口见到了' + host;
    case 'wait': return actor + '在' + host + '门口等候';
    case 'timeout': return actor + '等不及了，独自出发';
    case 'hungry': return actor + '肚子饿了，先去找吃的';
    case 'decline': return host + '婉拒了' + actor + '的同行邀请';
    case 'different': return actor + '另有打算，自己去' + PLACES[e.place].name;
    case 'depart': return names(e.members) + '结伴去' + PLACES[e.place].name;
    case 'arrive': return names(e.members) + '一起抵达' + PLACES[e.place].name +
      (e.empty ? '，' + names(e.empty) + '扑空了' : '，每人都采到了食物');
  }
}

export function trail(w, label) {
  const o = w.outings;
  document.getElementById('trip-count').textContent = label + '已同行抵达 ' + o.completed + ' 趟';
  document.getElementById('footsteps').replaceChildren(...o.events.slice(-6).reverse().map(e => {
    const line = node('li', describe(e));
    line.dataset.kind = e.type;
    line.prepend(node('small', '第 ' + e.tick + ' 步'));
    return line;
  }));
  if (!o.events.length) {
    const line = o.mode === 'solo' ? '各自出发，沿途仍可相互帮助。' : '居民会去熟悉的人家门口，看看能不能一起出发。';
    document.getElementById('footsteps').append(node('li', line));
  }
}

export function periodNotes(box, w) {
  const info = companions(w);
  const o = w.outings;
  box.append(node('small', '出门找人 ' + o.visits + ' 次 · 等过 ' + o.waits + ' 次 · 同行抵达 ' + o.completed + ' 趟'));
  if (info.windows.length < 2) return;
  box.append(node('strong', info.journeys.length ? '持续同行　' + info.journeys.map(names).join(' / ') : '暂无持续同行的搭档'));
  for (const pair of info.journeys) {
    const counts = info.windows.map(win => win.journeys[pair]);
    box.append(node('small', names(pair) + '两段分别同行 ' + counts.join('、') + ' 趟'));
  }
  box.append(node('small', info.trios.length ? '持续三人同行　' + info.trios.map(names).join(' / ') : '暂无持续三人同行'));
}

// A private preview locates a real journey. Only advancing the live pair
// changes the save. Never project the preview's relationships onto the UI.
export function previewTrip(pair, limit) {
  const { policy, ...state } = pair;
  const preview = { ...structuredClone(state), policy };
  const start = pair.actual.tick;
  for (let i = 0; i < limit; i++) {
    next(preview);
    const w = preview.actual;
    const trip = w.outings.events.findLast(e => e.type === 'depart' && e.tick === w.tick);
    if (!trip) continue;
    if (trip.rally) return { begin:Math.max(start,trip.rally), actor:trip.host, departure:trip.tick };
    const visits = [...trip.members].filter(id => id !== trip.host)
      .map(id => ({ id, tick: w.residents[id].lastVisit.start })).sort((a, b) => a.tick - b.tick);
    return { begin: Math.max(start, visits[0].tick), actor: visits[0].id, departure: trip.tick };
  }
  return null;
}
