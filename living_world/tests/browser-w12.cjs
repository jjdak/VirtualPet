const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');

const root = path.resolve(__dirname, '../..');
const review = path.join(root, 'docs/sim/living-world/w12/review');

async function run() {
  const server = spawn('./living_world/w12.command', ['--port', '0'], { cwd: root });
  let browser;
  try {
    const base = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error('W12 startup timed out')), 8000);
      server.stdout.on('data', chunk => {
        const address = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+\//);
        if (!address) return;
        clearTimeout(timeout);
        resolve(address[0] + 'w12/');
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
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('virtualpet-w12')));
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
    const stop = name => page.locator('.toolbar [data-stop="' + name + '"]').click();
    await click('meal');
    await at(404);
    assert.match(await label('trace-title'), /小苔帮了小岚/);
    assert.match(await label('scores'), /32/);
    assert.equal((await saved()).action.tick,403);
    checks.push('unforced meal and elapsed time zero');
    await stop('gift');
    await at(968);
    assert.match(await label('moment'), /第一次回赠小苔/);
    assert.match(await label('moment'), /这次她会留粮/);
    assert.match(await label('returns'), /略过 · 回赠 0 份/);
    await shot('return');
    checks.push('first return and same-decision memory check');
    await stop('third');
    await at(1302);
    assert.equal(await control('actual').getAttribute('data-follow'), 'D');
    assert.match(await label('moment'), /阿栗首次收粮不同.*小苔/);
    const saveBefore = await saved();
    await click('check-return');
    assert.match(await label('return-result'), /阿栗首次出现差别.*回赠时收到小苔的一份粮，留粮时没收到粮/);
    assert.deepEqual(await saved(),saveBefore);
    checks.push('separate one-return check retains the saved fork');
    await shot('third');
    checks.push('first third-party difference and follow recipient');
    await stop('end');
    await at(4604);
    const record = await saved();
    const timeline = await label('trace');
    assert.match(timeline,/记住 · 回赠 4 份/);
    assert.match(timeline,/略过 · 回赠 3 份/);
    assert.match(timeline,/有 2 笔回赠/);
    await shot('end');
    checks.push('4200 steps from the transfer, paired totals');
    await page.locator('#scores [data-stop="300"]').click();
    await at(704);
    assert.equal((await saved()).tick,4604);
    assert.doesNotMatch(await label('events'), /第一次回赠/);
    await click('present');
    await at(4604);
    await stop('gift');
    await at(968);
    await click('rewind');
    await at(403);
    assert(await control('trace').isHidden());
    await click('step');
    await at(404);
    assert.equal((await saved()).tick,4604);
    await page.reload();
    await at(4604);
    assert.equal(await label('trace'),timeline);
    checks.push('sample replay, event replay, rewind and reload preserve latest tick');
    await click('step');
    await at(4605);
    assert.equal(await label('trace'),timeline);
    checks.push('finished trace stays fixed as the world continues');
    await reset(3);
    await click('meal');
    await stop('gift');
    await at(4229);
    assert.match(await label('status'),/没有回赠/);
    await stop('third');
    assert.match(await label('status'),/没有差异/);
    checks.push('no return and no third-party change');
    await reset(5);
    await click('meal');
    await stop('end');
    for (const width of [768,390]) {
      await page.setViewportSize({width,height:844});
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.locator('[data-id="D"]').press('Enter');
      assert.match(await label('name'), /阿栗/);
      await page.locator('[data-id="B"]').click();
      checks.push('keyboard selection and layout at ' + width + 'px');
    }
    await control('trace').screenshot({path:path.join(review,'mobile.png')});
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
