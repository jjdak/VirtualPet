import { NAMES, PLACES, mindView } from '../w6/world.mjs';
import { createTileView, cueNames } from '../w6/tile-view.mjs';
import { outlook } from '../w7/survival.mjs';
import { start, next, fork, recipe, rewind, restore, seekHelp } from '../w7/timeline.mjs';
import { policy as trustPolicy, ids, trust, ties, horizon, period } from './relations.mjs';

const outings = document.body.hasAttribute('data-outings') ? await import('../w9/view.mjs') : null;
const learning = document.body.hasAttribute('data-learning') ? await import('../w10/view.mjs') : null;
const help = document.body.hasAttribute('data-help') ? await import('../w11/view.mjs') : null;
const trace = document.body.hasAttribute('data-trace') ? await import('../w12/view.mjs') : null;
const reputation = document.body.hasAttribute('data-reputation') ? await import('../w13/view.mjs') : null;
const rally = document.body.hasAttribute('data-rally') ? await import('../w14/view.mjs') : null;
const goals = document.body.hasAttribute('data-goals') ? await import('../w15/view.mjs') : null;
const evidence = document.body.hasAttribute('data-evidence') ? await import('../w17/view.mjs') : null;
const advice = evidence ?? (document.body.hasAttribute('data-advice') ? await import('../w16/view.mjs') : null);
const forecast = document.body.hasAttribute('data-forecast') ? await import('../w18/view.mjs') : null;
const policy = forecast?.policy ?? advice?.policy ?? goals?.policy ?? rally?.policy ?? reputation?.policy ?? trace?.policy ?? help?.policy ?? learning?.policy ?? outings?.policy ?? trustPolicy;
const firstCheck = learning ? horizon + period : horizon;
const initialSeed = Number(document.getElementById('seed').defaultValue);

const $ = id => document.getElementById(id);
const text = (id, value) => { $(id).textContent = value; };
const pct = value => Math.round(value * 100) + '%';
const element = (tag, content = '') => {
  const node = document.createElement(tag);
  node.textContent = content;
  return node;
};
const names = members => [...members].map(id => NAMES[id]).join('、');
const key = 'virtualpet-w' + (policy.version + 6);
const beat = 330;
let latest, view, timer, loading;
let selected = 'B', following = true, saveError = '';
const maps = {};

function choose(id) {
  selected = id;
  if (help) text('status', '');
  $('context').open = true;
  draw();
}
for (const side of ['actual', 'other']) {
  maps[side] = createTileView($(side), $(side + '-description'), beat, id => {
    $('branch').value = side;
    choose(id);
    if (innerWidth <= 820) $('inspect').scrollIntoView({ block: 'nearest' });
  });
}
for (const id of ids) {
  const button = element('button', NAMES[id]);
  button.dataset.id = id;
  button.onclick = () => choose(id);
  $('people').append(button);
  $('recipient').add(new Option(NAMES[id], id));
}
$('recipient').value = 'B';
for (const site of Object.values(PLACES)) $('place').add(new Option(site.name, site.id));

function describe(d) {
  if (d.blocked) return NAMES[d.from] + '没能把这份粮交给' + NAMES[d.to];
  return d.shared ? NAMES[d.from] + '给了' + NAMES[d.to] + '一份粮'
    : NAMES[d.to] + '向' + NAMES[d.from] + '求助，对方留了粮';
}

function changed(d) {
  return !d.blocked && (d.from !== d.approach.fallback || d.offered !== d.pooledOffer);
}

