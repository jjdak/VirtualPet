import {serve} from '../plan_review/src/server.mjs'
import {compare,rebuild} from './src/report.mjs'
import {bank as cache} from './src/trial.mjs'

await serve({port:4222,root:import.meta.url,compare,rebuild,cache})
