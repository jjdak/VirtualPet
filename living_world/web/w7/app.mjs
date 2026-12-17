import { NAMES, PLACES, mindView } from '../w6/world.mjs';
import { createTileView, cueNames } from '../w6/tile-view.mjs';
import { CAPACITY, outlook } from './survival.mjs';
import { start, next, fork, seekHelp, rewind, recipe, restore } from './timeline.mjs';

const $ = id => document.getElementById(id);
const key = 'virtualpet-w7';
const interval = 330;
const ids = Object.keys(NAMES);
const text = (id, value) => { $(id).textContent = value; };
const percent = n => Math.round(n * 100) + '%';
const entry = (tag, label) => {
  const node = document.createElement(tag);
  node.textContent = label;
  return node;
};

let selected = 'B';
let following = true;
let latest, view, timer, restoring;
let saveError = '';
const maps = {};
for (const side of ['actual', 'other']) {
  maps[side] = createTileView($(side), $(side + '-description'), interval, id => {
    $('branch').value = side;
    select(id);
    if (matchMedia('(max-width: 820px)').matches) $('inspect').scrollIntoView({ block: 'nearest' });
  });
}
for (const id of ids) {
  const b = entry('button', NAMES[id]);
  b.dataset.id = id;
  b.onclick = () => select(id);
  $('people').append(b);
  $('recipient').add(new Option(NAMES[id], id));
}
$('recipient').value = 'B';
for (const site of Object.values(PLACES)) $('place').add(new Option(site.name, site.id));

function select(id) {
  selected = id;
  $('context').open = true;
  draw();
}

function describe(d) {
  if (d.blocked) return NAMES[d.from] + '的这份粮没有交给' + NAMES[d.to];
  return d.shared ? NAMES[d.from] + '分了一份粮给' + NAMES[d.to]
    : NAMES[d.from] + '遇见饥饿的' + NAMES[d.to] + '，留了粮';
}

function focus(world, p) {
  const decision = world.encounters.findLast(d => world.tick - d.tick < 4 &&
    !d.blocked && (d.from === p.id || (d.shared && d.to === p.id)));
  if (decision) {
    const cue = decision.to === p.id ? 'receive' : decision.shared ? 'share' : 'keep';
    return { cue, summary: describe(decision) + '。' };
  }
  const mind = mindView(world, p.id);
  return { cue: p.hunger >= 60 ? 'hungry' : mind.cue, summary: mind.summary };
}

function stats(world) {
  const p = world.residents.B;
  const before = view.before.residents.B;
  const chances = p.chances - before.chances;
  const given = p.given - before.given;
  if (!chances) return '小岚还没有分享机会';
  return '小岚有 ' + chances + ' 次机会，分出 ' + given + ' 份，留粮 ' + (chances - given) + ' 次';
}

function renderMap(side, animate) {
  const w = view[side];
  const cues = Object.fromEntries(ids.map(id => [id, focus(w, w.residents[id]).cue]));
  maps[side].render(w, following ? selected : null, selected, cues, animate);
  const caption = $(side === 'actual' ? 'left-caption' : 'right-caption');
  const p = w.residents[selected];
  caption.textContent = NAMES[selected] + ' · ' + cueNames[cues[selected]] + '　饥饿 ' + p.hunger + '　余粮 ' + p.pack;
  if (view.other) caption.append(entry('small', stats(w)));
}

function inspect(w) {
  const p = w.residents[selected];
  for (const b of $('people').children) b.setAttribute('aria-pressed', b.dataset.id === selected);
  text('name', p.name);
  text('intent', focus(w, p).summary);
  text('bag', '余粮 ' + p.pack + ' / ' + CAPACITY + ' 份');
  text('need', '饥饿 ' + p.hunger + ' / 100');
  $('hunger').value = p.hunger;
  text('support', '出生至今，从同伴处收到 ' + p.received + ' 份，主动分出 ' + p.given + ' 份。');
  const mind = mindView(w, selected);
  const earned = mind.growth.milestones.filter(item => item.earnedAt !== null);
  text('growth', '成长 ' + earned.length + ' / 3　' + earned.map(item => item.title).join(' · '));
  const notes = ['自己缺粮时，估计能得到同伴帮助的机会为 ' + percent(outlook(p)) + '。'];
  if (p.lastHelp) notes.push('第 ' + p.lastHelp.tick + ' 步，' + NAMES[p.lastHelp.from] + '给过一份粮。');
  const d = p.lastChoice;
  if (d) {
    notes.push('第 ' + d.tick + ' 步，' + describe(d) + '。当时有 ' + d.pack + ' 份粮，自己的饥饿为 ' + d.hunger +
      '，对方为 ' + d.need + '。当时预计自己缺粮时有 ' + percent(d.support) + ' 的机会受助。');
  }
  notes.push(...mind.details);
  $('notes').replaceChildren(...notes.map(note => entry('p', note)));
  const history = w.encounters.slice(-5).reverse().map(d => {
    const item = entry('li', describe(d));
    item.prepend(entry('small', '第 ' + d.tick + ' 步'));
    return item;
  });
  if (!history.length) history.push(entry('li', '还没有人遇见需要口粮的同伴。'));
  $('log').replaceChildren(...history);
}

