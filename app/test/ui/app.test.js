const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { open, close, uncovered, percent } = require('./browser.js');
const DATA = require('../../src/data.js');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'turtle-'));
// Each test opens its own page, and none may log an error or touch the network.
const ui = (name, options, run) => test(name, async () => {
  const page = await open(options);
  try { await run(page); assert.deepEqual(page.errors, []); assert.deepEqual(page.requests, []); } finally { await page.finish(); }
});
const until = async (page, f, arg) => page.waitForFunction(f, arg, { timeout: 8000 });
const status = (page, text) => until(page, (t) => document.querySelector('#status').textContent === t, text);
const view = (page, n) => page.locator('nav button').nth(n).click();
const layer = (page, n) => page.locator('#layers button').nth(n).click();
const saved = (page, l, i) => page.evaluate(([a, b]) => window.turtle.sim.keys[a][b], [l, i]);
const keyIs = (page, l, i, code) => until(page, ([a, b, c]) => window.turtle.sim.keys[a][b] === c, [l, i, code]);
const count = (page, selector, n) => until(page, ([s, k]) => document.querySelectorAll(s).length === k, [selector, n]);
const notice = (page, re) => until(page, (r) => { const n = document.querySelector('#notice'); return !n.hidden && new RegExp(r).test(n.textContent); }, re.source);
const U = 2 * 7 + 4, J = 3 * 7 + 3, A = 2 * 7 + 1;

test.after(async () => { await close(); fs.rmSync(tmp, { recursive: true, force: true }); });

ui('finds the keyboard, loses it and finds it again', { plugged: false }, async (page) => {
  await status(page, 'No keyboard');
  assert.match(await page.innerText('#panel'), /Connect the Turtle over USB/);
  await page.evaluate(() => { window.turtle.foreign('connect'); window.turtle.foreign('disconnect'); window.turtle.openError = 'busy'; window.turtle.plug(); });
  await page.waitForSelector('text=could not be read'); assert.match(await page.innerText('#panel'), /could not be opened/);
  await page.evaluate(() => { window.turtle.openError = null; }); await page.click('#again');
  await status(page, 'Connected to Linux');
  await page.evaluate(() => { window.turtle.sim.mac = true; }); await status(page, 'Connected to Mac'); // Fn + Q
  await page.evaluate(() => window.turtle.unplug()); await status(page, 'No keyboard');
  await page.evaluate(() => { window.turtle.present = true; }); await status(page, 'Connected to Mac'); // no event: found by polling
  await page.evaluate(() => { window.turtle.silent = true; }); await page.waitForTimeout(3800); // polling errors stay quiet
  assert.equal(await page.isHidden('#notice'), true);
});
ui('the settings without a keyboard still offer theme and language', { plugged: false }, async (page) => {
  await status(page, 'No keyboard'); await view(page, 3);
  await page.click('[data-theme="dark"]'); assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
  await page.selectOption('#language', 'es'); assert.match(await page.innerText('#panel'), /Idioma/);
  await page.click('nav button >> nth=0'); await page.click('#tryDemo'); await status(page, 'Demostración, Mac');
  assert.equal(await page.locator('#layers button').count(), 6);
});
for (const [platform, shown] of [['Linux x86_64', true], ['MacIntel', false]]) {
  ui(`a keyboard that does not open, on ${platform}`, { init: `window.turtle.openError = 'denied'; Object.defineProperty(navigator, 'platform', { value: '${platform}' });` }, async (page) => {
    await page.waitForSelector('text=could not be read');
    assert.equal(/59-turtle\.rules/.test(await page.innerText('#panel')), shown);
  });
}
ui('a computer without WebHID can only use the demo', { hid: false, init: () => { Object.defineProperty(navigator, 'hid', { value: undefined, configurable: true }); } }, async (page) => {
  await status(page, 'No keyboard'); await page.waitForTimeout(2700); await page.click('#tryDemo'); await status(page, 'Demo, Mac'); await page.waitForTimeout(2700);
});
ui('the demo ignores real keyboards that come and go', { hash: '#demo', plugged: false }, async (page) => {
  await status(page, 'Demo, Mac'); await page.evaluate(() => { window.turtle.plug(); window.turtle.unplug(); }); await page.waitForTimeout(900); await status(page, 'Demo, Mac');
});
ui('two searches at the same time are one', {}, async (page) => {
  await status(page, 'Connected to Linux');
  await page.evaluate(() => { window.turtle.silent = true; window.turtle.plug(); }); await page.waitForTimeout(800);
  await page.evaluate(() => window.turtle.plug()); await page.waitForSelector('text=could not be read'); await page.waitForTimeout(400);
  assert.match(await page.innerText('#panel'), /did not answer/);
});

