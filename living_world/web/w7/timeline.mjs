import { birth, advance, intervene } from './survival.mjs';
import { NAMES, PLACES } from '../w6/world.mjs';

export function start(seed, policy = null) {
  const actual = birth(seed);
  policy?.initialize(actual);
  return { actual, policy, other: null, before: null, action: null, helper: null, pending: false };
}

function useDirectExperience(w) {
  for (const p of Object.values(w.residents)) p.directOnly = true;
}

export function fork(pair, kind, target) {
  if (pair.action) return false;
  const action = { tick: pair.actual.tick, kind, target };
  const before = structuredClone(pair.actual);
  if (kind === 'miss') {
    if (!before.reputation || !Object.hasOwn(NAMES, target)) return false;
    const test = structuredClone(before);
    advance(test, null, pair.policy);
    if (test.residents[target].lastSeen?.tick !== test.tick) return false;
    pair.pending = true;
  } else if (kind === 'skip' || kind === 'forget') {
    if (target !== 'B') return false;
    const test = structuredClone(before);
    advance(test, null, pair.policy);
    if (!test.decisions.some(d => d.shared && d.to === target)) return false;
    pair.helper = test.residents[target].lastHelp.from;
    pair.pending = true;
  } else if (kind === 'neutral' || kind === 'off') {
    if (!before.rally || target !== null) return false;
  } else if (kind === 'direct') {
    if (!before.reputation || target !== null) return false;
  } else if (kind === 'giving') {
    if (!before.help || target !== null) return false;
  } else if (kind === 'baseline') {
    if (!before.learning || target !== null) return false;
  } else if (kind === 'solo') {
    if (!before.outings || target !== null) return false;
  } else if (kind === 'pooled') {
    if (!pair.policy || target !== null) return false;
  } else if (!pair.policy?.compare?.(before,action) && !intervene(pair.actual, action)) return false;
  pair.action = action;
  pair.before = before;
  pair.other = structuredClone(before);
  if (kind === 'pooled') pair.other.social.individual = false;
  if (kind === 'solo') pair.other.outings.mode = 'solo';
  if (kind === 'baseline') pair.other.learning.mode = 'baseline';
  if (kind === 'giving') pair.other.help.pooled = true;
  if (kind === 'direct') useDirectExperience(pair.other);
  if (kind === 'neutral' || kind === 'off') pair.other.rally.mode = kind;
  pair.policy?.compare?.(pair.other,action,true);
  return true;
}

export function rewind(pair) {
  const { before, action } = pair;
  return { before, action, policy: pair.policy, helper: pair.helper, actual: structuredClone(before), other: structuredClone(before), pending: true };
}

export function next(pair) {
  const { actual, other, action, pending } = pair;
  let treatment;
  if (pending) {
    if (action.kind === 'miss') {
      treatment = { miss: action.target };
    } else if (action.kind === 'skip' || action.kind === 'forget') {
      treatment = { to: action.target, mode: action.kind };
    } else if (action.kind === 'neutral' || action.kind === 'off') {
      other.rally.mode = action.kind;
    } else if (action.kind === 'direct') {
      useDirectExperience(other);
    } else if (action.kind === 'giving') {
      other.help.pooled = true;
    } else if (action.kind === 'baseline') {
      other.learning.mode = 'baseline';
    } else if (action.kind === 'solo') {
      other.outings.mode = 'solo';
    } else if (action.kind === 'pooled') {
      other.social.individual = false;
    } else if (!pair.policy?.compare?.(other,action,true)) {
      intervene(actual, action);
    }
    pair.pending = false;
  }
  advance(actual, null, pair.policy);
  if (other) advance(other, treatment, pair.policy);
  pair.policy?.afterStep?.(pair);
}

// Look ahead on a disposable copy. The fork is made immediately before a
// real transfer, so the two worlds can differ in just that one event.
export function seekHelp(pair, kind, limit = 600) {
  if (pair.action || !['skip', 'forget'].includes(kind)) return false;
  const preview = structuredClone(pair.actual);
  for (let i = 0; i < limit; i++) {
    advance(preview, null, pair.policy);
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
  return { version: pair.policy?.version ?? 1, seed: pair.actual.seed, tick: pair.actual.tick, action: pair.action };
}

export function* restore(data, policy = null) {
  const { version, seed, tick, action } = data;
  if (version !== (policy?.version ?? 1) || !Number.isSafeInteger(tick) || tick < 0) throw Error('存档时刻无效');
  const pair = start(seed, policy);
  if (action !== null) {
    const { kind, target, tick: at } = action;
    const valid = kind === 'extend' ? pair.actual.rally && Object.hasOwn(NAMES,target)
      : kind === 'food' ? Object.hasOwn(NAMES, target)
      : kind === 'hint' ? Object.hasOwn(PLACES, target)
      : ['skip', 'forget'].includes(kind) && target === 'B' && at < tick;
    const miss = pair.actual.reputation && kind === 'miss' && at < tick && Object.hasOwn(NAMES, target);
    const comparison = target === null && ((policy && kind === 'pooled') ||
      (pair.actual.outings && kind === 'solo') || (pair.actual.learning && kind === 'baseline') ||
      (pair.actual.help && kind === 'giving') || (pair.actual.reputation && kind === 'direct') ||
      (pair.actual.rally && (kind === 'off' || kind === 'neutral')));
    const custom = policy?.validComparison?.(action);
    if ((!custom && !comparison && (!(valid || miss) || typeof target !== 'string')) || !Number.isSafeInteger(at) || at < 0 || at > tick)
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
