import { NAMES } from '../w6/world.mjs';
import { next, rewind } from '../w7/timeline.mjs';
import { horizon } from './trace.mjs';
import { testReturn } from './return-check.mjs';
export { policy, horizon } from './trace.mjs';

const $ = id => document.getElementById(id);
function node(tag, text) {
  const item = document.createElement(tag);
  item.textContent = text;
  return item;
}

function events(trace) {
  const rows = [{ t: 0, text: NAMES[trace.helper] + '给了小岚一份粮，两边都吃到了。' }];
  for (const [side, title] of [['remembered','记住'], ['omitted','略过']]) {
    const r = trace[side];
    if (r.firstGift !== null) rows.push({ t: r.firstGift, kind: 'gift',
      text: title + ' · 小岚第一次回赠' + NAMES[trace.helper] + '。' });
  }
  const f = trace.firstFlip;
  if (f) rows.push({ t: f.t, text: '小岚回赠时有 ' + f.pack +
    ' 份粮。只扣掉最初的受助记忆，保持其他条件不变，这次她会留粮。' });
  for (const [id, row] of Object.entries(trace.others)) {
    if (!row.first) continue;
    const describe = from => from ? '收到' + NAMES[from] + '的一份粮' : '没有收到粮';
    rows.push({ t: row.first.t, kind: 'third', id, text: NAMES[id] + '首次收粮不同。记住时' +
      describe(row.first.remembered) + '，略过时' + describe(row.first.omitted) + '。' });
  }
  return rows.sort((a,b) => a.t - b.t);
}

// Navigation never discards the furthest saved tick. Rebuild a past
// moment from the pre-meal fork, not by mutating an old snapshot.
export function jump(latest, stop) {
  const trace = latest.trace;
  const requested = Number(stop);
  const target = () => {
    if (stop === 'end') return horizon;
    if (Number.isInteger(requested)) return requested;
    if (stop === 'gift') return Math.min(trace.remembered.firstGift ?? Infinity, trace.omitted.firstGift ?? Infinity);
    return Math.min(...Object.values(trace.others).map(v => v.first?.t ?? Infinity));
  };
  while (trace.elapsed < horizon && trace.elapsed < target()) next(latest);
  const tick = Math.min(horizon, target());
  const view = latest.actual.tick === trace.origin + tick ? latest : rewind(latest);
  while (view.actual.tick < trace.origin + tick) next(view);
  const third = events(view.trace).find(e => e.kind === 'third' && e.t === tick);
  return { view, selected: third?.id ?? 'B', missing: target() === Infinity };
}

function link(t) {
  const button = node('button', '+' + t);
  button.dataset.stop = t;
  button.setAttribute('aria-label', '回看受助后第 ' + t + ' 步');
  return button;
}

export function checkReturn(pair) {
  const { first, ids, gave, kept } = testReturn({ seed: pair.actual.seed, trace: pair.trace, before: pair.before, rules: pair.policy });
  const receipt = id => id ? '收到' + NAMES[id] + '的一份粮' : '没收到粮';
  const what = first ? '在 +' + first.t + '，' + NAMES[first.id] + '首次出现差别。回赠时' +
    receipt(first.gave) + '，留粮时' + receipt(first.kept) + '。' : '截至此刻，两名旁人收粮还没有差异。';
  $('return-result').textContent = '两边都记得受助，只改变 +' + pair.trace.firstFlip.t + ' 这次回赠。' + what +
    '此笔之后到当前追踪点，' + ids.map((id,i) => NAMES[id] + '分别收到 ' + gave[i] + ' 和 ' + kept[i] + ' 份').join('，') + '。';
}

function card(trace, key, label) {
  const r = trace[key];
  const box = node('div','');
  box.append(node('b', label + ' · 回赠 ' + r.gifts + ' 份'));
  box.append(node('p', r.chances ? '有 ' + r.chances + ' 次机会，首次在 +' + r.firstChance +
    (r.gifts ? '，首次给粮在 +' + r.firstGift : '，还未给粮') : '还没有回赠机会'));
  for (const [id,row] of Object.entries(trace.others)) {
    const v = row[key];
    box.append(node('small', NAMES[id] + '共收到 ' + v.received + ' 份，其中小岚给了 ' + v.fromLan + ' 份'));
  }
  return box;
}

export function render(pair) {
  const r = pair.trace;
  $('trace').hidden = !r;
  $('check-wrap').hidden = !r?.firstFlip;
  if (r?.firstFlip) {
    $('check-return').textContent = '只改 +' + r.firstFlip.t + ' 这笔回赠';
    $('return-result').textContent = '用两个副本比较小岚给粮或留粮后，旁人的收粮是否不同。不会改动存档。';
  }
  for (const button of document.querySelectorAll('.toolbar [data-stop]')) button.hidden = !r;
  if (!r) return;
  const rows = events(r);
  $('trace-title').textContent = '第 ' + r.origin + ' 步 · ' + NAMES[r.helper] + '帮了小岚';
  $('trace-age').textContent = '受助后 +' + r.elapsed + (r.elapsed === horizon ? ' · 已结束追踪' : ' 步');
  const here = rows.filter(e => e.t === r.elapsed);
  const now = r.current;
  $('moment').textContent = here.length ? here.map(e => e.text).join(' ') :
    '小岚对' + NAMES[r.helper] + '的愿给次数，记住时 ' + now.remembered + ' 次，略过时 ' + now.omitted + ' 次。';
  $('returns').replaceChildren(card(r,'remembered','记住'),card(r,'omitted','略过'));
  const grouped = new Map();
  for (const e of rows) grouped.set(e.t, (grouped.get(e.t) ?? '') + e.text);
  $('events').replaceChildren(...Array.from(grouped, ([t,text]) => {
    const line = node('div','');
    line.append(link(t), node('p',text));
    return line;
  }));
  const chart = $('scores');
  const header = node('div','');
  for (const title of ['受助后', '记住', '略过', '单独扣除']) header.append(node('small',title));
  const samples = r.samples.at(-1).t === r.elapsed ? r.samples : [...r.samples, { t: r.elapsed, ...now }];
  chart.replaceChildren(header,...samples.map(sample => {
    const line = node('div','');
    line.append(link(sample.t));
    for (const key of ['remembered','omitted','without']) {
      const cell = node('span',sample[key]);
      cell.style.setProperty('--score',sample[key] + '%');
      line.append(cell);
    }
    return line;
  }));
  const since = r.firstDifference === null ? '尚未观察到意愿差异。' :
    '首次差异 +' + r.firstDifference + '，最近一次 +' + r.lastDifference + '。' +
    (r.firstEqualAfterDifference === null ? '期间每一步都有差异。' : '首次相同 +' + r.firstEqualAfterDifference + '。') +
    (r.reappeared === null ? '' : '差异在 +' + r.reappeared + ' 再次出现。');
  $('duration').textContent = since + (r.flips ? '有 ' + r.flips + ' 笔回赠单独扣除记忆后会改为留粮。' : '') +
    (r.elapsed === horizon ? '记录截至 +4200，世界可以继续运行。' : '');
}
