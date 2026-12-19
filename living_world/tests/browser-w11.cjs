const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');

const root = path.resolve(__dirname, '../..');
const review = path.join(root, 'docs/sim/living-world/w11/review');

async function run() {
  const server = spawn('./living_world/w11.command', ['--port', '0'], { cwd: root });
  let browser;
  try {
    const base = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error('W11 startup timed out')), 8000);
      server.stdout.on('data', chunk => {
        const address = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+\//);
        if (!address) return;
        clearTimeout(timeout);
        resolve(address[0] + 'w11/');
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
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('virtualpet-w11')));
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
    const panels = page.locator('.help-panel');
    const score = (side,id) => panels.nth(side).locator('[data-guest="' + id + '"] strong').innerText();
    assert.match(await label('help-panels'), /三人相同/);
    await click('meal');
    await at(82);
    assert.equal(await score(0,'D'), '93 次');
    assert.equal(await score(1,'D'), '65 次');
    assert.equal(await score(0,'C'), await score(1,'C'));
    assert.equal((await saved()).action.kind, 'forget');
    await shot('meal');
    await page.reload();
    await at(82);
    assert.equal(await score(1,'D'), '65 次');
    checks.push('one shared meal, independent learning and restored matched result');
    await reset(1);
    await click('giving');
    await click('preference');
    await at(82);
    assert.equal(await score(0,'D'), '93 次');
    assert.equal(await score(0,'A'), '81 次');
    assert.equal(await score(1,'A'), '93 次');
    assert.match(await panels.first().innerText(), /更愿意给阿栗/);
    assert.match(await panels.last().innerText(), /三人相同/);
    await shot('matched');
    checks.push('equal opening and first matched difference in a parallel world');
    const saved82 = await saved();
    for (const option of ['spare','lessUrgent','last']) {
      await control('condition').selectOption(option);
      assert.deepEqual(await saved(), saved82);
    }
    assert.equal(await score(0,'A'), '81 次');
    checks.push('sensitivity controls leave time and save unchanged');
    await click('actual-gift');
    await at(99);
    assert.match(await panels.first().innerText(), /小苔来求助，小岚留住了粮/);
    assert.match(await panels.first().innerText(), /总体经验会给/);
    await shot('decision');
    checks.push('observed offer with same-draw pooled alternative');
    await click('rewind');
    await at(0);
    await click('step');
    await at(1);
    assert.equal((await saved()).tick, 99);
    await click('present');
    await page.reload();
    await at(99);
    assert.match(await label('help-panels'), /小苔来求助/);
    checks.push('rewind, latest and refresh');
    await click('season');
    await at(4200);
    const record = await saved();
    assert.match(await panels.first().innerText(), /三次都偏向小苔/);
    assert.match(await panels.last().innerText(), /三次没有持续偏向/);
    const resultAt4200 = await label('help-panels');
    await page.reload();
    await at(4200);
    assert.equal(await label('help-panels'), resultAt4200);
    await shot('history');
    await click('season');
    await at(5400);
    assert.match(await label('help-panels'), /第 5400 步/);
    assert.doesNotMatch(await label('help-panels'), /第 1800 步/);
    checks.push('three checkpoints, restore and rolling window');
    await reset(5);
    await click('outing');
    await at(14);
    assert.equal(await label('play'), '继续观察');
    assert.match(await label('footsteps'), /小岚扑空/);
    checks.push('automatic outing and pause at arrival');
    await reset(1);
    await click('giving');
    await click('preference');
    await at(82);
    for (const width of [768,390]) {
      await page.setViewportSize({width,height:844});
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.locator('[data-id="D"]').press('Enter');
      assert.match(await label('name'), /阿栗/);
      await page.locator('[data-id="B"]').click();
      checks.push('keyboard selection and layout at ' + width + 'px');
    }
    await shot('mobile');
    await reset(5);
    await click('camera');
    const map = control('actual');
    await map.scrollIntoViewIfNeeded();
    const bounds = await map.boundingBox();
    await page.mouse.click(bounds.x + bounds.width * 5.5 / 12, bounds.y + bounds.height * 5.5 / 9);
    assert.match(await label('name'), /阿禾/);
    await click('step');
    checks.push('map hit after switching to overview');
    for (const [id,kind] of [['baseline','baseline'],['solo','solo'],['food','food'],['hint','hint'],['pooled','pooled'],['seek','forget'],['seek','skip']]) {
      await reset(1);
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
      checks.push('single fork and reload for ' + kind);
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
