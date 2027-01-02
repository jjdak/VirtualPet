import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH||'playwright')
const out=resolve(process.argv[3])
mkdirSync(out,{recursive:true})
const browser=await chromium.launch()
try{
  for(const [kind,url] of [['local',process.argv[2]+'play.html'],['offline',pathToFileURL(process.argv[4]).href]]){
    const p=await browser.newPage({viewport:{width:1280,height:800}})
    p.setDefaultTimeout(6000)
    const errors=[]
    p.on('pageerror',e=>errors.push(e.message))
    p.on('request',r=>{if(kind==='offline'&&r.url().startsWith('http'))errors.push(r.url())})
    await p.addInitScript(()=>{
      // Measure the actual UI signal with music and ambient sound disabled.
      const Context=AudioContext
      window.AudioContext=class extends Context{
        constructor(){
          super()
          const meter=this.createAnalyser(),samples=new Float32Array(2048)
          const connect=AudioNode.prototype.connect,dest=this.destination
          AudioNode.prototype.connect=function(to,...args){
            if(to===dest)connect.call(this,meter)
            return connect.call(this,to,...args)
          }
          window.peak=0
          setInterval(()=>{
            meter.getFloatTimeDomainData(samples)
            window.peak=Math.max(window.peak,...samples.map(Math.abs))
          },10)
        }
      }
    })
    const click=id=>p.click('#'+id)
    const btn=name=>p.locator('#dialog').getByRole('button',{name,exact:true}).click()
    const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('lanterns-isles-1.auto')))
    const choose=kind=>p.click('[data-choice="'+kind+'"]')
    const shot=async name=>{await p.waitForTimeout(270);await p.screenshot({path:resolve(out,kind+'-'+name+'.png')})}
    await p.goto(url+'?isles&v=p8')
    assert(await p.locator('#skip').isHidden())
    await click('issue');await shot('issue')
    assert.match(await p.innerText('#heading'),/蜜果林 · 3 份/)
    assert(await p.evaluate(()=>window.peak>.001))
    await btn('关闭');await click('clicks');await p.reload()
    assert.equal(await p.getAttribute('#clicks','aria-pressed'),'false')
    await click('issue');assert.equal(await p.evaluate(()=>window.peak),undefined)
    await choose('guide');assert.match(await p.innerText('#answer'),/小苔.*蜜果/)
    await click('play')
    const midway=await state()
    assert(midway.journey.quick&&midway.journey.single)
    await click('more');await click('skip')
    assert.match(await p.innerText('#content'),/12 餐/)
    await btn('取消');assert.deepEqual(await state(),midway)
    await click('more');await click('skip');await btn('确认跳到季末')
    assert.equal((await state()).t,12)
    await p.reload();await click('more');await click('backTime');await btn('确认回退')
    assert.deepEqual(await state(),midway)
    await click('undo');await btn('回到那一餐')
    await click('clicks');await click('issue');await choose('rain')
    assert.match(await p.innerText('#answer'),/落雨.*7 份/)
    await p.waitForFunction(()=>!document.body.querySelector('main').classList.contains('travelling'),null,{timeout:13000})
    await shot('result')
    assert.match(await p.innerText('#answer'),/小苔多采 1 份.*共 4 份.*等待 3 份/)
    assert.equal((await state()).t,1)
    assert.equal(await p.innerText('#speed'),'1×')
    await click('undo');await btn('回到那一餐')
    await p.setViewportSize({width:390,height:844})
    await click('issue');await shot('narrow');await choose('wait')
    await click('step')
    const waited=await state()
    assert.equal(waited.t,1);assert.deepEqual(waited.commands,[])
    await click('more');await click('villageBook');await btn('走到年末')
    assert.match(await p.innerText('#content'),/47 餐/)
    await shot('confirm')
    await btn('等到冬末');assert.equal((await state()).t,48)
    await btn('撤销快进');await btn('确认回退')
    assert.deepEqual(await state(),waited)
    await click('more');await click('spring');await btn('确认回退')
    assert.equal((await state()).t,0)
    assert.deepEqual(errors,[])
    await p.close()
    console.log(kind,'decisions passed',browser.version())
  }
}finally{await browser.close()}
