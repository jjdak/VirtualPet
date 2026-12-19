const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');

const root = path.resolve(__dirname, '../..');
const review = path.join(root, 'docs/sim/living-world/w17/review');

async function run() {
  const server = spawn('./living_world/w17.command', ['--port', '0'], { cwd: root });
  let browser;
  try {
    const base = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error('W17 startup timed out')), 8000);
      server.stdout.on('data', chunk => {
        const address = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+\//);
        if (!address) return;
        clearTimeout(timeout);
        resolve(address[0] + 'w17/');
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
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('virtualpet-w17')));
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
    assert(await control('charge').isHidden());
    await click('failed');
    await at(1646);
    assert.match(await label('judges'),/小苔.*途中有变化/);
    assert.match(await label('chain'),/小苔听小岚.*青禾地[\s\S]*稍干[\s\S]*33% → 33%/);
    assert(await control('omit').isHidden());
    assert.equal((await saved()).action,null);
    checks.push('local signs and elapsed time explain a waived miss');
    await click('charge');
    assert.match(await label('chain'),/右边计 1 次，评分 25%/);
    assert.deepEqual((await saved()).action,{tick:1646,kind:'charge',target:'CB'});
    await click('compare-choice');
    await at(4643);
    const record = await saved();
    const scene = await label('chain');
    assert.match(scene,/左边的小苔选了红果地，右边选了紫穗地/);
    await shot('choice');
    checks.push('assign one full failure and locate the matched divergence');
    await click('revisit');
    await at(1687);
    assert.doesNotMatch(await label('chain'),/4643|4653/);
    assert.equal((await saved()).tick,4643);
    await click('rewind');
    await at(1646);
    const before = await control('estimates').locator('.highlight').allInnerTexts();
    assert.equal(before.length,2);
    assert.equal(before[0],before[1]);
    assert.doesNotMatch(await label('chain'),/右边计/);
    await click('step');
    assert.deepEqual(await saved(),record);
    await click('present');
    await at(4643);
    await page.reload();
    await at(4643);
    assert.equal(await label('chain'),scene);
    assert.equal(await control('actual').getAttribute('data-follow'),'C');
    checks.push('revisit, rewind, replay and reload preserve the latest branch');
    await click('route-outcome');
    await at(4653);
    assert.match(await label('chain'),/右边的小苔到了紫穗地，扑空了[\s\S]*左边的小苔到了红果地，采到了食物/);
    assert(await control('route-outcome').isHidden());
    checks.push('each arrival is shown in time order');
    for (const width of [768,390]) {
      await page.setViewportSize({width,height:844});
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.locator('[data-id="D"]').press('Enter');
      assert.match(await label('name'), /阿栗/);
      await page.locator('[data-id="C"]').click();
      assert.match(await label('chain'),/小苔到了红果地，采到了食物/);
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      checks.push('keyboard selection and layout at ' + width + 'px');
    }
    await control('advice').screenshot({path:path.join(review,'mobile.png')});
    await reset(53);
    await click('failed');
    await at(3105);
    await click('charge');
    await click('compare-choice');
    await at(3927);
    await click('route-outcome');
    await at(3934);
    await page.reload();
    await at(3934);
    assert.match(await label('chain'),/右边的小岚到了红果地，采到了食物[\s\S]*左边的小岚到了紫穗地，扑空了/);
    assert.doesNotMatch(await label('advice'),/NaN|undefined/);
    checks.push('waiving a miss can also turn out worse');
    for (const [clue,tick,word] of [['stale',3439,'建议可能过时'],['tie',639,'同一步被采空'],['late',4572,'可能来晚了'],['unknown',128,'线索不足']]) {
      await reset(1);
      await control('clue').selectOption(clue);
      await click('failed');
      await at(tick);
      assert((await label('judges')).includes(word));
      assert.equal(await control('omit').isVisible(),['stale','unknown'].includes(clue));
      assert.equal(await control('charge').isVisible(),clue!=='stale');
      checks.push('find and interpret '+clue);
    }
    await click('omit');
    assert.equal((await saved()).action.kind,'omit');
    assert.match(await label('chain'),/计 0.5 次失败.*右边计 0 次，评分 33%/);
    checks.push('skip an uncertain half failure without rewriting the harvest');
    await reset(80);
    await click('offer');
    await at(4);
    await page.locator('#options summary').click();
    await click('quiet');
    await click('outcome');
    assert.equal((await saved()).action.kind,'quiet');
    assert.equal((await saved()).version,11);
    checks.push('W15 suggestion intervention on W17 timeline');
    await reset(5);
    await click('camera');
    const map = control('actual');
    await map.scrollIntoViewIfNeeded();
    const bounds = await map.boundingBox();
    await page.mouse.click(bounds.x + bounds.width * 5.5 / 12, bounds.y + bounds.height * 5.5 / 9);
    assert.match(await label('name'), /阿禾/);
    await click('step');
    checks.push('map hit after switching to overview');
    for (const [id,kind] of [['half','half'],['full','full'],['kindness','kindness'],['combined','combined'],['mean','mean'],['announce','announce'],['legacy','legacy'],['neutral','neutral'],['off','off'],['miss','miss'],['direct','direct'],['meal','forget'],['giving','giving'],['baseline','baseline'],['solo','solo'],['food','food'],['hint','hint'],['pooled','pooled'],['seek','forget'],['seek','skip']]) {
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