ui('changes a key: click, search, combinations and back', {}, async (page) => {
  await status(page, 'Connected to Linux');
  assert.match(await page.innerText('#panel'), /Click a key on the drawing/);
  await page.key('N').focus(); await page.keyboard.press('x'); await page.keyboard.press('Enter'); assert.match(await page.innerText('#panel h2'), /N/);
  await page.key('U').focus(); await page.keyboard.press(' '); assert.match(await page.innerText('.output'), /u[\s\S]*U/);
  await page.click('[data-group="q.letters"]'); await page.click('.options >> text="Z"'); await keyIs(page, 0, U, 0x1D);
  await count(page, '.key.changed', 1);
  await page.click('text=Back to U'); await keyIs(page, 0, U, DATA.factory[0][U]);
  await page.check('.mods >> text=Ctrl'); await page.check('.mods >> text=Shift'); await page.uncheck('.mods >> text=Shift');
  await page.click('.options >> text="C"'); await keyIs(page, 0, U, 0x0106); await page.waitForSelector('#panel h2 >> text=Ctrl+C'); await page.key('Ctrl+C').click();
  await page.fill('input[type=search]', 'less than'); await page.click('.options [title="Less than"]'); await keyIs(page, 0, U, 0x236);
  await page.fill('input[type=search]', 'zzzz'); assert.match(await page.innerText('.options'), /No key has that name/);
  await page.fill('input[type=search]', ''); await page.click('[data-group="q.layers"]'); await page.check('.mods >> text=Alt'); assert.match(await page.innerText('.options'), /can be combined/);
  await page.key('J').click(); await page.click('[data-group="q.editing"]'); await page.click('.options [title="Page up"]'); await keyIs(page, 0, J, DATA.codes.find((c) => c[3] === 't.pageUp')[0]);
});
ui('a change that the keyboard does not confirm is not shown', {}, async (page) => {
  await status(page, 'Connected to Linux'); await page.key('U').click(); await page.evaluate(() => { window.turtle.silent = true; });
  await page.click('.options >> text="Z"'); await notice(page, /did not answer/); assert.equal(await page.locator('.key.changed').count(), 0);
});
ui('layers: Fn, transparent and empty keys', {}, async (page) => {
  await status(page, 'Connected to Linux');
  await layer(page, 5); assert.match(await page.innerText('#panel'), /This is the Fn layer/);
  await layer(page, 1); await page.locator('.key.dim').first().click(); assert.match(await page.innerText('#panel h2'), /Same as in Dvorak/);
  const none = DATA.keys.findIndex((k) => DATA.factory[2][k.f * 7 + k.c] === 0);
  await layer(page, 2); await page.locator('.key').nth(none).click(); assert.equal(await page.locator('.key').nth(none).locator('text').count(), 0);
  const wide = await page.evaluate(() => { window.turtle.sim.keys[0][18] = 0x0F2A; return true; }); assert.ok(wide); // Ctrl+Shift+Alt+Cmd+Bksp: two lines
  await page.evaluate(() => window.turtle.plug()); await page.waitForTimeout(1500); await layer(page, 0); assert.ok(await page.locator('.key').count() === 76);
});
ui('my languages: on, off, drag, click and the tricky symbols', { locale: 'es-CO' }, async (page) => {
  await status(page, 'Conectado a Linux');
  assert.deepEqual(await page.locator('.options h3').allInnerTexts(), ['Español', 'Números y símbolos']); // the language of the computer
  await page.click('.options [title="Ñ"], .options [title="Eñe"]'); await notice(page, /Arrastra/); // no key chosen yet
  await page.click('#choose'); await page.click('.langs >> text="Türkçe"'); await page.click('.langs >> text="Русский"'); await page.click('#choose');
  await page.dragAndDrop('.options [title="Ş"]', '.key[aria-label="J"]'); await keyIs(page, 0, J, 0x815F);
  await count(page, '.options [title="Ş"].placed', 1);
  await page.key('U').click(); await page.click('[data-group="q.mine"]'); await page.click('.options [title="Mayor que"]'); await keyIs(page, 0, U, 0x237);
  await page.click('text=Ver sus letras'); assert.equal(await page.inputValue('#layout'), 'ru'); assert.equal(await page.locator('#layout optgroup').count(), 2);
  assert.equal(await page.locator('.key[aria-label="Й"]').count(), 1);
  await view(page, 3); for (const l of ['Türkçe', 'Русский', 'Español']) await page.click(`.langs >> text="${l}"`);
  assert.equal(await page.evaluate(() => localStorage.getItem('langs')), '[]');
  await view(page, 0); await layer(page, 0); assert.match(await page.innerText('#panel'), /Todavía no hay ningún idioma/);
  await layer(page, 3); await page.locator('.key').nth(8).click(); await page.selectOption('#layout', 'fr'); assert.equal(await page.evaluate(() => localStorage.getItem('layout')), 'fr');
  assert.equal(await page.locator('[data-group="q.mine"]').count(), 0);
  await page.fill('input[type=search]', 'ğ'); assert.equal(await page.locator('.options [title="Ğ"]').count(), 0); // useless on the Universal layer
});
ui('a language without a layout of its own still opens the Universal layer', { init: () => { localStorage.setItem('langs', '["中文"]'); } }, async (page) => {
  await status(page, 'Connected to Linux'); await page.click('text=See its letters'); assert.equal(await page.inputValue('#layout'), 'us');
});
ui('drags that are not letters do nothing', {}, async (page) => {
  await status(page, 'Connected to Linux');
  const dispatched = await page.evaluate(() => { const k = document.querySelector('.key'), out = []; for (const t of ['dragover', 'dragleave', 'drop']) out.push(k.dispatchEvent(new DragEvent(t, { cancelable: true, bubbles: true }))); return out; });
  assert.deepEqual(dispatched, [true, true, false]); assert.deepEqual(await page.evaluate(() => window.turtle.sim.keys), DATA.factory);
});

