const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs/promises');

const root = path.resolve(__dirname, '../..');
const review = path.join(root, 'docs/sim/living-world/w14/review');

async function run() {
  const server = spawn('./living_world/w14.command', ['--port', '0'], { cwd: root });
  let browser;
  try {
    const base = await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error('W14 startup timed out')), 8000);
      server.stdout.on('data', chunk => {
        const address = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+\//);
        if (!address) return;
        clearTimeout(timeout);
        resolve(address[0] + 'w14/');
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
    const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('virtualpet-w14')));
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
    assert(await control('extend').isDisabled());
    await click('call');
    await at(30);
    assert.match(await label('extend'),/让小岚多等三步/);
    assert.match(await label('meetings'),/小苔婉拒/);
    await click('extend');
    assert.deepEqual((await saved()).action,{tick:30,kind:'extend',target:'B'});
    await click('result');
    await at(49);
    const record = await saved();
    const scene = await label('meetings');
    assert.match(await label('round'),/多等时和阿禾、阿栗一起抵达，按原计划时独自出发/);
    assert.match(scene,/阿禾、小岚、阿栗一起抵达/);
    assert.match(scene,/按原计划[\s\S]*小岚独自出发/);
    await shot('rally');
    checks.push('one extension, two late guests and a solo control');
    await click('rewind');
    await at(30);
    assert.doesNotMatch(await label('meetings'),/一起抵达/);
    await click('step');
    assert.deepEqual(await saved(),record);
    await click('present');
    await at(49);
    await page.reload();
    await at(49);
    assert.equal(await label('meetings'),scene);
    await click('season');
    await at(4200);
    await click('result');
    await at(49);
    assert.equal((await saved()).tick,4200);
    checks.push('replaying an old round preserves the furthest save');
    await reset(1);
    await click('call');
    await click('extend');
    await click('result');
    await at(17);
    assert.match(await label('meetings'),/小岚等不及了[\s\S]*小岚、阿栗一起抵达/);
    await control('gathering').screenshot({path:path.join(review,'missed.png')});
    checks.push('more waiting can break up a pair');
    await reset(3);
    await click('trio');
    await at(45);
    assert.match(await label('meetings'),/扑空/);
    await click('reply');
    await at(56);
    assert.match(await label('meetings'),/小岚婉拒了.*平均值.*会答应/);
    assert.equal((await saved()).action,null);
    checks.push('harvest and matched reply without intervention');
    await reset(14044);
    await click('neutral');
    await click('season');
    await at(4200);
    const boards = await label('meetings');
    assert.match(boards,/稳定同行 · 暂无[\s\S]*稳定同行 · 小岚、小苔、阿栗/);
    await page.reload();
    await at(4200);
    assert.equal(await label('meetings'),boards);
    await control('gathering').screenshot({path:path.join(review,'periods.png')});
    checks.push('three-period comparison and restore');
    for (const width of [768,390]) {
      await page.setViewportSize({width,height:844});
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.locator('[data-id="D"]').press('Enter');
      assert.match(await label('name'), /阿栗/);
      await page.locator('[data-id="B"]').click();
      checks.push('keyboard selection and layout at ' + width + 'px');
    }
    await control('gathering').screenshot({path:path.join(review,'mobile.png')});
    await reset(5);
    await click('camera');
    const map = control('actual');
    await map.scrollIntoViewIfNeeded();
    const bounds = await map.boundingBox();
    await page.mouse.click(bounds.x + bounds.width * 5.5 / 12, bounds.y + bounds.height * 5.5 / 9);
    assert.match(await label('name'), /阿禾/);
    await click('step');
    checks.push('map hit after switching to overview');
    for (const [id,kind] of [['off','off'],['miss','miss'],['direct','direct'],['meal','forget'],['giving','giving'],['baseline','baseline'],['solo','solo'],['food','food'],['hint','hint'],['pooled','pooled'],['seek','forget'],['seek','skip']]) {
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
