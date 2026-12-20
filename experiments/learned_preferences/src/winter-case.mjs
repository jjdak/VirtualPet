// Post-study illustration, kept separate from the original 100 pairs.
import {sample,compact} from './study.mjs'
import {draw} from './world.mjs'
import assert from 'node:assert/strict'
const row=sample(2089)
const e=row.winter.find(t=>t.gifts[0]!==t.gifts[1])
assert.deepEqual([e.id,e.to,e.t,e.gifts[0],e.gifts[1]],[2,4,2901,1,0])
console.log('const winterCase='+JSON.stringify(compact([row])[0]))
console.log('const winterDraw='+draw(row.seed,e.id,e.to,e.t))
