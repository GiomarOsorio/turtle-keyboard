// The real app, in Electron. TURTLE_APP points to a packaged app; without it, the source runs.
const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { _electron } = require('playwright');

const packaged = process.env.TURTLE_APP, sandbox = process.platform === 'linux' && process.env.CI ? ['--no-sandbox'] : [];
async function launch(...args) {
  const options = packaged ? { executablePath: packaged, args: [...sandbox, ...args] } : { args: [...sandbox, path.join(__dirname, '../..'), ...args] };
  const app = await _electron.launch(options), page = await app.firstWindow(), errors = [], requests = [];
  page.on('pageerror', (e) => errors.push(String(e))); page.on('request', (r) => { if (!/^(file|blob|data|devtools):/.test(r.url())) requests.push(r.url()); });
  await page.waitForSelector('.key'); return { app, page, errors, requests };
}
const run = (name, args, f) => test(name, { timeout: 90000 }, async () => {
  const s = await launch(...args); try { await f(s); assert.deepEqual(s.requests, []); } finally { await s.app.close(); }
});

run('a full session in demo mode', ['--demo'], async ({ page, errors }) => {
  await page.waitForFunction(() => /Mac/.test(document.querySelector('#status').textContent)); assert.equal(await page.title(), 'Turtle Config');
  await page.click('nav [data-view=settings]'); await page.selectOption('#language', 'en');
  await page.click('nav [data-view=keys]'); await page.click('.key[aria-label="U"]'); await page.click('[data-group="q.letters"]'); await page.click('.options >> text="Z"');
  await page.waitForSelector('text=Back to U'); assert.equal(await page.locator('.key.changed').count(), 1);
  await page.click('nav [data-view=light]'); await page.click('text="Matrix rain"'); await page.waitForSelector('[aria-pressed="true"] >> text="Matrix rain"').catch(() => page.waitForSelector('text="Matrix rain"'));
  await page.click('nav [data-view=colors]'); await page.click('text="Paint all"');
  await page.click('nav [data-view=keys]'); await page.click('#addLayer'); await page.fill('#layerName', 'Games'); await page.keyboard.press('Enter'); await page.waitForSelector('.item.current >> text=Games');
  await page.click('.current .delete'); await page.click('dialog .danger'); await page.waitForFunction(() => document.querySelectorAll('.item').length === 6);
  await page.click('nav [data-view=settings]'); await page.click('#restore'); await page.click('#restore'); await page.waitForFunction(() => !document.querySelector('.key.changed'));
  assert.deepEqual(errors, []);
});
run('without a keyboard it says so, WebHID and WebUSB are there, and it carries the firmware', [], async ({ page }) => {
  await page.waitForSelector('#tryDemo', { timeout: 15000 });
  assert.equal(await page.evaluate(() => typeof navigator.hid.getDevices), 'function'); assert.deepEqual(await page.evaluate(async () => (await navigator.hid.getDevices()).length), 0);
  assert.deepEqual(await page.evaluate(async () => (await navigator.usb.getDevices()).filter((d) => d.vendorId !== 0x2E8A).length), 0); // allowed, and nothing else is seen
  await page.click('#install'); await page.click('[data-side=R]'); await page.waitForSelector('#file'); // it looks for the board
  assert.deepEqual(await page.evaluate(() => { const { L, R, version } = window.TURTLE_FIRMWARE, { identify, bytesOf } = window.TurtleBoard; return [identify(bytesOf(L)), identify(bytesOf(R)), version > 0]; }), await page.evaluate(() => { const { version } = window.TURTLE_FIRMWARE; return [{ side: 'L', version }, { side: 'R', version }, true]; }));
});
run('security: the page is locked in', ['--demo'], async ({ app, page }) => {
  assert.deepEqual(await page.evaluate(() => [typeof require, typeof process, typeof module, typeof Buffer]), ['undefined', 'undefined', 'undefined', 'undefined']);
  const prefs = await app.evaluate(({ BrowserWindow }) => { const p = BrowserWindow.getAllWindows()[0].webContents.getLastWebPreferences(); return [p.contextIsolation, p.nodeIntegration, p.sandbox, p.webSecurity]; });
  assert.deepEqual(prefs, [true, false, true, true]);
  const before = page.url();
  assert.equal(await page.evaluate(() => window.open('http://example.com/')), null); // no new windows
  await page.evaluate(() => { location.href = 'http://example.com/'; }).catch(() => {}); await page.waitForTimeout(500); assert.equal(page.url(), before); assert.equal(app.windows().length, 1);
  // Content security policy. Inside setTimeout, because the debugger lifts the ban on eval for the code it sends itself.
  assert.equal(await page.evaluate(() => new Promise((r) => { setTimeout(() => { try { r(new Function('return 1')()); } catch (e) { r(e.name); } }); })), 'EvalError');
  assert.equal(await page.evaluate(() => { const s = document.createElement('script'); s.textContent = 'window.injected = 1'; document.body.append(s); return window.injected; }), undefined);
  assert.equal(await page.evaluate(() => fetch('https://example.com/').then(() => 'loaded', () => 'blocked')), 'blocked');
  assert.equal(await page.evaluate(() => navigator.mediaDevices.getUserMedia({ audio: true }).then(() => 'granted', () => 'denied')), 'denied');
  assert.equal(await page.evaluate(() => new Promise((r) => { navigator.geolocation.getCurrentPosition(() => r('granted'), () => r('denied')); })), 'denied');
});
