import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {mkdir} from 'node:fs/promises'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH||'playwright')
const folder=process.argv[2]
const browser=await chromium.launch()
try{
  if(folder)await mkdir(folder,{recursive:true})
  const p=await browser.newPage()
  const errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('response',res=>{if(res.status()>=400)errors.push(res.url())})
  const text=s=>p.textContent(s)
  const action=async s=>{
    await p.click(s)
    await p.waitForFunction(()=>!document.getElementById('status').textContent.includes('演算'))
  }
  async function open(seed,mode='practice'){
    await p.goto((process.env.G4_BASE??'http://127.0.0.1:4224')+'/crossing.html?mode='+mode+'&seed='+seed)
    await p.waitForSelector('#defer')
    assert.equal(await p.inputValue('#mode'),mode)
  }
  await open(509)
  await action('#defer')
  assert.equal(await text('#clock'),'141327 步')
  assert.match(await text('#sailStory'),/澄桥.*秋夏.*141440.*吃上了饭.*漏餐了/)
  assert.match(await text('#profile'),/个人出航记录/)
  for(const width of [1280,1024,768,390,320]){
    await p.setViewportSize({width,height:930})
    assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),'width '+width)
    if(folder&&(width===1280||width===390))
      await p.locator('#sailing').screenshot({path:resolve(folder,'ferry-'+width+'.png')})
  }
  await p.selectOption('#manifest',{index:1})
  assert.equal(await p.inputValue('#manifest'),await p.inputValue('#log'))
  assert.doesNotMatch(await text('#sailStory'),/141440/)
  await p.selectOption('#log',{index:0})
  assert.match(await text('#sailStory'),/141440/)
  await p.setViewportSize({width:1280,height:930})
  await open(515)
  for(let i=0;i<6;i++)await action('[data-step="38400"]')
  await p.click('#practice summary')
  assert.match(await text('#practice'),/常带粮.*常探访.*保持分工的有 0 对/)
  for(const mode of ['reserve','pooled']){
    await open(3,mode)
    await action('#call')
    assert.match(await text('#sailStory'),/出发/)
  }
  await open(14)
  await action('#light')
  await action('#reassign')
  assert.match(await text('#sailStory'),/按原顺序/)
  const read=()=>Promise.all(['#clock','#ferryCount','#practice','#sailStory'].map(text))
  const main=await read()
  await p.click('#other')
  assert(await p.isDisabled('#light'))
  const other=await read()
  assert.notDeepEqual(main,other)
  await p.click('#save')
  await p.click('.tools summary')
  const down=p.waitForEvent('download')
  await p.click('#export')
  const file=await (await down).path()
  await p.click('.tools summary')
  await action('#rewind')
  assert.equal(await text('#clock'),'160 步')
  await action('#load')
  assert.deepEqual(await read(),main)
  await p.click('#other')
  assert.deepEqual(await read(),other)
  await action('#rewind')
  await p.setInputFiles('#file',file)
  await p.waitForFunction(t=>document.getElementById('clock').textContent===t,main[0])
  assert.deepEqual(await read(),main)
  await p.click('#other')
  assert.deepEqual(await read(),other)
  assert.deepEqual(errors,[])
  console.log(browser.version(),'ferry passed five widths, alternative meal, history, profiles, roles, reserve, pooled, cue, paired restore, export and import')
}finally{await browser.close()}
