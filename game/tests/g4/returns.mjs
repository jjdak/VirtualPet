// Secondary analysis after the main groups: did the previous gift itself
// change this person's willingness, holding their encounters and draw fixed?
import {strict as assert} from 'node:assert'
import {create,advance} from '../../core/crossing/timeline.mjs'
import {YEAR} from '../../core/residents.mjs'
import {weigh,mutual} from '../../core/crossing/visits.mjs'
import {readFileSync} from 'node:fs'
const study=JSON.parse(readFileSync(new URL('../../../docs/game/g4/homecoming/study.json',import.meta.url)))
const rows=[]
for(const {seed,ties} of study.rows){
  const r=advance(create(seed,'ties'),60*YEAR).main,h=r.calls.history
  assert.equal(ties.fares,h.length)
  const returns=[],sent=h.filter(e=>e.sent)
  for(const e of sent){
    const earlier=sent.filter(a=>a.tick<e.tick&&a.person===e.target&&a.target===e.person)
    assert.equal(e.received,earlier.length)
    if(!earlier.length)continue
    const p=r.camps[e.side].residents[e.from]
    const without=weigh('ties',{...e,received:0},p,{miss:e.miss},e.tick,e.draw)
    returns.push({tick:e.tick,after:earlier.at(-1).tick,from:p.name,to:r.camps[1-e.side].residents[e.to].name,
      margin:e.margin,withoutReceipt:without.margin})
  }
  assert.equal(returns.length,mutual(h).returns)
  rows.push({seed,returns,social:h.filter(e=>!e.cargo).length,
    metNoNeed:h.filter(e=>e.cargo&&e.met&&!e.sent).length,absent:h.filter(e=>e.cargo&&!e.met).length})
}
console.log(JSON.stringify(rows,null,2))
