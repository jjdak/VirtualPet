import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {key,localModel} from '../eight_intentions/run.mjs'
import {run} from './session.mjs'

export async function replay(archive){
  if(archive.version!=='resident-a1'||archive.decoder!=='intent')throw Error('存档版本错误')
  const used=new Set()
  const state=await run(async messages=>messages.map(m=>{
    const id=key(m)
    if(!Object.hasOwn(archive.answers,id))throw Error('缺少匹配的模型回答')
    used.add(id)
    return archive.answers[id]
  }),archive.hint)
  if(used.size!==Object.keys(archive.answers).length)throw Error('多余的原答')
  return state
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [cmd,file,id='1',site='6']=process.argv.slice(2)
  if(cmd==='live'&&file){
    if(existsSync(file))throw Error('请指定新档案路径')
    await localModel('intent','live',async ({meta,answers,ask})=>{
      const hint={id:Number(id)-1,site:Number(site)-1}
      const result=await run(ask,hint)
      const archive={version:'resident-a1',...meta,hint,answers}
      if(JSON.stringify(await replay(archive))!==JSON.stringify(result))throw Error('复演差异')
      writeFileSync(file,JSON.stringify(archive,null,2)+'\n',{flag:'wx'})
      console.log(JSON.stringify(result))
    })
  }else if(cmd==='replay'&&file)console.log(JSON.stringify(await replay(JSON.parse(readFileSync(file)))))
  else throw Error('live 新档 [居民编号 果地编号] 或 replay 已有档')
}
