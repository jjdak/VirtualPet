// Local files explicitly passed by the owner only. No scans, uploads or sync.
import {readFileSync} from 'node:fs'
import {loadGame} from '../../../game/core/lanterns.mjs'
import {initialPrior} from '../../../game/core/learning/store-prior.mjs'
import {aggregate,contribution} from './pool.mjs'

const [op,...files]=process.argv.slice(2)
const read=file=>readFileSync(file,'utf8')
if(op==='delta'&&files.length===1){
  const g=loadGame(read(files[0]))
  if(!g.review||g.t>144||g.t<144&&!g.main.sim.w.end)throw Error('请选择第三年末或此前全岛离世的存档')
  console.log(JSON.stringify(contribution(g.main,g.prior??initialPrior())))
}else if(op==='merge'&&files.length>=2){
  const updates=files.map(file=>JSON.parse(read(file)))
  if(new Set(updates.map(u=>JSON.stringify(u.delta))).size!==updates.length)throw Error('存在相同更新，请核对来源')
  console.log(JSON.stringify(aggregate(updates[0].base,updates)))
}else throw Error('delta <年末档> 或 merge <更新1> <更新2> ...')
