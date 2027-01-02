import {readFileSync} from 'node:fs'
import {replay} from './run.mjs'
import {start} from './world.mjs'
import {route,places} from '../../game/core/residents.mjs'

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8')
const w=start(),{camp,fruit,wood,tiles,bridge,ford}=w.map
const data={camp,fruit,wood,tiles:Array.from(tiles).join(''),bridge,ford,places,
  people:w.residents.map(p=>p.name),routes:[...fruit,...wood,w.winter.site].map(cell=>route(w,camp,cell)),runs:[]}
for(const file of process.argv.slice(2)){
  const archive=JSON.parse(readFileSync(file))
  const {tracks,hint}=await replay(archive)
  if(!['fields','intent'].includes(archive.decoder))throw Error('请选择字段版或分步版存档')
  data.runs.push({tracks,hint,type:archive.decoder})
}
if(!data.runs.length)throw Error('请传入模型回答存档')
console.log(read('view.html').replace('/*RECORD*/',()=>JSON.stringify(data).replaceAll('<','\\u003c')))
