import {createHash} from 'node:crypto'
import {createInterface} from 'node:readline'
import {readFileSync,writeFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {start,observe,play,FORK,ROUNDS,control} from './world.mjs'

const abilities=['采N 去第N处果地取最多2份','木N 从第N处林运1木','建 有8木后施工8点，48点扩仓','休 留营']
export function conditions(v){
  return '第'+v.round+'轮，'+(v.round%2?'清晨':'午后')+'。你是'+v.id+'号，随身'+v.food+'份，连续漏餐'+v.miss+'次。营地公粮'+v.store+'/'+v.capacity+
    '，木'+v.wood+'/8，施工'+v.labor+'/48。在场同伴'+v.others.map(([id,n])=>id+'号'+n+'份').join('、')+
    '。果地1至6单程步数依次为'+v.distances.slice(0,6).join('、')+'，林1至3为'+v.distances.slice(6,9).join('、')+
    '。'
}
export function prompt(v,reverse=false){
  const system='你是岛上一名居民。每轮出行一次，返回后吃1份，缺粮会取公粮，连续漏4餐离世。背包限4份。资源每天清晨再生，可能被别人先取。你自行决定接下来想做什么，根据亲历保留或修改打算。'+
    '只写一行：自己的短期打算（20字内）|分粮指令|出行指令。先分粮再出行，各选一条，N换成实际数字。分粮：无、存（存1份公粮）、给N（给N号1份）。出行：'+
    (reverse?abilities.slice().reverse():abilities).join('、')+'。'
  const user=conditions(v)+
    '本人最近经历（打算|分粮|出行|结果）：'+(v.history.map(h=>h.join('|')).join('；')||'无')+
    (v.light?'。收到一束微光提示：可以去看看果地'+v.light+'，收成未知。':'。')
  return [{role:'system',content:system},{role:'user',content:user}]
}

// The model never receives a branch name, a seed or another resident's diary.
function thinking(view,reverse){
  const skills=['去一处果地取至多两份','从一处林带回一木','攒满八木后施工扩仓','留营']
  const info=prompt(view)[1].content
  return [{role:'system',content:'你是岛上一位居民。每轮出行前可以把一份粮存进公仓、分给一个人或自己留下。随后可以'+
    (reverse?skills.reverse():skills).join('、')+'。每轮吃一份，缺粮取公粮，连续四餐没吃上会离世。背包限四份，清晨资源再生，可能扑空。'+
    '根据处境和亲身经历，自己决定之后想实现什么和这次具体怎么办。用第一人称一句中文，25字以内，不写代码或标签。'},
    {role:'user',content:info}]
}
export function acting(view,intention,reverse){
  const [system,user]=prompt({...view,history:[],light:null},reverse)
  return [{role:'system',content:'把本人的打算落实为两条指令。只输出分粮指令|出行指令。'+
    system.content.slice(system.content.indexOf('先分粮'))},
    {role:'user',content:user.content.split('本人最近经历')[0]+'我的打算：'+intention}]
}

export async function run(ask,hint=control,version='fields',feedbackProbe=false){
  if(!Number.isInteger(hint.id)||hint.id<0||hint.id>=8||!Number.isInteger(hint.site)||hint.site<0||hint.site>=6)
    throw Error('请选择 1–8 号居民和 1–6 号果地')
  const base=start(),tracks={wait:[],light:[]},probes={}
  let fork
  const inputs=(w,cue)=>w.residents.map(p=>observe(w,p,cue))
  async function answer(views,reverse=false){
    const active=views.filter(Boolean)
    async function query(prompts,stage){
      if(!active.length)return []
      const rows=await ask(prompts,stage)
      if(rows.length!==active.length||rows.some(s=>typeof s!=='string'))throw Error('模型返回数量或类型错误')
      return rows
    }
    let rows
    if(version==='intent'){
      const intents=await query(active.map(v=>thinking(v,reverse)),'intent')
      const actions=await query(active.map((v,i)=>acting(v,intents[i],reverse)),'act')
      rows=intents.map((s,i)=>s.trim()+'|'+actions[i])
    }else rows=await query(active.map(v=>prompt(v,reverse)),'fields')
    let i=0
    return views.map(v=>v?rows[i++]:null)
  }
  for(let i=0;i<ROUNDS;i++){
    if(i===FORK){
      if(!base.residents[hint.id].alive)throw Error('引光对象已离世')
      fork=structuredClone(base)
    }
    const before=inputs(base)
    const replies=await answer(before)
    if(i===FORK){
      probes.original=replies
      probes.empty=await answer(before.map(v=>v&&{...v,history:[]}))
      probes.swap=await answer(before.map((v,j)=>v&&{...v,history:before[(j+1)%8]?.history??[]}))
      probes.reverse=await answer(before,true)
      if(feedbackProbe)probes.blind=await answer(before.map(v=>v&&{...v,
        history:v.history.map(([intent,transfer,act])=>[intent,transfer,act,'未记录'])}))
    }
    const other=fork?await answer(inputs(fork,i===FORK?hint:null)):replies
    if(!base.end)tracks.wait.push(play(base,replies))
    if(!fork)tracks.light.push(structuredClone(tracks.wait.at(-1)))
    else if(!fork.end)tracks.light.push(play(fork,other))
  }
  return {tracks,probes,hint}
}
export const key=m=>createHash('sha256').update(JSON.stringify(m)).digest('base64url')
export async function replay(data){
  const seen=new Set()
  const result=await run(async messages=>messages.map(m=>{
    const id=key(m)
    seen.add(id)
    const text=data.answers[id]
    if(typeof text!=='string')throw Error('未找到对应输入的原答')
    return text
  }),data.hint,data.decoder,data.feedbackProbe)
  if(seen.size!==Object.keys(data.answers).length)throw Error('多余的原答')
  return result
}

export async function localModel(version,mode,task){
  const worker=spawn(fileURLToPath(new URL('../../PrivateAssets/Tools/agent-lab-venv/bin/python',import.meta.url)),
    ['-B',fileURLToPath(new URL('model.py',import.meta.url)),...(version==='intent'?['--intent']:[])],{stdio:['pipe','pipe','inherit']})
  const lines=createInterface({input:worker.stdout})[Symbol.asyncIterator]()
  const read=async()=>{
    const row=await lines.next()
    if(row.done)throw Error('推理进程已退出')
    return JSON.parse(row.value)
  }
  worker.on('error',e=>console.error(e.message))
  try{
    const meta=await read(),answers={}
    const feedbackProbe=mode==='probe'
    const cache=feedbackProbe||mode==='branch'?JSON.parse(readFileSync(new URL('intent.json',import.meta.url))):null
    if(cache&&(cache.decoder!==meta.decoder||cache.revision!==meta.revision))throw Error('模型版本不一致')
    const ask=async (messages,stage)=>{
      if(cache)for(const m of messages){
        const id=key(m)
        if(Object.hasOwn(cache.answers,id))answers[id]=cache.answers[id]
      }
      const missing=messages.filter(m=>!Object.hasOwn(answers,key(m)))
      for(let i=0;i<missing.length;i+=8){
        const chunk=missing.slice(i,i+8)
        worker.stdin.write(JSON.stringify([stage,chunk])+'\n')
        const {texts,ms,peakMB}=await read()
        if(texts.length!==chunk.length)throw Error('推理批次不完整')
        chunk.forEach((m,j)=>{answers[key(m)]=texts[j]})
        console.error(JSON.stringify({count:chunk.length,ms,peakMB,first:texts[0]}))
      }
      return messages.map(m=>answers[key(m)])
    }
    return await task({ask,meta,answers,feedbackProbe})
  }finally{worker.stdin.end()}
}

async function live(file,hint,version,mode){
  return localModel(version,mode,async ({ask,meta,answers,feedbackProbe})=>{
    const result=await run(ask,hint,version,feedbackProbe)
    const data={...meta,hint,answers,feedbackProbe}
    if(JSON.stringify(result)!==JSON.stringify(await replay(data)))throw Error('复演差异')
    writeFileSync(file,JSON.stringify(data,null,2)+'\n',{flag:'wx'})
    return result
  })
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [mode,file,person='1',site='6']=process.argv.slice(2)
  if(!['live','fields','replay','probe','branch'].includes(mode)||!file)throw Error('live 新档 [居民编号 果地编号] 或 replay 已有档')
  const result=mode!=='replay'?await live(file,{id:Number(person)-1,site:Number(site)-1},mode==='fields'?'fields':'intent',mode):
    await replay(JSON.parse(readFileSync(file)))
  console.log(JSON.stringify(result))
}