function explainChoices(a, b) {
  const left = a.at(-1), right = b.at(-1);
  if (!left || !right || left.shared === right.shared) return '';
  const same = ['tick', 'to', 'pack', 'hunger', 'need', 'value', 'uncertainty'];
  if (!same.every(key => left[key] === right[key])) return '';
  return '第 ' + left.tick + ' 步遇见' + NAMES[left.to] + '，两边的小岚都剩 ' + left.pack +
    ' 份粮。她估计自己缺粮时能得到帮助的机会，左边是 ' + percent(left.support) +
    '，右边是 ' + percent(right.support) + '。预期越高，她越敢动用余粮。';
}

function compare() {
  const { actual, other, action, pending, helper } = view;
  const paired = Boolean(other);
  for (const id of ['compare', 'parallel', 'branch', 'fork']) $(id).hidden = !paired;
  $('options').hidden = paired;
  $('left-label').hidden = !paired;
  text('action-title', paired ? '分岔的那一刻' : '等一场相遇');
  if (!paired) return;
  const natural = Boolean(helper);
  const forget = action.kind === 'forget';
  const left = natural ? '自然发生' : '你的干预';
  const right = natural ? (forget ? '不更新预期' : '跳过这次转交') : '一直旁观';
  text('left-label', left);
  text('right-label', right);
  $('branch').options[0].text = left;
  $('branch').options[1].text = right;
  $('rewind').hidden = pending;
  $('present').hidden = view === latest;
  const event = natural ? NAMES[helper] + '分给小岚一份粮' :
    action.kind === 'food' ? '你给' + NAMES[action.target] + '送了一份粮' : '你提醒小岚去' + PLACES[action.target].name;
  text('origin', pending ? '两边都在分岔前。继续观察会重放这次选择。'
    : '第 ' + (action.tick + Number(natural)) + ' 步，' + event + '。');
  text('explanation', natural ? (forget ? '两边都吃到这份粮。右边的小岚只跳过这一次学习，对以后能否得到帮助的判断暂时照旧。'
    : '另一边的粮仍在同伴手里。往后的相遇都顺其自然。') : '另一边从相同的起点出发，没有收到你的干预。');
  const diff = actual.residents.B.given - other.residents.B.given;
  text('difference', pending ? '两边的经历相同。' : diff === 0 ? '分岔后，小岚在两边分出的份数相同。'
    : left + '这边，小岚' + (diff > 0 ? '多' : '少') + '分出了 ' + Math.abs(diff) + ' 份粮。');
  const startTick = action.tick + Number(natural);
  const events = w => w.encounters.filter(d => d.tick > startTick && d.from === 'B');
  const a = events(actual), b = events(other);
  let reason = explainChoices(a, b);
  if (!pending && action.kind === 'hint') {
    const first = view.before.residents.B.tripCount + 1;
    const trip = w => w.residents.B.trips.find(t => t.id === first);
    const l = trip(actual), r = trip(other);
    if (l && r) reason = '提醒后第一次出发，左边去了' + PLACES[l.place].name +
      '，右边去了' + PLACES[r.place].name + '。';
    if (actual.hint.status === 'expired') reason = '小岚再次出发前，提醒已过期。';
  }
  $('reason').hidden = !reason;
  text('reason', reason);
  const ticks = [...new Set([...a, ...b].map(d => d.tick))].sort((x, y) => y - x).slice(0, 4);
  const lines = ticks.map(tick => {
    const line = entry('div', '');
    line.append(entry('small', '第 ' + tick + ' 步'));
    for (const list of [a, b]) {
      const d = list.find(item => item.tick === tick);
      line.append(entry('span', d ? (d.shared ? '给' + NAMES[d.to] + '一份' : '遇见' + NAMES[d.to] + '，留粮') : '—'));
    }
    return line;
  });
  $('timeline').replaceChildren(...lines);
}

