import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {FORK,play} from '../../eight_intentions/world.mjs'
import {changed} from '../analysis.mjs'
import {intention,sense} from '../session.mjs'
import {branches,rebuild,order,modify,withNotes} from './trial.mjs'
import {replay} from './run.mjs'

// Conservative keyword diagnostic. Never used by a simulated resident.
export function alignment(e){
  const categories={采:/果地|果园|采果|取果|摘果|采集果/,木:/林|取木|运木|伐木|砍木|采木/,
    建:/扩仓|建仓|施工/,休:/留营|留在营|休息|待在营/}
  const tags=Object.keys(categories).filter(k=>categories[k].test(e.intent))
  if(!e.act||tags.length!==1)return 'unclear'
  return tags[0]===e.act[0]?'match':'conflict'
}

const result=e=>JSON.stringify([e.got,e.food,e.miss,e.paid,e.gifts])
export function isolate(r){
  const s=rebuild(r.prior),views=sense(s),base=r.prior.tracks.wait[FORK].events
  const orders=base.map(order)
  const settle=orders=>play(structuredClone(s.world),orders)
  if(JSON.stringify(settle(orders))!==JSON.stringify(base))throw Error('第五餐无法复现')
  const variants={}
  for(const [kind,replies] of Object.entries(r.probes)){
    const alt=kind==='reflect'?withNotes(views,r.tracks.wait[0].notes):modify(views,kind)
    variants[kind]=replies.map((reply,i)=>{
      const actions=orders.slice()
      actions[i]=reply
      const e=settle(actions)[i],b=base[i]
      return {event:e,input:intention(alt[i])[1].content!==intention(views[i])[1].content,
        intent:e.intent!==b.intent,command:changed(b,e),outcome:result(e)!==result(b)}
    })
  }
  return variants
}

export function worlds(r){
  const original=Object.fromEntries(branches.map(b=>[b,r.prior.tracks[b].slice(FORK).map(({events})=>({events,notes:null}))]))
  return {original,reflection:r.tracks}
}

const empty=e=>e?.result==='扑空'
function describe(rows){
  const events=rows.flatMap(t=>t.events).filter(Boolean)
  const count=f=>events.reduce((n,e)=>n+Number(f(e)),0)
  let consecutive=0,following=0
  for(let t=1;t<rows.length;t++){
    rows[t].events.forEach((e,i)=>{
      if(!e||!empty(rows[t-1].events[i]))return
      following++
      if(empty(e))consecutive++
    })
  }
  return {turns:events.length,valid:count(e=>!!e.act),alive:rows.at(-1).events.filter(e=>e?.alive).length,
    fruit:count(e=>e.act[0]==='采'?e.got:0),wood:count(e=>e.act[0]==='木'?e.got:0),
    stored:count(e=>e.paid&&e.transfer==='存'),gifts:count(e=>e.paid&&e.transfer.startsWith('给')),
    missed:count(e=>e.miss>0),trips:count(e=>e.act[0]==='采'),empty:count(empty),following,consecutive,
    match:count(e=>alignment(e)==='match'),conflict:count(e=>alignment(e)==='conflict'),unclear:count(e=>alignment(e)==='unclear')}
}
const diff=(a,b)=>a.map(({events},t)=>events.flatMap((e,i)=>changed(e,b[t].events[i])?[i+1]:[]))
export function summary(r){
  const probes={},stats={},effect={}
  for(const [k,rows] of Object.entries(isolate(r))){
    probes[k]=Object.fromEntries(['input','intent','command','outcome'].map(f=>[f,rows.flatMap((o,i)=>o[f]?[i+1]:[])]))
  }
  const w=worlds(r)
  for(const [k,arms] of Object.entries(w)){
    stats[k]={wait:describe(arms.wait),light:describe(arms.light),cueChanges:diff(arms.wait,arms.light)}
  }
  for(const branch of branches)effect[branch]=diff(w.original[branch],w.reflection[branch])
  return {probes,stats,effect}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url)
  console.log(JSON.stringify(summary(await replay(JSON.parse(readFileSync(process.argv[2])))),null,2))