function explain(d) {
  const lines = ['第 ' + d.tick + ' 步，' + describe(d) + '。'];
  if (d.from !== d.approach.fallback) {
    const candidates = d.approach.candidates.map(c => NAMES[c.id] + '（' + pct(c.trust) + '）');
    lines.push(NAMES[d.to] + '估计能得到帮助的机会分别是' + candidates.join('、') + '。' +
      '用同一次抽样，若求助时不区分人，' + NAMES[d.to] + '会找' + NAMES[d.approach.fallback] + '。');
  }
  if (d.offered !== d.pooledOffer) {
    lines.push(NAMES[d.from] + '估计自己向' + NAMES[d.to] + '求助时有 ' + pct(d.support) +
      ' 的机会收到食物。若这次只按总体经验（' + pct(d.pooled) + '）判断，就会' +
      (d.pooledOffer ? '分出一份。' : '留住这份粮。'));
  }
  return lines.join('');
}

function focus(w, id) {
  const p = w.residents[id];
  const trip = rally?.focus(w,p) ?? outings?.focus(p);
  if (trip) return trip;
  const recent = w.encounters.findLast(d => !d.blocked && w.tick - d.tick < 4 &&
    (d.from === id || (d.shared && d.to === id)));
  if (recent) {
    const cue = recent.to === id ? 'receive' : recent.shared ? 'share' : 'keep';
    return { cue, summary: describe(recent) + '。' };
  }
  const mind = mindView(w, id);
  return { cue: p.hunger >= 60 ? 'hungry' : mind.cue, summary: mind.summary };
}

function drawMap(side, animate) {
  const w = view[side];
  const cues = Object.fromEntries(ids.map(id => [id, focus(w, id).cue]));
  maps[side].render(w, following ? selected : null, selected, cues, animate);
  const p = w.residents[selected];
  const caption = $(side === 'actual' ? 'left-caption' : 'right-caption');
  caption.textContent = p.name + ' · ' + cueNames[cues[selected]] + '　饥饿 ' + p.hunger + '　余粮 ' + p.pack;
  if (view.other) {
    const d = w.decisions.find(d => d.from === selected || d.to === selected);
    caption.append(element('small', outings ? focus(w, selected).summary : d ? describe(d) : '本步没有参与分粮'));
  }
}

function inspect(w) {
  const p = w.residents[selected];
  for (const b of $('people').children) b.setAttribute('aria-pressed', b.dataset.id === selected);
  text('name', p.name + '眼中的同伴');
  text('intent', focus(w, selected).summary);
  text('basis', w.social.individual
    ? '如果自己需要口粮，' + p.name + '觉得谁愿意分一份？'
    : '这里只按总体经验做决定，对三人的预期都是 ' + pct(outlook(p)) + '。');
  const rows = ids.filter(id => id !== selected).map(id => {
    const peer = w.residents[id];
    const record = p.support[id];
    // An omitted learning update still belongs in the visible encounter history.
    const received = peer.to[selected] ?? 0;
    const sent = p.to[id] ?? 0;
    const requests = received + (record ? record.chances - record.meals : 0);
    const reverse = peer.support[selected];
    const requestsBack = sent + (reverse ? reverse.chances - reverse.meals : 0);
    const score = w.social.individual ? trust(p, id) : outlook(p);
    const row = element('article');
    row.dataset.peer = id;
    const title = element('header');
    const value = element('strong', pct(score));
    if (!record && w.social.individual && (p.directOnly || !p.witnessed?.[id])) {
      value.textContent += ' · 初始预期';
      value.className = 'unknown';
    }
    const label = outings ? peer.name + ' · 相处 ' + (p.familiar[id] ?? 0) + ' 步' : peer.name;
    title.append(element('b', label), value);
    const bar = element('meter');
    bar.setAttribute('aria-label', '向' + peer.name + '求助的预计成功率');
    bar.value = score;
    const count = requests ? '向对方求助 ' + requests + ' 次，收到 ' + received + ' 份' : '还没向对方求助';
    const back = requestsBack ? '对方求助 ' + requestsBack + ' 次，给出 ' + sent + ' 份' : '对方还没来求助';
    row.append(title, bar, element('small', count + '。' + back + '。'));
    return row;
  });
  $('relations').replaceChildren(...rows);
  const notes = [];
  if (p.lastVisit) notes.push(outings.visitNote(p.lastVisit));
  if (p.lastRequest) {
    const d = p.lastRequest;
    const eligible = d.approach.candidates.map(c => w.social.individual ? NAMES[c.id] + ' ' + pct(c.trust) : NAMES[c.id]);
    notes.push('第 ' + d.tick + ' 步可求助的人有' + eligible.join('、') + '。' + describe(d) + '。');
  }
  if (p.lastChoice) notes.push(explain(p.lastChoice));
  notes.push(...mindView(w, selected).details);
  if (!notes.length) notes.push('还没有亲历。');
  $('notes').replaceChildren(...notes.map(note => element('p', note)));
  const items = w.encounters.slice(-5).reverse().map(d => {
    const li = element('li', describe(d));
    li.prepend(element('small', '第 ' + d.tick + ' 步'));
    return li;
  });
  $('log').replaceChildren(...(items.length ? items : [element('li', '还没有人开口求助。')]));
}

