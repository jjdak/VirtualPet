import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH||'playwright')
const browser=await chromium.launch()
try{
  const p=await browser.newPage({viewport:{width:1190,height:940}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
  await p.goto(pathToFileURL(process.argv[2]).href)
  const read=s=>p.locator(s).innerText()
  assert.deepEqual(errors,[])
  assert.equal(await p.locator('#island option').count(),16)
  const first=await read('#story')
  await p.click('#store')
  assert.match(await read('#story'),/50.0% → 73.1%/)
  await p.click('#wait')
  assert.equal(await read('#story'),first)
  await p.click('#example')
  assert.match(await read('#story'),/冬青/)
  assert.match(await read('#result'),/\+432，最后存活人数 \+1/)
  assert.match(await read('#living'),/提醒 · 小苔/)
  assert.doesNotMatch(await read('#living'),/小岚/)
  if(process.argv[3])await p.screenshot({path:process.argv[3],fullPage:true})
  await p.locator('#years button').last().click()
  assert.match(await read('#ledger'),/第 10 年/)
  let count=0
  for(let i=2301;i<=2316;i++){
    await p.selectOption('#island',String(i))
    count+=await p.locator('#moment option').count()
    await p.click('#route')
    assert.match(await read('#story'),/第5餐/)
    if(i===2311)assert.match(await read('#result'),/-424/)
    await p.click('#wait')
    assert.match(await read('#story'),/第1餐/)
  }
  assert.equal(count,295)
  await p.selectOption('#island','2306')
  await p.selectOption('#moment','23')
  await p.click('#store')
  assert.match(await read('#result'),/人数 -2/)
  for(const width of [320,390,768,1024,1280]){
    await p.setViewportSize({width,height:850})
    for(const cap of ['standard','large']){
      await p.selectOption('#capacity',cap)
      assert.match(await read('#stats'),cap==='large'?/49.0%/:/49.3%/)
      assert.doesNotMatch(await read('body'),/NaN|undefined|Infinity/)
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    }
  }
  assert.deepEqual(errors,[])
  console.log('Chromium',browser.version(),'offline OK')
}finally{await browser.close()}
