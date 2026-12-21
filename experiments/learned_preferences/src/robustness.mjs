// Post hoc stress check on the original four switches and the one winter example.
// Delete one complete transition, not a whole meal or any subsequent state.
import {readFileSync} from 'node:fs'
import pref from './preference.js'
function fromArchive(file,key){
  const text=readFileSync(new URL('../results/v1/'+file,import.meta.url),'utf8')
  const match=text.slice(text.indexOf('=')+1)
  return JSON.parse(key==='winter'?match.split('\n')[0]:match)
}
const worlds=fromArchive('islands.js')
const winter=fromArchive('winter-case.js','winter')
const checks=[]
function probe(seed,id,tapes,roll,kind){
  if(tapes.some(t=>t.length<36))return
  const scores=tapes.map(t=>pref.learn(t).score)
  const gifts=scores.map(x=>roll<=50+x)
  if(gifts[0]===gifts[1])return
  const influences=tapes.map((t,side)=>{
    const rows=pref.groups(t)
    let changes=0
    rows.forEach((group,i)=>group.forEach((_,j)=>{
      const rest=rows.slice()
      rest[i]=group.filter((_,k)=>k!==j)
      const score=pref.estimate(rest).score
      if((roll<=50+score)!==gifts[side])changes++
    }))
    return changes
  })
  checks.push({seed,id,kind,roll,scores,changesRemovingOneRecord:influences})
}
for(const [seed,,people] of worlds)people.forEach(([roll,a,b],id)=>probe(seed,id,[a,b],roll,'matched'))
const e=winter[3].find(t=>t.gifts[0]!==t.gifts[1])
const number=Number(readFileSync(new URL('../results/v1/winter-case.js',import.meta.url),'utf8').split('const winterDraw=')[1])
probe(winter[0],e.id,winter[2][e.id].slice(1,3),number,'winter')
console.log(JSON.stringify(checks,null,2))
