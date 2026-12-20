import {createHash} from 'node:crypto'
import {writeFileSync,mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {create,experience,draw,fixture,testGift,winterTests,finish} from './world.mjs'
import pref from './preference.js'
import {names} from '../../../game/core/residents.mjs'

const at=(t,day,exclude=-1,recent=false)=>t?.length>=day*2?pref.learn(t,day,exclude,recent).score:null
const eligible=values=>values.every(x=>x!==null)
const num=(rows,fn)=>rows.filter(fn).length
function rng(seed){
  let x=seed
  return ()=>{x=Math.imul(1664525,x)+1013904223>>>0;return x/4294967296}
}

export function sample(seed){
  const a=experience(seed,seed),b=experience(seed,seed+100),base=create(seed)
  const arms=[a.wait,b.wait,a.cue,b.cue]
  const people=names.map((_,id)=>{
    const tapes=arms.map(r=>r?.tapes[id]??null)
    const q=(id+1)%8,alternate=(id+2)%8,standard=fixture(base,id)
    const roll=draw(seed,id,q,5)
    const tests=[[standard,roll,0],[fixture(base,id,q,0,3),roll,24],
      [fixture(base,id,alternate),draw(seed,id,alternate,5),0]]
    const check=(i,v)=>{
      if(v===null)return null
      const [world,number,bonus]=tests[i]
      const actual=testGift(world,id,v)
      assert.equal(actual,number<=50+bonus+v)
      return +actual
    }
    const points=[6,12,18].map(day=>{
      const scores=tapes.map(t=>at(t,day))
      return {scores,gifts:scores.map(v=>check(0,v))}
    })
    const {scores,gifts}=points[2]
    const reduced=tapes.slice(0,2).map(t=>at(t,18,q))
    const seen=tapes.slice(0,2).map(t=>t?.length>=36?pref.learn(t).matched:0)
    return {id,roll,tapes,points,scores:[...scores,0],seen,
      options:{standard:gifts.slice(0,2),friend:scores.slice(0,2).map(v=>check(1,v)),
        other:scores.slice(0,2).map(v=>check(2,v)),exclude:reduced.map(v=>check(0,v)),
        recent:tapes.slice(0,2).map(t=>check(0,at(t,18,-1,true))),
        zero:[check(0,0),check(0,0)]}}
  })
  const winter=winterTests(a.wait.w,people)
  return {seed,sites:[a.site??null,b.site??null],people,winter,year:arms.map(finish)}
}

function stats(pairs){
  const ok=pairs.filter(([a,b])=>a!==null&&b!==null)
  const gap=ok.reduce((n,[a,b])=>n+Math.abs(a-b),0)
  return {n:ok.length,diff:num(ok,([a,b])=>a!==b),up:num(ok,([a,b])=>b>a),
    down:num(ok,([a,b])=>b<a),sumAbs:gap,meanAbs:ok.length?+(gap/ok.length).toFixed(3):null}
}

function shuffle(people){
  const random=rng(44001),runs=[]
  const groups=people.filter(p=>eligible(p.scores.slice(0,2))).map(p=>({
    roll:p.roll,rows:p.tapes.slice(0,2).map(t=>pref.groups(t))}))
  for(let i=0;i<99;i++){
    let gap=0,switched=0
    for(const {roll,rows} of groups){
      const [a,b]=rows.map(r=>pref.estimate(r,random).score)
      gap+=Math.abs(a-b)
      if((roll<=50+a)!==(roll<=50+b))switched++
    }
    runs.push({sumAbs:gap,switched})
  }
  const range=k=>{
    const values=runs.map(r=>r[k]).sort((a,b)=>a-b)
    return [values[4],values[49],values[94]]
  }
  return {replicates:runs.length,percentiles:[5,50,95],sumAbs:range('sumAbs'),switched:range('switched')}
}

export function summarize(rows){
  const all=rows.flatMap(r=>r.people)
  const ok=all.filter(p=>eligible(p.scores.slice(0,2)))
  const checkpoints=[6,12,18].map((day,i)=>{
    const points=all.map(p=>p.points[i])
    return {day,scores:stats(points.map(p=>p.scores)),gifts:stats(points.map(p=>p.gifts)),
      cueScores:stats(points.map(p=>[p.scores[0],p.scores[2]])),
      cueGifts:stats(points.map(p=>[p.gifts[0],p.gifts[2]]))}
  })
  const tracks=all.flatMap(p=>[0,1].map(j=>p.points.map(t=>t.scores[j]))).filter(eligible)
  const persistent=ok.filter(p=>{
    const gap=i=>p.points[i].scores[0]-p.points[i].scores[1]
    return gap(1)*gap(2)>0
  })
  const choices=Object.fromEntries(Object.keys(all[0].options).map(k=>[k,stats(ok.map(p=>p.options[k]))]))
  const opportunity=rows.flatMap(r=>r.winter.map(e=>({...e,person:r.seed*8+e.id})))
  const winter=(i,j,field='gifts')=>{
    const events=opportunity.filter(e=>e[field][i]!==null&&e[field][j]!==null)
    const unique=es=>new Set(es.map(e=>e.person)).size
    return {...stats(events.map(e=>[e[field][i],e[field][j]])),people:unique(events),
      changedPeople:unique(events.filter(e=>e[field][i]!==e[field][j]))}
  }
  const life=(i,j,k)=>stats(rows.flatMap(r=>r.year[i].map((p,id)=>[p[k],r.year[j]?.[id][k]??null])))
  return {digest:createHash('sha256').update(JSON.stringify(rows)).digest('hex'),
    groups:rows.length,noCue:rows.filter(r=>r.sites.includes(null)).map(r=>r.seed),
    checkpoints,choices,comparableBoth:num(ok,p=>p.seen.every(Boolean)),
    noComparison:num(ok,p=>p.seen.every(v=>!v)),persistentGap:persistent.length,
    repeatedSwitch:num(persistent,p=>p.points.slice(1).every(t=>t.gifts[0]!==t.gifts[1])),
    tracks:{n:tracks.length,positive:num(tracks,t=>t[2]>0),negative:num(tracks,t=>t[2]<0),
      sameSign:num(tracks,t=>t[1]*t[2]>0),reversal:num(tracks,t=>t[1]*t[2]<0)},
    bothDifferentHosts:num(ok,p=>['standard','other'].every(k=>p.options[k][0]!==p.options[k][1])),
    robustNoPartner:num(ok,p=>['standard','exclude'].every(k=>p.options[k][0]!==p.options[k][1]) &&
      p.options.standard[0]===p.options.exclude[0]),
    shuffled:shuffle(all),winter:{worlds:winter(0,1),noBond:winter(0,1,'withoutBond'),
      cue:winter(0,2),zero:winter(0,4)},
    cueB:{scores:stats(all.map(p=>[p.scores[1],p.scores[3]])),
      gifts:stats(all.map(p=>[p.points[2].gifts[1],p.points[2].gifts[3]]))},
    cueAOthers:stats(all.filter(p=>p.id!==0).map(p=>[p.scores[0],p.scores[2]])),
    life:{cueGiftsA:life(0,2,0),cueMissA:life(0,2,1),cueGiftsB:life(1,3,0),cueMissB:life(1,3,1)}}
}

export function compact(rows){
  return rows.map(r=>[r.seed,r.sites,r.people.map(p=>[p.roll,...p.tapes]),r.winter,r.year])
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const dir=process.argv[2]
  if(!dir)throw Error('Provide a new output directory')
  mkdirSync(dir)
  const rows=Array.from({length:100},(_,i)=>sample(1701+i))
  const summary=summarize(rows)
  writeFileSync(dir+'/summary.json',JSON.stringify(summary,null,2)+'\n')
  writeFileSync(dir+'/islands.js','const worlds=[\n'+compact(rows).map(r=>JSON.stringify(r)).join(',\n')+'\n]\n')
  writeFileSync(dir+'/audit.jsonl',rows.map(r=>JSON.stringify(r)).join('\n')+'\n')
}
