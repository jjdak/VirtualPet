const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');

const root = path.resolve(__dirname, '../..');
const review = path.join(root, 'docs/sim/living-world/w16/review');

async function run() {
  const server = spawn('./living_world/w16.command', ['--port', '0'], { cwd: root });
  let browser;
  try {
    const base = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error('W16 startup timed out')), 8000);
      server.stdout.on('data', chunk => {
        const address = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+\//);
        if (!address) return;
        clearTimeout(timeout);
        resolve(address[0] + 'w16/');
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
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('virtualpet-w16')));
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
    assert(await control('omit').isDisabled());
    await click('failed');
    await at(1061);
    assert.match(await label('chain'),/阿禾.*红果地.*33% → 25%/);
    await click('omit');
    assert.deepEqual((await saved()).action,{tick:1061,kind:'omit',target:'BA'});
    checks.push('stop on arrival and skip just that update');
    await reset(4);
    await click('split');
    await at(7378);
    assert.match(await label('chain'),/小岚听阿禾.*紫穗地.*25% → 20%[\s\S]*小岚又主动去找阿禾[\s\S]*阿禾分给小岚[\s\S]*红果地/);
    assert.match(await label('observed'),/阿禾/);
    assert.match(await label('estimates'),/会分粮 48%[\s\S]*能采到 20%/);
    assert.equal((await saved()).action,null);
    checks.push('miss, renewed contact, gift, route rejection');
    await click('omit');
    await at(7378);
    const record = await saved();
    assert.deepEqual(record.action,{tick:4461,kind:'omit',target:'BA'});
    const scene = await label('chain');
    assert.match(scene,/左边去了红果地。右边去了紫穗地/);
    await shot('choice');
    checks.push('retrospective comparison on the same offer');
    await click('revisit');
    await at(4586);
    assert.doesNotMatch(await label('chain'),/7378|7193/);
    assert.equal((await saved()).tick,7378);
    await click('compare-choice');
    await at(7378);
    assert.equal(await label('chain'),scene);
    checks.push('find first contact and matched divergence without future leakage');
    await click('rewind');
    await at(4461);
    const before = await control('estimates').locator('.highlight').allInnerTexts();
    assert.equal(before.length,2);
    assert.equal(before[0],before[1]);
    await click('step');
    assert.deepEqual(await saved(),record);
    await click('present');
    await at(7378);
    await page.reload();
    await at(7378);
    assert.equal(await label('chain'),scene);
    checks.push('rewind, replay, present and reload preserve latest progress');
    await click('route-outcome');
    await at(7392);
    assert.match(await label('chain'),/7390 步[\s\S]*红果地，采到了食物[\s\S]*7392 步[\s\S]*紫穗地，采到了食物/);
    assert(await control('route-outcome').isHidden());
    checks.push('two distinct routes can both lead to food');
    for (const width of [768,390]) {
      await page.setViewportSize({width,height:844});
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.locator('[data-id="D"]').press('Enter');
      assert.match(await label('name'), /阿栗/);
      await page.locator('[data-id="B"]').click();
      checks.push('keyboard selection and layout at ' + width + 'px');
    }
    await control('advice').screenshot({path:path.join(review,'mobile.png')});
    await reset(5);
    await click('split');
    await at(2647);
    await click('omit');
    await click('route-outcome');
    await at(2655);
    await page.reload();
    await at(2655);
    assert.match(await label('chain'),/左边的阿栗到了青禾地，采到了食物[\s\S]*右边的阿栗到了紫穗地，扑空了/);
    assert.equal(await control('actual').getAttribute('data-follow'),'D');
    checks.push('recover a different listener and contrasting harvests from a compact save');
    await reset(80);
    await click('offer');
    await at(4);
    await page.locator('#options summary').click();
    await click('quiet');
    await click('outcome');
    assert.equal((await saved()).action.kind,'quiet');
    assert.equal((await saved()).version,10);
    checks.push('W15 suggestion intervention on W16 timeline');
    await reset(5);
    await click('camera');
    const map = control('actual');
    await map.scrollIntoViewIfNeeded();
    const bounds = await map.boundingBox();
    await page.mouse.click(bounds.x + bounds.width * 5.5 / 12, bounds.y + bounds.height * 5.5 / 9);
    assert.match(await label('name'), /阿禾/);
    await click('step');
    checks.push('map hit after switching to overview');
    for (const [id,kind] of [['kindness','kindness'],['combined','combined'],['mean','mean'],['announce','announce'],['legacy','legacy'],['neutral','neutral'],['off','off'],['miss','miss'],['direct','direct'],['meal','forget'],['giving','giving'],['baseline','baseline'],['solo','solo'],['food','food'],['hint','hint'],['pooled','pooled'],['seek','forget'],['seek','skip']]) {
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
