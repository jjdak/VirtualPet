// Optional visual smoke test. Pass an existing output directory to capture screenshots.
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright')
const { pathToFileURL } = require('node:url')
const { resolve } = require('node:path')
const assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({headless:true})
  const errors = []
  try {
    for (const width of [1280,390]) {
      const page = await browser.newPage({ viewport:{ width, height:width===390?844:830 } })
      page.on('pageerror', e => errors.push(String(e)))
      page.on('request', r => {if (!r.url().startsWith('file:')) errors.push(r.url())})
      await page.goto(pathToFileURL(resolve(__dirname,'../preview.html')).href)
      const value = id => page.locator('#'+id).textContent()
      if (process.argv[2]) await page.screenshot({path:resolve(process.argv[2], width+'.png'), fullPage:true})
      const questions = new Set()
      for (const season of await page.locator('nav button').all()) {
        await season.click()
        questions.add(await value('question'))
        const choices = await page.locator('#actions button').all()
        await choices[2].click()
        const waiting = await value('evidence')
        assert(await page.locator('#compare').isDisabled())
        for (const option of choices.slice(0,2)) {
          await option.click()
          const before = await value('evidence')
          assert.notEqual(before,waiting)
          await page.locator('#compare').click()
          assert.equal(await value('evidence'),waiting)
          await page.locator('#compare').click()
          assert.equal(await value('evidence'),before)
          assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
        }
      }
      assert.equal(questions.size,4)
      await page.close()
      console.log(width,'OK')
    }
    assert.deepEqual(errors,[])
  } finally {
    await browser.close()
  }
})().catch(e=>{console.error(e);process.exitCode=1})
