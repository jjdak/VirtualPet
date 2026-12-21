// Exercise the optional host command over loopback, without an external service.
import {createServer} from 'node:http'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {advance,create,recipe,replay,illuminate} from '../../core/generations/timeline.mjs'

const dir=await mkdtemp(join(tmpdir(),'island-bridge-'))
const submitted=[]
const server=createServer(async(req,res)=>{
  let data=''
  for await(const chunk of req)data+=chunk
  const {messages}=JSON.parse(data)
  const facts=JSON.parse(messages[1].content)
  submitted.push(facts)
  res.writeHead(200,{'Content-Type':'application/json'})
  const content=JSON.stringify({site:facts.sites[0].site,weight:5})
  res.end(JSON.stringify({choices:[{message:{content}}]}))
})
try{
  await new Promise((resolve,reject)=>server.once('error',reject).listen(0,'127.0.0.1',resolve))
  const pair=advance(create(14),160)
  illuminate(pair,0,0)
  advance(pair,200)
  const old=join(dir,'old.json'),next=join(dir,'new.json')
  await writeFile(old,JSON.stringify(recipe(pair)))
  await promisify(execFile)(process.execPath,[fileURLToPath(new URL('../../tools/propose.mjs',import.meta.url)),old,next],{
    env:{G4_CHAT_MODEL:'local-test',G4_CHAT_TOKEN:'dummy-secret',G4_CHAT_ENDPOINT:'http://127.0.0.1:'+server.address().port+'/chat'}
  })
  assert.equal(submitted.length,2)
  assert.notDeepEqual(submitted[0],submitted[1])
  const data=await readFile(next,'utf8')
  assert(!data.includes('dummy-secret'))
  assert.equal(replay(JSON.parse(data)).commands.at(-1).actions.length,2)
  assert.deepEqual(replay(JSON.parse(await readFile(old,'utf8'))),pair)
  console.log('Loopback proposal bridge passed')
}finally{
  server.close()
  await rm(dir,{recursive:true,force:true})
}
