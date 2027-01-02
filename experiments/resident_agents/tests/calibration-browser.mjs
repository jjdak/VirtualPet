import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH||'playwright')
const browser=await chromium.launch()
try{
  const p=await browser.newPage({viewport:{width:1190,height:980}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url())})
  await p.goto(pathToFileURL(process.argv[2]).href)
  assert.deepEqual(errors,[])
  const read=sel=>p.locator(sel).innerText()
  const initial=await read('#cards')
  assert(initial.includes('探林2取木'))
  assert.equal(await p.locator('#cards article').count(),3)
  if(process.argv[3])await p.screenshot({path:process.argv[3],fullPage:true})
  for(const branch of ['light','wait']){
    await p.click('#'+branch)
    assert.equal(await p.locator('#totals tr').count(),8)
    for(let i=0;i<8;i++){
      await p.locator('#people button').nth(i).click()
      for(let t=0;t<6;t++){
        await p.locator('#meals button').nth(t).click()
        assert((await read('#when')).includes(await read('#people [aria-pressed=true]')))
        assert((await read('#when')).includes('第 '+(5+t)+' 餐'))
        assert.equal(await p.locator('#cards article').count(),3)
        assert(!/undefined|NaN/.test(await read('main')))
      }
    }
    if(await p.isVisible('#find')){
      await p.click('#find')
      assert((await read('#difference')).includes('同一现场'))
    }
  }
  await p.locator('#people button').first().click()
  await p.locator('#meals button').first().click()
  assert.equal(initial,await read('#cards'))
  for(const width of [1280,1024,768,390,320]){
    await p.setViewportSize({width,height:960})
    await p.evaluate(()=>{for(const el of document.querySelectorAll('details'))el.open=true})
    assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),'width '+width)
  }
  assert.deepEqual(errors,[])
  console.log(browser.version(),'A2.1 both branches, 8 people, 6 turns, probes, rewind, offline, 5 widths passed')
}finally{await browser.close()}