function renderPeriod(w, label) {
  const box = element('article');
  const { windows, pairs, groups } = ties(w);
  box.append(element('h3', label));
  learning?.periodNotes(box, w);
  outings?.periodNotes(box, w);
  if (windows.length < 2) {
    box.append(element('small', '已记下 ' + windows.length + ' 个完整时段，还需继续观察。'));
  } else {
    box.append(element('strong', pairs.length ? '持续互助　' + pairs.map(names).join(' / ') : '没有持续互助的搭档'));
    box.append(element('small', groups.length ? '三人候选　' + groups.map(names).join(' / ') : '没有达到条件的三人组合'));
  }
  for (const win of windows) {
    const mutual = [];
    for (const [edge, value] of Object.entries(win.edges)) {
      const [a, b] = edge;
      const back = win.edges[b+a];
      if (a < b && value.gifts && back?.gifts) mutual.push(NAMES[a] + '与' + NAMES[b] +
        '（各给 ' + value.gifts + '、' + back.gifts + ' 份）');
    }
    box.append(element('small', win.start + '–' + win.end + ' 步 · ' + (mutual.join('，') || '没有双向给粮')));
  }
  return box;
}

function compare() {
  const { action, other, pending, helper, actual } = view;
  const paired = Boolean(other);
  for (const id of ['parallel', 'left-label', 'branch', 'fork-note']) $(id).hidden = !paired;
  $('options').hidden = paired;
  $('rewind').hidden = !paired || pending;
  $('present').hidden = view === latest;
  const pooled = action?.kind === 'pooled';
  const solo = action?.kind === 'solo';
  const baseline = action?.kind === 'baseline';
  const giving = action?.kind === 'giving';
  let left = '你的干预', right = '一直旁观';
  if (giving) [left, right] = ['按人分粮', '分粮不区分人'];
  else if (baseline) [left, right] = ['记得同行经历', '只看相处和分粮'];
  else if (solo) [left, right] = ['主动寻伴', '各自出发'];
  else if (pooled) [left, right] = ['按人记忆', '总体经验'];
  else if (helper) [left, right] = ['自然发生', action.kind === 'skip' ? '跳过转交' : '略过学习'];
  else if (!paired) left = outings ? '主动寻伴' : '按人记忆';
  if (trace && action?.kind === 'forget') [left, right] = ['记住这一次', '略过这一次'];
  if (action?.kind === 'direct') [left, right] = ['亲历和旁观', '只凭亲历'];
  if (action?.kind === 'miss') [left, right] = ['看见这一次', '漏看这一次'];
  if (action?.kind === 'neutral') [left, right] = ['按人判断', '集合时取平均'];
  if (action?.kind === 'off') [left, right] = ['可以召集', '只保留拜访'];
  if (action?.kind === 'extend') [left, right] = ['多等三步', '按原计划'];
  const comparison = forecast?.controls[action?.kind] ?? advice?.controls[action?.kind] ?? goals?.controls[action?.kind];
  if (comparison) [left,right] = comparison;
  text('left-label', left);
  text('right-label', right);
  $('branch').options[0].text = left;
  $('branch').options[1].text = right;
  text('fork-title', paired ? '从第 ' + action.tick + ' 步分开' : '同一个起点');
  if (paired) {
    let note;
    if (pending) note = '已回到分岔前，继续会重现这次分岔。';
    else if (comparison) note = comparison[2];
    else if (action.kind === 'neutral') note = '右边从下一场起，集合时用本人对三位同伴的平均预期。其他往来照常区分人。';
    else if (action.kind === 'off') note = '右边不再发起新集合，保留已有约定和日常拜访。';
    else if (action.kind === 'extend') note = '左边的' + NAMES[action.target] + '把这次集合期限延后三步。饥饿和客人的耐心照旧。';
    else if (action.kind === 'direct') note = '右边仍记录旁观，但从此只用自己的求助经历判断谁会分粮。';
    else if (action.kind === 'miss') note = '右边的' + NAMES[action.target] + '只漏看这一次求助。两边以后都照常旁观。';
    else if (giving) note = '右边从现在起只在决定给不给粮时使用总体经验。双方仍记得每个人的回应，照常求助和找同伴。';
    else if (baseline) note = '两边都记得谁分过粮。右边从现在起选人时不考虑等了多久、一起出门有没有采到。';
    else if (solo) note = '左边可以主动找人。右边从这一步起不再发起新邀约，已经在路上的人会走完这一趟。';
    else if (pooled) note = '左边记得每个人怎样回应。右边仍记下往来，求助和分享时只用总体经验。';
    else if (helper) note = NAMES[helper] + '给了小岚一份粮。右边' +
      (action.kind === 'skip' ? '跳过这次转交。' : '吃到粮，略过这次经验更新。');
    else if (action.kind === 'food') note = '你给' + NAMES[action.target] + '一份粮。另一边全程旁观。';
    else note = '你提醒小岚去' + PLACES[action.target].name + '。另一边全程旁观。';
    text('fork-note', note);
  }
  const blocks = [renderPeriod(actual, left)];
  if (paired) blocks.push(renderPeriod(other, right));
  help?.render(view, selected, paired ? [left, right] : ['当前世界']);
  reputation?.render(view, selected, paired ? [left, right] : ['当前世界']);
  rally?.render(view, selected, paired ? [left, right] : ['当前世界']);
  goals?.render(view, paired ? [left, right] : ['当前世界']);
  advice?.render(view, selected, paired ? [left, right] : ['当前世界']);
  forecast?.render(view, selected, paired ? [left, right] : ['当前世界']);
  $('periods').replaceChildren(...blocks);
  const tick = actual.tick;
  text('span', tick < horizon ? '第 ' + horizon + ' 步首次判断' : '最近两段完整往来');
  text('progress', tick < horizon ? '在两个连续时段，看看谁每段都互相给过粮。' :
    '下方按时段列出双向给过粮的组合。');
  if (outings) text('progress', '只计结伴抵达的旅程。持续同行和彼此分粮分别统计。');
  if (learning) {
    text('span', tick < firstCheck ? '第 ' + firstCheck + ' 步首次判断' : '最近三段完整往来');
    text('progress', '每段都至少同行两趟、互相给过粮，连续三段才记为稳定搭档。');
  }
  const d = actual.decisions.find(changed);
  $('reason').hidden = !d;
  if (d) text('reason', (paired ? '左边 · ' : '') + explain(d));
}

