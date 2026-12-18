const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');

const root = path.resolve(__dirname, '../..');
const review = path.join(root, 'docs/sim/living-world/w13/review');

async function run() {
  const server = spawn('./living_world/w13.command', ['--port', '0'], { cwd: root });
  let browser;
  try {
    const base = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error('W13 startup timed out')), 8000);
      server.stdout.on('data', chunk => {
        const address = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+\//);
        if (!address) return;
        clearTimeout(timeout);
        resolve(address[0] + 'w13/');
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
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('virtualpet-w13')));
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
    await click('miss');
    await at(36);
    assert.match(await label('evidence'), /小岚看到阿禾分粮给小苔.*33.3%.*42.9%/);
    assert.deepEqual((await saved()).action, { tick:35, kind:'miss', target:'B' });
    assert.match(await label('beliefs'), /旁观 1\/1/);
    checks.push('witness only one transfer at the same instant');
    await click('influence');
    await at(323);
    assert.match(await label('evidence'), /小岚分了粮.*会留粮.*右边同一步留了粮/);
    const record = await saved();
    const story = await label('evidence');
    await shot('witness');
    checks.push('positive observation, local check and actual other branch');
    await click('rewind');
    await at(35);
    assert.doesNotMatch(await label('evidence'), /阿禾分粮/);
    await click('step');
    await at(36);
    assert.deepEqual(await saved(),record);
    await click('present');
    await at(323);
    await page.reload();
    await at(323);
    assert.equal(await label('evidence'),story);
    await click('season');
    await at(4200);
    await click('influence');
    await at(323);
    assert.equal((await saved()).tick,4200);
    checks.push('rewind, replay, reload and retained latest progress');
    await reset(18);
    await click('miss');
    await at(23);
    await click('influence');
    await at(52);
    assert.match(await label('evidence'), /小岚留了粮.*会分粮.*右边同一步分了粮/);
    checks.push('withholding after witnessing a refusal');
    await reset(22);
    await click('watch');
    await at(36);
    assert.equal((await saved()).action,null);
    await page.locator('[data-id="D"]').click();
    await click('miss');
    assert.equal((await saved()).action.target,'D');
    checks.push('watching without intervention and selecting another observer');
    await page.locator('[data-id="B"]').click();
    await reset(5);
    await page.locator('#options summary').click();
    await click('meal');
    await page.locator('.toolbar [data-stop="end"]').click();
    assert(await control('trace').isVisible());
    assert.match(await label('trace'), /回赠/);
    checks.push('earlier meal experiment in W13');
    await reset(13096);
    await click('season');
    await at(4200);
    assert.match(await label('reputation-boards'), /信任圈 · 小岚、小苔、阿栗.*$/m);
    assert.match(await label('reputation-boards'), /互助小团体 · 暂无/);
    assert.match(await label('reputation-boards'), /三段里有求助的方向数/);
    await control('reputation').screenshot({path:path.join(review,'circle.png')});
    checks.push('trust circle distinct from a sharing group');
    await reset(13020);
    await click('direct');
    await click('season');
    await at(4200);
    const boards = await label('reputation-boards');
    assert.match(boards,/持续共同首选 · 阿禾、小苔、阿栗 → 小岚/);
    assert.match(boards,/只凭亲历[\s\S]*持续共同首选 · 暂无/);
    await page.reload();
    await at(4200);
    assert.equal(await label('reputation-boards'),boards);
    await control('reputation').screenshot({path:path.join(review,'reputation.png')});
    checks.push('three checkpoints and direct-only control after reload');
    for (const width of [768,390]) {
      await page.setViewportSize({width,height:844});
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.locator('[data-id="D"]').press('Enter');
      assert.match(await label('name'), /阿栗/);
      await page.locator('[data-id="B"]').click();
      checks.push('keyboard selection and layout at ' + width + 'px');
    }
    await control('witness').screenshot({path:path.join(review,'mobile.png')});
    await reset(5);
    await click('camera');
    const map = control('actual');
    await map.scrollIntoViewIfNeeded();
    const bounds = await map.boundingBox();
    await page.mouse.click(bounds.x + bounds.width * 5.5 / 12, bounds.y + bounds.height * 5.5 / 9);
    assert.match(await label('name'), /阿禾/);
    await click('step');
    checks.push('map hit after switching to overview');
    for (const [id,kind] of [['giving','giving'],['baseline','baseline'],['solo','solo'],['food','food'],['hint','hint'],['pooled','pooled'],['seek','forget'],['seek','skip']]) {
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
