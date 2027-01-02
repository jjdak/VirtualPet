// Inline this game's static ES module graph. No server, install or CDN required.
// The browser resolves the renamed modules through a local import map.
import {readFileSync} from 'node:fs'
import {dirname,relative,resolve,sep} from 'node:path'
import {fileURLToPath} from 'node:url'
const root=fileURLToPath(new URL('../',import.meta.url))
const imports={}
const file=p=>readFileSync(p,'utf8')
function add(path){
  const rel=relative(root,path).split(sep).join('/')
  if(rel.startsWith('..')||!rel.endsWith('.mjs'))throw Error('Invalid module '+rel)
  const key='lanterns/'+rel
  if(Object.hasOwn(imports,key))return key
  imports[key]=''
  const js=file(path).replace(/\bfrom\s*['"](\.{1,2}\/[^'"]+)['"]/g,(_,src)=>
    'from '+JSON.stringify(add(resolve(dirname(path),src))))
  imports[key]='data:text/javascript;base64,'+Buffer.from(js).toString('base64')
  return key
}
const entry=add(resolve(root,'web/lanterns/play.mjs'))
// file: workers have no document import map, and some engines reject nested
// blob imports from an opaque origin. Pack this acyclic, named-import-only
// worker into one script. Only the game's build inputs enter this graph.
function workerBundle(entry){
  const modules=new Map()
  function visit(key,names=[]){
    if(modules.has(key)){
      for(const name of names)modules.get(key).needed.add(name)
      return
    }
    const source=Buffer.from(imports[key].split(',')[1],'base64').toString('utf8')
    const body=source.replace(/^(?:import|export)\s*\{([^}]+)\}\s*from "(lanterns\/[^"]+)"/gm,(_,list,child)=>{
      const fields=list.split(',').map(n=>n.trim().split(/\s+as\s+/))
      visit(child,fields.map(([name])=>name))
      return 'const {'+fields.map(pair=>pair.join(':')).join(',')+'}=modules['+JSON.stringify(child)+']'
    }).replace(/^export \{[^}]+\}$/gm,'').replace(/^export (?=function |const )/gm,'')
    if(/^(?:import|export)\b/m.test(body))throw Error('Unsupported worker module '+key)
    modules.set(key,{body,needed:new Set(names)})
  }
  visit(entry)
  let code='"use strict";const modules={}\n'
  for(const [key,{body,needed}] of modules){
    code+='modules['+JSON.stringify(key)+']=(()=>{\n'+body+'\nreturn {'+[...needed].join(',')+'}\n})();\n'
  }
  return Buffer.from(code).toString('base64')
}
const worker=workerBundle(add(resolve(root,'web/lanterns/train-worker.mjs')))
const css=file(resolve(root,'web/lanterns/play.css'))
const html=file(resolve(root,'play.html'))
  .replace('<link rel="stylesheet" href="web/lanterns/play.css">',()=>'<style>'+css+'</style>')
  .replace('<script type="module" src="web/lanterns/play.mjs"></script>',()=>
    '<script type="application/octet-stream" id="islandWorker">'+worker+'</script>\n<script type="importmap">'+JSON.stringify({imports})+'</script>\n<script type="module">import "'+entry+'"</script>')
if(html.includes('src="web/')||html.includes('href="web/'))throw Error('Standalone entry changed')
console.log(html)
