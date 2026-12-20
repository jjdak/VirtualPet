import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {intervene} from './src/intervene.mjs'

const pages=new Map(['index.html','screen.css','reader.js','src/preference.js','src/influence.js','results/v1/islands.js','results/v1/winter-case.js']
  .map(name=>['/'+name,readFileSync(new URL(name,import.meta.url))]))
const server=createServer((req,res)=>{
  const reply=(status,kind,body)=>{
    res.writeHead(status,{'Content-Type':kind+'; charset=utf-8','Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; object-src 'none'; frame-ancestors 'none'"})
    res.end(body)
  }
  if(req.method!=='GET')return reply(405,'text/plain','GET only')
  try{
    const {pathname,searchParams:q}=new URL(req.url,'http://127.0.0.1')
    if(pathname==='/trial'){
      const data=intervene(+q.get('seed'),+q.get('land'),+q.get('day'),q.has('site')?+q.get('site'):null)
      return reply(200,'application/json',JSON.stringify(data))
    }
    const file=pathname==='/'?'/index.html':pathname
    if(!pages.has(file))return reply(404,'text/plain','Not found')
    reply(200,file.endsWith('js')?'text/javascript':file.endsWith('css')?'text/css':'text/html',pages.get(file))
  }catch(e){
    reply(400,'text/plain',e instanceof RangeError?e.message:'无法重演')
  }
})
server.listen(Number(process.argv[2]??4216),'127.0.0.1',()=>{
  console.log('http://127.0.0.1:'+server.address().port+'/')
})
