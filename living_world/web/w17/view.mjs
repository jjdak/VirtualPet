import { NAMES, PLACES } from '../w6/world.mjs';
import { start, next, fork } from '../w7/timeline.mjs';
import { controls as prior, panel, seek as seekPrior } from '../w16/view.mjs';
import { bands, policy } from './evidence.mjs';
export { policy };
export { harvest } from '../w16/view.mjs';

const $ = id=>document.getElementById(id);
const pct = n=>Math.round(n*100)+'%';
const site = id=>PLACES[id].name;
const paired = pair=>['omit','charge'].includes(pair.action?.kind);
const titles = {late:'可能来晚了',tie:'同一步被采空',changed:'途中有变化',stale:'建议可能过时',unknown:'线索不足'};
const reasons = {
  late:'路上亲眼见过食物，到达时已经没有了。',
  tie:'迈出最后一步前还有粮。到自己采时，最后一份已经没了。',
  changed:'痕迹比这趟路程短，途中有人采过。出发时可能就没粮，后来又长了出来。',
  stale:'痕迹比这趟路程还久。出发时这里可能已经空了。',
  unknown:'痕迹的时间范围跨过出发时刻，分不清是出发前还是路上被采空。',
};

export const controls = {
  ...prior,
  charge:['按现场线索','这次全扣','两边都保留扑空经历。右边只把这一次按完整失败计入，以后仍看现场线索。'],
  omit:['按现场线索','这次不扣','两边都没采到。右边只在路线评分时略过这一次失败。'],
  full:['按现场线索','以后每次全扣','从现在起，右边每次听劝扑空都计一次失败，原有记录保留。'],
  half:['按现场线索','以后每次扣一半','从现在起，右边每次听劝扑空都计半次失败，原有记录保留。'],
};

function current(pair,id) {
  if (paired(pair) && pair.action.target[0]===id)
    return pair.before.advice.results.find(e=>e.key===pair.action.target);
  const w = pair.actual, c = w.advice.lastSplit;
  if (c?.tick===w.tick && c.key[0]===id) return c.last;
  return w.evidence.recent[id];
}

export function compareMiss(pair,id,kind) {
  if (pair.action) return null;
  const miss = current(pair,id);
  if (!miss) return null;
  const copy = start(pair.actual.seed,pair.policy);
  while (copy.actual.tick<miss.tick) next(copy);
  if (!fork(copy,kind,miss.key)) return null;
  while (copy.actual.tick<pair.actual.tick) next(copy);
  return copy;
}

export function seek(pair,move,kind) {
  if (kind!=='failed') return seekPrior(pair,move,kind);
  const clue = $('clue').value;
  for (let i=0;i<8400;i++) {
    move();
    const miss = pair.actual.advice.results.find(r=>!r.food &&
      (clue==='any' || clue===r.cause || (clue==='waived' && r.weight===0)));
    if (miss) return {id:miss.key[0],message:NAMES[miss.key[0]]+'扑空了。'+reasons[miss.cause]};
  }
  return {message:'又过了 8400 步，没有遇到这种情况。'};
}

function line(tick,text) {
  const row = document.createElement('li');
  const when = document.createElement('small');
  when.textContent = tick+' 步';
  row.append(when,document.createTextNode(text));
  return {tick,row};
}

function story(pair,r) {
  const [id,peer] = r.key;
  const who = NAMES[id], guide = NAMES[peer];
  const rows = [line(r.departure,who+'听'+guide+'的建议，出发去'+site(r.place)+'。')];
  if (r.saw) rows.push(line(r.saw,who+'在视野内看到了食物。'));
  const band = bands[r.band];
  const age = Number.isFinite(band.max) ? band.min+'–'+band.max : '至少 '+band.min;
  rows.push(line(r.tick,'走了 '+(r.tick-r.departure)+' 步，没采到。采摘痕迹'+band.name+'（'+age+' 步）。'));
  const fixed = paired(pair) && pair.action.target===r.key;
  const alt = fixed && !pair.pending && (pair.action.kind==='charge' ? 1 : 0);
  const rating = '路线评分 '+pct(r.before)+' → '+pct(r.after)+'，计 '+r.weight+' 次失败。';
  const edge = pair.before?.advice.edges[r.key];
  const other = alt!==false ? '右边计 '+alt+' 次，评分 '+
    pct((1+edge.food)/(3+edge.tries-edge.waived-r.weight+alt))+'。' : '';
  rows.push(line(r.tick,reasons[r.cause]+rating+other));
  const d = fixed && pair.divergence;
  if (d) {
    rows.push(line(d.left.tick,guide+'建议去'+site(d.left.place)+'。左边的'+who+'选了'+site(d.left.actual)+'，右边选了'+site(d.right.actual)+'。'));
    for (const [side,label] of [['actual','左边'],['other','右边']]) {
      const result = d[side];
      if (result) rows.push(line(result.tick,label+'的'+who+'到了'+site(result.place)+(result.food?'，采到了食物。':'，扑空了。')));
    }
  } else {
    const contact = pair.actual.advice.edges[r.key].contact;
    if (contact?.tick>r.tick) rows.push(line(contact.tick,who+(contact.kind==='visit'?'又去找':'又邀请了')+guide+'。'));
    const c = pair.actual.advice.choices.find(c=>c.key===r.key && c.unique);
    if (c) rows.push(line(c.tick,guide+'提议去'+site(c.place)+'，'+who+'选择了'+site(c.actual)+'。'));
  }
  return rows.sort((a,b)=>a.tick-b.tick).map(item=>item.row);
}

export function render(pair,id,labels) {
  const miss = current(pair,id), pinned = paired(pair);
  $('judges').textContent = NAMES[id]+(miss?'的判断 · '+titles[miss.cause]:'的判断');
  $('observed').textContent = miss?'对'+NAMES[miss.key[1]]+'的路线建议':'还没遇到听劝后扑空';
  const prompt = pinned ? '选中'+NAMES[pair.action.target[0]]+'可以回看这次扑空。' :
    '选一种线索，点「找下一次」。看居民怎样判断一次扑空。';
  $('chain').replaceChildren(...(miss?story(pair,miss):[line(pair.actual.tick,prompt).row]));
  $('estimates').replaceChildren(...labels.map((label,i)=>panel(i?pair.other:pair.actual,id,label,miss?.key[1])));
  $('decision').hidden = Boolean(pair.action || !miss);
  $('charge').hidden = miss?.weight===1;
  $('omit').hidden = miss?.weight===0;
  $('advice-note').textContent = miss?'可在地图下方改变第 '+miss.tick+' 步的判断，也可以从现在起改变右边的规则。':'先在地图上方找一次扑空，再试着只改变一笔判断。';
  for (const key of ['revisit','compare-choice']) $(key).hidden = !pinned;
  $('route-outcome').hidden = !pair.divergence || Boolean(pair.divergence.actual && pair.divergence.other);
  for (const key of ['failed','clue','split']) $(key).hidden = pinned;
}
