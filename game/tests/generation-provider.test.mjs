import test from 'node:test'
import assert from 'node:assert/strict'
import {create,illuminate,advance,recipe,replay,advise} from '../core/generations/timeline.mjs'
import {consult,observation,chatProvider} from '../core/generations/provider.mjs'
import {SEASON} from '../core/generations/life.mjs'

const fresh=()=>advance(create(14),160)
test('only known sites are offered, two branches see their own detached facts, no provider needed for replay',async()=>{
  const pair=fresh()
  illuminate(pair,0,0)
  advance(pair,200)
  const inputs=[],provider={propose(input){
    inputs.push(structuredClone(input))
    const site=input.sites[0].site
    input.sites[0].hits=999
    return {site,weight:10,model:'never archive this'}
  }}
  const expected=[pair.main,pair.other].map(w=>observation(w,0))
  assert.notDeepEqual(expected[0],expected[1])
  assert(await consult(pair,'f0',provider))
  assert.deepEqual(inputs,expected)
  assert(!('map' in inputs[0])&&!('residents' in inputs[0]))
  assert.equal(pair.commands.at(-1).actions.length,2)
  assert.equal(await consult(pair,'f0',provider),false)
  assert.equal(inputs.length,2)
  assert(!JSON.stringify(recipe(pair)).includes('never archive'))
  advance(pair,SEASON)
  assert.equal(pair.main.life.advice.length,0)
  assert.deepEqual(replay(recipe(pair)),pair)
})
test('a local or remote chat adapter can propose a bounded preference, without leaking keys to the world',async()=>{
  for(const endpoint of ['http://127.0.0.1:9001/chat','https://model.invalid/chat']){
    const pair=fresh()
    const provider=chatProvider({endpoint,model:'any',token:'demo_only',request:async(url,options)=>{
      assert.equal(url,endpoint)
      assert.equal(options.headers.Authorization,'Bearer demo_only')
      assert.equal(options.redirect,'error')
      const payload=JSON.parse(options.body)
      const data=JSON.parse(payload.messages[1].content)
      assert.deepEqual(data,observation(pair.main,0))
      return {ok:true,json:async()=>({choices:[{message:{content:JSON.stringify({site:data.sites[0].site,weight:-5})}}]})}
    }})
    assert(await consult(pair,'f0',provider))
    assert(!JSON.stringify(pair).includes('demo_only'))
    assert.deepEqual(replay(recipe(pair)),pair)
  }
  assert.throws(()=>chatProvider({endpoint:'http://model.invalid',model:'x'}))
})
test('failed, stale, timed out and malformed proposals fall back to local actions',async()=>{
  const pair=fresh(),base=structuredClone(pair)
  for(const propose of [()=>{throw Error()},()=>new Promise(()=>{}),()=>({site:999,weight:5}),
    ()=>({site:0,weight:99}),()=>null]){
    assert(!await consult(pair,'f0',{propose},{timeout:10}))
    assert.deepEqual(pair,base)
  }
  assert(!advise(pair,[{arm:'other',id:0,site:0,weight:10}]))
  const pending=consult(pair,'f0',{propose:input=>({site:input.sites[0].site,weight:5})})
  advance(pair)
  assert(!await pending)
  assert.deepEqual(pair,advance(base))
})
test('an accepted proposal changes actual candidate scores for one season',async()=>{
  const pair=fresh()
  assert(await consult(pair,'f0',{propose:data=>({site:data.sites[0].site,weight:10})}))
  const action=pair.commands[0].actions[0]
  const base=fresh()
  let found=false
  while(pair.tick<SEASON&&!found){
    advance(pair);advance(base)
    const p=pair.main.residents[0],q=base.main.residents[0]
    const score=r=>r.last?.rows.find(x=>x.site===action.site)?.score
    if(p.last?.tick===pair.tick&&score(p)!=null){
      assert.equal(score(p),score(q)+10)
      found=true
    }
  }
  assert(found)
})
