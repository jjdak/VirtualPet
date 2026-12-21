const {chromium}=require(process.env.PLAYWRIGHT_MODULE_PATH||'playwright')
const {resolve}=require('node:path')
const assert=require('node:assert/strict')
;(async()=>{
  const browser=await chromium.launch()
  try{
    const page=await browser.newPage()
    page.setDefaultTimeout(6000)
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text())})
    const shot=async name=>{
      if(process.argv[2])await page.screenshot({path:resolve(process.argv[2],name+'.png'),fullPage:true})
    }
    await page.goto('http://127.0.0.1:4218/#3302-6')
    await page.waitForSelector('.outcomes')
    assert.equal(await page.locator('article').count(),3)
    assert.equal(await page.locator('tbody tr').count(),4)
    assert.equal(await page.inputValue('#who'),'6')
    assert.match(await page.innerText('#tag'),/调整/)
    for(const width of [1280,1024,768,390,320]){
      await page.setViewportSize({width,height:900})
      assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
      if(width===1280||width===390)await shot('hybrid'+width)
    }
    await page.locator('article summary').first().click()
    assert.match(await page.locator('.raw').first().innerText(),/目标/)
    await page.click('#case')
    assert.notEqual(await page.inputValue('#who'),'6')
    await page.click('#cue')
    assert.match(await page.innerText('#bio'),/小岚/)
    await page.selectOption('#seed','3301')
    await page.selectOption('#who','0')
    const plans=()=>page.locator('article .raw').allTextContents()
    const wait=await plans()
    await page.click('#tools summary')
    await page.selectOption('#day','18')
    await page.click('#run')
    await page.waitForFunction(()=>document.getElementById('status').textContent.includes('未调用模型'))
    await page.click('#wait')
    assert.deepEqual(await plans(),wait)
    await page.click('#reset')
    if(process.argv.includes('--live')){
      await page.selectOption('#day','12')
      await page.selectOption('#site','0')
      await page.click('#run')
      await page.waitForFunction(()=>document.getElementById('status').textContent.includes('8 份新提案'),null,{timeout:100000})
      assert.match(await page.innerText('#bio'),/12 天/)
      assert.equal(await page.getAttribute('#cue','aria-pressed'),'true')
      const changed=[]
      for(let i=0;i<8;i++){
        await page.selectOption('#who',String(i))
        const labels=await page.locator('.state').allTextContents()
        assert.deepEqual(labels.slice(0,2),['两边共享这份计划','两边共享这份计划'])
        if(labels[2]==='两边的规则不同')changed.push(i)
      }
      await page.selectOption('#who','0')
      assert((await page.innerText('#status')).includes(changed.length+' 位居民'))
      console.log(await page.innerText('#contrast'),'changed plans',changed)
      await shot('live')
      await page.click('#wait')
      assert.deepEqual(await plans(),wait)
      await page.click('#reset')
    }
    assert.deepEqual(errors,[])
    console.log(browser.version(),'passed widths, personal records, contrasts, custom cue, restore',process.argv.includes('--live'))
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
