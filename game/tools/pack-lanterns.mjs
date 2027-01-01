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
const css=file(resolve(root,'web/lanterns/play.css'))
const html=file(resolve(root,'play.html'))
  .replace('<link rel="stylesheet" href="web/lanterns/play.css">',()=>'<style>'+css+'</style>')
  .replace('<script type="module" src="web/lanterns/play.mjs"></script>',()=>
    '<script type="importmap">'+JSON.stringify({imports})+'</script>\n<script type="module">import "'+entry+'"</script>')
if(html.includes('src="web/')||html.includes('href="web/'))throw Error('Standalone entry changed')
console.log(html)
