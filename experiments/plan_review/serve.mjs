import {serve} from './src/server.mjs'
import {compare,rebuild} from './src/report.mjs'
import {cache} from './src/calls.mjs'

await serve({port:4219,root:import.meta.url,compare,rebuild,cache})
