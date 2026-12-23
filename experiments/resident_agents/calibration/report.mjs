import {readFileSync} from 'node:fs'
import {names,places} from '../../../game/core/residents.mjs'
import {analyze} from './analysis.mjs'
import {replay} from './run.mjs'
const result=await replay(JSON.parse(readFileSync(process.argv[2])))
const {groups,study}=await analyze(result)
const page=readFileSync(new URL('view.html',import.meta.url),'utf8')
console.log(page.replace('/*DATA*/',()=>JSON.stringify({groups,study,names,places}).replaceAll('<','\\u003c')))
