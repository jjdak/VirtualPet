import {acceptable,advise,season} from './timeline.mjs'

// Only plain, detached personal observations cross the provider boundary.
export function observation(w,id){
  const p=w?.residents[id]
  if(!p?.alive||p.age<5)return null
  const sites=p.memory.flatMap((r,site)=>r.seen<0?[]:[{
    site,seen:r.seen,stock:r.stock,direct:r.source===id,tries:r.tries,hits:r.hits
  }])
  if(!sites.length)return null
  return {version:1,tick:w.tick,season:w.water.season,age:p.age,food:p.bag,
    consecutiveMisses:p.miss,sites,lessons:p.lessons.map(({site,hits,tries})=>({site,hits,tries}))}
}

// Any local function or service adapter can implement propose(observation,{signal}).
export async function consult(pair,key,provider,{timeout=3000}={}){
  const time=pair.tick,index=pair.commands.length
  if(pair.lastAdvice===season(time))return false
  const rows=await Promise.all(['main','other'].map(async arm=>{
    const w=pair[arm],p=w?.residents.find(x=>x.key===key)
    if(!p)return null
    const input=observation(w,p.id)
    if(!input)return null
    const controller=new AbortController()
    let timer
    try{
      const abort=new Promise(resolve=>{
        timer=setTimeout(()=>{controller.abort();resolve(null)},timeout)
      })
      const output=await Promise.race([provider.propose(input,{signal:controller.signal}),abort])
      if(!acceptable(w,p.id,output))return null
      return {arm,id:p.id,site:output.site,weight:output.weight}
    }catch{return null}
    finally{clearTimeout(timer)}
  }))
  if(pair.tick!==time||pair.commands.length!==index)return false
  return advise(pair,rows.filter(Boolean))
}

// Construct this adapter in a trusted host process, not in the game page.
export function chatProvider({endpoint,model,token,request=globalThis.fetch}){
  const url=new URL(endpoint)
  const local=['localhost','127.0.0.1','[::1]'].includes(url.hostname)
  if((url.protocol!=='https:'&&!(local&&url.protocol==='http:'))||url.username||url.password||!model)
    throw Error('请提供 HTTPS 或本机服务地址和模型名')
  return {async propose(input,{signal}){
    const headers={'Content-Type':'application/json'}
    if(token)headers.Authorization='Bearer '+token
    const response=await request(url.href,{method:'POST',headers,signal,redirect:'error',
      body:JSON.stringify({model,messages:[
        {role:'system',content:'根据居民的个人经历，只返回 JSON 对象 {"site":已知果地编号,"weight":偏好调整值}。调整值只能是 -10、-5、5 或 10。不确定时返回 null。'},
        {role:'user',content:JSON.stringify(input)}
      ]})})
    if(!response.ok)throw Error('提案服务不可用')
    return JSON.parse((await response.json()).choices[0].message.content)
  }}
}
