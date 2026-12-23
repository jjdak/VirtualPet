import {readFileSync} from 'node:fs'
import {replay} from './run.mjs'
import {summary,isolate} from './analysis.mjs'
import {axes} from './resident.mjs'
import {places,names} from '../../game/core/residents.mjs'

const result=await replay(JSON.parse(readFileSync(process.argv[2])))
const report={names,places,axes,hint:result.hint,stats:summary(result),agents:result.agents,
  probes:result.probes,individual:isolate(result),tracks:{}}
for(const [branch,rows] of Object.entries(result.tracks)){
  report.tracks[branch]=rows.map(({views,events})=>({events,minds:views.map(v=>v?.mind??null)}))
}
const html=readFileSync(new URL('view.html',import.meta.url),'utf8')
console.log(html.replace('/*DATA*/',()=>JSON.stringify(report).replaceAll('<','\\u003c')))
