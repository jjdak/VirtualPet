import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH||'playwright')
const browser=await chromium.launch()
try{
  const p=await browser.newPage({viewport:{width:1200,height:1200}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(pathToFileURL(process.argv[2]).href)
  const text=s=>p.textContent(s)
  assert.match(await text('#round'),/4 \/ 10/)
  assert.equal(await p.locator('#names button').count(),8)
  for(let i=0;i<await p.locator('#version option').count();i++){
    await p.selectOption('#version',String(i))
    await p.click('#reset')
    await p.click('#wait')
    const wait=await text('#cards article')
    assert.match(await text('#round'),/5 \/ 10/)
    await p.click('#hint')
    assert.equal(await text('#cards article:nth-child(2)'),wait.replace('一直等待','同一餐 · 一直等待'))
    if(!i&&process.argv[3])await p.screenshot({path:process.argv[3],fullPage:true})
    for(const width of [1280,1024,768,390,320]){
      await p.setViewportSize({width,height:900})
      assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),'width '+width)
    }
    for(let j=0;j<8;j++){
      await p.locator('#names button').nth(j).click()
      assert.equal(await p.locator('#cards article').count(),2)
    }
    await p.click('#timeline button:last-child')
    assert.match(await text('#round'),/10 \/ 10/)
    assert(await p.isDisabled('#next'))
    await p.click('#wait')
    assert.match(await text('#round'),/10 \/ 10/)
    await p.click('#reset')
    assert.equal(await p.locator('#cards article').count(),1)
    assert.match(await text('#round'),/4 \/ 10/)
    await p.setViewportSize({width:1200,height:1200})
  }
  assert.deepEqual(errors,[])
  console.log(browser.version(),'eight histories, branch, rewind, timeline, versions and five widths passed')
}finally{await browser.close()}
