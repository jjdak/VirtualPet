import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {worker} from '../../hybrid_strategies/src/generate.mjs'
import {unpack} from './report.mjs'

export async function serve({port,root,compare,rebuild,cache}){
  const read=path=>readFileSync(new URL(path,root),'utf8')
  const raw=read('results/v1/proposals.jsonl')
  const {data,summary}=await rebuild(raw)
  if(JSON.stringify(summary)!==JSON.stringify(JSON.parse(read('results/v1/summary.json'))))throw Error('重放与归档不一致')
  const {rows}=unpack(raw)
  const files=new Map([['/','index.html'],['/index.html','index.html'],['/style.css','style.css'],['/review.css','../plan_review/style.css'],['/base.css','../hybrid_strategies/style.css'],['/view.js','view.js']])
  const host='127.0.0.1:'+port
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
    const [seed,day,site]=['seed','day','site'].map(k=>/^\d+$/.test(url.searchParams.get(k))?+url.searchParams.get(k):NaN)
    const base=data.find(r=>r.seed===seed)
    if(!base||![6,12,18].includes(day)||!base.available[day].includes(site))return send(400,'不可选的引光机会')
    if(busy)return send(409,'另一条世界正在计算')
    busy=true
    res.writeHead(200,{'Content-Type':'application/x-ndjson; charset=utf-8'})
    const emit=value=>res.write(JSON.stringify(value)+'\n')
    let n=0
    try{
      const run=async infer=>{
        const bank=cache(rows,async(entry,input)=>{
          if(res.destroyed)throw Error('页面已离开')
          if(!entry.key.includes('/cue/'))throw Error('不能重写等待分支')
          const reply=await infer(input)
          emit({done:++n})
          return reply
        })
        const result=await compare(seed,bank.ask,{day,site,ablate:false})
        for(const k of ['A','B','C']){
          if(result.worlds[k].wait.digest!==base.worlds[k].wait.digest)throw Error('等待世界不一致')
        }
        return result
      }
      const limit=day===6?32:day===12?16:0
      emit({limit})
      const required=new Error('需推理')
      let result
      try{result=await run(()=>{throw required})}
      catch(e){
        if(e!==required)throw e
        result=await worker((_,infer)=>run(infer))
      }
      emit({result,calls:n})
    }catch(e){
      console.error(e.message)
      if(!res.destroyed)emit({error:'无法完成本机反思。请检查 MLX 环境与权重。原回放仍可用。'})
    }finally{busy=false;res.end()}
  }).listen(port,'127.0.0.1',()=>console.log('http://'+host+'/'))
}
