import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
import {start,advance,illuminate} from '../core/parallel.mjs'

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright')
const server=spawn(fileURLToPath(new URL('../run.command',import.meta.url)),['--port','0'],{stdio:['ignore','pipe','ignore']})
const output=process.argv[2],errors=[]
let browser
try {
  const base=await new Promise((ok,fail)=>{
    const timer=setTimeout(()=>fail(Error('server timeout')),5000)
    server.on('error',fail)
    server.stdout.on('data',data=>{
      const m=data.toString().match(/http:\/\/127\.0\.0\.1:\d+\//)
      if(m){clearTimeout(timer);ok(m[0])}
    })
  })
  if(output)await mkdir(output,{recursive:true})
  browser=await chromium.launch()
  const page=await browser.newPage({viewport:{width:1360,height:936}})
  page.setDefaultTimeout(7000)
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('response',res=>{if(res.status()>=400)errors.push(res.url())})
  const click=id=>page.locator('#'+id).click()
  const text=id=>page.locator('#'+id).textContent()
  const tick=t=>page.waitForFunction(n=>document.querySelector('#tick').textContent===n+' 步',t)
  const open=async seed=>{
    await page.goto(base+'g2.html?seed='+seed)
    await tick(160)
  }
  async function shot(name){
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))))
    if(output)await page.screenshot({path:resolve(output,name+'.png'),fullPage:true})
  }
  await open(20)
  assert.equal(page.workers().length,1)
  assert.equal(await page.locator('#people button').count(),8)
  assert.equal(await text('person'),'小岚')
  await shot('evening')
  await click('hint');await click('cancel')
  assert(await page.locator('#comparison').isHidden())
  await click('hint');await click('confirm')
  await page.locator('#comparison').waitFor()
  assert(await page.locator('#hint').isDisabled())
  await click('day');await tick(320)
  const check=start(20)
  advance(check,160);illuminate(check,0,0);advance(check,160)
  const summary=await text('forkInfo')
  assert.match(summary,/161.*绯果.*蜜果.*256.*南星/)
  assert.equal(check.first.tick,161)
  for(const [index,pair] of [check.main,check.other].entries()){
    await click(index?'other':'actual')
    const p=pair.residents[0]
    assert((await text('mind')).includes('采到 '+p.picked+'　送出 '+p.given))
  }
  await click('actual')
  await page.locator('#notice').waitFor({state:'hidden'})
  await shot('pair')
  await click('first');await tick(161)
  assert(await page.locator('#play').isDisabled())
  await click('first');await tick(320)
  await click('save')
  await click('rewind');await tick(160)
  assert(await page.locator('#comparison').isHidden())
  await click('restore');await tick(320)
  assert.equal(await text('forkInfo'),summary)
  await page.locator('#people button').nth(5).click()
  assert.equal(await text('person'),'南星')
  await page.locator('#mem summary').click()
  assert.match(await text('bond'),/小岚.*南星/)
  await click('full');await click('watch');await click('minus');await click('plus')
  await click('begin');await tick(0)
  assert(await page.locator('#hint').isDisabled())
  await click('meal');await tick(80)
  await click('speed');await click('play')
  await page.waitForFunction(()=>parseInt(document.querySelector('#tick').textContent)>82)
  await click('play')
  await page.waitForTimeout(150)
  const time=await text('tick')
  await page.waitForTimeout(200)
  assert.equal(await text('tick'),time)
  await click('one');await tick(parseInt(time)+1)
  await open(87)
  await click('hint');await click('confirm')
  await page.locator('#comparison').waitFor()
  await click('day');await tick(320)
  assert.match(await text('forkInfo'),/行动相同/)
  assert(await page.locator('#first').isDisabled())
  await page.fill('#seed','4294967296');await page.locator('.load').click()
  assert.equal(await page.locator('#seed').evaluate(el=>el.validity.valid),false)
  await click('random')
  await page.waitForFunction(()=>location.search!=='?seed=87')
  await page.fill('#seed','20');await page.locator('.load').click()
  await page.waitForURL(base+'g2.html?seed=20')
  for(const width of [320,390,768,820,1280]){
    await page.setViewportSize({width,height:844})
    if(width===390)await shot('mobile')
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
      document.querySelector('aside').scrollWidth<=document.querySelector('aside').clientWidth),'overflow '+width)
  }
  await page.addInitScript(()=>{window.Worker=undefined})
  await open(20)
  assert.equal(page.workers().length,0)
  await click('day');await tick(320)
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({browser:browser.version(),widths:[320,390,768,820,1280],
    checks:['worker','8 residents','cancel','hint','same step comparison','first difference','save/load','rewind',
      'help','follow','no known fruit','speed','single step','no behavioural effect','seed validation','random','fallback'],
    seed20:summary,errors},null,2))
} finally {
  await browser?.close()
  server.kill()
}
