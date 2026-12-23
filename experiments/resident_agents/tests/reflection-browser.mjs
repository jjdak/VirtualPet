import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH||'playwright')
const browser=await chromium.launch()
try{
  const p=await browser.newPage({viewport:{width:1180,height:950}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(r.url().startsWith('http'))errors.push(r.url())})
  await p.goto(pathToFileURL(process.argv[2]).href)
  assert.deepEqual(errors,[])
  const read=s=>p.locator(s).innerText()
  const initial=await read('#cards'),first=await read('#note')
  assert.equal(await p.locator('#variants div').count(),7)
  await p.click('#light')
  assert.equal(await read('#note'),first)
  assert.notEqual(await read('#cards'),initial)
  await p.click('#wait')
  assert.equal(await read('#cards'),initial)
  if(process.argv[3])await p.screenshot({path:process.argv[3],fullPage:true})
  await p.click('#source summary')
  for(let i=0;i<8;i++){
    await p.locator('#people button').nth(i).click()
    assert((await read('#author')).includes((await read('#people button[aria-pressed=true]')).slice(-2)))
    for(let t=0;t<6;t++){
      await p.locator('#time button').nth(t).click()
      assert.equal(await p.locator('#journal p').count(),2)
      assert.equal(await p.locator('#cards article').count(),2)
      assert((await read('#timing')).includes('午后')===Boolean(t%2))
    }
  }
  let mask=0
  for(let i=0;i<16;i++){
    const next=i^(i>>1)
    if(i)await p.locator('#switches button').nth(Math.log2(mask^next)).click()
    mask=next
    assert((await read('#decision')).includes(mask&2||(mask&12)===12?'蜜果':'朱樱'))
  }
  await p.click('#reset')
  await p.click('#jump')
  assert((await read('#author')).includes('山茶'))
  assert((await read('#effect')).includes('第5日清晨'))
  for(const width of [1280,1024,768,390,320]){
    await p.setViewportSize({width,height:930})
    assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),'width '+width)
  }
  assert.deepEqual(errors,[])
  console.log(browser.version(),'A2 checks passed, fork, all residents and six meals, evidence, offline and five widths')
}finally{await browser.close()}
