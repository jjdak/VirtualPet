import { NAMES } from '../w6/world.mjs';
import { period } from '../w8/relations.mjs';
import { probe, stable, conditions } from './help.mjs';
export { policy } from './help.mjs';

const $ = id => document.getElementById(id);
function el(tag, text, style) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (style) node.className = style;
  return node;
}

function panel(w, id, condition, label) {
  const result = probe(w, id, condition);
  const box = el('div', '', 'help-panel');
  const heading = el('div', label, 'panel-label');
  const { leader } = result;
  heading.append(el('strong', leader ? '更愿意给' + NAMES[leader] : result.spread ? '没有明显偏向' : '三人相同'));
  box.append(heading);
  const d = w.decisions.find(d => d.from === id);
  if (d) {
    const outcome = d.blocked ? '跳过转交' : d.shared ? '分了一份' : '留住了粮';
    box.append(el('p', '本步实际 · ' + NAMES[d.to] + '来求助，' + NAMES[id] + outcome +
      '。当时余粮 ' + d.pack + '，双方饥饿 ' + d.hunger + ' / ' + d.need +
      '。同一次求助只看总体经验会' + (d.pooledOffer ? '给。' : '留。'), 'real-offer'));
  }
  for (const r of result.rows) {
    const row = el('div', '', 'offer');
    row.dataset.guest = r.id;
    const track = el('div', '', 'track');
    const fill = el('div', '', 'fill');
    fill.style.width = r.yes + '%';
    track.append(fill);
    row.append(el('b', NAMES[r.id]), track, el('strong', r.yes + ' 次'));
    const memory = r.asked ? '记得求助 ' + r.asked + ' 次，获粮 ' + r.received + ' 份' :
      w.help.pooled || !w.social.individual || w.reputation ? '没有向对方求助的记忆' : '没有求助记忆，沿用初始预期';
    const actual = r.chances ? '实际给了 ' + r.gifts + ' 份 / ' + r.chances + ' 次机会' : '实际没有给粮机会';
    row.append(el('small', memory + ' · ' + actual));
    box.append(row);
  }
  box.append(el('p', '同一份记忆只看总体经验，三人都是 ' + result.neutral + ' 次。', 'neutral'));
  const { frames } = w.help;
  if (frames.length) {
    const target = stable(frames, id);
    const title = target ? '三次都偏向' + NAMES[target] : frames.length === 3 ? '三次没有持续偏向同一人' : '已记录 ' + frames.length + ' / 3 次';
    const log = el('div', '', 'sample-log');
    log.append(el('b', title + ' · 余粮 1 份，求助方饥饿 90'));
    for (const frame of frames) {
      const scores = frame.people[id].rows.map(r => NAMES[r.id] + ' ' + r.yes).join(' · ');
      log.append(el('small', '第 ' + frame.tick + ' 步　' + scores));
    }
    box.append(log);
  }
  return box;
}

export function render(pair, id, labels) {
  const condition = $('condition').value;
  $('help-title').textContent = NAMES[id] + '愿意分给谁？';
  $('help-rule').textContent = '假设' + NAMES[id] + '饥饿 30，余粮 ' + conditions[condition].pack +
    ' 份。三人各用相同条件求助 100 次。只做测算，不消耗粮食。';
  $('help-panels').replaceChildren(...labels.map((label,i) =>
    panel(i ? pair.other : pair.actual, id, condition, label)));
}

export function seek(pair, id, move, preference) {
  const w = pair.actual;
  const condition = $('condition').value;
  const previous = probe(w, id, condition).leader;
  for (let i = 0; i < period; i++) {
    move();
    if (preference) {
      const next = probe(w, id, condition).leader;
      if (next && next !== previous) return NAMES[id] + '在同等条件下更愿意给' + NAMES[next] + '。';
    } else if (w.decisions.some(d => d.from === id)) {
      return '已停在' + NAMES[id] + '实际收到求助的时刻。';
    }
  }
  return '观察了 ' + period + ' 步，' + NAMES[id] +
    (preference ? '没有出现新的明显偏向。' : '没有遇到可分粮的求助。');
}
