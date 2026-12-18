import { NAMES } from '../w6/world.mjs';
import { outlook } from '../w7/survival.mjs';
import { ids, trust, period } from '../w8/relations.mjs';
import { lasting } from '../w10/learning.mjs';
import { rankings, consensus } from './reputation.mjs';
export { policy, seekWitness } from './reputation.mjs';

const $ = id => document.getElementById(id);
const el = (tag, text = '') => {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
};
const pct = n => (100*n).toFixed(1) + '%';
const names = key => [...key].map(id => NAMES[id]).join('、');
const list = keys => keys.map(names).join(' / ') || '暂无';
const count = record => record ? record.meals + '/' + record.chances : '—';
const response = d => NAMES[d.from] + (d.shared ? '分粮给' + NAMES[d.to] : '面对' + NAMES[d.to] + '的求助，留下了粮');

export function seek(pair, id, move, watch) {
  const w = pair.actual;
  for (let n = 0; n < period; n++) {
    move();
    if (watch) {
      if (w.residents[id].lastSeen?.tick === w.tick) return '已停在' + NAMES[id] + '旁观求助的时刻。';
    } else if (pair.action?.kind === 'miss') {
      if (pair.effect) return '已找到这一次旁观改变分粮决定的时刻。';
    } else if (w.reputation.lastChange?.tick === w.tick) {
      return '这次有居民因旁观经历改变了分粮决定。';
    }
  }
  return '又过了 ' + period + ' 步，' + (watch ? NAMES[id] + '没有看到求助。' : '没找到符合条件的分粮变化。');
}

function memory(w, id, label) {
  const p = w.residents[id], event = p.lastSeen;
  const box = el('div');
  box.append(el('b', label), el('p', event ?
    '第 ' + event.tick + ' 步看到' + response(event) + '。' : '还没看到别人求助。'));
  box.append(el('small', !w.social.individual ? '只按个人总体经历判断' :
    p.directOnly ? '仅亲历计入预期，旁观只留记录' : '预计能得到粮 · 分粮次数 / 求助次数'));
  for (const target of ids.filter(key => key !== id)) {
    const value = w.social.individual ? trust(p, target) : outlook(p);
    const line = el('div');
    const score = el('span', pct(value));
    score.style.setProperty('--score', pct(value));
    line.append(el('b', NAMES[target]), score, el('small', '亲历 ' + count(p.support[target])),
      el('small', '旁观 ' + count(p.witnessed[target])));
    box.append(line);
  }
  return box;
}

function describe(pair, id) {
  const {actual:w, other, witness:event, effect} = pair;
  if (event) {
    const start = '第 ' + event.tick + ' 步，' + NAMES[event.viewer] + '看到' + response(event) +
      '。对' + NAMES[event.from] + '的分粮预期从 ' + pct(event.before) + ' 变为 ' + pct(event.after) + '。';
    if (!effect) return start + '还没发现仅凭这次旁观就会改变的分粮决定。';
    const fork = effect.other === null ? '右边同一步没有这次求助。' :
      '右边同一步' + (effect.other ? '分了粮。' : '留了粮。');
    return start + '第 ' + effect.tick + ' 步，' + NAMES[event.from] + '来求助，' + NAMES[event.viewer] +
      (effect.shared ? '分了粮' : '留了粮') + '。现场只扣除这条记忆，预期从 ' + pct(effect.mixed) +
      ' 变为 ' + pct(effect.without) + (effect.shared ? '，会留粮。' : '，会分粮。') + fork;
  }
  const change = w.reputation.lastChange;
  const seen = w.residents[id].lastSeen;
  if (seen && (!change || seen.tick > change.tick))
    return '第 ' + seen.tick + ' 步，' + NAMES[id] + '看到' + response(seen) + '。对' +
      NAMES[seen.from] + '的分粮预期从 ' + pct(seen.before) + ' 变为 ' + pct(seen.after) + '。';
  if (change) return '第 ' + change.tick + ' 步，' + response(change) + '。此前见过对方回应 ' +
    change.seen + ' 次，分粮 ' + change.gifts + ' 次。现场只凭亲历，预期从 ' + pct(change.mixed) +
    ' 变为 ' + pct(change.direct) + (change.shared ? '，会留粮。' : '，会分粮。');
  return '点「看下次旁观」跟随' + NAMES[id] + '，或点「看旁观的影响」找出下一位因旁观而改选的居民。';
}

function board(w, label) {
  const frames = w.reputation.frames;
  const box = el('div');
  box.append(el('b', label));
  if (!w.social.individual) {
    box.append(el('p','这里只看总体经历，没有按人排序。'));
    return box;
  }
  const line = (title, ranks) => {
    const row = el('div');
    row.append(el('small',title), ...ids.map(id => el('span', ranks ? NAMES[ranks.leaders[id]] ?? '—' : NAMES[id])));
    box.append(row);
  };
  line('判断者');
  line('当前首选', rankings(w));
  for (const f of frames) line(f.tick + ' 步', f.active);
  if (frames.length < 3) {
    box.append(el('p','还需 ' + (3-frames.length) + ' 次记录才能判断持续关系。'));
    return box;
  }
  const stable = consensus(frames);
  const common = result => result.common.map(r => names(r.judges) + ' → ' + NAMES[r.target]).join(' / ') || '暂无';
  box.append(el('p','持续共同首选 · ' + common(stable)));
  if (!w.residents.A.directOnly) box.append(el('small','同样经历，只计亲历 · ' + common(consensus(frames,'direct'))));
  box.append(el('p','彼此首选 · ' + list(stable.mutual)), el('p','信任圈 · ' + list(stable.circles)),
    el('p','稳定搭档 · ' + list(lasting(w.learning.periods,'both'))),
    el('p','三人同行 · ' + list(lasting(w.learning.periods,'trios')) + '　互助小团体 · ' + list(lasting(w.learning.periods,'groups'))));
  for (const group of stable.circles) {
    const entries = frames.map(f => f.encounters.find(e => e.group === group));
    const series = key => entries.map(e => e[key]).join(' → ');
    box.append(el('p','圈内三人，两两求助共六个方向。'), el('small',
      '三段里有求助的方向数 ' + series('asked') + '，有分粮的方向数 ' + series('helped') +
      '。三人共同抵达 ' + series('trips') + ' 趟。'));
  }
  return box;
}

export function render(pair, selected, labels) {
  const worlds = [pair.actual, pair.other].filter(Boolean);
  const stats = pair.actual.reputation;
  $('miss').textContent = '让' + NAMES[selected] + '漏看一次';
  $('witness-name').textContent = NAMES[selected] + '眼里的同伴';
  $('witness-count').textContent = (pair.other ? '左边 · ' : '') + '全院旁观 ' + stats.observed + ' 人次';
  $('evidence').textContent = describe(pair,selected);
  $('beliefs').replaceChildren(...worlds.map((w,i) => memory(w,selected,labels[i])));
  $('reputation-age').textContent = stats.frames.length + ' / 3 次记录';
  $('reputation-boards').replaceChildren(...worlds.map((w,i) => board(w,labels[i])));
}
