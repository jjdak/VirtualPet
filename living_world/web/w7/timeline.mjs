import { birth, advance, intervene } from './survival.mjs';
import { NAMES, PLACES } from '../w6/world.mjs';

export function start(seed) {
  return { actual: birth(seed), other: null, before: null, action: null, helper: null, pending: false };
}

export function fork(pair, kind, target) {
  if (pair.action) return false;
  const action = { tick: pair.actual.tick, kind, target };
  const before = structuredClone(pair.actual);
  if (kind === 'skip' || kind === 'forget') {
    if (target !== 'B') return false;
    const test = structuredClone(before);
    advance(test);
    if (!test.decisions.some(d => d.shared && d.to === target)) return false;
    pair.helper = test.residents[target].lastHelp.from;
    pair.pending = true;
  } else if (!intervene(pair.actual, action)) return false;
  pair.action = action;
  pair.before = before;
  pair.other = structuredClone(before);
  return true;
}

export function rewind(pair) {
  const { before, action } = pair;
  return { before, action, helper: pair.helper, actual: structuredClone(before), other: structuredClone(before), pending: true };
}

export function next(pair) {
  const { actual, other, action, pending } = pair;
  let treatment;
  if (pending) {
    if (action.kind === 'skip' || action.kind === 'forget') {
      treatment = { to: action.target, mode: action.kind };
    } else {
      intervene(actual, action);
    }
    pair.pending = false;
  }
  advance(actual);
  if (other) advance(other, treatment);
}

// Look ahead on a disposable copy. The fork is made immediately before a
// real transfer, so the two worlds can differ in just that one event.
export function seekHelp(pair, kind, limit = 600) {
  if (pair.action || !['skip', 'forget'].includes(kind)) return false;
  const preview = structuredClone(pair.actual);
  for (let i = 0; i < limit; i++) {
    advance(preview);
    if (preview.decisions.some(d => d.shared && d.to === 'B')) {
      fork(pair, kind, 'B');
      next(pair);
      return true;
    }
    next(pair);
  }
  return false;
}

export function recipe(pair) {
  return { version: 1, seed: pair.actual.seed, tick: pair.actual.tick, action: pair.action };
}

export function* restore(data) {
  const { version, seed, tick, action } = data;
  if (version !== 1 || !Number.isSafeInteger(tick) || tick < 0) throw Error('存档时刻无效');
  const pair = start(seed);
  if (action !== null) {
    const { kind, target, tick: at } = action;
    const valid = kind === 'food' ? Object.hasOwn(NAMES, target)
      : kind === 'hint' ? Object.hasOwn(PLACES, target)
      : ['skip', 'forget'].includes(kind) && target === 'B' && at < tick;
    if (!valid || typeof target !== 'string' || !Number.isSafeInteger(at) || at < 0 || at > tick)
      throw Error('分支记录无效');
  }
  while (true) {
    if (pair.actual.tick === action?.tick && !fork(pair, action.kind, action.target))
      throw Error('分支起点无效');
    if (pair.actual.tick === tick) return pair;
    next(pair);
    if (pair.actual.tick % 512 === 0) yield pair.actual.tick;
  }
}