function draw(animate = false) {
  text('clock', '第 ' + view.actual.tick + ' 步');
  text('save', saveError || (view === latest ? '种子 ' + latest.actual.seed + ' · 本机自动保存' : '正在回看 · 已保留最新进度'));
  text('play', timer ? '暂停' : '继续观察');
  text('camera', following ? '看全景' : '跟随' + NAMES[selected]);
  text('season', view.actual.tick < firstCheck ? (rally ? '看三段同行' : reputation ? '看长期声誉' : help ? '看三次记录' : outings ? '看长期搭档' : '看长期往来') : '再看一段');
  compare();
  trace?.render(view);
  drawMap('actual', animate);
  if (view.other) drawMap('other', animate);
  const w = view[$('branch').value];
  learning?.showChoice(w, selected, view.other ? $('branch').selectedOptions[0].text : '');
  outings?.trail(w, view.other ? $('branch').selectedOptions[0].text + ' · ' : '');
  inspect(w);
  text('stock', (view.other ? $('branch').selectedOptions[0].text + ' · ' : '') + Object.values(w.places)
    .map(s => s.name.slice(0, 2) + ' ' + s.stock).join('　') + ' 份');
}

function save() {
  try {
    localStorage.setItem(key, JSON.stringify(recipe(latest)));
    saveError = '';
  } catch {
    saveError = '本机暂时无法保存';
  }
}

