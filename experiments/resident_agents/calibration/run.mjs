import {readFileSync,existsSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {localModel,key} from '../../eight_intentions/run.mjs'
import {base,trial} from './trial.mjs'
const version='resident-calibration-1'
function check(data){
  if(['model','revision','decoder'].some(k=>data[k]!==base[k]))throw Error('模型版本不符')
}
export async function replay(data){
  if(data?.version!==version)throw Error('存档版本错误')
  check(data)
  const used=new Set()
  const result=await trial(async inputs=>inputs.map(m=>{
    const id=key(m)
    if(!Object.hasOwn(data.answers,id))throw Error('缺少原答')
    used.add(id)
    return data.answers[id]
  }))
  if(used.size!==Object.keys(data.answers).length)throw Error('多余原答')
  return result
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [cmd,file]=process.argv.slice(2)
  if(cmd==='live'&&file&&!existsSync(file)){
    await localModel('intent','live',async ({ask,answers,meta})=>{
      check(meta)
      const r=await trial(ask)
      const data={version,...meta,answers}
      if(JSON.stringify(r)!==JSON.stringify(await replay(data)))throw Error('复演差异')
      writeFileSync(file,JSON.stringify(data,null,2)+'\n',{flag:'wx'})
      console.log(JSON.stringify(r))
    })
  }else if(cmd==='replay'&&file)console.log(JSON.stringify(await replay(JSON.parse(readFileSync(file)))))
  else throw Error('live 新档 或 replay 已有档')
}