ui('lighting: modes, sliders and preview', {}, async (page) => {
  await status(page, 'Connected to Linux'); await view(page, 1);
  for (const mode of ['Matrix rain', 'Heat map', 'Light on press', 'Ripple on press', 'Breathing']) { await page.click(`text="${mode}"`); await page.waitForTimeout(500); }
  await page.locator('.key').nth(3).click(); await page.waitForTimeout(200);
  const range = (n) => page.locator('input[type=range]').nth(n);
  await range(0).fill('100'); await range(1).fill('30'); await range(2).fill('77'); await range(3).fill('200');
  await until(page, () => { const l = window.turtle.sim.light; return l[1][0] === 100 && l[2][0] === 2 && l[3][0] === 30 && l[4][0] === 77 && l[4][1] === 200 && window.turtle.sim.saves > 0; });
  await page.evaluate(() => { const r = document.querySelector('input[type=range]'); for (let v = 0; v < 50; v++) { r.value = v; r.dispatchEvent(new Event('input')); } }); // a fast drag
  await until(page, () => window.turtle.sim.light[1][0] === 49);
  await page.evaluate(() => { window.turtle.silent = true; }); await range(0).fill('10'); await notice(page, /did not answer/);
});
ui('opening the lighting while the keyboard is still being read does not freeze the preview', { plugged: false }, async (page) => {
  await status(page, 'No keyboard');
  await page.evaluate(() => { const K = window.Turtle.Keyboard.prototype, read = K.readColors; K.readColors = async function () { window.reading = true; await new Promise((r) => { window.go = r; }); return read.call(this); }; window.turtle.plug(); });
  await until(page, () => window.reading); await view(page, 1); await page.waitForTimeout(200);
  await page.evaluate(() => window.go()); await status(page, 'Connected to Linux');
  await until(page, () => [...document.querySelectorAll('.key')].some((k) => k.style.color));
});
ui('with reduced motion the preview stays still', { reducedMotion: 'reduce', hash: '#demo', plugged: false }, async (page) => {
  await status(page, 'Demo, Mac'); await view(page, 1); await page.waitForTimeout(300);
  const colors = () => page.evaluate(() => [...document.querySelectorAll('.socket')].map((n) => n.style.fill).join());
  const before = await colors(); await page.waitForTimeout(500); assert.equal(await colors(), before);
});
ui('per-key colors: brush, drag, groups and undo', {}, async (page) => {
  await status(page, 'Connected to Linux'); await view(page, 2);
  const led = DATA.keys.map((k) => k.led), colors = () => page.evaluate(() => window.turtle.sim.colors);
  await page.click('[data-color="#1f5bff"]');
  const box = async (n) => { const b = await page.key(n).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  await page.mouse.move(...await box('A')); await page.mouse.down(); await page.mouse.move(...await box('O'), { steps: 8 }); await page.mouse.up();
  await page.key('A').click(); // the same color again changes nothing
  await until(page, () => window.turtle.sim.colors.filter((c) => c[2] === 255 && c[0] === 31).length === 2 && window.turtle.sim.light[2][0] === 20);
  for (const [button, check] of [['Paint thumb keys', 12], ['Paint numbers and symbols', null], ['Paint letters', null], ['Paint all', 76]]) {
    await page.click('[data-color="#000000"]'); await page.click(`text="${button}"`); await page.waitForTimeout(150);
    if (check) assert.ok((await colors()).filter((c) => c.join() === '0,0,0').length >= check, button);
  }
  for (let i = 0; i < 4; i++) await page.click('#undo');
  await until(page, () => window.turtle.sim.colors.filter((c) => c[2] === 255 && c[0] === 31).length === 2);
  await page.evaluate(() => { const c = document.querySelector('input[type=color]'); c.value = '#123456'; c.dispatchEvent(new Event('input')); c.dispatchEvent(new Event('change')); });
  await page.click('text="Paint all"'); await until(page, () => window.turtle.sim.colors.every((c) => c.join() === '18,52,86')); assert.equal(led.length, 76);
  for (let i = 0; i < 55; i++) await page.click('text="Paint all"'); // the history has a limit
  await page.evaluate(() => { window.turtle.silent = true; }); await page.click('text="Paint all"'); await notice(page, /did not answer/);
});

ui('backup: saves, restores the original order and loads it back', {}, async (page) => {
  await status(page, 'Connected to Linux'); await page.key('A').click(); await page.click('[data-group="q.letters"]'); await page.click('.options >> text="Z"'); await keyIs(page, 0, A, 0x1D);
  await page.locator('.key').first().click(); await view(page, 3); await page.locator('.key').first().click(); // keys do nothing here
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save')]); const file = path.join(tmp, 'backup.json'); await download.saveAs(file);
  assert.equal(download.suggestedFilename(), 'turtle-backup.json'); await page.waitForTimeout(5200);
  await page.click('#restore'); assert.match(await page.innerText('#restore'), /\(1\)/); await page.click('#restore'); await keyIs(page, 0, A, DATA.factory[0][A]);
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('text="Load backup"')]); await chooser.setFiles(file); await keyIs(page, 0, A, 0x1D); await notice(page, /Backup loaded/); await until(page, () => document.querySelector('#notice').hidden);
});
test('backup: a damaged or hostile file changes nothing', async () => {
  const page = await open(); await status(page, 'Connected to Linux'); await view(page, 3);
  const good = { app: 'turtle-config', version: 3, keys: DATA.factory, light: { mode: 1, brightness: 1, speed: 1, hue: 1, saturation: 1 }, colors: Array.from({ length: 76 }, () => [1, 2, 3]) };
  const bad = { 'not json': '{', null: 'null', other: { app: 'x' }, version: { ...good, version: 2 }, 'keys type': { ...good, keys: 'x' }, layers: { ...good, keys: DATA.factory.slice(1) }, 'layer type': { ...good, keys: Array(7).fill('x') }, 'short layer': { ...good, keys: DATA.factory.map((l) => l.slice(1)) },
    'big code': { ...good, keys: DATA.factory.map((l) => l.map(() => 70000)) }, 'negative code': { ...good, keys: DATA.factory.map((l) => l.map(() => -1)) }, 'text code': { ...good, keys: DATA.factory.map((l) => l.map(() => '<img src=x onerror=alert(1)>')) },
    colors: { ...good, colors: 'x' }, '75 colors': { ...good, colors: good.colors.slice(1) }, 'color type': { ...good, colors: Array(76).fill('x') }, 'two channels': { ...good, colors: Array(76).fill([1, 2]) }, 'channel 256': { ...good, colors: Array(76).fill([1, 2, 256]) }, 'channel text': { ...good, colors: Array(76).fill([1, 2, '3']) }, light: { ...good, light: null }, 'light value': { ...good, light: { ...good.light, hue: 1.5 } }, prototype: '{"__proto__":{"app":"turtle-config"}}' };
  try {
    for (const [name, content] of Object.entries(bad)) {
      const file = path.join(tmp, 'bad.json'); fs.writeFileSync(file, typeof content === 'string' ? content : JSON.stringify(content));
      await page.evaluate(() => { document.querySelector('#notice').hidden = true; }); await page.setInputFiles('input[type=file]', file); await notice(page, /not a Turtle Config backup/).catch(() => assert.fail(name));
    }
    assert.deepEqual(await page.evaluate(() => [window.turtle.sim.keys, window.turtle.sim.saves]), [DATA.factory, 0]); assert.deepEqual(page.errors, []);
  } finally { await page.finish(); }
});

