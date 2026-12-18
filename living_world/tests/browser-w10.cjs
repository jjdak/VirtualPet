const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');

const root = path.resolve(__dirname, '../..');
const review = path.join(root, 'docs/sim/living-world/w10/review');

async function run() {
  const server = spawn('./living_world/w10.command', ['--port', '0'], { cwd: root });
  let browser;
  try {
    const base = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error('W10 startup timed out')), 8000);
      server.stdout.on('data', chunk => {
        const address = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+\//);
        if (!address) return;
        clearTimeout(timeout);
        resolve(address[0] + 'w10/');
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
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('virtualpet-w10')));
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
    await click('baseline');
    await click('switch');
    await at(201);
    assert.match(await label('choice-title'), /小岚去找了小苔/);
    assert.match(await label('choice-summary'), /会去找阿栗/);
    assert.match(await label('candidates'), /44% → 21%/);
    assert.match(await label('candidates'), /共等 15 步/);
    assert.match(await label('candidates'), /收到 1 份粮/);
    assert.match(await label('right-caption'), /阿栗/);
    await shot('choice');
    checks.push('changed visit with actual wait, harvest and food history');
    await control('branch').selectOption('other');
    assert.match(await label('choice-title'), /小岚去找了阿栗/);
    assert.match(await label('candidates'), /44% → 44%/);
    await control('branch').selectOption('actual');
    checks.push('independent baseline choice and probability');
    await click('rewind');
    await at(0);
    await click('step');
    await at(1);
    assert.equal((await saved()).tick, 201);
    await click('present');
    await page.reload();
    await at(201);
    assert.match(await label('choice-title'), /小岚去找了小苔/);
    checks.push('rewind, latest and refresh');
    await reset(5);
    await click('outing');
    await at(14);
    assert.equal(await label('play'), '继续观察');
    assert.match(await label('footsteps'), /小岚扑空/);
    checks.push('automatic outing and pause at arrival');
    await reset(23);
    await click('baseline');
    await click('season');
    await at(4200);
    assert.match(await page.locator('#periods article').first().innerText(), /暂无三段稳定搭档/);
    assert.match(await page.locator('#periods article').last().innerText(), /三段稳定搭档.*阿禾和小岚/);
    const periods = await label('periods');
    const record = await saved();
    await page.reload();
    await at(4200);
    assert.equal(await label('periods'), periods);
    await shot('partners');
    await click('season');
    await at(5400);
    assert.match(await label('periods'), /至第 5400 步/);
    checks.push('three complete periods, saved partners and rolling observation');
    await reset(1);
    await click('baseline');
    await click('switch');
    await at(201);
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
    for (const [id,kind] of [['solo','solo'],['food','food'],['hint','hint'],['pooled','pooled'],['seek','forget'],['seek','skip']]) {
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
