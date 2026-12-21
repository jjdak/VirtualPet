// A local, read-only comparison for a camp without a ferry. Start immediately
// before handoff. Nothing is refunded. Ordinary sharing and movement continue.
import {DAY} from '../residents.mjs'
import {update} from '../generations/life.mjs'
import {assist,followUp} from './relief.mjs'

export function compareMeal(before,e){
  if(before.tick!==e.tick-1||before.residents[e.from]?.errand?.to!==e.to||
     before.residents[e.to]?.miss!==3)throw Error('没有可复核的紧急送粮')
  const a=structuredClone(before),b=structuredClone(before)
  b.residents[e.from].errand=null
  b.life.relief.failed++
  const recipient=a.residents[e.to]
  const meals=recipient.meals
  while(recipient.alive&&recipient.meals===meals){
    update(a,assist);followUp(a)
    if(!b.end){update(b,assist);followUp(b)}
    if(a.tick>=e.tick+DAY)throw Error('未能定位下一餐')
  }
  if(!a.life.relief.recent.some(v=>v.tick===e.tick&&v.from===e.from&&v.to===e.to))throw Error('未能复现本次递送')
  const other=b.residents[e.to]
  return {meal:a.tick,delivered:recipient.alive,cancelled:other.alive,cause:other.cause}
}
