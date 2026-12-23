import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {key,localModel} from '../../eight_intentions/run.mjs'
import {trial} from './trial.mjs'

const source=JSON.parse(readFileSync(new URL('../a1.json',import.meta.url)))
const version='resident-a2'
function check(meta){
  if(['model','decoder','revision'].some(k=>meta[k]!==source[k]))throw Error('两轮模型不一致')
}
function execute(ask){
  // An identical prompt always reuses its A1 answer, even across probe groups.
  return trial(source,async (messages,stage)=>{
    const cached=messages.map(m=>source.answers[key(m)])
    const missing=messages.filter((_,i)=>cached[i]===undefined)
    const extra=missing.length?await ask(missing,stage):[]
    if(extra.length!==missing.length)throw Error('缺少新回答')
    let n=0
    return cached.map(x=>x??extra[n++])
  })
}
export async function replay(data){
  if(data?.version!==version)throw Error('存档版本错误')
  check(data)
  const seen=new Set()
  const result=await execute(async messages=>messages.map(m=>{
    const id=key(m)
    if(!Object.hasOwn(data.answers,id))throw Error('缺少对应原答')
    seen.add(id)
    return data.answers[id]
  }))
  if(seen.size!==Object.keys(data.answers).length)throw Error('多余的原答')
  return result
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [cmd,file]=process.argv.slice(2)
  if(cmd==='live'&&file){
    if(existsSync(file))throw Error('请指定新文件')
    await localModel('intent','live',async ({ask,meta,answers})=>{
      check(meta)
      const r=await execute(ask)
      const data={version,...meta,answers}
      if(JSON.stringify(await replay(data))!==JSON.stringify(r))throw Error('复演差异')
      writeFileSync(file,JSON.stringify(data,null,2)+'\n',{flag:'wx'})
      console.log(JSON.stringify(r))
    })
  }else if(cmd==='replay'&&file)console.log(JSON.stringify(await replay(JSON.parse(readFileSync(file)))))
  else throw Error('live 新档 或 replay 已有档')
}
