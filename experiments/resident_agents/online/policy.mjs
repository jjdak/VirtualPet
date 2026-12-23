import {roll} from '../../../game/core/residents.mjs'

export const kinds=['random','thompson','network']
const SITES=6,HIDDEN=8
const array=(count,make)=>Array.from({length:count},(_,i)=>make(i))
const unit=(seed,stream,id,index)=>(roll(seed,stream,id,index)+0.5)/4294967296
const sigmoid=x=>1/(1+Math.exp(-x))
export function create(kind,seed,id){
  if(!kinds.includes(kind)||!Number.isInteger(id)||id<0)throw Error('未知策略或身份')
  const model={kind,id,updates:0}
  if(kind==='thompson')model.counts=array(2*SITES,()=>[1,1])
  if(kind==='network'){
    // Two time indicators -> eight tanh units -> six sigmoid heads.
    const weight=i=>(unit(seed,810,id,i)-.5)*.7
    model.input=array(2*HIDDEN,weight)
    model.hiddenBias=Array(HIDDEN).fill(0)
    model.output=array(SITES*HIDDEN,i=>weight(2*HIDDEN+i))
    model.bias=Array(SITES).fill(0)
  }
  return model
}
function hidden(m,slot){
  return m.hiddenBias.map((b,j)=>Math.tanh(b+m.input[slot*HIDDEN+j]))
}
function heads(m,h){
  return m.bias.map((b,i)=>sigmoid(h.reduce((sum,x,j)=>sum+x*m.output[i*HIDDEN+j],b)))
}
export function predict(m,slot){
  if(slot!==0&&slot!==1)throw Error('时段错误')
  if(m.kind==='network')return heads(m,hidden(m,slot))
  if(m.kind==='random')return Array(SITES).fill(.5)
  return array(SITES,i=>{
    const [a,b]=m.counts[slot*SITES+i]
    return a/(a+b)
  })
}
// Positive integer shape: Gamma(k,1) is a sum of k exponential draws.
function gamma(k,seed,stream,id){
  let sum=0
  for(let i=0;i<k;i++)sum-=Math.log(unit(seed,stream,id,i))
  return sum
}
export function choose(m,seed,t,cue=null){
  if(!Number.isSafeInteger(t)||t<0||cue!==null&&(!Number.isInteger(cue)||cue<0||cue>=SITES))throw Error('无效出发')
  const slot=t%2,p=predict(m,slot)
  const event=roll(seed,811,m.id,t)
  const scores=p.map((value,i)=>{
    const u=unit(event,812,m.id,i)
    let score
    if(m.kind==='thompson'){
      const [a,b]=m.counts[slot*SITES+i]
      const x=gamma(a,event,820+2*i,m.id),y=gamma(b,event,821+2*i,m.id)
      score=x/(x+y)
    }else{
      // Gumbel-max: equal logits give a uniform random choice.
      score=value-.16*Math.log(-Math.log(u))
    }
    return score+(i===cue ? 0.22 : 0)
  })
  const site=scores.indexOf(Math.max(...scores))
  return {site,probability:p[site],p}
}
export function learn(m,slot,site,success){
  if((slot!==0&&slot!==1)||!Number.isInteger(site)||site<0||site>=SITES||typeof success!=='boolean')throw Error('样本错误')
  if(m.kind==='random')return
  m.updates++
  if(m.kind==='thompson'){
    m.counts[slot*SITES+site][success?0:1]++
    return
  }
  // One binary cross-entropy SGD step, propagating only the chosen head's error.
  const h=hidden(m,slot)
  const delta=.18*(Number(success)-heads(m,h)[site])
  m.bias[site]+=delta
  for(let j=0;j<HIDDEN;j++){
    const k=site*HIDDEN+j
    const gradient=delta*m.output[k]*(1-h[j]*h[j])
    m.output[k]+=delta*h[j]
    m.input[slot*HIDDEN+j]+=gradient
    m.hiddenBias[j]+=gradient
  }
}
