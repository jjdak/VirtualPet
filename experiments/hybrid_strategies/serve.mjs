import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {worker} from './src/generate.mjs'
import {load,rebuild} from './src/report.mjs'
import {custom} from './src/custom.mjs'
const read=path=>readFileSync(new URL(path,import.meta.url),'utf8')
const raw=read('results/v1/proposals.jsonl')
const {data,summary}=await rebuild(raw)
if(JSON.stringify(summary)!==JSON.stringify(JSON.parse(read('results/v1/summary.json'))))throw Error('重放与归档不一致')
const {ask}=load(raw)
const files=new Map([['/','index.html'],['/index.html','index.html'],['/style.css','style.css'],['/view.js','view.js']])
const host='127.0.0.1:4218'
let busy=false
createServer(async(req,res)=>{
  res.setHeader('Cache-Control','no-store')
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; object-src 'none'")
  const send=(status,text,type='text/plain')=>{
    res.writeHead(status,{'Content-Type':type+'; charset=utf-8'})
    res.end(text)
  }
  if(req.headers.host!==host)return send(403,'Local only')
  if(req.method==='GET'){
    if(req.url==='/data')return send(200,JSON.stringify({data,summary}),'application/json')
    if(!files.has(req.url))return send(404,'Not found')
    const file=files.get(req.url)
    return send(200,read(file),file.endsWith('.js')?'text/javascript':file.endsWith('.css')?'text/css':'text/html')
  }
  if(req.method!=='POST'||req.headers.origin!=='http://'+host||req.headers['x-island']!=='trial')return send(403,'Local only')
  const url=new URL('http://'+host+req.url)
  if(url.pathname!=='/cue')return send(404,'Not found')
  const [seed,day,site]=['seed','day','site'].map(k=>url.searchParams.has(k)?+url.searchParams.get(k):NaN)
  const base=data.find(r=>r.seed===seed)
  if(!base||![6,12,18].includes(day)||!base.available[day].includes(site))return send(400,'不可选的引光机会')
  if(busy)return send(409,'另一条世界正在计算')
  busy=true
  res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8'})
  const emit=value=>res.write(JSON.stringify(value)+'\n')
  let n=0
  try{
    const run=async infer=>custom(base,day,site,ask,async(key,input)=>{
      if(res.destroyed)throw Error('已离开页面')
      const result=await infer(input)
      emit({done:++n})
      return result
    })
    const total=day===6?16:day===12?8:0
    emit({total})
    const result=total?await worker((meta,query)=>run(query)):await run()
    emit({result})
  }catch(e){
    console.error(e.message)
    if(!res.destroyed)emit({error:'无法完成本机反思。请检查 MLX 环境与权重。原回放仍可用。'})
  }finally{busy=false;res.end()}
}).listen(4218,'127.0.0.1',()=>console.log('http://'+host+'/'))