function pause(message = '') {
  clearInterval(timer);
  timer = null;
  save();
  draw();
  text('status', message);
}

function move() {
  next(view);
  if (view.actual.tick >= latest.actual.tick) latest = view;
}

function play(outing) {
  text('status', '');
  timer = setInterval(() => {
    move();
    save();
    draw(true);
    if (outing && view.actual.tick > outing.departure && !view.actual.residents[outing.actor].party) {
      clearInterval(timer);
      timer = null;
      text('play', '继续观察');
      text('status', '已一起抵达。路上见闻记下了谁采到了食物。');
    }
  }, beat);
  text('play', '暂停');
}
$('play').onclick = () => timer ? pause() : play();
$('step').onclick = () => {
  move();
  pause();
};
if (forecast) {
  $('find-door').onclick = () => {
    const e = forecast.seek(view,move,$('pattern').value);
    if (!e) return pause('接下来 4200 步没有找到这种决定。可以换一种观察条件。');
    selected = e.id;
    following = true;
    $('branch').value = 'actual';
    pause('已停在门口做决定的这一刻。');
  };
  for (const kind of ['stayOnce','sizeOnce','selfOnce']) $(kind).onclick = () => {
    const pair = forecast.compareDoor(view,selected,kind);
    if (!pair) return pause('没有符合条件的这次决定。');
    view = latest = pair;
    pause('只改这一次。点「跟到抵达」看两个人的收获。');
  };
  for (const kind of ['noSize','stay','self']) $(kind).onclick = () => {
    if (fork(view,kind,null)) pause();
  };
  $('follow-trip').onclick = () => {
    if (forecast.pinned(view)) selected = view.action.target;
    pause(forecast.finish(view,selected,move) ? '已跟到这趟行程结束。' : '还有人没有抵达。');
  };
}
if (advice) {
  for (const id of ['failed','split','revisit','compare-choice']) {
    $(id).onclick = () => {
      if (id==='revisit' || id==='compare-choice') view = rewind(view);
      const found = advice.seek(view,move,id);
      selected = found.id ?? selected;
      following = true;
      $('branch').value = 'actual';
      pause(found.message);
    };
  }
  for (const id of evidence ? ['kindness','combined','full','half'] : ['kindness','combined']) {
    $(id).onclick = () => {
      if (fork(view,id,null)) pause();
    };
  }
  for (const id of evidence ? ['omit','charge'] : ['omit']) $(id).onclick = () => {
    const pair = advice.compareMiss(view,selected,id);
    if (!pair) return pause('这一步没有可以略过的扑空经历。');
    view = latest = pair;
    pause('已从扑空时分开。可以回看再次找人，或看后来的分歧。');
  };
  $('route-outcome').onclick = () => {
    selected = view.action.target[0];
    following = true;
    pause(advice.harvest(view,move) ? '两边都到了。收获只看这趟本人有没有采到。' : '还未看到两边的完整收获。');
  };
}
if (goals) {
  for (const id of ['offer','personal']) {
    $(id).onclick = () => {
      const found = goals.seek(view.actual,move,id);
      selected = found.id ?? selected;
      following = true;
      $('branch').value = 'actual';
      pause(found.message);
    };
  }
  for (const id of ['mean','announce','legacy']) {
    $(id).onclick = () => {
      if (fork(view,id,null)) pause();
    };
  }
  $('quiet').onclick = () => {
    const pair = goals.compareReply(view,$('speaker').value);
    if (!pair) return pause('这条建议已经不在本次集合中。');
    view = latest = pair;
    pause('已分岔。点「看两边结果」对照这一次的去向。');
  };
  $('outcome').onclick = () => {
    view = rewind(view);
    const [a,b] = goals.finishPair(view,move);
    selected = a.host;
    following = true;
    $('branch').value = 'actual';
    pause(a.final===b.final ? '略过这条建议后，召集人的目的地没有变化。' : '只略过这条建议，召集人就去了另一个地方。');
  };
}
if (rally) {
  for (const id of ['neutral','off','extend']) {
    $(id).onclick = () => {
      const target = id === 'extend' ? rally.active(view.actual,selected)?.host : null;
      if (fork(view,id,target)) pause();
    };
  }
  for (const id of ['call','result','reply','trio']) {
    $(id).onclick = () => {
      following = true;
      $('branch').value = 'actual';
      if (id === 'result' && view.action?.kind === 'extend') view = rewind(view);
      const found = rally.seek(view,selected,move,id);
      selected = found.id ?? selected;
      pause(found.message);
    };
  }
}
if (reputation) {
  $('direct').onclick = () => {
    fork(view, 'direct', null);
    pause();
  };
  $('miss').onclick = () => {
    following = true;
    const found = reputation.seekWitness(view, selected);
    pause(found ? '已停在旁观当时。点「看旁观的影响」追踪这一次。' :
      '又过了 1200 步，没有看到可对照的求助。');
  };
  for (const id of ['watch','influence']) {
    $(id).onclick = () => {
      following = true;
      $('branch').value = 'actual';
      if (id === 'influence' && view.action?.kind === 'miss') {
        selected = view.action.target;
        if (view.effect) {
          const end = view.effect.tick;
          view = rewind(view);
          while (view.actual.tick < end) move();
          return pause();
        }
      }
      pause(reputation.seek(view, selected, move, id === 'watch'));
    };
  }
}
if (trace) {
  $('check-return').onclick = () => {
    pause();
    trace.checkReturn(view);
  };
  document.querySelector('.layout').addEventListener('click', event => {
    const button = event.target.closest('button[data-stop]');
    if (!button || !latest.trace) return;
    const stop = button.dataset.stop;
    const result = trace.jump(latest, stop);
    view = result.view;
    selected = result.selected;
    following = true;
    $('branch').value = 'actual';
    pause(result.missing ? '4200 步内' + (stop === 'gift' ? '两边都没有回赠。' : '旁人收粮没有差异。') : '');
  });
}
if (help) {
  $('meal').onclick = () => {
    selected = 'B';
    following = true;
    $('condition').value = 'last';
    const limit = trace?.horizon ?? 600;
    const found = seekHelp(view, 'forget', limit);
    if (!found) return pause('又过了 ' + limit + ' 步，小岚还没有收到同伴的口粮。');
    pause(trace ? '两边都吃到粮了。可以去看首次回赠或第三人收粮的变化。' :
      '两边都吃到了同一份粮。看看小岚愿意回赠的次数有没有变化。');
  };
  $('giving').onclick = () => {
    fork(view, 'giving', null);
    pause();
  };
  $('condition').onchange = () => {
    text('status', '');
    draw();
  };
  for (const id of ['preference', 'actual-gift']) {
    $(id).onclick = () => {
      following = true;
      $('branch').value = 'actual';
      const message = help.seek(view, selected, move, id === 'preference');
      pause(message);
    };
  }
}
if (learning) {
  $('baseline').onclick = () => {
    fork(view, 'baseline', null);
    pause();
  };
  $('switch').onclick = () => {
    following = true;
    $('branch').value = 'actual';
    for (let i = 0; i < period; i++) {
      move();
      const choice = view.actual.residents[selected].visitChoice;
      if (choice?.tick === view.actual.tick && choice.host !== choice.original) {
        return pause();
      }
    }
    pause('又过了 ' + period + ' 步，' + NAMES[selected] + '没有因等待或收获改选拜访对象。');
  };
}
if (outings) {
  $('solo').onclick = () => {
    fork(view, 'solo', null);
    pause();
  };
  $('outing').onclick = () => {
    const trip = outings.previewTrip(view, period);
    if (!trip) {
      for (let i = 0; i < period; i++) move();
      return pause('又过了 ' + period + ' 步，没人结伴出发。');
    }
    while (view.actual.tick < trip.begin) move();
    selected = trip.actor;
    following = true;
    $('branch').value = 'actual';
    pause();
    play(trip);
  };
} else $('choice').onclick = () => {
  for (let i = 0; i < period; i++) {
    move();
    const d = view.actual.decisions.find(changed);
    if (d) {
      selected = d.from !== d.approach.fallback ? d.to : d.from;
      $('branch').value = 'actual';
      following = true;
      return pause();
    }
  }
  pause('接下来的 ' + period + ' 步，没有出现因区分同伴而改变的选择。');
};
$('season').onclick = () => {
  const tick = view.actual.tick;
  const until = tick < firstCheck ? firstCheck : tick + period - (tick - firstCheck) % period;
  while (view.actual.tick < until) move();
  pause();
};
$('seek').onclick = () => {
  const found = seekHelp(view, $('treatment').value);
  pause(found ? '已停在小岚受助的时刻。' : '又过了 600 步，小岚没有收到同伴的口粮。');
};
$('pooled').onclick = () => {
  fork(view, 'pooled', null);
  pause();
};
$('food').onclick = () => {
  const ok = fork(view, 'food', $('recipient').value);
  pause(ok ? '' : '背包已满，可以换人或再等一会儿。');
};
$('hint').onclick = () => {
  fork(view, 'hint', $('place').value);
  pause();
};
$('rewind').onclick = () => {
  view = rewind(view);
  pause();
};
$('present').onclick = () => {
  view = latest;
  pause();
};
$('branch').onchange = () => draw();
$('camera').onclick = () => { following = !following; draw(); };

