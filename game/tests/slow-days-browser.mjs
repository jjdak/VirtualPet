import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {mkdirSync} from 'node:fs'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH||'playwright')
const out=resolve(process.argv[3])
mkdirSync(out,{recursive:true})
const browser=await chromium.launch()
try{
  for(const [kind,url] of [['local',process.argv[2]+'play.html'],['offline',pathToFileURL(process.argv[4]).href]]){
    const p=await browser.newPage({viewport:{width:1320,height:820}})
    const errors=[]
    p.setDefaultTimeout(6000)
    p.on('pageerror',e=>errors.push(e.message))
    p.on('request',r=>{if(kind==='offline'&&r.url().startsWith('http'))errors.push(r.url())})
    if(kind==='local'){
      // Any request for the former single-grid module could hit a stale cache.
      await p.route(new URL('/core/routes.mjs',url).href,r=>r.fulfill({
        contentType:'text/javascript',body:'throw Error("stale single-island grid")'
      }))
      p.on('response',r=>{
        if(r.url().endsWith('/core/routes.mjs')&&r.headers()['cache-control']!=='no-store')
          errors.push('cacheable navigation module')
      })
    }
    await p.addInitScript(()=>{
      // Inspect the actual dashed guide, including the HTTP and packed builds.
      // On 2606 the opening route goes six cells north, then two cells east.
      const proto=CanvasRenderingContext2D.prototype
      const {beginPath,lineTo,stroke}=proto
      let line=[]
      proto.beginPath=function(...args){line=[];return beginPath.apply(this,args)}
      proto.lineTo=function(x,y){line.push([x,y]);return lineTo.call(this,x,y)}
      proto.stroke=function(...args){
        if(this.canvas.id==='map'&&this.getLineDash().length)window.guidePath=line
        return stroke.apply(this,args)
      }
      const Context=AudioContext
      window.AudioContext=class extends Context{
        constructor(){
          super()
          const meter=this.createAnalyser()
          meter.fftSize=2048
          window.level=()=>{
            const a=new Float32Array(meter.fftSize);meter.getFloatTimeDomainData(a)
            return Math.max(...a.map(Math.abs))
          }
          window.audio=this
          const context=this,connect=AudioNode.prototype.connect
          AudioNode.prototype.connect=function(out,...args){
            if(out===context.destination)connect.call(this,meter)
            return connect.call(this,out,...args)
          }
        }
      }
    })
    const click=id=>p.locator('#'+id).click()
    const btn=name=>p.locator('#dialog').getByRole('button',{name,exact:true}).click()
    const skip=async()=>{await click('more');await click('skip');await btn('确认跳到季末')}
    const shot=async name=>{await p.waitForTimeout(450);await p.screenshot({path:resolve(out,kind+'-'+name+'.png')})}
    const state=()=>p.evaluate(()=>JSON.parse(localStorage.getItem('lanterns-isles-1.auto')))
    const progress=()=>p.evaluate(()=>parseFloat(document.querySelector('#timeline i').style.width))
    await p.goto(url+'?isles')
    await shot('wide')
    const path=await p.evaluate(()=>window.guidePath)
    assert.equal(path.length,9)
    const cell=(820-90)/128
    for(let j=1;j<path.length;j++){
      const dx=path[j][0]-path[j-1][0],dy=path[j][1]-path[j-1][1]
      assert(Math.abs(dx-(j>6?cell:0))<.001&&Math.abs(dy-(j<=6?-cell:0))<.001)
    }
    assert.equal(await p.locator('#wide').getAttribute('aria-pressed'),'true')
    assert.equal(await p.locator('#pace').inputValue(),'6')
    await click('home');await shot('home')
    await click('closer');await p.mouse.move(620,408);await p.mouse.down();await p.mouse.move(680,450,{steps:7});await p.mouse.up()
    assert.equal(await p.locator('#home').getAttribute('aria-pressed'),'true')
    await click('more');await click('sound')
    await p.waitForFunction(()=>window.level?.()>.0001)
    await p.click('#mixer summary')
    const volume=async v=>p.evaluate(level=>{
      for(const id of ['air','music','foley']){
        const input=document.getElementById(id);input.value=level;input.dispatchEvent(new Event('input'))
      }
    },v)
    await volume(0);await p.waitForTimeout(850)
    assert(await p.evaluate(()=>level()<.0001))
    await volume(60);await p.waitForFunction(()=>level()>.001)
    await click('sound');await p.waitForFunction(()=>audio.state==='suspended')
    await p.selectOption('#pace','10')
    await click('more')
    await click('light');await p.selectOption('#site','5');await shot('choice')
    await click('direct');await btn('再等等');assert.equal(await state(),null)
    await click('direct');await btn('✦ 用光并出发')
    await click('undo');await btn('回到那一餐')
    assert.equal((await state()).journey,undefined)
    await click('light');await p.selectOption('#site','5');await click('direct');await btn('✦ 用光并出发')
    await p.waitForTimeout(550);await click('play')
    const paused=await state()
    assert.equal(paused.t,0);assert.equal(paused.journey.action.task,'forage')
    assert(paused.journey.phase>0&&paused.journey.phase<.02)
    await p.waitForTimeout(300);assert.deepEqual(await state(),paused)
    await p.reload();await p.waitForSelector('#day:not(:empty)')
    assert(Math.abs(await progress()-paused.journey.phase*100)<.001)
    assert.equal(await p.locator('#pace').inputValue(),'10')
    await click('more');await p.selectOption('#pace','3');await click('more')
    for(let j=0;j<4;j++)await click('speed')
    await click('follow');await click('play');await p.waitForTimeout(750);await shot('trip')
    await click('play')
    const late=await progress()
    assert(late>12&&late<65)
    await click('step');assert.equal((await state()).t,1)
    assert.equal((await state()).commands[0].kind,'direct')
    await click('compare');await click('paired');await shot('paired')
    await p.keyboard.press('Escape');await btn('回到用光前')
    assert.equal((await state()).t,0)
    await click('light');await click('duty');await btn('送粮给阿禾');await btn('✦ 用光并出发');await click('step')
    assert.match(await p.locator('#message').innerText(),/阿禾/)
    await skip();await click('wide');await shot('summer')
    await p.setViewportSize({width:390,height:844});await click('light');await p.selectOption('#site','5')
    await shot('narrow')
    await click('dismiss');await click('more');await click('school');await click('train')
    await p.waitForFunction(()=>!document.getElementById('offer').hidden,null,{timeout:40000})
    console.log(kind,browser.version(),await p.locator('#training').innerText())
    await click('close')
    await click('more');await click('villageBook');await btn('走到年末');await btn('等到冬末')
    assert.equal((await state()).review,true)
    assert.deepEqual(errors,[])
    await p.close()
  }
}finally{await browser.close()}
