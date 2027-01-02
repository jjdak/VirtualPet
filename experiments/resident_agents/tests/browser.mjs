import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {restore} from '../resident.mjs'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH||'playwright')
const browser=await chromium.launch()
try{
  const p=await browser.newPage({viewport:{width:1180,height:1000}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url())})
  const exportFile=async id=>{
    await p.waitForTimeout(250)
    const next=p.waitForEvent('download',{timeout:5000})
    await p.click('#export')
    return restore(readFileSync(await (await next).path(),'utf8'),id)
  }
  await p.goto(pathToFileURL(process.argv[2]).href)
  assert.deepEqual(errors,[])
  const initial=await exportFile(0)
  assert.equal(initial.episodes.length,4)
  assert.equal(await p.locator('#roster button').count(),8)
  assert.equal(await p.locator('.trait').count(),5)
  assert(!await p.isVisible('#compare'))
  await p.click('#wait')
  const noCue=await exportFile(0)
  assert.equal(noCue.episodes.length,5)
  await p.click('#light')
  const cue=await exportFile(0)
  assert.deepEqual(cue.episodes.slice(0,4),initial.episodes)
  assert.equal(await p.locator('#probeList article').count(),5)
  assert.equal(await p.locator('#focus article,#focus .card').count(),2)
  await p.click('#days button:last-child')
  if(process.argv[3])await p.screenshot({path:process.argv[3],fullPage:true})
  const before=await exportFile(0)
  for(const width of [1280,1024,768,390,320]){
    await p.setViewportSize({width,height:930})
    await p.evaluate(()=>{for(const el of document.querySelectorAll('details'))el.open=true})
    assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),'width '+width)
  }
  for(let i=0;i<8;i++){
    await p.locator('#roster button').nth(i).click()
    assert((await p.locator('.recalled').count())<=3)
    assert.equal((await exportFile(i)).id,i)
    assert.equal(await p.locator('#trips button').count(),10)
  }
  await p.locator('#roster button').first().click()
  assert.deepEqual(await exportFile(0),before)
  await p.click('#wait')
  await p.locator('#days button').nth(4).click()
  assert.deepEqual(await exportFile(0),noCue)
  await p.click('#back')
  assert.deepEqual(await exportFile(0),initial)
  assert.deepEqual(errors,[])
  console.log(browser.version(),'A1 checks passed: eight profiles, private exports, fork, rewind, no network and five widths')
}finally{await browser.close()}
