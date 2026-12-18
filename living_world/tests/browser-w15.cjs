const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');

const root = path.resolve(__dirname, '../..');
const review = path.join(root, 'docs/sim/living-world/w15/review');

async function run() {
  const server = spawn('./living_world/w15.command', ['--port', '0'], { cwd: root });
  let browser;
  try {
    const base = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error('W15 startup timed out')), 8000);
      server.stdout.on('data', chunk => {
        const address = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+\//);
        if (!address) return;
        clearTimeout(timeout);
        resolve(address[0] + 'w15/');
      });
      server.once('error', reject);
    });
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [], checks = [];
    page.setDefaultTimeout(10000);
    page.on('pageerror', error => errors.push(error.message));
    const control = id => page.locator('#' + id);
    const click = id => control(id).click();
    const label = id => control(id).innerText();
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('virtualpet-w15')));
    const shot = name => page.screenshot({ path: path.join(review, name + '.png'), fullPage: true });
    const reset = async seed => {
      page.once('dialog', dialog => dialog.accept());
      await control('seed').fill(String(seed));
      await page.locator('#new-world button').click();
      assert.equal(await label('clock'), '第 0 步');
    };
    await fs.mkdir(review, { recursive: true });
    await page.goto(base);
    const at = tick => page.waitForFunction(t => document.getElementById('clock').textContent === '第 ' + t + ' 步', tick);
    await at(0);
    assert.equal(await control('actual').getAttribute('data-follow'), 'B');
    assert(await control('quiet').isDisabled());
    await click('personal');
    await at(1373);
    assert.match(await label('plans'),/小岚提议去青禾地[\s\S]*小苔更想去红果地/);
    assert.match(await label('plans'),/45.0%.*37.0%.*青禾地/);
    assert.match(await label('plans'),/小岚、小苔一起抵达红果地，小岚扑空/);
    assert.equal((await saved()).action,null);
    checks.push('personal trust matters with the same draw and goal');
    await click('quiet');
    assert.deepEqual((await saved()).action,{tick:1363,kind:'quiet',target:'C'});
    await click('outcome');
    await at(1375);
    const record = await saved();
    const scene = await label('plans');
    assert.match(scene,/略过这条建议[\s\S]*小岚独自出发，1375 步抵达青禾地，采到了食物/);
    await shot('choice');
    checks.push('retrospective comparison rebuilds the actual suggestion');
    await click('rewind');
    await at(1363);
    assert.doesNotMatch(await label('plans'),/扑空/);
    await click('step');
    assert.deepEqual(await saved(),record);
    await click('present');
    await at(1375);
    await page.reload();
    await at(1375);
    assert.equal(await label('plans'),scene);
    await click('season');
    await at(4200);
    await click('outcome');
    await at(1375);
    assert.equal((await saved()).tick,4200);
    checks.push('rewind, replay, present and reload preserve latest progress');
    await reset(1);
    await click('call');
    await page.locator('#options summary').click();
    await click('extend');
    await click('result');
    assert.equal((await saved()).action.kind,'extend');
    checks.push('extend a live gathering with proposals');
    await reset(3);
    await click('offer');
    await click('quiet');
    await click('outcome');
    assert.match(await label('status'),/没有变化/);
    assert.match(await label('plans'),/自己也会改变原计划/);
    checks.push('a plan changes independently of a counterproposal');
    await reset(80);
    await click('offer');
    await at(4);
    await click('quiet');
    await click('outcome');
    await at(22);
    assert.match(await label('plans'),/阿禾、小苔一起抵达青禾地[\s\S]*阿禾、小苔、阿栗一起抵达紫穗地/);
    await control('goals').screenshot({path:path.join(review,'counter.png')});
    checks.push('counterproposal changes both destination and travelling party');
    for (const width of [768,390]) {
      await page.setViewportSize({width,height:844});
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.locator('[data-id="D"]').press('Enter');
      assert.match(await label('name'), /阿栗/);
      await page.locator('[data-id="B"]').click();
      checks.push('keyboard selection and layout at ' + width + 'px');
    }
    await control('goals').screenshot({path:path.join(review,'mobile.png')});
    await reset(5);
    await click('camera');
    const map = control('actual');
    await map.scrollIntoViewIfNeeded();
    const bounds = await map.boundingBox();
    await page.mouse.click(bounds.x + bounds.width * 5.5 / 12, bounds.y + bounds.height * 5.5 / 9);
    assert.match(await label('name'), /阿禾/);
    await click('step');
    checks.push('map hit after switching to overview');
    for (const [id,kind] of [['mean','mean'],['announce','announce'],['legacy','legacy'],['neutral','neutral'],['off','off'],['miss','miss'],['direct','direct'],['meal','forget'],['giving','giving'],['baseline','baseline'],['solo','solo'],['food','food'],['hint','hint'],['pooled','pooled'],['seek','forget'],['seek','skip']]) {
      await reset(id === 'seek' ? 3 : 1);
      if (!await control(id).isVisible()) await page.locator('#options summary').click();
      if (id === 'seek') await control('treatment').selectOption(kind);
      await click(id);
      assert.equal((await saved()).action.kind, kind);
      assert(await control('options').isHidden());
      await click('step');
      const before = await label('fork-note');
      const progress = await saved();
      await page.reload();
      await at(progress.tick);
      assert.deepEqual(await saved(),progress);
      assert.equal(await label('fork-note'), before);
      checks.push('single fork and reload for ' + id + ' (' + kind + ')');
    }
    assert.deepEqual(errors, []);
    const result = { version: browser.version(), checks, record, errors };
    await fs.writeFile(path.join(review, 'browser.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(result);
  } finally {
    await browser?.close();
    server.kill('SIGTERM');
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
