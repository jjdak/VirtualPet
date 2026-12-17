const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');

const root = path.resolve(__dirname, '../..');
const review = path.join(root, 'docs/sim/living-world/w7/review');

async function run() {
  const server = spawn('./living_world/w7.command', ['--port', '0'], { cwd: root });
  let browser;
  try {
    const base = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error('W7 startup timed out')), 8000);
      server.stdout.on('data', chunk => {
        const address = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+\//);
        if (!address) return;
        clearTimeout(timeout);
        resolve(address[0] + 'w7/');
      });
      server.once('error', reject);
    });
    browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [], checks = [];
    page.setDefaultTimeout(4000);
    page.on('pageerror', error => errors.push(error.message));
    const control = id => page.locator('#' + id);
    const click = id => control(id).click();
    const label = id => control(id).innerText();
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('virtualpet-w7')));
    const shot = name => page.screenshot({ path: path.join(review, name + '.png'), fullPage: true });
    const reset = async seed => {
      page.once('dialog', dialog => dialog.accept());
      await control('seed').fill(String(seed));
      await page.locator('#new-world button').click();
      assert.equal(await label('clock'), '第 0 步');
    };
    await page.goto(base);
    await control('play').waitFor();
    assert.equal(await control('actual').getAttribute('data-follow'), 'B');
    assert.equal(await label('name'), '小岚');
    await shot('opening');
    await click('play');
    await page.waitForFunction(() => document.querySelector('#clock').textContent !== '第 0 步');
    await click('play');
    assert.equal(await label('play'), '继续观察');
    checks.push('default follow, pause and resume');
    await reset(1);
    await click('seek');
    assert.match(await label('origin'), /197.*阿禾.*小岚/);
    assert.match(await label('left-caption'), /收到食物/);
    await click('jump');
    assert.match(await label('clock'), /209/);
    assert.match(await label('timeline'), /给小苔一份/);
    assert.match(await label('reason'), /15%.*8%/);
    assert.match(await label('left-caption'), /分出 1 份/);
    assert.match(await label('right-caption'), /留粮 1 次/);
    checks.push('natural help and later matched chance, share versus reserve');
    await shot('choice');
    const record = await saved();
    await click('rewind');
    assert.match(await label('clock'), /196/);
    assert.equal(await label('left-caption'), await label('right-caption'));
    await click('step');
    assert.match(await label('clock'), /197/);
    assert.deepEqual(await saved(), record);
    await click('present');
    assert.match(await label('clock'), /209/);
    await page.reload();
    assert.match(await label('left-caption'), /分出 1 份/);
    assert.equal(await control('actual').getAttribute('data-tick'), await control('other').getAttribute('data-tick'));
    checks.push('rewind, replay, latest saved and restored in sync');

    for (const width of [768, 390]) {
      await page.setViewportSize({ width, height: 844 });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await control('branch').selectOption('other');
      await page.locator('[data-id="B"]').click();
      assert.match(await label('notes'), /8%/);
      await control('branch').selectOption('actual');
      assert.match(await label('notes'), /15%/);
      checks.push('paired memories and layout at ' + width + 'px');
    }
    await shot('mobile');
    await click('camera');
    const map = control('other');
    await map.scrollIntoViewIfNeeded();
    const bounds = await map.boundingBox();
    const { start, next, seekHelp } = await import('../web/w7/timeline.mjs');
    const pair = start(1);
    seekHelp(pair, 'forget');
    while (pair.actual.tick < 209) next(pair);
    const other = pair.other.residents.D;
    await page.mouse.click(bounds.x + bounds.width * (other.x + 0.5) / 12,
      bounds.y + bounds.height * (other.y + 0.5) / 9);
    assert.equal(await label('name'), '阿栗');
    assert.equal(await control('branch').inputValue(), 'other');
    checks.push('touch-sized map hit and correct timeline');
    await reset(1);
    await control('mode').selectOption('skip');
    await click('seek');
    assert.match(await label('right-caption'), /饥饿 100/);
    assert.match(await label('left-caption'), /饥饿 66/);
    checks.push('skip a single transfer');
    await reset(1);
    await page.locator('#options summary').click();
    await control('recipient').selectOption('C');
    await click('food');
    assert.match(await label('origin'), /小苔/);
    assert(await control('food').isHidden());
    assert.equal((await saved()).action.target, 'C');
    await click('rewind');
    await click('step');
    await page.reload();
    assert.match(await label('origin'), /小苔/);
    checks.push('one player gift, replay and reload');
    await reset(1);
    await page.locator('#options summary').click();
    await click('hint');
    assert.match(await label('origin'), /青禾/);
    assert.equal((await saved()).action.kind, 'hint');
    checks.push('one player hint with waiting branch');
    await reset(7);
    await click('seek');
    assert.match(await label('status'), /600/);
    assert(await control('parallel').isHidden());
    assert.deepEqual(errors, []);
    checks.push('no forced help, no browser exceptions');
    const result = { version: browser.version(), checks, record, errors };
    await fs.writeFile(path.join(review, 'browser.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(result);
  } finally {
    await browser?.close();
    server.kill('SIGTERM');
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
