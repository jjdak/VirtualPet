import {createHash} from 'node:crypto'
import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {trial,learn,groups} from './trial.mjs'
import pref from '../../learned_preferences/src/preference.js'
import {DAY} from '../../../game/core/residents.mjs'

const n=(rows,fn)=>rows.filter(fn).length
const sum=(rows,fn)=>rows.reduce((s,r)=>s+fn(r),0)
const flip=p=>p.alive&&p.gifts[3]!==p.zero
export function stable(p){
  const rows=p.rows.filter(r=>r.end)
  return flip(p)&&rows.every(r=>+(50+learn(rows.filter(x=>x!==r)).score>=p.roll)!==p.zero)
}
function retention(live,idx){
  const cut=(idx+1)*6*DAY
  const start=live.filter(p=>p.points[idx])
  const same=p=>p.points[idx]*p.points[3]>0
  const later=p=>p.rows.some(r=>r.tick>cut&&r.end)
  const separate=start.map(p=>p.points[idx]*learn(p.rows.filter(r=>r.tick>cut)).score)
  return {initial:start.length,same:n(start,same),lost:n(start,p=>!p.points[3]),
    reversed:n(start,p=>p.points[idx]*p.points[3]<0),withNew:n(start,later),
    sameWithNew:n(start,p=>later(p)&&same(p)),disjointSame:n(separate,x=>x>0),
    disjointOpposite:n(separate,x=>x<0),changedGuestInitially:n(start,p=>p.gifts[idx]!==p.zero),
    repeatedGuest:n(start,p=>p.gifts[idx]!==p.zero&&flip(p))}
}
function audits(rows){
  const cases=rows.filter(r=>r.other)
  function total(fn){
    return {fed:sum(cases,r=>fn(r).self),returned:n(cases,r=>fn(r).returned),
      saw:sum(cases,r=>fn(r).visible),sawFed:sum(cases,r=>fn(r).peer),later:n(cases,r=>fn(r).later)}
  }
  const give=r=>r.give?r:r.other, keep=r=>r.give?r.other:r
  const diff=r=>give(r).self-keep(r).self
  return {n:cases.length,actuallyGave:n(cases,r=>r.give),give:total(give),keep:total(keep),
    better:n(cases,r=>diff(r)>0),worse:n(cases,r=>diff(r)<0),tie:n(cases,r=>diff(r)===0),
    preferredBetter:n(cases,r=>diff(r)*r.score>0),preferredWorse:n(cases,r=>diff(r)*r.score<0),
    preferGive:n(cases,r=>r.score>0)}
}
function shuffle(live){
  let x=45123
  const rand=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296}
  const tapes=live.map(p=>groups(p.rows)),runs=[]
  for(let i=0;i<99;i++){
    let active=0,changes=0,positive=0,total=0
    for(const [j,p] of live.entries()){
      const {score}=pref.estimate(tapes[j],rand)
      active+=+(score!==0)
      positive+=+(score>0)
      total+=score
      changes+=+(+(p.roll<=50+score)!==p.zero)
    }
    runs.push({active,changes,positive,total})
  }
  return Object.fromEntries(Object.keys(runs[0]).map(key=>{
    const a=runs.map(x=>x[key]).sort((a,b)=>a-b)
    return [key,[a[4],a[49],a[94]]]
  }))
}
function compare(rows){
  return {n:rows.length,scores:n(rows,([a,b])=>a.points[3]!==b.points[3]),
    guests:n(rows,([a,b])=>a.gifts[3]!==b.gifts[3]),given:n(rows,([a,b])=>a.given!==b.given)}
}

export function summary(data){
  const all=data.flatMap(d=>d.wait),live=all.filter(p=>p.alive),records=all.flatMap(p=>p.rows)
  const paired=data.flatMap(d=>d.cue?d.wait.map((p,i)=>[p,d.cue[i]]):[]).filter(([a,b])=>a.alive&&b.alive)
  const control=data.flatMap(d=>d.control)
  const settled=records.filter(r=>r.end)
  return {first:data[0].seed,islands:data.length,noCue:n(data,d=>!d.cue),
    residents:all.length,withoutOpportunity:n(all,p=>!p.opportunities),alive:live.length,
    windows:sum(all,p=>p.windows),switchedWindows:sum(all,p=>p.switchedWindows),
    opportunities:sum(all,p=>p.opportunities),flips:sum(all,p=>p.flips),flipPeople:n(all,p=>p.flips),
    fresh:sum(all,p=>p.newPairs),freshFlips:sum(all,p=>p.newFlips),
    records:records.length,completed:settled.length,gave:n(settled,r=>r.give),returned:n(settled,r=>r.returned),
    contrasting:n(live,p=>learn(p.rows).matched),days:[6,12,18,24].map((day,i)=>{
      const valid=all.filter(p=>p.points[i]!==null)
      return {day,n:valid.length,positive:n(valid,p=>p.points[i]>0),negative:n(valid,p=>p.points[i]<0),
        total:sum(valid,p=>p.points[i]),guest:n(valid,p=>p.gifts[i]!==p.zero)}
    }),from12:retention(live,1),from18:retention(live,2),robust:n(live,stable),
    guestGive:n(live,p=>flip(p)&&p.gifts[3]),guestKeep:n(live,p=>flip(p)&&!p.gifts[3]),
    firstAudit:audits(records.filter(r=>!r.score)),laterAudit:audits(records.filter(r=>r.score)),
    shuffled:shuffle(live),cue:compare(paired),others:compare(paired.filter(([a])=>a.id!==0)),
    baseline:{given:sum(control,p=>p[0]),missed:sum(control,p=>p[1]),alive:sum(control,p=>p[2]),
      peopleChanged:n(all,(p,i)=>p.given!==control[i][0])},
    learned:{given:sum(all,p=>p.given),missed:sum(all,p=>p.missed),alive:live.length},
    digest:createHash('sha256').update(JSON.stringify(data)).digest('hex')}
}

export const picks=[3070,3186,3026,3058,3003]
export function examples(data){
  return 'const examples='+JSON.stringify(picks.map(seed=>data.find(d=>d.seed===seed)))+'\n'
}

export function archive(data){
  return {blocks:[summary(data.slice(0,100)),summary(data.slice(100))],combined:summary(data)}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  if(!process.argv[2])throw Error('请指定结果目录')
  const out=process.argv[2]
  mkdirSync(out,{recursive:true})
  const data=Array.from({length:200},(_,i)=>trial(3001+i))
  writeFileSync(out+'/examples.js',examples(data))
  writeFileSync(out+'/summary.json',JSON.stringify(archive(data),null,2)+'\n')
  if(process.argv[3])writeFileSync(process.argv[3],data.map(d=>JSON.stringify(d)).join('\n')+'\n')
}
