import {copyPrior} from './store-prior.mjs'

// This reducer is for local, trusted simulations. Never give it network input.
const mean=values=>values.reduce((a,b)=>a+b,0)/values.length
export function contribution(state,prior){
  const base=copyPrior(prior)
  const delta=base.weights.map((w,j)=>mean(state.people.map(p=>p.store.weights[j]-w)))
  const norm=Math.max(1,Math.hypot(...delta))
  return {base,delta:delta.map(n=>n/norm)}
}
export function aggregate(prior,updates,step=.5){
  const p=copyPrior(prior)
  if(!updates.length||!(step>0&&step<=1)||!Number.isFinite(step))throw Error('批次或步长无效')
  for(const {base,delta} of updates){
    if(JSON.stringify(copyPrior(base))!==JSON.stringify(p)||!Array.isArray(delta)||
      delta.length!==p.weights.length||!Array.from(delta).every(Number.isFinite)||Math.hypot(...delta)>1+1e-10)
      throw Error('不同起点或无效的策略更新')
  }
  return copyPrior({...p,round:p.round+1,weights:p.weights.map((w,j)=>w+step*mean(updates.map(u=>u.delta[j])))})
}