function busy(disabled) {
  for (const b of document.querySelectorAll('.layout button, .layout select')) b.disabled = disabled;
}

function reset(seed) {
  loading = null;
  selected = 'B';
  following = true;
  $('branch').value = 'actual';
  $('context').open = false;
  view = latest = start(seed, policy);
  $('seed').value = seed;
  busy(false);
  pause();
}

$('new-world').onsubmit = event => {
  event.preventDefault();
  if ((loading || latest?.actual.tick || latest?.action) && !confirm('重新开始会替换当前庭院，继续吗？')) return;
  reset($('seed').valueAsNumber);
};

async function load() {
  busy(true);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return reset(initialSeed);
    const data = JSON.parse(raw);
    $('seed').value = data.seed;
    loading = restore(data, policy);
    while (loading) {
      const frame = loading.next();
      if (frame.done) {
        view = latest = frame.value;
        if (advice && ['omit','charge'].includes(view.action?.kind)) selected = view.action.target[0];
        if (forecast?.pinned(view)) selected = view.action.target;
        loading = null;
        busy(false);
        draw();
        return;
      }
      text('save', '正在恢复 ' + frame.value + ' / ' + data.tick);
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  } catch {
    reset(initialSeed);
    text('status', '无法读取上次进度，已打开新庭院。');
  }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden && timer) pause();
});
load();
