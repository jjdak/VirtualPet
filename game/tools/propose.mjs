// Optional, host-side bridge. Does not run when an island is opened.
import {readFile,writeFile,access} from 'node:fs/promises'
import {recipe,replay} from '../core/generations/timeline.mjs'
import {consult,chatProvider} from '../core/generations/provider.mjs'

async function main(){
  const [source,target,who='0']=process.argv.slice(2)
  const {G4_CHAT_ENDPOINT:endpoint,G4_CHAT_MODEL:model,G4_CHAT_TOKEN:token}=process.env
  if(!source||!target||!endpoint||!model)throw Error('需要输入、输出文件及 G4_CHAT_ENDPOINT 和 G4_CHAT_MODEL')
  try{await access(target);throw Error('请选择新的输出文件')}
  catch(e){if(e.code!=='ENOENT')throw e}
  const pair=replay(JSON.parse(await readFile(source,'utf8')))
  const p=pair.main.residents[Number(who)]
  if(!p?.alive||p.age<5)throw Error('主世界没有可行动的这位居民')
  const provider=chatProvider({endpoint,model,token})
  if(!await consult(pair,p.key,provider,{timeout:15000})){
    throw Error('本季已提案、无已知地点或服务未给出可用建议，原档未变')
  }
  await writeFile(target,JSON.stringify(recipe(pair)),{flag:'wx'})
  console.log('提案已记录，导入新档后推进时间即可。')
}
main().catch(e=>{console.error(e.message);process.exitCode=1})
