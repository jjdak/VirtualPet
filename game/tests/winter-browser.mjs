import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'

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
  const p=await browser.newPage({viewport:{width:1360,height:960}})
  p.setDefaultTimeout(5000)
  p.on('pageerror',e=>errors.push(String(e)))
  p.on('response',res=>{if(res.status()>=400)errors.push(res.url())})
  const click=id=>p.locator('#'+id).click()
  const text=id=>p.locator('#'+id).textContent()
  const tick=t=>p.waitForFunction(n=>document.querySelector('#tick').textContent===n+' 步',t)
  async function shot(name){
    await p.mouse.move(0,0)
    await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))))
    if(output)await p.screenshot({path:resolve(output,name+'.png'),fullPage:true})
  }
  await p.goto(base+'g3.html?seed=13');await tick(160)
  assert.equal(p.workers().length,1)
  await click('hint');await click('cancel')
  await click('hint');await click('confirm')
  await p.locator('#swapWorld').waitFor()
  await click('progress');await tick(239)
  assert.match(await text('milestone'),/阿栗.*野莓/)
  await click('progress');await tick(240)
  assert.match(await text('trace'),/山茶/)
  await click('first');await tick(161)
  assert(await p.locator('#snow').isDisabled())
  await click('first');await tick(240)
  await click('progress');await tick(960)
  assert.equal(await text('wood'),'1 / 8')
  await click('progress');await tick(1712)
  assert.equal(await text('labor'),'1 / 48')
  await click('progress');await tick(1827)
  assert.equal(await text('labor'),'48 / 48')
  assert.match(await text('grain'),/72/)
  await click('save')
  await click('swapWorld')
  await click('progress')
  await tick(2344)
  assert.equal(await text('wood'),'1 / 8')
  assert.match(await text('milestone'),/阿栗.*第一束/)
  assert.match(await text('sighting'),/等待/)
  await click('swapWorld')
  await click('snow');await tick(2880)
  assert.equal(await text('grain'),'40 / 72')
  await click('ledgerButton')
  assert.equal(await p.locator('#team tr').count(),8)
  assert.equal(await p.locator('#historyBars span').count(),24)
  await shot('autumn')
  await click('swapWorld')
  assert.equal(await text('grain'),'30 / 72')
  await click('swapWorld')
  await click('ledgerButton')
  await click('endYear');await tick(3840)
  assert.match(await text('milestone'),/4 人越冬/)
  assert(await p.locator('#hint').isDisabled())
  await click('rewind');await tick(160)
  assert(await p.locator('#comparison').isHidden())
  await click('restore');await tick(1827)
  await click('begin');await tick(0)
  assert(await p.locator('#hint').isDisabled())
  await click('snow');await tick(2880)
  assert.equal(await text('grain'),'30 / 72')
  await click('day');await tick(3040)
  await p.locator('#notice').waitFor({state:'hidden'})
  for(const width of [320,390,768,820,1280]){
    await p.setViewportSize({width,height:844})
    if(width===390)await shot('winter-mobile')
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
      document.querySelector('aside').scrollWidth<=document.querySelector('aside').clientWidth),'overflow '+width)
  }
  await p.goto(base+'g2.html?seed=13')
  await tick(160);await click('restore')
  assert.match(await text('notice'),/还没有保存/)
  await p.addInitScript(()=>{window.Worker=undefined})
  await p.goto(base+'g3.html?seed=28');await tick(160)
  await click('snow');await tick(2880)
  assert.match(await text('grain'),/24/)
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({browser:browser.version(),widths:[320,390,768,820,1280],
    seed13:{firstSpare:239,taken:240,timber:960,work:1712,built:1827,withCue:40,waiting:30},
    checks:['worker','cue','ledger','first difference','year end','rewind','save/load','G2 isolation','main thread fallback','unfinished project'],errors},null,2))
} finally {
  await browser?.close()
  server.kill()
}
