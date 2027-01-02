import {createPolicy} from './policy.mjs'

// Bind the feature order, action, reward and training rule to this schema.
// A checkpoint only initializes new residents. Never replace a living policy.
const schema='store-delayed-9-v1'
export function initialPrior(){
  return {schema,round:0,weights:createPolicy().weights}
}
export function copyPrior(p){
  if(p?.schema!==schema||!Number.isSafeInteger(p.round)||p.round<0||
    !Array.isArray(p.weights)||p.weights.length!==9||
    !Array.from(p.weights).every(n=>Number.isFinite(n)&&Math.abs(n)<=8))
    throw Error('存粮策略快照不兼容')
  return {schema,round:p.round,weights:[...p.weights]}
}
export function initializeStore(state,prior){
  if(state.sim.w.tick!==0||(state.variant??'original')!=='original'||state.mode!=='delayed')throw Error('只能在标准开局应用存粮策略')
  const p=copyPrior(prior)
  for(const person of state.people)person.store.weights=[...p.weights]
  return p
}
