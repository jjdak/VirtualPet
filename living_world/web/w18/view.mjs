import { NAMES, PLACES } from '../w6/world.mjs';
import { start, next, fork } from '../w7/timeline.mjs';
import { eligible, policy } from './forecast.mjs';
export { policy };

const $ = id=>document.getElementById(id);
const pct = value=>(value*100).toFixed(1)+'%';
const site = key=>PLACES[key].name;
const names = {wait:'留下等候',early:'独自先走',switch:'改去别处'};
const once = ['stayOnce','sizeOnce','selfOnce'];
const el = (tag,text='')=>{
  const node = document.createElement(tag);
  node.textContent = text;
  return node;
};
export const controls = {
  stayOnce:['原来的选择','这次等候','右边这一次先留在集合里。等到出发时，双方仍能重新商量去处。'],
  sizeOnce:['看同行人数','这次忽略人数','右边只在这一次选择中忽略人数，路程、个人偏好与关照程度照旧。'],
  selfOnce:['考虑同伴','这次只顾自己','右边只在这次选择时拿掉对同伴收获的考虑。分粮和以后的来往照旧。'],
  noSize:['看同行人数','忽略人数','右边今后在门口只依据本人经历、地点和用时预判收获。'],
  self:['考虑同伴','只顾自己','右边今后在门口不考虑自己的决定可能对同伴产生的影响。'],
  stay:['可以先走','原计划等候','右边今后沿用原有的集合流程。饥饿和等候超时仍可提前离开。'],
};
export const pinned = pair=>once.includes(pair.action?.kind);
export function seek(pair,move,pattern) {
  for (let i=0;i<4200;i++) {
    move();
    const e = pair.actual.forecast.choices.find(c=>pattern==='any' ||
      (pattern==='early' ? c.actual.kind==='early' : c[pattern]));
    if (e) return e;
  }
}

export function compareDoor(pair,id,kind) {
  if (pair.action) return null;
  const event = pair.actual.forecast.last[id];
  if (!event || !eligible(event,kind)) return null;
  const copy = start(pair.actual.seed,policy);
  while (copy.actual.tick<event.tick-1) next(copy);
  if (!fork(copy,kind,id)) return null;
  while (copy.actual.tick<pair.actual.tick) next(copy);
  return copy;
}

function events(pair,id) {
  if (pinned(pair)) return pair.tripPair ?? [];
  return [pair.actual,pair.other].filter(Boolean).map(w=>w.forecast.last[id]);
}
export function finish(pair,id,move) {
  const target = pinned(pair) ? pair.action.target : id;
  const chosen = events(pair,target);
  for (let i=0;i<64 && chosen.some(e=>e && !e.end);i++) move();
  return chosen.every(e=>!e || e.end);
}

function pathTable(e) {
  const table = el('table'), head = table.createTHead().insertRow();
  for (const text of ['当时的选项','路程','同类采到','自己','同伴']) head.append(el('th',text));
  const body = table.createTBody();
  for (const o of e.options) {
    const row = body.insertRow(), f = o.forecast;
    if (o===e.actual) row.className = 'chosen';
    const title = el('th',site(o.place));
    title.append(el('small',names[o.kind]));
    const length = el('td',o.cells+' 格');
    length.append(el('small',o.steps+' 步'));
    row.append(title,length,el('td',f.n?f.food+' / '+f.n:'暂无'),
      el('td',pct(f.full)),el('td',pct(o.peer.full)));
  }
  return table;
}

function outcome(e,label) {
  const box = el('article');
  box.append(el('b',label));
  if (!e) {
    box.append(el('p','还没有记录。'));
    return box;
  }
  box.append(el('small',e.tick+' 步 · '+NAMES[e.id]+names[e.actual.kind]));
  for (const id of [e.id,e.host]) {
    const row = el('div'), trip = e.trips[id];
    row.append(el('b',NAMES[id]));
    row.append(el('span',trip?trip.departure+' 步去'+site(trip.place):'还在集合'));
    if (trip?.arrived) {
      const result = el('strong',trip.arrived+' 步'+(trip.food?'采到':'扑空'));
      result.className = trip.food?'food':'empty';
      row.append(result);
    }
    box.append(row);
  }
  if (e.ahead) box.append(el('small',NAMES[e.id]+'提前 '+(e.trips[e.host].arrived-e.trips[e.id].arrived)+' 步抵达同一地点。'));
  return box;
}

function explain(e) {
  const who = NAMES[e.id], peer = NAMES[e.host];
  let line = who+'和'+peer+'原本都想去'+site(e.place)+'。';
  if (e.yieldCandidate) line+='只顾自己会去原地。考虑'+peer+'后，'+who+'选了自己预期更低的'+site(e.actual.place)+'。';
  else if (e.avoid) line+=who+'改去'+site(e.actual.place)+'。忽略人数就会'+names[e.noSize.kind]+'。';
  else if (e.actual.kind==='early') line+=who+'决定先出发。能不能先到，还得看两人的去处和步速。';
  else if (e.actual.kind==='wait') line+=who+'决定留下，临走时仍可以改选。';
  else line+=who+'改去'+site(e.actual.place)+'，忽略人数也会改道。';
  return line;
}

function verdict([a,b]) {
  if (!a?.end || !b?.end) return '';
  const {id,host} = a;
  const guest = a.trips[id], other = b.trips[id];
  const peer = a.trips[host], control = b.trips[host];
  const same = peer.place===control.place && peer.departure===control.departure &&
    peer.arrived===control.arrived;
  const change = (name,left,right)=>NAMES[name]+(left.food===right.food ?
    (left.food?'两边都采到':'两边都扑空') : left.food?'只在左边采到':'只在右边采到');
  return (same ? '两边的'+NAMES[host]+'同一时刻出发，也同时抵达'+site(peer.place)+'。' :
    '两边的召集人行程也有变化。')+change(id,guest,other)+'，'+change(host,peer,control)+'。';
}

export function render(pair,id,labels) {
  const locked = pinned(pair), list = events(pair,id), e = list[0];
  const paired = Boolean(pair.other);
  $('pattern').hidden = $('find-door').hidden = locked;
  $('follow-trip').hidden = !list.some(x=>x && !x.end);
  $('judgment').hidden = paired || !e || e.actual.kind==='wait';
  for (const kind of once) $(kind).hidden = !e || !eligible(e,kind);
  $('forecast-title').textContent = e ? NAMES[e.id]+' · '+(e.yieldCandidate?'可能让路':e.avoid?'避开人群':names[e.actual.kind]) : '门口的选择';
  $('forecast-time').textContent = e ? '第 '+e.tick+' 步 · 出发前的估计' : '';
  $('forecast-reason').textContent = e ? explain(e) : locked ? '回到选择之前，走一步可以重看这次分岔。' :
    '选一种行为，再点「看门口的选择」。居民会根据亲身经历，估计抵达时还能不能采到食物。';
  $('paths').replaceChildren(...(e?[pathTable(e)]:[]));
  $('harvests').replaceChildren(...(e?list.map((c,i)=>outcome(c,labels[i])):[]));
  const note = locked ? verdict(list) : paired && e ?
    '两边分别展示最近的决定，时间和场合可能不同。下表列出左边的选项。' : '';
  $('verdict').hidden = !note;
  $('verdict').textContent = note;
}