function draw(animate = false) {
  if (!view) return;
  text('clock', '第 ' + view.actual.tick + ' 步');
  text('save', saveError || (view === latest ? '种子 ' + latest.actual.seed + ' · 本机自动保存' : '正在回看 · 最新进度已保留'));
  text('play', timer ? '暂停' : '继续观察');
  text('camera', following ? '看全景' : '跟随' + NAMES[selected]);
  compare();
  renderMap('actual', animate);
  if (view.other) renderMap('other', animate);
  const w = view[$('branch').value];
  inspect(w);
  text('stock', (view.other ? $('branch').selectedOptions[0].text + ' · ' : '') +
    Object.values(w.places).map(s => s.name.slice(0, 2) + ' ' + s.stock).join('　') + ' 份');
}

function save() {
  if (!latest) return;
  try {
    localStorage.setItem(key, JSON.stringify(recipe(latest)));
    saveError = '';
  } catch {
    saveError = '本机暂时无法保存';
  }
}

function stop() {
  clearInterval(timer);
  timer = null;
}

function report(message = '') {
  stop();
  save();
  draw();
  text('status', message);
}

function move() {
  next(view);
  if (view.actual.tick >= latest.actual.tick) latest = view;
}

$('play').onclick = () => {
  if (timer) return report();
  text('status', '');
  timer = setInterval(() => {
    move();
    save();
    draw(true);
  }, interval);
  text('play', '暂停');
};
$('step').onclick = () => {
  move();
  report();
};
$('jump').onclick = () => {
  for (let i = 0; i < 300; i++) {
    move();
    const d = view.actual.decisions.find(item => item.from === 'B');
    if (d) return report(describe(d) + '。');
  }
  report('又过了 300 步，这边的小岚还没有分享机会。');
};
$('seek').onclick = () => {
  const helped = seekHelp(view, $('mode').value);
  report(helped ? '已停在小岚收到口粮的时刻。' : '又过了 600 步，小岚还没收到同伴的口粮。');
};
$('food').onclick = () => {
  const ok = fork(view, 'food', $('recipient').value);
  report(ok ? '这份粮来自你，单独记录。' : '背包已经装满，可以换个人或再等一会儿。');
};
$('hint').onclick = () => {
  fork(view, 'hint', $('place').value);
  report('小岚会自己决定下一趟去哪儿。');
};
$('rewind').onclick = () => {
  view = rewind(view);
  report();
};
$('present').onclick = () => {
  view = latest;
  report();
};
$('camera').onclick = () => { following = !following; draw(); };
$('branch').onchange = () => draw();

function reset(seed) {
  restoring = null;
  selected = 'B';
  following = true;
  $('branch').value = 'actual';
  $('context').open = false;
  view = latest = start(seed);
  $('seed').value = seed;
  busy(false);
  report();
}

$('new-world').onsubmit = event => {
  event.preventDefault();
  if ((restoring || latest?.actual.tick || latest?.action) && !confirm('重新开始会替换本机的当前进度，继续吗？')) return;
  reset($('seed').valueAsNumber);
};

function busy(value) {
  for (const button of document.querySelectorAll('.layout button, .layout select')) button.disabled = value;
}

async function load() {
  busy(true);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return reset(1);
    const data = JSON.parse(raw);
    $('seed').value = data.seed;
    restoring = restore(data);
    while (restoring) {
      const frame = restoring.next();
      if (frame.done) {
        view = latest = frame.value;
        restoring = null;
        busy(false);
        draw();
        return;
      }
      text('save', '正在恢复 ' + frame.value + ' / ' + data.tick);
      await new Promise(resolve => setTimeout(resolve, 0));
    }
  } catch {
    reset(1);
    text('status', '未能读取上次进度，已打开新庭院。');
  }
}

document.addEventListener('visibilitychange', () => {
  if (document.hidden && timer) report();
});
load();
