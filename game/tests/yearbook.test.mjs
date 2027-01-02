import test from 'node:test'
import assert from 'node:assert/strict'
import {replay,saveGame,loadGame,contrast} from '../core/lanterns.mjs'
import {islandStory,personalStory} from '../web/lanterns/yearbook.mjs'

const rain={t:36,kind:'rain',site:0}
test('the first harvest, later public meals and last lights are distinct events',()=>{
  const g=replay(2606,48,[rain],true),before=structuredClone(g)
  const {notes}=islandStory(g)
  assert.deepEqual(notes.map(n=>n.t),[36,44,47])
  assert.match(notes[0].text,/阿禾多采了 1 份，山茶多采了 2 份/)
  assert.match(notes[1].text,/阿栗、冬青、南星从公仓领到/)
  assert.match(notes[2].text,/若当时等待，冬青、南星的灯会/)
  for(const id of [3,4,5]){
    assert.equal(g.log[44].main.residents[id].drew,true)
    assert.equal(g.log[44].other.residents[id].miss,1)
    assert.equal(personalStory(g,id).notes[1].t,44)
  }
  assert.match(personalStory(g,4).notes.at(-1).text,/最后 3 餐没吃上饭/)
  assert.deepEqual(g,before)
  assert.deepEqual(islandStory(loadGame(saveGame(g))),islandStory(g))
})
test('an unused light leaves no invented comparison, even with an older fork',()=>{
  const g=replay(2606,48,[],true)
  assert.match(islandStory(g).notes.at(-1).text,/冬青、南星连续四餐/)
  assert.match(personalStory(g,4).notes.at(-1).text,/灯熄灭/)
  const y2=replay(2606,96,[{t:0,kind:'guide',id:0,site:0}],true)
  assert(contrast(y2))
  assert.match(islandStory(y2).caption,/没有用微光/)
  assert(islandStory(y2).notes.every(n=>n.t>=48))
  assert.match(personalStory(y2,4).notes[0].text,/第 1 年/)
})
test('a warning that did nothing is not given credit, even for a lost winter',()=>{
  const g=replay(2606,48,[{t:0,kind:'guide',id:0,site:0}],true)
  assert.equal(contrast(g).changes.length,0)
  assert.match(islandStory(g).notes.at(-1).text,/都相同/)
})
test('the latest fork can cost someone a meal and their life',()=>{
  const g=replay(2614,48,[{t:36,kind:'guide',id:0,site:5}],true)
  const {notes}=islandStory(g)
  assert.match(notes[1].text,/小岚没吃上这顿饭/)
  assert.match(notes[2].text,/小岚的灯熄灭了。在等待的那座岛上，灯还亮着/)
  assert.match(personalStory(g,0).notes[1].text,/若当时等待，小岚就能吃上/)
})
test('different seasonal actions never leak before the last comparison',()=>{
  const g=replay(2606,48,[{t:0,kind:'store',id:4},rain],true)
  assert.equal(g.commands.length,2)
  assert(islandStory(g).notes.every(n=>n.t>=36))
  for(let i=0;i<8;i++)assert(personalStory(g,i).notes.every(n=>g.log[n.t].main.residents[i]))
})
