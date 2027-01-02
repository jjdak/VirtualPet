import {readFileSync} from 'node:fs'
import {caseViews,verify} from './indirect.mjs'
import {replay} from './run.mjs'
import {isolate,worlds,summary,alignment} from './analysis.mjs'
import {names,places} from '../../../game/core/residents.mjs'

// The post-hoc combinations belong exclusively to the archived A2 trajectories.
const r=await replay(JSON.parse(readFileSync(new URL('a2.json',import.meta.url))))
const data={names,places,worlds:structuredClone(worlds(r)),stats:summary(r).stats,probes:isolate(r),
  first:r.prior.tracks.wait.slice(2,4).map(t=>t.events)}
for(const {wait,light} of Object.values(data.worlds)){
  for(const {events} of [...wait,...light])for(const e of events)if(e)e.alignment=alignment(e)
}
const extra=JSON.parse(readFileSync(new URL('indirect.json',import.meta.url)))
data.caseStudy={...await verify(extra),inputs:caseViews(r).map(({v,mind})=>[v.store+' 份',mind.goal,mind.facts.at(-1),mind.note])}
const html=readFileSync(new URL('view.html',import.meta.url),'utf8')
console.log(html.replace('/*DATA*/',()=>JSON.stringify(data).replaceAll('<','\\u003c')))
