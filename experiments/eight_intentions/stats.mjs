import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {start,play,parse,ROUNDS} from './world.mjs'
import {roll} from '../../game/core/residents.mjs'

function persistent(track,site){
  const top=half=>{
    const counts={}
    for(const e of half){
      if(!e?.act||(site&&e.act[0]!=='采'))continue
      const k=site?e.act:e.act[0]
      counts[k]=(counts[k]??0)+1
    }
    return Object.keys(counts).find(k=>counts[k]>=3)
  }
  return Array.from({length:8},(_,id)=>{
    const seq=track.map(row=>row[id]),first=top(seq.slice(0,5))
    return first&&first===top(seq.slice(5))?first:null
  })
}
function shuffle(track,n){
  return track.map((row,t)=>{
    const pool=row.filter(Boolean)
    for(let i=pool.length-1;i>0;i--){
      const j=roll(n,802,t,i)%(i+1)
      ;[pool[i],pool[j]]=[pool[j],pool[i]]
    }
    return row.map(e=>e?pool.pop():null)
  })
}
const same=(a,b)=>a?.act===b?.act&&a?.transfer===b?.transfer
function pattern(track,site){
  const who=persistent(track,site),n=who.filter(Boolean).length
  const counts=Array.from({length:1000},(_,i)=>persistent(shuffle(track,i),site).filter(Boolean).length)
  return {who,n,mean:counts.reduce((a,b)=>a+b,0)/counts.length,atLeast:counts.filter(c=>c>=n).length}
}
export function describe(track){
  const rows=track.flat().filter(Boolean),sum=f=>rows.reduce((s,v)=>s+Number(f(v)),0)
  let failures=0,retarget=0,change=0
  for(let t=1;t<track.length;t++)for(const [i,next] of track[t].entries()){
    const prev=track[t-1][i]
    if(!next||!prev?.act||prev.act==='休'||prev.got)continue
    failures++
    if(next.act&&next.act!==prev.act)retarget++
    if(next.act&&next.act[0]!==prev.act[0])change++
  }
  return {turns:rows.length,valid:sum(e=>!!e.act),alive:track.at(-1).filter(e=>e?.alive).length,
    missed:sum(e=>e.miss>0),sent:sum(e=>e.paid&&e.transfer[0]==='给'),stored:sum(e=>e.paid&&e.transfer==='存'),
    calls:Object.fromEntries([...('采木建休')].map(k=>[k,sum(e=>e.act[0]===k)])),
    output:Object.fromEntries([...('采木建')].map(k=>[k,sum(e=>e.act[0]===k?e.got:0)])),
    failures,retarget,change,verbs:pattern(track,false),sites:pattern(track,true)}
}
export function randomTrack(){
  const w=start(),track=[]
  for(let t=0;t<ROUNDS&&!w.end;t++){
    const replies=w.residents.map(p=>{
      const pay=['无']
      if(p.bag){
        if(w.basket<w.winter.capacity)pay.push('存')
        for(const q of w.residents)if(q!==p&&q.alive&&q.bag<4)pay.push('给'+(q.id+1))
      }
      const transfer=pay[roll(701,803,p.id,t)%pay.length],acts=['休']
      if(p.bag<4||transfer!=='无'){
        for(let i=1;i<=6;i++)acts.push('采'+i)
        if(!w.winter.built&&w.winter.stock<8)acts.push('木1','木2','木3')
      }
      if(w.winter.stock===8)acts.push('建')
      return '随机|'+transfer+'|'+acts[roll(701,804,p.id,t)%acts.length]
    })
    track.push(play(w,replies))
  }
  return track
}
export function summary({tracks:{wait,light},probes}){
  const changes={}
  for(const k of ['empty','swap','reverse','blind']){
    if(!probes[k])continue
    let all=0,action=0,verb=0,comparable=0
    const ids=[]
    for(const [id,raw] of probes.original.entries()){
      const a=parse(raw),b=parse(probes[k][id])
      if(!a||!b)continue
      comparable++
      if(!same(a,b)){all++;ids.push(id+1)}
      if(a.act!==b.act)action++
      if(a.act[0]!==b.act[0])verb++
    }
    changes[k]={comparable,all,action,verb,ids}
  }
  const divergence=wait.map((row,t)=>row.flatMap((e,id)=>same(e,light[t]?.[id])?[]:[id+1]))
  return {wait:describe(wait),light:describe(light),random:describe(randomTrack()),changes,divergence}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  console.log(JSON.stringify(summary(JSON.parse(readFileSync(process.argv[2]))),null,2))
