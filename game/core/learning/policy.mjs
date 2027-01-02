import {roll} from '../residents.mjs'

export const horizon=24,discount=.94,rate=.08
const width=9
export const createPolicy=()=>({weights:Array(width).fill(0),trace:[]})
export function features({season,slot,bag,stock,miss}){
  return [1,slot?1:-1,bag/4,stock/24,miss/3,...[0,1,2,3].map(i=>Number(i===season))]
}
export function probability(policy,x,boost=0){
  const logit=policy.weights.reduce((v,w,i)=>v+w*x[i],boost)
  return 1/(1+Math.exp(-logit))
}
export function decide(policy,x,seed,id,t,channel,boost=0){
  const p=probability(policy,x,boost)
  const draw=(roll(seed,channel,id,t)+.5)/4294967296
  return {yes:draw<p,p}
}
// Only the selected action supplies a gradient. A missing opportunity still
// ages earlier decisions, and the current meal's loss reaches them in time.
export function settle(policy,t,action,loss,window=horizon){
  if(![0,-1,-4].includes(loss)||![1,horizon].includes(window))throw Error('反馈或跨度错误')
  update(policy,t,action,loss,window)
}
export function update(policy,t,action,loss,window=horizon){
  if(action){
    const {x,p,yes}=action
    policy.trace.push({t,gradient:x.map(v=>v*(Number(yes)-p))})
  }
  while(policy.trace.length&&policy.trace[0].t<=t-window)policy.trace.shift()
  if(!loss)return
  for(const {t:when,gradient} of policy.trace){
    const scale=rate*loss*discount**(t-when)
    for(let j=0;j<width;j++)policy.weights[j]+=scale*gradient[j]
  }
}
// Standardized, read-only probe. No simulated actions or training.
export function probe(policy){
  return [0,1,2,3].map(season=>[0,1].reduce((n,slot)=>n+probability(policy,
    features({season,slot,bag:2,stock:12,miss:0}))/2,0))
}
export function validate(policy,t){
  const vector=a=>Array.isArray(a)&&a.length===width&&a.every(Number.isFinite)
  if(!vector(policy.weights)||!Array.isArray(policy.trace)||policy.trace.length>horizon||
     !policy.trace.every(({t:when,gradient},i,rows)=>Number.isInteger(when)&&when>=Math.max(0,t-horizon)&&when<t&&
       (!i||rows[i-1].t<when)&&vector(gradient)))throw Error('策略存档错误')
}

// Personal experience table. Use only the history preceding this meal.
export const references=()=>Array.from({length:16},()=>[0,0])
export function relative(table,season,slot,hungry,loss){
  const cell=table[season*4+slot*2+Number(hungry)]
  const previous=cell[0]?cell[1]/cell[0]:0
  cell[0]++
  cell[1]+=loss
  return loss-previous
}
