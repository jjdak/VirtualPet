import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH||'playwright')
const browser=await chromium.launch()
try{
  const p=await browser.newPage({viewport:{width:1170,height:920}})
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
  await p.goto(pathToFileURL(process.argv[2]).href)
  const read=s=>p.locator(s).innerText()
  assert.deepEqual(errors,[])
  assert.match(await read('#story'),/小苔只在改选线/)
  assert.match(await read('#story'),/其他七人合计多吃了432/)
  await p.click('#swap')
  assert.match(await read('#story'),/小岚只在改选线/)
  await p.click('#wrong')
  assert.match(await read('#story'),/山茶只在改选线.*南星只在自主线/)
  assert.match(await read('#readout'),/相反/)
  if(process.argv[3])await p.screenshot({path:process.argv[3],fullPage:true})
  await p.click('#blocked')
  assert.match(await read('#path'),/没有入仓.*第2年 · 第37餐/)
  assert.match(await read('#readout'),/请求未能入仓/)
  await p.click('#right')
  assert.match(await read('#readout'),/一致/)
  await p.click('#peer')
  const sizes=await p.evaluate(()=>{
    const lengths=[]
    for(const opt of document.querySelectorAll('#island option')){
      const island=document.getElementById('island'),person=document.getElementById('person')
      island.value=opt.value
      island.dispatchEvent(new Event('change'))
      for(const who of person.options){
        person.value=who.value
        person.dispatchEvent(new Event('change'))
        const select=document.getElementById('moment')
        lengths.push(select.options.length)
        select.selectedIndex=select.options.length-1
        select.dispatchEvent(new Event('change'))
      }
    }
    return lengths
  })
  assert.equal(sizes.length,128)
  assert(sizes.every(n=>n>0))
  assert.equal(sizes.reduce((n,x)=>n+x),4408)
  await p.click('#player')
  await p.selectOption('#island','2301')
  await p.click('#store')
  assert.match(await read('#readout'),/实际行动没有变/)
  await p.selectOption('#moment','22')
  await p.click('#store')
  assert.match(await read('#story'),/小苔只在提醒线/)
  await p.click('#wait')
  assert.match(await read('#story'),/都在等待/)
  await p.selectOption('#island','2311')
  await p.click('#route')
  assert.match(await read('#scene'),/第5餐/)
  assert.match(await read('#readout'),/采纳/)
  for(const width of [320,390,768,1024,1280]){
    await p.setViewportSize({width,height:850})
    for(const mode of ['direct','player']){
      await p.click('#'+mode)
      if(mode==='direct')await p.click('#wrong')
      assert.doesNotMatch(await read('body'),/undefined|NaN|Infinity/)
      assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&
        [...document.querySelectorAll('section')].every(s=>s.scrollWidth<=s.clientWidth)))
    }
  }
  assert.deepEqual(errors,[])
  console.log('Chromium',browser.version(),'offline OK')
}finally{await browser.close()}
