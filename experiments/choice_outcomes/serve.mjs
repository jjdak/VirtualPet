import {readFileSync} from 'node:fs'
import {createServer} from 'node:http'
import {trial} from './src/trial.mjs'

const files=['index.html','style.css','view.js','results/v1/examples.js','../learned_preferences/src/preference.js']
const pages=new Map(files.map(name=>[new URL(name,'http://localhost/').pathname,readFileSync(new URL(name,import.meta.url))]))
const server=createServer((req,res)=>{
  function reply(status,type,data){
    res.writeHead(status,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store',
      'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; object-src 'none'; frame-ancestors 'none'"})
    res.end(data)
  }
  if(req.method!=='GET')return reply(405,'text/plain','GET only')
  if(!req.url.startsWith('/')||req.url.startsWith('//'))return reply(400,'text/plain','Invalid path')
  const {pathname,searchParams:q}=new URL('http://localhost'+req.url)
  if(pathname==='/trial'){
    try{
      const data=trial(+q.get('seed'),+q.get('day'),q.has('site')?+q.get('site'):null)
      return reply(200,'application/json',JSON.stringify(data))
    }catch(e){
      if(!(e instanceof RangeError))console.error(e)
      return reply(e instanceof RangeError?400:500,'text/plain','无法重演这次引光')
    }
  }
  const key=pathname==='/'?'/index.html':pathname
  if(!pages.has(key))return reply(404,'text/plain','Not found')
  reply(200,key.endsWith('.js')?'text/javascript':key.endsWith('.css')?'text/css':'text/html',pages.get(key))
})
server.listen(4217,'127.0.0.1',()=>console.log('http://127.0.0.1:4217/'))
