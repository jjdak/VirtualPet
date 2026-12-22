import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH||'playwright')
const browser=await chromium.launch()
try{
  const p=await browser.newPage()
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  await p.goto(pathToFileURL(process.argv[2]).href)
  assert.match(await p.textContent('#actor'),/小岚/)
  await p.click('#actions button')
  await p.click('summary')
  assert.match(await p.textContent('details'),/动词 · 隐去经历探访澄月见到了人/)
  for(const width of [1280,1024,768,390,320]){
    await p.setViewportSize({width,height:930})
    assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),'width '+width)
  }
  assert.equal(await p.evaluate(()=>{
    let n=0
    for(let i=0;i<32;i++){
      const l=document.getElementById('sceneList')
      l.value=i;l.dispatchEvent(new Event('change'))
      for(const btn of document.querySelectorAll('#actions button')){
        btn.click();n++
        const rows=document.querySelectorAll('.row')
        if(rows.length!==8||rows[0].querySelector('em').textContent!==btn.textContent)throw Error('rows')
      }
    }
    return n
  }),130)
  await p.click('#next')
  assert.equal(await p.inputValue('#sceneList'),'0')
  assert.deepEqual(errors,[])
  console.log(browser.version(),'32 scenes, 130 actions, five widths and control rows passed')
}finally{await browser.close()}
