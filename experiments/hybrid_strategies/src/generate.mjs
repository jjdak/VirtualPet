import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {openSync,closeSync,writeSync} from 'node:fs'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const digest=input=>createHash('sha256').update(JSON.stringify(input)).digest('hex')
import {seeds,menu,reflect} from './strategy.mjs'
import {island} from './island.mjs'

export async function worker(fn){
  const file=rel=>fileURLToPath(new URL(rel,import.meta.url))
  const proc=spawn(file('../../../PrivateAssets/Tools/agent-lab-venv/bin/python'),['-B','-u',file('model.py')],{stdio:['pipe','pipe','inherit']})
  const lines=createInterface({input:proc.stdout})[Symbol.asyncIterator]()
  proc.on('error',e=>console.error(e.message))
  async function read(){
    const {done,value}=await lines.next()
    if(done)throw Error('模型进程提前结束')
    return JSON.parse(value)
  }
  try{
    const meta=await read()
    return await fn(meta,async input=>{
      proc.stdin.write(JSON.stringify(input)+'\n')
      return read()
    })
  }finally{proc.stdin.end()}
}

export function replay(rows){
  const map=new Map(rows.map(r=>[r.key,r]))
  if(map.size!==rows.length)throw Error('重复记录')
  return (key,input)=>{
    const row=map.get(key)
    if(!row||row.user!==input.user||row.digest!==digest(input))throw Error('提案现场不一致 '+key)
    return row.reply
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const fd=openSync(process.argv[2],'wx')
  const save=row=>writeSync(fd,JSON.stringify(row)+'\n')
  try{
    await worker(async (meta,ask)=>{
      save({meta,reflect,system:menu(false),reverse:menu(true)})
      let i=0
      for(const seed of seeds)await island(seed,'C',async(key,input)=>{
        const reply=await ask(input)
        save({key,user:input.user,digest:digest(input),reply})
        console.log(++i,key,reply.ms,reply.finish)
        return reply
      },{probes:true})
    })
  }finally{closeSync(fd)}
}
