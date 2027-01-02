import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH||'playwright')
const browser=await chromium.launch()
try{
  const p=await browser.newPage({viewport:{width:1190,height:940}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url())})
  await p.goto(pathToFileURL(process.argv[2]).href)
  const read=s=>p.locator(s).innerText()
  assert.deepEqual(errors,[])
  const first=await read('#cards')
  assert.equal(await p.locator('.bars div').count(),12)
  await p.click('#jump')
  assert.match(await read('#hint'),/选了不同地点/)
  if(process.argv[3])await p.screenshot({path:process.argv[3],fullPage:true})
  await p.click('#reset')
  assert.equal(await read('#cards'),first)
  await p.click('#noon')
  assert.match(await read('#context'),/剩下 1 人/)
  await p.click('#next')
  assert.match(await read('#title'),/离世/)
  await p.click('#back')
  await p.click('#spring')
  assert.match(await read('#window'),/31～48/)
  await p.click('#winter')
  for(const m of ['thompson','random','network']){
    await p.selectOption('#policy',m)
    for(const i of ['dawn','noon']){
      await p.click('#'+i)
      for(let j=0;j<8;j++){
        await p.locator('#roster button').nth(j).click()
        assert(!/undefined|NaN/.test(await read('main')))
      }
    }
  }
  await p.click('#auto')
  await p.waitForFunction(()=>document.querySelector('#time').value!=='0')
  await p.click('#auto')
  await p.locator('.days button').last().click()
  assert.match(await read('#when'),/24 天/)
  await p.click('#change')
  assert(await p.locator('.trips .diff').count()>0)
  await p.selectOption('#trial','63')
  for(const m of ['model','network','thompson','random']){
    await p.selectOption('#short',m)
    assert.equal(await p.isDisabled('#trial'),m==='model')
    assert.equal(await p.locator('.trips div').count(),12)
    if(m==='model')assert.equal(await p.locator('.trips .diff').count(),12)
  }
  await p.selectOption('#policy','network')
  await p.click('#dawn')
  await p.click('#reset')
  await p.locator('#roster button').first().click()
  for(const width of [1280,1024,768,390,320]){
    await p.setViewportSize({width,height:960})
    assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),'width '+width)
  }
  assert.deepEqual(errors,[])
  console.log(browser.version(),'A2.2 offline, active/frozen, year, schedule, death, cue, autoplay and five widths passed')
}finally{await browser.close()}
