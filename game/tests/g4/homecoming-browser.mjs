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
  async function open(seed){
    await p.goto((process.env.G4_BASE??'http://127.0.0.1:4224')+'/crossing.html?mode=ties&seed='+seed)
    await p.waitForSelector('#home')
    assert.equal(await p.inputValue('#mode'),'ties')
  }
  await open(3)
  await action('#home')
  assert.equal(await text('#clock'),'103759 步')
  assert.match(await text('#journey'),/秋雨.*江白.*回乡送粮.*30 份粮.*2 处果地.*不会为对方出发/)
  await p.click('#profile summary')
  assert.match(await text('#profile'),/江白.*30 份粮/)
  await p.click('#profile summary')
  for(const width of [1280,1024,768,390,320]){
    await p.setViewportSize({width,height:930})
    assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),'width '+width)
    if(folder&&(width===1280||width===390))await p.screenshot({fullPage:true,path:resolve(folder,'return-'+width+'.png')})
  }
  await p.selectOption('#log',{index:1})
  assert.notEqual(await p.inputValue('#log'),'103752')
  await p.selectOption('#log',{index:0})
  await p.click('#journey button:nth-of-type(2)')
  assert.match(await text('#title'),/东岛/)
  assert.match(await text('#profile'),/江白/)
  await p.setViewportSize({width:1280,height:940})
  await open(404)
  await action('#returnGift')
  assert.equal(await text('#clock'),'99887 步')
  assert.match(await text('#journey'),/松风.*南星.*只去掉收过对岸粮的记录.*仍会/)
  await open(14)
  await action('#light')
  await action('#home')
  assert.equal(await text('#clock'),'153760 步')
  const read=()=>Promise.all(['#clock','#main','#other','#currents','#ties'].map(text))
  const main=await read()
  await p.click('#other')
  assert(await p.isDisabled('#light'))
  const other=await read()
  assert.notEqual(main[3],other[3])
  await p.click('#save')
  await action('#rewind')
  assert.equal(await text('#clock'),'160 步')
  await action('#load')
  assert.deepEqual(await read(),main)
  await p.click('#other')
  assert.deepEqual(await read(),other)
  assert.deepEqual(errors,[])
  console.log(browser.version(),'visits passed five widths, history, memory, opposite gifts, cue, rewind and paired restore',main,other)
}finally{await browser.close()}
