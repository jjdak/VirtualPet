import {readFileSync} from 'node:fs'
import {isDeepStrictEqual as equal} from 'node:util'
import {names,places} from '../../../game/core/residents.mjs'
import {longIsland,short,seeds} from './study.mjs'
const file=path=>readFileSync(new URL(path,import.meta.url),'utf8')
const {summary,postHoc,short:metrics,islands}=JSON.parse(file('../../../docs/game/a22/study.json'))
const cue={}
function store({kind,seed,wait,light}){
  // Just the decisions and harvests, not other residents' private state.
  const compact=rows=>rows.map(r=>r.map(e=>[e.site,e.got]))
  ;(cue[kind]??=[])[seed-1]=[compact(wait),compact(light)]
}
const {data,examples}=await short(store)
store({kind:'model',seed:1,...examples.model})
const island=longIsland(seeds[0])
const {seed,...baseline}=islands[0]
if(!equal(baseline,island.data)||!equal(metrics,data))throw Error('回放与统计不一致')
const payload={names,places,seed,summary,postHoc,cue,metrics,traces:island.traces}
console.log(file('view.html').replace('/*DATA*/',()=>JSON.stringify(payload).replaceAll('<','\\u003c')))
