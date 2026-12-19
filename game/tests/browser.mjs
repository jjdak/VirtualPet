import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {spawn} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
import {generate} from '../core/world.mjs'
import {digest} from './audit.mjs'

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright')
const server=spawn(fileURLToPath(new URL('../run.command',import.meta.url)),['--port','0'],{stdio:['ignore','pipe','ignore']})
const output=process.argv[2]
let browser
const errors=[]
try {
  const url=await new Promise((ok,fail)=>{
    const timer=setTimeout(()=>fail(Error('server timeout')),5000)
    server.on('error',fail)
    server.stdout.on('data',data=>{
      const m=data.toString().match(/http:\/\/127\.0\.0\.1:\d+\//)
      if(m){ clearTimeout(timer);ok(m[0]) }
    })
  })
  if(output)await mkdir(output,{recursive:true})
  browser=await chromium.launch()
  const page=await browser.newPage({viewport:{width:1280,height:820}})
  page.setDefaultTimeout(10000)
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('response',res=>{if(res.status()>=400) errors.push(res.url())})
  const click=id=>page.locator('#'+id).click()
  const value=id=>page.locator('#'+id).textContent()
  const frame=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done(true)))))
  async function shot(name){
    await frame()
    if(output) await page.screenshot({path:resolve(output,name+'.png'),fullPage:true})
  }
  await page.goto(url+'?seed=87')
  await page.waitForFunction(()=>document.querySelector('#target').length===9)
  assert.equal(page.workers().length,1)
  assert.equal(await value('low'),'常水期9 步')
  assert.equal(await value('high'),'涨水期27 步')
  await shot('autumn')
  const hashes=await page.evaluate(async()=>{
    const {generate,canonical}=await import('/core/world.mjs')
    const encoder=new TextEncoder(), out=[]
    for(let seed=1;seed<=1000;seed++){
      const bytes=encoder.encode(canonical(generate(seed)))
      const hash=await crypto.subtle.digest('SHA-256',bytes)
      out.push(Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join(''))
    }
    return out
  })
  for(let i=0;i<hashes.length;i++)assert.equal(hashes[i],digest(generate(i+1)),'seed '+(i+1))
  await click('high')
  assert.match(await value('weather'),/封闭/)
  await shot('flood')
  for(const id of [3,4,5]){
    await click('next')
    assert.match(await value('today'),new RegExp('第 '+id+' 日'))
    assert.match(await value('weather'),id===5?/通行/:/封闭/)
  }
  const season=n=>page.locator('.seasons button').nth(n).click()
  await season(0)
  for(let i=0;i<6;i++) await click('next')
  assert.match(await value('note'),/明天涨水/)
  await click('follow')
  await click('walk')
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('剩 8 步'))
  await click('walk')
  assert.match(await value('status'),/已暂停/)
  await click('next')
  assert.match(await value('weather'),/封闭/)
  assert.match(await value('status'),/已暂停/)
  await click('low');await click('walk')
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('抵达'))
  await click('reset')
  assert.equal(await page.getAttribute('#follow','aria-pressed'),'false')
  await click('grid')
  assert.equal(await page.getAttribute('#grid','aria-pressed'),'true')
  await click('plus');await click('minus')
  await page.locator('summary').click()
  assert.equal(await page.locator('#distances tr').count(),9)
  assert.match(await value('survey'),/火塘至少可达/)
  await page.check('#births')
  await page.locator('summary').click()
  const canvas=await page.locator('canvas').boundingBox()
  const {wood}=generate(87), i=wood[0], k=Math.min(canvas.width,canvas.height)/64
  await page.mouse.click(canvas.x+canvas.width/2+(i%64-31.5)*k,canvas.y+canvas.height/2+((i>>6)-31.5)*k)
  assert.equal(await page.inputValue('#target'),String(i))
  await click('shortcut')
  assert.equal(await value('low'),'常水期9 步')
  await page.fill('#seed','4294967296');await page.locator('.load').click()
  assert.equal(await page.locator('#seed').evaluate(el=>el.validity.valid),false)
  await click('random')
  await page.waitForFunction(()=>!location.search.endsWith('=87'))
  for(const seed of [84,0,4294967295,48]){
    await page.fill('#seed',String(seed))
    await page.locator('.load').click()
    await page.waitForURL(url+'?seed='+seed)
    assert.deepEqual(await page.locator('#target option').evaluateAll(opts=>opts.map(o=>+o.value)),
      [...generate(seed).fruit,...generate(seed).wood])
  }
  await page.reload()
  await page.waitForFunction(()=>document.querySelector('#target').length===9)
  assert.equal(await page.inputValue('#seed'),'48')
  await season(0)
  assert.match(await value('weather'),/通行/)
  await page.setViewportSize({width:390,height:844})
  await season(3)
  await shot('winter-mobile')
  for(const width of [320,390,768,820,1280]){
    await page.setViewportSize({width,height:820})
    await frame()
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth &&
      document.querySelector('aside').scrollWidth<=document.querySelector('aside').clientWidth),'overflow '+width)
  }
  await page.addInitScript(()=>{window.Worker=undefined})
  await page.goto(url+'?seed=2')
  await page.waitForFunction(()=>document.querySelector('#target').length===9)
  assert.equal(page.workers().length,0)
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({browser:browser.version(),matchedMaps:hashes.length,widths:[320,390,768,820,1280],
    seed87:{normal:9,flood:27},checks:['worker','calendar','walking','follow','tide replan','map picking','grid','seed validation','random','reload','mobile','main thread fallback'],errors},null,2))
} finally {
  await browser?.close()
  server.kill()
}
