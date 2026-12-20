import {readFileSync} from 'node:fs'
import {histories} from './events.mjs'
import {start,advance} from '../../../game/core/parallel.mjs'
import {VERSION} from '../../../game/core/winter.mjs'
import {DAY} from '../../../game/core/residents.mjs'

const seeds=process.argv[2] ? JSON.parse(process.argv[2]) : JSON.parse(readFileSync(new URL('../protocols/islands.json',import.meta.url)))
const pair=start(13,VERSION)
advance(pair,18*DAY)
const people=pair.main.residents.map(p=>({
  id:p.id,bag:p.bag,misses:p.missed,refusals:p.job.refused,draws:p.job.draws
}))
if(!pair.main.residents.every(p=>p.alive))throw Error('Need eight live residents')
console.log(JSON.stringify({slices:seeds.map(histories),people}))
