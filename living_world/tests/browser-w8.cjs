const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');

const root = path.resolve(__dirname, '../..');
const review = path.join(root, 'docs/sim/living-world/w8/review');

async function run() {
  const server = spawn('./living_world/w8.command', ['--port', '0'], { cwd: root });
  let browser;
  try {
    const base = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error('W8 startup timed out')), 8000);
      server.stdout.on('data', chunk => {
        const address = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+\//);
        if (!address) return;
        clearTimeout(timeout);
        resolve(address[0] + 'w8/');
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
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('virtualpet-w8')));
    const shot = name => page.screenshot({ path: path.join(review, name + '.png'), fullPage: true });
    const reset = async seed => {
      page.once('dialog', dialog => dialog.accept());
      await control('seed').fill(String(seed));
      await page.locator('#new-world button').click();
      assert.equal(await label('clock'), '第 0 步');
    };
    await fs.mkdir(review, { recursive: true });
    await page.goto(base);
    assert.equal(await control('actual').getAttribute('data-follow'), 'B');
    assert.equal(await page.locator('#relations .unknown').count(), 3);
    await shot('opening');
    await click('pooled');
    await click('choice');
    assert.match(await label('clock'), /489/);
    assert.match(await label('reason'), /阿栗.*小苔.*33%.*25%/);
    assert.match(await label('right-caption'), /留了粮/);
    checks.push('neutral opening and first divergent sharing decision');
    await click('season');
    assert.match(await label('clock'), /3000/);
    const periods = await label('periods');
    assert.match(await page.locator('#periods article').first().innerText(), /小岚、阿栗/);
    assert.doesNotMatch(await page.locator('#periods article').last().innerText(), /小岚、阿栗/);
    await page.locator('[data-id="B"]').click();
    await control('branch').selectOption('other');
    assert.match(await label('basis'), /总体经验/);
    await control('branch').selectOption('actual');
    assert.match(await label('relations'), /向对方求助 6 次，收到 2 份/);
    checks.push('two completed windows and independent reciprocal histories');
    await shot('partners');
    const record = await saved();
    await click('rewind');
    assert.match(await label('clock'), /第 0 步/);
    assert.doesNotMatch(await label('periods'), /小岚、阿栗/);
    await click('step');
    assert.deepEqual(await saved(), record);
    await click('present');
    assert.equal(await label('periods'), periods);
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#clock').textContent.includes('3000'));
    assert.equal(await label('periods'), periods);
    assert.equal(await control('actual').getAttribute('data-tick'), await control('other').getAttribute('data-tick'));
    checks.push('rewind, step, present and chunked restore');
    for (const width of [768,390]) {
      await page.setViewportSize({width, height: 844});
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.locator('[data-id="A"]').press('Enter');
      assert.match(await label('name'), /阿禾/);
      await page.locator('[data-id="B"]').click();
      checks.push('resident keyboard and layout at ' + width + 'px');
    }
    await shot('mobile');
    await reset(5);
    await click('pooled');
    await click('choice');
    assert.match(await label('clock'), /140/);
    assert.match(await label('reason'), /小苔向小岚求助.*留了粮.*阿禾/);
    assert.match(await label('right-caption'), /小苔向阿禾|阿禾给了小苔/);
    checks.push('multiple candidates, changed request and independent refusal');
    await reset(12);
    await click('camera');
    const map = control('actual');
    await map.scrollIntoViewIfNeeded();
    const bounds = await map.boundingBox();
    await page.mouse.click(bounds.x + bounds.width * 5.5 / 12, bounds.y + bounds.height * 5.5 / 9);
    assert.match(await label('name'), /阿禾/);
    await click('play');
    await page.waitForFunction(() => document.querySelector('#clock').textContent !== '第 0 步');
    await click('play');
    assert.equal(await label('play'), '继续观察');
    checks.push('map selection, play and pause');
    for (const [id,kind] of [['food','food'],['hint','hint'],['seek','forget'],['seek','skip']]) {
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
