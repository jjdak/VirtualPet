import {sample,summarize} from './study.mjs'

const blocks=[]
for(const first of [2001,2201,2401,2601,2801]){
  const rows=Array.from({length:100},(_,i)=>sample(first+i))
  const s=summarize(rows), {scores,gifts,cueGifts}=s.checkpoints[2]
  blocks.push({first,digest:s.digest,scores,gifts,cueGifts,cueB:s.cueB.gifts,
    repeatedSwitch:s.repeatedSwitch,tracks:s.tracks,shuffled:s.shuffled,
    noPartner:s.robustNoPartner,winter:s.winter})
  console.error('done',first)
}
console.log(JSON.stringify(blocks,null,2))
