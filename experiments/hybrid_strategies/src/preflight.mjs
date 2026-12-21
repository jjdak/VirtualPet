import {worker} from './generate.mjs'
import {state,advance} from '../../choice_outcomes/src/trial.mjs'
import {snapshot,facts,question,parse} from './strategy.mjs'
import {DAY} from '../../../game/core/residents.mjs'
const s=state(3299)
const before=s.people.map((_,i)=>snapshot(s,i))
advance(s,4*DAY)
await worker(async (_,ask)=>{
  for(let i=0;i<3;i++){
    const info=facts(s,i,0,before[i])
    const reply=await ask(question(4,info))
    console.log(JSON.stringify({id:i,reply,valid:parse(reply,info.sites).valid}))
  }
})