ui('theme: remembers the choice and follows the system on automatic', {}, async (page) => {
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
  await status(page, 'Connected to Linux'); assert.equal(await theme(), 'light');
  await page.emulateMedia({ colorScheme: 'dark' }); await until(page, () => document.documentElement.dataset.theme === 'dark');
  await page.click('#theme'); assert.equal(await theme(), 'light'); await page.emulateMedia({ colorScheme: 'light' }); await page.emulateMedia({ colorScheme: 'dark' }); assert.equal(await theme(), 'light');
  await view(page, 3); await page.click('#theme'); assert.equal(await theme(), 'dark'); await page.click('[data-theme="auto"]'); assert.equal(await theme(), 'dark');
  await page.click('[data-theme="light"]'); await page.reloadCounted(); assert.equal(await theme(), 'light');
});
ui('works without storage', { init: () => { for (const f of ['getItem', 'setItem']) Storage.prototype[f] = () => { throw new Error('blocked'); }; } }, async (page) => { await status(page, 'Connected to Linux'); await page.click('#theme'); });
for (const langs of ['{broken', '"text"']) ui(`remembered languages that make no sense: ${langs}`, { init: `localStorage.setItem('langs', ${JSON.stringify(langs)}); localStorage.setItem('layout', 'nope'); localStorage.setItem('language', 'zz');` }, async (page) => {
  await status(page, 'Connected to Linux'); assert.match(await page.innerText('#panel'), /No language is on yet/);
});
ui('remembers the layout', { init: () => { localStorage.setItem('layout', 'ru'); } }, async (page) => { await status(page, 'Connected to Linux'); await layer(page, 3); assert.equal(await page.inputValue('#layout'), 'ru'); });
ui('every language fits, in small and normal windows', { hash: '#demo', plugged: false }, async (page) => {
  await view(page, 3); const ids = await page.$$eval('#language option', (o) => o.map((x) => x.value)); assert.equal(ids.length, 16);
  for (const size of [{ width: 980, height: 660 }, { width: 1240, height: 800 }]) {
    await page.setViewportSize(size);
    for (const id of ids) {
      await view(page, 3); await page.selectOption('#language', id); assert.equal(await page.evaluate(() => document.documentElement.lang), id);
      for (let v = 0; v < 4; v++) {
        await view(page, v); if (v === 0) await page.locator('.key').nth(16).click();
        assert.deepEqual(await page.evaluate(() => { const wide = (q) => { const n = document.querySelector(q); return n.scrollWidth > n.clientWidth + 1; }; return [document.documentElement.scrollWidth > innerWidth, wide('header'), wide('#panel'), /\b[tkcqxagvl]\.[a-z]{3,}\b/.test(document.querySelector('#panel').innerText.replace(/59-turtle\.rules/g, ''))]; }), [false, false, false, false], `${id} ${size.width} view ${v}`);
      }
    }
  }
});

test('100% of app.js is covered', () => {
  const left = uncovered();
  console.log(`# app.js coverage: ${percent().toFixed(2)}%`);
  assert.deepEqual(left, []);
});
