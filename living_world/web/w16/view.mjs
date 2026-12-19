import { NAMES, PLACES } from '../w6/world.mjs';
import { start, next, fork } from '../w7/timeline.mjs';
import { outlook } from '../w7/survival.mjs';
import { ids, trust } from '../w8/relations.mjs';
import { policy, rate, estimate } from './advice.mjs';
export { policy };

const $ = id=>document.getElementById(id);
const pct = value=>Math.round(value*100)+'%';
const site = id=>PLACES[id].name;
function el(tag,text='') {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
}

export const controls = {
  omit:['记下扑空','略过一次学习','两边都去了，也都没采到。右边只略过这一次对带路人的路线评价，地点记忆与分粮经历照旧。'],
  kindness:['分开判断','按分粮经验听劝','从现在起，右边用分粮预期判断是否听取路线建议，沿用 W15 的选择方式。'],
  combined:['分别记住每个人','合看路线成绩','从现在起，右边每人把自己听劝后的成绩合在一起，不再区分是谁建议的。'],
};

function scene(pair,id) {
  const a = pair.actual.advice;
  if (pair.action?.kind==='omit' && pair.action.target[0]===id) {
    const key = pair.action.target;
    return {miss:pair.before.advice.results.find(e=>e.key===key),
      choice:pair.divergence?.left ?? a.choices.find(c=>c.key===key && c.unique)};
  }
  const miss = a.results.find(r=>!r.food && r.key[0]===id);
  if (miss) return {miss};
  const choice = a.lastSplit;
  return choice?.key[0]===id ? {miss:choice.last,choice} : {};
}

export function compareMiss(pair,id) {
  if (pair.action) return null;
  const {miss} = scene(pair,id);
  if (!miss) return null;
  const copy = start(pair.actual.seed,policy);
  while (copy.actual.tick<miss.tick) next(copy);
  if (!fork(copy,'omit',miss.key)) return null;
  while (copy.actual.tick<pair.actual.tick) next(copy);
  return copy;
}

export function harvest(pair,move) {
  const d = pair.divergence;
  if (!d) return;
  for (let i=0;i<48 && pair.divergence===d && !(d.actual && d.other);i++) move();
  return d.actual && d.other;
}

export function seek(pair,move,kind) {
  const key = pair.action?.target;
  for (let i=0;i<8400;i++) {
    move();
    const a = pair.actual.advice;
    if (kind==='failed') {
      const miss = a.results.find(e=>!e.food);
      if (miss) return {id:miss.key[0],message:'听从建议后没采到食物。'+(pair.action?'':'可以让右边略过这一次学习。')};
    } else if (kind==='split') {
      if (a.lastSplit?.tick===pair.actual.tick) return {id:a.lastSplit.key[0],message:'还会主动找这位同伴，这次却选了别处。'};
    } else if (kind==='revisit') {
      if (a.contacts.some(c=>c.key===key)) return {id:key[0],message:'扑空之后，又一次主动联系了对方。'};
    } else if (pair.divergence) {
      return {id:key[0],message:'同一步听到同一个人提出同一个地方，两边却各走了一条路。'};
    }
  }
  return {message:'又过了 8400 步，没有找到符合条件的场景。'};
}

function story(pair,miss,choice) {
  if (!miss) return [el('li','先看一次听劝后扑空，或直接找一次仍来往却没听劝的选择。')];
  const [from,to] = miss.key, who = NAMES[from], peer = NAMES[to];
  const e = pair.actual.advice.edges[miss.key];
  const rows = [];
  function add(tick,line) {
    const row = el('li');
    row.append(el('small',tick+' 步'),el('span',line));
    rows.push({tick,row});
  }
  add(miss.tick,who+'听'+peer+'的建议去了'+site(miss.place)+'，没采到。路线预期 '+pct(miss.before)+' → '+pct(miss.after)+'。');
  const {gift,contact} = choice ?? {gift:e.help,contact:e.contact};
  if (gift) add(gift.tick,peer+'分给'+who+'一份粮。');
  if (contact?.tick>miss.tick) add(contact.tick,who+(contact.kind==='visit'?'又主动去找':'又主动邀请了')+peer+'。');
  if (choice) {
    const d = pair.divergence?.left===choice ? pair.divergence : null;
    let line = peer+'提议去'+site(choice.place)+'。'+who+(pair.other?'在左边':'')+'去了'+site(choice.actual)+'。';
    if (d) line+='右边去了'+site(d.right.actual)+'。';
    if (choice.changed && choice.last.tick===miss.tick)
      line+='只把当时的路线预期调回 '+pct(miss.before)+'，就会去'+site(choice.place)+'。';
    add(choice.tick,line);
    for (const [side,label] of [['actual','左边'],['other','右边']]) {
      const result = d?.[side];
      if (result) add(result.tick,label+'的'+who+'到了'+site(result.place)+(result.food?'，采到了食物。':'，扑空了。'));
    }
  }
  return rows.sort((a,b)=>a.tick-b.tick).map(r=>r.row);
}

export function panel(w,id,label,focus) {
  const box = el('div'), p = w.residents[id];
  box.append(el('b',label));
  for (const peer of ids.filter(k=>k!==id)) {
    const e = w.advice.edges[id+peer], row = el('div');
    if (peer===focus) row.className = 'highlight';
    row.append(el('b',NAMES[peer]),el('span','会分粮 '+pct(w.social.individual?trust(p,peer):outlook(p))),
      el('span',(w.evidence?'路线评分 ':'能采到 ')+pct(rate(e))));
    let note = e.tries ? '听从后采到 '+e.food+' / '+e.tries+' 趟' : '尚无听从后的收获记录';
    if (w.evidence && e.tries>e.food) note+=' · 计入失败 '+(e.tries-e.food-(e.waived ?? 0))+' 次';
    if (w.advice.mode!=='separate') note+=' · 实际选址用 '+pct(estimate(w,p,peer));
    row.append(el('small',note));
    box.append(row);
  }
  return box;
}

export function render(pair,id,labels) {
  const {miss,choice} = scene(pair,id);
  const paired = pair.action?.kind==='omit';
  $('judges').textContent = NAMES[id]+'的两种判断';
  $('observed').textContent = choice?.leader ? '当时最看好'+NAMES[choice.key[1]]+'会分粮' : '当前预期 · 含初始经验';
  $('chain').replaceChildren(...story(pair,miss,choice));
  $('estimates').replaceChildren(...labels.map((label,i)=>panel(i?pair.other:pair.actual,id,label,miss?.key[1])));
  $('omit').disabled = !miss;
  $('advice-note').textContent = miss ? '回到第 '+miss.tick+' 步，看看'+NAMES[id]+'还会不会听'+NAMES[miss.key[1]]+'的建议。' :
    '先找到一次听劝后扑空，再试着改变这段经验。';
  for (const key of ['revisit','compare-choice']) $(key).hidden = !paired;
  $('route-outcome').hidden = !pair.divergence || Boolean(pair.divergence.actual && pair.divergence.other);
  for (const key of ['failed','split']) $(key).hidden = paired;
}
