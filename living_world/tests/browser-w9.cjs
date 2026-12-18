const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');

const root = path.resolve(__dirname, '../..');
const review = path.join(root, 'docs/sim/living-world/w9/review');

async function run() {
  const server = spawn('./living_world/w9.command', ['--port', '0'], { cwd: root });
  let browser;
  try {
    const base = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error('W9 startup timed out')), 8000);
      server.stdout.on('data', chunk => {
        const address = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+\//);
        if (!address) return;
        clearTimeout(timeout);
        resolve(address[0] + 'w9/');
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
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('virtualpet-w9')));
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
    await shot('opening');
    await click('solo');
    await click('outing');
    await at(6);
    assert.match(await label('left-caption'), /结伴/);
    await click('play');
    assert.equal(await label('play'), '继续观察');
    await shot('together');
    assert.match(await label('footsteps'), /小岚、小苔、阿栗结伴去青禾地/);
    checks.push('seek, wait, assemble and pause a joint trip');
    await click('play');
    await at(14);
    await click('play');
    assert.match(await label('footsteps'), /小岚扑空/);
    await control('branch').selectOption('other');
    assert.match(await label('footsteps'), /各自出发/);
    await control('branch').selectOption('actual');
    checks.push('separate food outcome and solo branch');
    await click('rewind');
    await at(0);
    await click('step');
    await at(1);
    assert((await saved()).tick >= 14);
    await click('present');
    await page.reload();
    await control('parallel').waitFor();
    assert.match(await label('trip-count'), /1 趟/);
    checks.push('rewind, latest and refresh');
    await reset(12);
    await click('outing');
    await at(58);
    assert.equal(await label('play'), '继续观察');
    assert.match(await label('footsteps'), /每人都采到/);
    checks.push('auto-stop after slower companions arrive');
    await reset(14);
    await click('solo');
    await click('season');
    await at(3000);
    assert.match(await page.locator('#periods article').first().innerText(), /持续同行.*阿禾、小岚/);
    assert.match(await page.locator('#periods article').last().innerText(), /暂无持续同行/);
    const periods = await label('periods');
    const record = await saved();
    await page.reload();
    await at(3000);
    assert.equal(await label('periods'), periods);
    await shot('partners');
    checks.push('completed periods distinguish joint trips and reciprocal aid');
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
    for (const [id,kind] of [['food','food'],['hint','hint'],['pooled','pooled'],['seek','forget'],['seek','skip']]) {
      await reset(1);
      if (!await control(id).isVisible()) await page.locator('#options summary').click();
      if (id === 'seek') await control('treatment').selectOption(kind);
      await click(id);
      assert.equal((await saved()).action.kind, kind);
      assert(await control('options').isHidden());
      await click('step');
      const before = await label('fork-note');
      await page.reload();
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
