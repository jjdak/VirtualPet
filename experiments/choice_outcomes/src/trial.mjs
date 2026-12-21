import assert from 'node:assert/strict'
import {DAY,YEAR,step,found,route,places} from '../../../game/core/residents.mjs'
import {distance} from '../../../game/core/routes.mjs'
import {illuminate} from '../../../game/core/parallel.mjs'
import {create,draw,naturalOpportunity} from '../../learned_preferences/src/world.mjs'
import pref from '../../learned_preferences/src/preference.js'

// Fraction fed is the sole reward. Only outcomes that have already settled count.
export function groups(rows){
  const cells=[[],[],[],[]]
  for(const r of rows)if(r.end)cells[r.cell].push([r.give,r.self/3])
  return cells
}
export const learn=rows=>pref.estimate(groups(rows))
export const state=seed=>({w:create(seed),people:Array.from({length:8},()=>({
  score:0,rows:[],active:null,points:[],windows:0,switchedWindows:0,last:{},opportunities:0,flips:0,newFlips:0,newPairs:0
}))})
const close=t=>Math.ceil(t/80)*80+160
const newRecord=(p,q,t,give,score)=>({
  tick:t,to:q.id,give:+give,score,cell:2*Number(t>18*DAY)+Number(q.miss>0),
  self:0,visible:0,peer:0,returned:0,later:0
})
function observe(w,p,r){
  const q=w.residents[r.to]
  if(w.tick>r.tick){
    if(q.help?.tick===w.tick && q.help.who===q.id && q.help.to===p.id)r.returned++
    if(p.help?.tick===w.tick && p.help.who===p.id && p.help.to===q.id)r.later++
  }
  if(w.tick%80!==0)return
  r.self+=+(p.miss===0)
  if(q.alive && distance(p.pos,q.pos)<=p.sight){
    r.visible++
    r.peer+=+(q.miss===0)
  }
  if(w.tick===close(r.tick))r.end=w.tick
}

// Audit only. Rerun the same policy from this exact state, flipping just this
// one unambiguous decision. Do not copy outcomes back into the learner.
function opposite(s,id,give,t){
  const fork=structuredClone(s)
  advance(fork,close(t),{force:{id,give:!give}})
  const r=fork.people[id].rows.find(r=>r.tick===t)
  assert(r?.end && r.give!==+give)
  const {self,visible,peer,returned,later}=r
  return {self,visible,peer,returned,later}
}

export function advance(s,until,{learned=true,audit=false,force=null,strategy=null}={}){
  const {w,people}=s
  while(w.tick<until && !w.end){
    const t=w.tick+1
    const bias=people.map((a,id)=>(learned?a.score:0)+(strategy?.share(w.residents[id],t)??0))
    if(force)bias[force.id]=force.give?200:-200
    const pending=[]
    for(const p of w.residents){
      const q=naturalOpportunity(w,p)
      if(!q)continue
      const a=people[p.id]
      const neutral=50+Math.min(25,p.bonds[q.id]*8)+20*q.miss
      const roll=draw(w.map.seed,p.id,q.id,t)
      const give=roll<=neutral+bias[p.id]
      const fresh=!p.bonds[q.id]&&!q.bonds[p.id]
      const flip=give!==(roll<=neutral)
      let record
      if(!a.active){
        record=newRecord(p,q,t,give,a.score)
        if(audit && close(t)<=YEAR && (!a.rows.length || (a.score && !a.rows.some(r=>r.score)))){
          record.other=opposite(s,p.id,give,t)
        }
      }
      pending.push({p,a,to:q.id,give,flip,fresh,record,previous:p.given})
    }
    step(w,bias,strategy?.route)
    force=null
    for(const {p,a,to,give,flip,fresh,record,previous} of pending){
      assert.equal(p.given>previous,give)
      // G3 reuses a donor/recipient draw for 16 steps.
      const block=Math.floor(t/16)
      if(a.last[to]?.block!==block){
        a.windows++
        a.last[to]={block,changed:false}
      }
      if(flip&&!a.last[to].changed){
        a.switchedWindows++
        a.last[to].changed=true
      }
      a.opportunities++
      a.newPairs+=+fresh
      a.flips+=+flip
      a.newFlips+=+(fresh&&flip)
      if(record){
        a.rows.push(record)
        a.active=record
      }
    }
    for(const p of w.residents){
      const a=people[p.id]
      if(a.active&&p.alive){
        observe(w,p,a.active)
        if(a.active.end){
          a.score=learn(a.rows).score
          a.active=null
        }
      }
      if(w.tick%(DAY*6)===0)a.points.push(p.alive?a.score:null)
    }
  }
  return s
}

// A newly introduced ninth person has no history with anyone. This isolated
// non-meal step is never used as a training observation or saved as G3.
export function stranger(base,id,score){
  const w=structuredClone(base)
  const guest=structuredClone(w.residents[0])
  guest.id=8
  w.residents.push(guest)
  w.tick=4
  w.basket=7
  for(const p of w.residents){
    p.bag=p===guest?0:p.id===id?2:1
    p.pos=w.map.camp
    p.mode='rest';p.wait=5
    p.bonds=Array(9).fill(0)
  }
  guest.pos=w.map.camp-1
  step(w,{[id]:score})
  assert.equal(guest.received,+(draw(w.map.seed,id,8,5)<=50+score))
  return guest.received
}

function report(s,base){
  return s.people.map((a,id)=>{
    const p=s.w.residents[id]
    const roll=draw(base.map.seed,id,8,5)
    const points=Array.from({length:4},(_,i)=>a.points[i]??null)
    const gifts=points.map(v=>v===null?null:stranger(base,id,v))
    const personal=learn(a.rows.filter(r=>r.to===8)).score
    const zero=stranger(base,id,0)
    assert.equal(stranger(base,id,personal),zero)
    return {id,roll,points,gifts,zero,given:p.given,missed:p.missed,alive:p.alive,
      windows:a.windows,switchedWindows:a.switchedWindows,opportunities:a.opportunities,flips:a.flips,newFlips:a.newFlips,newPairs:a.newPairs,rows:a.rows}
  })
}

export function trial(seed,day=1,site=null,{baseline=true,audit=true}={}){
  if(!Number.isInteger(seed)||seed<3001||seed>3200||![1,6,12,18].includes(day))throw RangeError('无效的岛屿或日暮')
  const wait=advance(state(seed),day*DAY,{audit})
  const base=create(seed)
  const w=wait.w,p=w.residents[0]
  const sites=p.alive?found(w).filter(i=>route(w,p.pos,w.map.fruit[i]).length):[]
  if(site!==null && !sites.includes(site))throw RangeError('此时无法到达')
  const target=site??sites[0]??null
  let cue=null
  if(target!==null){
    const pair={main:w,other:null,commands:[],fork:null,first:null}
    assert(illuminate(pair,0,target))
    wait.w=pair.other
    // Opposite-choice audits belong to the uninterrupted waiting trajectory.
    const branch={w:pair.main,people:structuredClone(wait.people)}
    for(const a of branch.people)for(const r of a.rows)delete r.other
    cue=report(advance(branch,YEAR),base)
  }
  const control=baseline?advance(state(seed),YEAR,{learned:false}).w.residents.map(p=>[p.given,p.missed,+p.alive]):null
  return {seed,day,target,sites:sites.map(i=>[i,places[i]]),
    wait:report(advance(wait,YEAR,{audit}),base),cue,control}
}
