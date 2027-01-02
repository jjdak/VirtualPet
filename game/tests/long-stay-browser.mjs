import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdirSync,readFileSync} from 'node:fs'
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE_PATH||'playwright')
const out=resolve(process.argv[3])
mkdirSync(out,{recursive:true})
const browser=await chromium.launch()
try{
  for(const [kind,url] of [['local',process.argv[2]+'play.html'],['offline',pathToFileURL(process.argv[4]).href]]){
    const context=await browser.newContext({viewport:{width:1280,height:820},acceptDownloads:true})
    const p=await context.newPage(),errors=[],workers=[]
    p.setDefaultTimeout(6500)
    p.on('worker',w=>workers.push(w.url()))
    p.on('pageerror',e=>{errors.push(e.message);console.error(e)})
    p.on('request',r=>{if(r.url().startsWith('http')&&(kind==='offline'||!r.url().startsWith(process.argv[2])))errors.push(r.url())})
    const click=id=>p.locator('#'+id).click()
    const menu=async id=>{if(await p.locator('#tools').isHidden())await click('more');await click(id)}
    const btn=name=>p.locator('#dialog').getByRole('button',{name,exact:true}).click()
    const skip=async()=>{await click('more');await click('skip');await btn('确认跳到季末')}
    const capture=async name=>{await p.waitForTimeout(230);await p.screenshot({path:resolve(out,kind+'-'+name+'.png')})}
    const saved=key=>p.evaluate(k=>localStorage.getItem(k),key)
    const classic='lanterns-1.auto',village='lanterns-village-1.auto'
    await p.goto(url);await click('step');await click('light');await p.selectOption('#site','4')
    await click('guide');await btn('✦ 用光并出发');await click('step')
    for(let i=0;i<5;i++)await click('step')
    const old=await saved(classic)
    await click('compare');await click('paired')
    const screen=p.locator('.screens')
    assert.match(await screen.innerText(),/山梨 2 份[\s\S]*绯果 0 份/)
    await p.waitForTimeout(2100);await capture('paired')
    await p.locator('.cinema select').first().selectOption('5')
    await p.locator('.cinema select').last().selectOption({label:'南星'})
    assert.match(await screen.innerText(),/绯果 0 份[\s\S]*绯果 2 份/)
    await p.setViewportSize({width:390,height:850});await capture('paired-mobile')
    await p.keyboard.press('Escape');await click('close')
    await click('detail');await p.locator('[data-trip]').last().click()
    await p.getByRole('button',{name:'退出回看'}).click();await click('close')
    assert.equal(await saved(classic),old)
    await menu('sound');assert.equal(await p.locator('#sound').getAttribute('aria-pressed'),'true')
    await click('sound');await menu('settle');await btn('启程')
    await skip();await capture('summer-mobile')
    await p.setViewportSize({width:1320,height:820})
    await capture('summer')
    await menu('villageBook');assert.match(await p.locator('#content').innerText(),/座新屋/)
    await capture('chronicle');await click('close')
    await menu('school')
    const update=async name=>{
      const wait=p.waitForEvent('download')
      await click('share')
      const file=resolve(out,kind+name+'.json');await (await wait).saveAs(file)
      const packet=JSON.parse(readFileSync(file,'utf8'))
      assert.deepEqual(Object.keys(packet),['cohort','base','delta'])
      return file
    }
    const one=await update('first')
    await click('close');await menu('villageBook')
    await btn('走到年末');await btn('等到冬末')
    await btn('进入下一年')
    await click('step');for(let i=0;i<5;i++)await click('speed')
    await click('play');await p.waitForTimeout(4550);await capture('dusk')
    await click('play')
    await p.locator('#roster button').last().click()
    await click('detail');await click('close')
    const before=await saved(village)
    await menu('school')
    const two=await update('second')
    await p.setInputFiles('#updates',[one,one])
    await p.waitForFunction(()=>document.querySelector('#training').textContent.includes('重复'))
    assert(await p.locator('#offer').isHidden())
    await p.setInputFiles('#updates',[one,two])
    await p.waitForFunction(()=>!document.querySelector('#offer').hidden,null,{timeout:30000})
    await click('train')
    await p.waitForFunction(()=>!document.querySelector('#offer').hidden,null,{timeout:30000})
    console.log(kind,await p.locator('#training').innerText(),workers.length)
    assert.equal(workers.length,4)
    assert.equal(await saved(village),before)
    await capture('learning');await click('tryPrior')
    await p.reload();await menu('menu')
    assert.match(await p.locator('#content').innerText(),/第 1 轮/)
    await click('close');await menu('settle');await btn('继续这座岛')
    assert.equal(await saved(classic),old)
    assert.deepEqual(errors,[])
    await context.close()
  }
}finally{await browser.close()}
