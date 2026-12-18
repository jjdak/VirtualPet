import { NAMES } from '../w6/world.mjs';
import { lasting, followUp } from './learning.mjs';
export { policy } from './learning.mjs';

const el = (tag, text) => {
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
};
const names = keys => keys.map(key => [...key].map(id => NAMES[id]).join('和')).join('、');
const pct = n => Math.round(n * 100) + '%';

export function showChoice(w, id, label) {
  const p = w.residents[id];
  const c = p.visitChoice;
  const $ = key => document.getElementById(key);
  $('choice-title').textContent = p.name + (c ? '去找了' + NAMES[c.host] : '会去找谁？');
  $('choice-time').textContent = [label, c ? '第 ' + c.tick + ' 步的决定' : '还没出门拜访'].filter(Boolean).join(' · ');
  $('candidates').replaceChildren();
  $('choice-note').textContent = '';
  if (!c) {
    $('choice-summary').textContent = w.outings.mode === 'solo' ? '这边已停止发起新邀约。' :
      '点「看下次改选」，停在' + p.name + '因为以前的等待或收获，转而去找另一个人的时刻。';
    return;
  }
  const prior = c.baseline ? '这次只看相处和分粮经历。' :
    '同一次抽签，若只看相处和分粮，' + p.name + (c.original === c.host ? '仍' : '') + '会去找' + NAMES[c.original] + '。';
  $('choice-summary').textContent = prior + '下方记录出门前的经历。';
  for (const r of c.rows) {
    const box = el('div', '');
    box.className = 'candidate';
    box.dataset.chosen = r.id === c.host;
    const title = el('b', NAMES[r.id] + (r.id === c.host ? ' · 这次去找' : ''));
    box.append(title, el('strong', pct(r.base) + ' → ' + pct(r.score)));
    const wait = r.waits ? '到门口 ' + r.waits + ' 次，共等 ' + r.steps + ' 步' : '还没到过门口';
    const travel = r.trips ? '同行 ' + r.trips + ' 趟，扑空 ' + r.empty + ' 趟' : '还没同行过';
    const share = r.chances ? '记得求助 ' + r.chances + ' 次，收到 ' + r.meals + ' 份粮' : '没有求助记忆';
    for (const line of [wait, travel, share]) box.append(el('small', line));
    $('candidates').append(box);
  }
  $('choice-note').textContent = '拜访概率从「只看相处和分粮」到「实际采用」。近期等待和收获影响更大。' +
    (w.reputation && w.social.individual && !p.directOnly ? '分粮经历也包括亲眼看到的回应。' : '') +
    (label ? '箭头只比较这一步，两个世界各自演化。' : '');
}

export function periodNotes(box, w) {
  const { periods } = w.learning;
  const stable = lasting(periods, 'both');
  box.append(el('strong', periods.length < 3 ? '已观察 ' + periods.length + ' / 3 段' :
    stable.length ? '三段稳定搭档　' + names(stable) : '暂无三段稳定搭档'));
  for (const p of periods) {
    box.append(el('small', '至第 ' + p.end + ' 步 · ' + (names(p.both) || '无人同时达标')));
  }
  for (const { key, trips, forward, reverse } of followUp(w)) {
    const outcome = (id, edge) => NAMES[id] + (edge.chances ?
      '有 ' + edge.chances + ' 次机会，给了 ' + edge.gifts + ' 份' : '没有分粮机会');
    box.append(el('p', names([key]) + '第三段同行 ' + trips + ' 趟。' +
      outcome(key[0], forward) + '。' + outcome(key[1], reverse) + '。'));
  }
  box.append(el('b', '累计出行与最近两段往来'));
}
