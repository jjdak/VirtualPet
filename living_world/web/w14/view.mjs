import { NAMES, PLACES } from '../w6/world.mjs';
import { period } from '../w8/relations.mjs';
import { lasting } from '../w10/learning.mjs';
export { policy } from './gathering.mjs';

const $ = id => document.getElementById(id);
const names = key => [...key].map(id=>NAMES[id]).join('、');
const pct = n => (n*100).toFixed(1)+'%';
const node = (tag,text='') => {
  const n = document.createElement(tag);
  n.textContent = text;
  return n;
};
export const active = (w,id) => w.rally.active[w.residents[id].rally] ?? Object.values(w.rally.active)[0];

export function focus(w,p) {
  if (!p.rally) return null;
  const m = w.rally.active[p.rally];
  if (p.id === m.host) {
    const guests = m.guests.map(g=>NAMES[g.id]).join('、');
    return {cue:'wait',summary:(guests ? guests+'答应过来' : '还没人答应')+'，最多再等 '+(m.end-w.tick)+' 步。'};
  }
  const g = m.guests.find(g=>g.id===p.id);
  return g.arrived === null ? {cue:'seek',summary:'答应了邀请，正去'+NAMES[m.host]+'家门口。'} :
    {cue:'wait',summary:'到了'+NAMES[m.host]+'家，在等大家一起走。'};
}

const same = (a,b) => a.host === b.host && a.start === b.start;
const finished = e => e.type === 'arrive' || e.type === 'alone';
function original(pair) {
  if (pair.action?.kind === 'extend') return pair.before.rally.active[pair.action.target];
}

export function seek(pair,id,move,kind) {
  const w = pair.actual, target = original(pair) ?? active(w,id);
  const waiting = original(pair) ? [w,pair.other] : [w];
  const matches = {
    call:e=>e.type==='open',
    reply:e=>e.type==='invite' && e.changed,
    trio:e=>e.type==='arrive' && e.members.length===3,
  };
  for (let n=0;n<period;n++) {
    move();
    if (kind === 'result') {
      if (waiting.every(side=>side.rally.events.some(e=>finished(e) && same(e,target))))
        return {id:target.host,message:'这场集合已结束。下方记录从邀请到散去或抵达的经过。'};
      continue;
    }
    const e = w.rally.events.findLast(e=>e.tick===w.tick && matches[kind](e));
    if (e) return {id:e.id ?? e.host,message:{
      call:pair.action ? '已停在新的集合开始时。' : '集合开始了。你可以让召集人多等三步，也可以继续看。',
      reply:'保持饥饿、性格和抽样相同，只换成平均预期，这次答复会改变。',
      trio:'三人一起抵达了。看看每个人有没有采到食物。',
    }[kind]};
  }
  return {message:'又过了 '+period+' 步，未找到符合条件的事件。'};
}

function describe(e) {
  const id = NAMES[e.id], host = NAMES[e.host];
  switch (e.type) {
    case 'open': return host+'在自家门口召集同伴';
    case 'invite': return host+'邀请'+id+'，'+id+(e.yes?'答应了':'婉拒了')+
      (e.changed ? '。对'+host+'的预期为 '+pct(e.support)+'，若用平均值 '+pct(e.mean)+(e.yes?' 则会拒绝':' 则会答应') : '');
    case 'wait': return host+'留在门口等候';
    case 'met': return id+'到门口了';
    case 'timeout': return id+(e.id===e.host?'等到集合期限':'等不及了，自己先走');
    case 'hungry': return id+'饿了，先去觅食';
    case 'full': return '三人到齐，各自选去处';
    case 'separate': return id+'分头去觅食';
    case 'alone': return host+'独自出发';
    case 'depart': return names(e.members)+'结伴去'+PLACES[e.place].name;
    case 'arrive': return names(e.members)+'一起抵达'+PLACES[e.place].name+'，'+(e.empty?names(e.empty)+'扑空':'每人都有收获');
  }
}

function panel(w,label,selected,pinned) {
  const box = node('div');
  const {events,totals,windows} = w.rally;
  const here = events.filter(e=>e.tick===w.tick);
  const recent = here.findLast(e=>e.type==='invite' && e.changed && e.id===selected) ??
    here.findLast(e=>e.host===selected) ?? events.at(-1);
  const current = pinned ?? recent;
  box.append(node('b',label));
  if (current) {
    for (const e of events.filter(e=>same(e,current))) {
      const text = describe(e);
      if (!text) continue;
      const line = node('div');
      line.dataset.kind = e.type;
      line.append(node('small',e.tick+' 步'),node('span',text));
      box.append(line);
    }
  } else box.append(node('p',w.rally.mode==='off'?'没有主动召集，仍可自行拜访。':'等一位居民在门口招呼同伴。'));
  box.append(node('small','累计召集 '+totals.open+' 场 · '+totals.yes+' 人次答应 · '+totals.met+' 人次到场 · 三人到齐 '+totals.full+' 场 · 三人抵达 '+totals.trio+' 趟'));
  for (const [i,frame] of w.learning.periods.entries()) {
    const trips = frame.trios.map(key=>names(key)+'（集合 '+(windows[i].counts[key] ?? 0)+' 趟）');
    box.append(node('p',frame.end-period+1+'–'+frame.end+' 步 · '+(trips.join(' / ') || '未见三人同行')));
  }
  const stable = lasting(w.learning.periods,'trios');
  if (windows.length===3) box.append(node('strong','稳定同行 · '+(stable.map(names).join(' / ')||'暂无')));
  return box;
}

export function render(pair,id,labels) {
  const w = pair.actual, m = active(w,id), anchor = original(pair);
  $('extend').disabled = !m;
  $('extend').textContent = m ? '让'+NAMES[m.host]+'多等三步' : '等集合开始后再干预';
  $('call-note').textContent = m ? NAMES[m.host]+'打算等到第 '+m.end+' 步。多等一会儿，能多等到一位同伴吗？' :
    '点「看下次集合」跟随召集人，也可以从现在开始对照两种世界。';
  $('result').hidden = !m && !anchor;
  $('result').textContent = anchor && w.tick > anchor.end+3 ? '回看干预结果' : '看这次结果';
  const settled = anchor && [w,pair.other].every(side =>
    side.rally.events.some(e=>same(e,anchor) && finished(e) && e.tick<w.tick));
  const pinned = anchor && !pair.pending && !settled && w.rally.events.some(e=>same(e,anchor)) ? anchor : null;
  $('round').textContent = pinned ? '第 '+anchor.start+' 步，'+NAMES[anchor.host]+'召集同伴。原定等到第 '+anchor.end+
    ' 步，左边可等到第 '+(anchor.end+3)+' 步。' : m ? NAMES[m.host]+'正在等同伴。'+focus(w,w.residents[m.host]).summary :
    '居民可以婉拒，也可以在等候中先走。下方只记录真实发生的集合。';
  if (pinned) {
    const outcomes = [w,pair.other].map(side => side.rally.events.find(e=>same(e,pinned) && finished(e)));
    if (outcomes.every(Boolean)) {
      const outcome = e => e.type==='alone' ? '独自出发' : '和'+names(e.members.replace(e.host,''))+'一起抵达';
      $('round').textContent += '多等时'+outcome(outcomes[0])+'，按原计划时'+outcome(outcomes[1])+'。';
    }
  }
  $('meetings').replaceChildren(...labels.map((label,i)=>panel(i?pair.other:w,label,id,pinned)));
}
