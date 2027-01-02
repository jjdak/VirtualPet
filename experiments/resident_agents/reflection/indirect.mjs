// Post-hoc diagnostic, never part of a resident's decision loop.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {isDeepStrictEqual as equal} from 'node:util'
import {parse} from '../../eight_intentions/world.mjs'
import {key,localModel} from '../../eight_intentions/run.mjs'
import {decide,sense,apply,intention} from '../session.mjs'
import {order,rebuild,withNotes} from './trial.mjs'
import {replay} from './run.mjs'

const actor=7
export const fields=['store','goal','facts','note']
export function hybrid(a,b,mask){
  const {v,mind}=structuredClone(a)
  if(mask&1)v.store=b.v.store
  for(const [i,name] of fields.entries())if(i&&mask&(1<<i))mind[name]=b.mind[name]
  return {v,mind}
}
function arrive(r,k,n){
  const state=rebuild(r.prior)
  for(const row of r.tracks[k].slice(0,n)){
    if(!equal(apply(state,row.events.map(order)),row.events))throw Error('无法还原时间线')
  }
  return state
}
export function harvest(r){
  const from=arrive(r,'wait',2)
  return Array.from({length:4},(_,mask)=>{
    const state=structuredClone(from)
    const got=[]
    for(let j=0;j<2;j++){
      const orders=r.tracks.wait[2+j].events.map(order)
      if(mask&(1<<j))orders[0]=order(r.tracks.light[2+j].events[0])
      got.push(apply(state,orders)[actor].got)
    }
    return got
  })
}
export function caseViews(r){
  const view=k=>withNotes(sense(arrive(r,k,4)),r.tracks[k][4].notes)[actor]
  const a=view('wait'),b=view('light')
  const combined=hybrid(a,b,15)
  if(!equal(combined.v,b.v)||!equal(intention(combined),intention(b)))throw Error('还有其他输入不同')
  return [a,b]
}
export async function analyze(r,ask){
  const [a,b]=caseViews(r)
  const answers=await decide(ask,Array.from({length:16},(_,i)=>hybrid(a,b,i)))
  if(answers[0]!==order(r.tracks.wait[4].events[actor])||answers[15]!==order(r.tracks.light[4].events[actor]))
    throw Error('原始端点不一致')
  const commands=answers.map(s=>{
    const e=parse(s)
    if(!e)throw Error('指令无效')
    return e.transfer+'|'+e.act
  })
  const flips=Object.fromEntries(fields.map((k,i)=>[k,commands.filter((cmd,m)=>!(m&(1<<i))&&cmd!==commands[m|(1<<i)]).length]))
  return {harvest:harvest(r),commands,flips}
}
const read=file=>JSON.parse(readFileSync(file))
const first=read(new URL('../a1.json',import.meta.url))
const second=read(new URL('a2.json',import.meta.url))
async function execute(ask){
  return analyze(await replay(second),async (messages,stage)=>{
    const cached=messages.map(m=>second.answers[key(m)]??first.answers[key(m)])
    const missing=messages.filter((m,i)=>cached[i]===undefined)
    const extra=missing.length?await ask(missing,stage):[]
    let i=0
    return cached.map(x=>x??extra[i++])
  })
}
function check(meta){
  if(['model','decoder','revision'].some(k=>meta[k]!==second[k]))throw Error('模型不一致')
}
export async function verify(data){
  check(data)
  const used=new Set()
  const result=await execute(async messages=>messages.map(m=>{
    used.add(key(m))
    return data.answers[key(m)]
  }))
  if(used.size!==Object.keys(data.answers).length)throw Error('多余原答')
  return result
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [cmd,file]=process.argv.slice(2)
  if(cmd==='live'&&file&&!existsSync(file)){
    await localModel('intent','live',async ({meta,ask,answers})=>{
      check(meta)
      const result=await execute(ask)
      const data={...meta,answers}
      if(!equal(await verify(data),result))throw Error('复演差异')
      writeFileSync(file,JSON.stringify(data,null,2)+'\n',{flag:'wx'})
      console.log(JSON.stringify(result,null,2))
    })
  }else if(cmd==='replay'&&file)console.log(JSON.stringify(await verify(read(file)),null,2))
  else throw Error('live 新档 或 replay 已有档')
}
