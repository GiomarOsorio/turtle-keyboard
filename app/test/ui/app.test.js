const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { open, close, web, uncovered, percent } = require('./browser.js');
const DATA = require('../../src/data.js');
const { programOf } = require('../../build/firmware.js');
const { fakeProgram } = require('../fake-board.js');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'turtle-'));
// Each test opens its own page, and none may log an error or touch the network.
const ui = (name, options, run) => test(name, async () => {
  const page = await open(options);
  try { await run(page); assert.deepEqual(page.errors, []); assert.deepEqual(page.requests, []); } finally { await page.finish(); }
});
const until = async (page, f, arg) => page.waitForFunction(f, arg, { timeout: 8000 });
const status = (page, text) => until(page, (t) => document.querySelector('#status').textContent === t, text);
const view = (page, n) => page.click(`nav [data-view=${['keys', 'light', 'colors', 'settings', 'macros'][n]}]`);
const layer = (page, n) => page.locator('#layers [role=radio]').nth(n).click();
const saved = (page, l, i) => page.evaluate(([a, b]) => window.turtle.sim.keys[a][b], [l, i]);
const keyIs = (page, l, i, code) => until(page, ([a, b, c]) => window.turtle.sim.keys[a][b] === c, [l, i, code]);
const count = (page, selector, n) => until(page, ([s, k]) => document.querySelectorAll(s).length === k, [selector, n]);
const notice = (page, re) => until(page, (r) => { const n = document.querySelector('#notice'); return !n.hidden && new RegExp(r).test(n.textContent); }, re.source);
const FACTORY = Object.entries(DATA.factory).map(([place, keys]) => ({ place: +place, name: '', keys }));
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
ui('the title is only a link on the web', {}, async (page) => { assert.equal(await page.getAttribute('#home', 'href'), null); });
ui('the settings without a keyboard still offer theme and language', { plugged: false }, async (page) => {
  await status(page, 'No keyboard'); await view(page, 3);
  await page.click('[data-theme="dark"]'); assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), 'dark');
  await page.selectOption('#language', 'es'); assert.match(await page.innerText('#panel'), /Idioma/);
  await page.click('nav button >> nth=0'); await page.click('#tryDemo'); await status(page, 'Demostración, Mac');
  assert.equal(await page.locator('#layers [role=radio]').count(), 6);
});
for (const [platform, shown] of [['Linux x86_64', true], ['MacIntel', false], ['Win32', false]]) {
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
const names = (page) => page.locator('#layers [role=radio]').allInnerTexts();
const press = (page, text) => page.locator('dialog button', { hasText: new RegExp(`^${text}$`) }).click();
ui('layers: add, name, open, rename and delete', {}, async (page) => {
  await status(page, 'Connected to Linux');
  assert.deepEqual(await names(page), ['Dvorak', 'QWERTY', 'Maple', 'Universal', 'Num', 'Fn']); assert.match(await page.innerText('#layers'), /6 of 32 layers[\s\S]*1\.1 of 5\.9 kB/);
  assert.equal(await page.locator('.delete').count(), 4); // Dvorak and Fn always stay
  await page.click('#addLayer'); await press(page, 'Cancel'); await page.dblclick('#addLayer'); await count(page, 'dialog', 1); await page.keyboard.press('Escape'); await count(page, 'dialog', 0);
  await page.click('#addLayer'); await press(page, 'Create'); assert.equal(await page.locator('dialog').count(), 1); // it needs a name
  await page.keyboard.type('   '); await page.keyboard.press('Enter'); assert.equal(await page.locator('dialog').count(), 1);
  await page.fill('#layerName', 'A name that is far too long'); assert.equal(await page.inputValue('#layerName'), 'A name that is far t');
  await page.fill('#layerName', '<b>Games</b>'); await page.keyboard.press('Enter'); await notice(page, /Layer added/);
  assert.deepEqual(await names(page), ['Dvorak', 'QWERTY', 'Maple', 'Universal', '<b>Games</b>', 'Num', 'Fn']); assert.match(await page.innerText('.unused'), /No key opens this layer/);
  assert.equal(await page.locator('.key.changed').count(), 0); assert.match(await page.innerText('#layers'), /7 of 32 layers/);
  await page.click('.rename'); await press(page, 'Cancel'); await page.click('.rename'); await page.fill('#layerName', 'Games'); await press(page, 'Rename'); await until(page, () => /Games/.test(document.querySelector('.item.current').textContent) && !/</.test(document.querySelector('.item.current').textContent));
  await page.locator('.key').first().click(); await page.click('[data-group="q.letters"]'); await page.click('.options >> text="Z"'); await count(page, '.key.changed', 1);
  await layer(page, 0); await page.key('U').click(); await page.click('[data-group="q.layers"]'); await page.click('.options [title="Turn the Games layer on or off"]'); await keyIs(page, 0, U, 0x5264);
  await layer(page, 4); assert.equal(await page.locator('.unused').count(), 0);
  await page.click('.current .delete'); assert.match(await page.innerText('dialog'), /Delete the Games layer\?[\s\S]*cannot be undone[\s\S]*stop working: 1/);
  await page.keyboard.press('Enter'); await count(page, 'dialog', 0); assert.equal((await names(page)).length, 7); // Enter alone never deletes
  await page.click('.current .delete'); await press(page, 'Delete'); await notice(page, /Games layer deleted/);
  assert.equal((await names(page)).length, 6); assert.equal(await page.innerText('.item.current'), 'Dvorak'); await keyIs(page, 0, U, 0);
  await page.click('#addLayer'); await page.fill('#layerName', 'Empty'); await press(page, 'Create'); await count(page, '.item', 7); await page.click('.current .delete'); assert.doesNotMatch(await page.innerText('dialog'), /stop working/); await press(page, 'Delete'); await count(page, '.item', 6);
});
ui('layers: the ones of the keyboard come back', {}, async (page) => {
  await status(page, 'Connected to Linux');
  await page.click('[aria-label="Delete the QWERTY layer"]'); assert.match(await page.innerText('dialog'), /bring it back later/); await press(page, 'Delete'); await count(page, '.item', 5);
  await page.click('[aria-label="Delete the Universal layer"]'); await press(page, 'Delete'); await count(page, '.item', 4);
  await layer(page, 3); assert.equal(await page.locator('.key.dim[aria-label="The QWERTY layer does not exist"]').count(), 1);
  await page.click('#addLayer'); await press(page, 'QWERTY'); await count(page, '.item', 5); assert.equal(await page.locator('.item.current [role=radio]').innerText(), 'QWERTY');
  await page.click('#choose'); await page.click('.langs >> text="Русский"'); await page.click('text=See its letters'); await count(page, '.item', 6); assert.equal(await page.inputValue('#layout'), 'ru');
  await page.click('[aria-label="Delete the Num layer"]'); await press(page, 'Delete'); await count(page, '.item', 5);
  await view(page, 3); await page.click('#restore'); assert.match(await page.innerText('#restore'), /\(1\)/); await page.click('#restore'); await notice(page, /original order/);
  assert.deepEqual(await page.evaluate(() => window.turtle.sim.keys), DATA.factory);
});
ui('layers: no space left', {}, async (page) => {
  await status(page, 'Connected to Linux'); const fill = () => page.evaluate(async () => { const kb = new window.Turtle.Keyboard({ send: (b) => window.turtle.sim.send(b) }), old = window.turtle.sim.onReceive; window.turtle.sim.onReceive = (d) => kb.link.onReceive(d); try { for (;;) await kb.addLayer(255, 'x'); } catch (x) { window.reason = x.reason; } window.turtle.sim.onReceive = old; });
  await page.evaluate(() => { window.turtle.silent = true; }); await page.click('#addLayer'); await notice(page, /did not answer/); await page.evaluate(() => { window.turtle.silent = false; });
  await fill(); assert.equal(await page.evaluate(() => window.reason), 1);
  if (await page.isEnabled('#addLayer')) await page.click('#addLayer').catch(() => {}); // before the app looks again
  await count(page, '.item', 32); assert.equal(await page.isDisabled('#addLayer'), true); assert.match(await page.getAttribute('#addLayer', 'title'), /no space for more layers/); assert.match(await page.innerText('#layers'), /5\.9 of 5\.9 kB/);
  await page.evaluate(() => document.querySelector('#addLayer').disabled = false); await page.click('#addLayer'); await notice(page, /no space for more layers/);
  // Only a layer of the keyboard would fit.
  await page.click('[aria-label="Delete the Maple layer"]'); await press(page, 'Delete'); await count(page, '.item', 31);
  await page.click('#addLayer'); assert.equal(await page.locator('#layerName').count(), 0); await press(page, 'Maple'); await count(page, '.item', 32);
});
ui('layers: changes made by another program', {}, async (page) => {
  await status(page, 'Connected to Linux'); await layer(page, 1); await page.locator('.key').first().click();
  await page.evaluate(() => { window.turtle.sim.remove(1); }); await page.click('[data-group="q.letters"]'); await page.click('.options >> text="Z"'); await notice(page, /Not enough space/);
  await count(page, '.item', 5); assert.equal(await page.innerText('.item.current'), 'Dvorak');
  await page.evaluate(() => { window.turtle.sim.remove(2); }); await count(page, '.item', 4); // seen without touching anything
  // The keyboard refuses and then stops answering.
  await page.key('U').click(); await page.evaluate(() => { const s = window.turtle.sim, send = s.send.bind(s); s.send = async (p) => { if (p[0] !== 5) return; delete s.keys[0]; await send(p); }; }); await page.click('[data-group="q.letters"]'); await page.click('.options >> text="Z"'); await notice(page, /Not enough space/); await page.waitForTimeout(2800);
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
ui('on Windows it says so, and warns that the letters of the keyboard do not work yet', { init: () => { localStorage.setItem('langs', '["Español"]'); Object.defineProperty(navigator, 'platform', { value: 'Win32' }); } }, async (page) => {
  await status(page, 'Connected to Windows'); assert.match(await page.innerText('#panel'), /On Windows these letters do not work yet/); assert.doesNotMatch(await page.innerText('#panel'), /On Mac/);
  await page.evaluate(() => { window.turtle.sim.mac = true; }); await status(page, 'Connected to Mac'); // Fn + Q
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

const withMacros = (...all) => Array.from({ length: 32 }, (_, i) => all[i] || null);
ui('backup: saves, restores the original order and loads it back', {}, async (page) => {
  await status(page, 'Connected to Linux'); await page.key('A').click(); await page.click('[data-group="q.letters"]'); await page.click('.options >> text="Z"'); await keyIs(page, 0, A, 0x1D);
  await page.locator('.key').first().click(); await view(page, 3); await page.locator('.key').first().click(); // keys do nothing here
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save')]); const file = path.join(tmp, 'backup.json'); await download.saveAs(file);
  assert.equal(download.suggestedFilename(), 'turtle-backup.json'); await page.waitForTimeout(5200);
  await page.click('#restore'); assert.match(await page.innerText('#restore'), /\(1\)/); await page.click('#restore'); await keyIs(page, 0, A, DATA.factory[0][A]);
  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.click('text="Load backup"')]); await chooser.setFiles(file); await keyIs(page, 0, A, 0x1D); await notice(page, /Backup loaded/); await until(page, () => document.querySelector('#notice').hidden);
});
ui('backup: brings back the layers, their names and nothing else', {}, async (page) => {
  await status(page, 'Connected to Linux'); const load = async (file) => { const [c] = await Promise.all([page.waitForEvent('filechooser'), page.click('text="Load backup"')]); await c.setFiles(file); await notice(page, /Backup loaded/); await until(page, () => document.querySelector('#notice').hidden); };
  const mine = (place, name, code) => ({ place, name, keys: Array(84).fill(code) }), base = { app: 'turtle-config', version: 4, light: { mode: 1, brightness: 1, speed: 1, hue: 1, saturation: 1 }, colors: Array.from({ length: 76 }, () => [1, 2, 3]) };
  const first = path.join(tmp, 'first.json'), second = path.join(tmp, 'second.json'), pick = (...p) => FACTORY.filter((l) => p.includes(l.place));
  fs.writeFileSync(first, JSON.stringify({ ...base, layers: [...pick(0, 2, 31), mine(4, 'One', 4), mine(9, 'Two', 5)] })); fs.writeFileSync(second, JSON.stringify({ ...base, layers: [...pick(0, 1, 31), mine(4, 'Uno', 6), mine(9, 'Two', 5)] }));
  await view(page, 3); await load(first); await view(page, 0); assert.deepEqual(await names(page), ['Dvorak', 'Maple', 'One', 'Two', 'Fn']);
  await view(page, 3); await load(second); await view(page, 0); assert.deepEqual(await names(page), ['Dvorak', 'QWERTY', 'Uno', 'Two', 'Fn']);
  const held = DATA.keys.map((k) => k.f * 7 + k.c); assert.ok(await page.evaluate((h) => h.every((i) => window.turtle.sim.keys[4][i] === 6 && window.turtle.sim.keys[9][i] === 5), held));
  await view(page, 3); await page.click('#restore'); await page.click('#restore'); await notice(page, /original order/); await view(page, 0); assert.deepEqual(await names(page), ['Dvorak', 'QWERTY', 'Maple', 'Universal', 'Uno', 'Two', 'Num', 'Fn']); // yours stay
});
ui('backup: one that does not fit changes nothing', {}, async (page) => {
  await status(page, 'Connected to Linux'); await view(page, 3); const file = path.join(tmp, 'big.json');
  await page.evaluate(() => { const s = window.turtle.sim, get = s.onReceive, send = s.send.bind(s); s.send = async (p) => { const old = s.onReceive; s.onReceive = (d) => { if (d[0] === 8 && d[1] === 0 && d[2] === 2) { d[12] = 1200 >> 8; d[13] = 1200 & 255; } old(d); }; await send(p); }; void get; }); // a keyboard with less memory
  fs.writeFileSync(file, JSON.stringify({ app: 'turtle-config', version: 5, macros: withMacros({ name: 'M', steps: [{ text: 'a' }] }), light: { mode: 1, brightness: 1, speed: 1, hue: 1, saturation: 1 }, colors: Array.from({ length: 76 }, () => [1, 2, 3]), layers: [...FACTORY, { place: 4, name: 'x', keys: Array(84).fill(4) }] }));
  const [c] = await Promise.all([page.waitForEvent('filechooser'), page.click('text="Load backup"')]); await c.setFiles(file); await notice(page, /Not enough space/);
  assert.deepEqual(await page.evaluate(() => [window.turtle.sim.keys, window.turtle.sim.saves]), [DATA.factory, 0]); assert.deepEqual(await macros(page), []);
});
ui('backup: carries the macros, and one from before them leaves yours alone', {}, async (page) => {
  await status(page, 'Connected to Linux'); const all = [{ name: 'Año', steps: [{ text: 'ñandú' }, { key: 0x0106 }, { wait: 500 }] }];
  await view(page, 4); await page.click('#addMacro'); await page.fill('#macroName', 'Other'); await page.fill('.steps textarea', 'x'); await macrosAre(page, [{ name: 'Other', steps: [{ text: 'x' }] }]);
  await view(page, 3); const file = path.join(tmp, 'macros.json'), base = { app: 'turtle-config', light: { mode: 1, brightness: 1, speed: 1, hue: 1, saturation: 1 }, colors: Array.from({ length: 76 }, () => [1, 2, 3]), layers: FACTORY };
  const load = async (content, says) => { fs.writeFileSync(file, JSON.stringify({ ...base, ...content })); await page.evaluate(() => { document.querySelector('#notice').hidden = true; }); await page.setInputFiles('input[type=file]', file); await notice(page, says); };
  await load({ version: 4 }, /Backup loaded/); await macrosAre(page, [{ name: 'Other', steps: [{ text: 'x' }] }]);
  await load({ version: 5, macros: withMacros({ name: 'M', steps: [{ text: 'x'.repeat(2100) }] }) }, /do not fit/); await macrosAre(page, [{ name: 'Other', steps: [{ text: 'x' }] }]);
  await load({ version: 5, macros: withMacros(...all) }, /Backup loaded/); await macrosAre(page, all);
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#save')]); await download.saveAs(file); assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')).macros, withMacros(...all));
});
test('backup: a damaged or hostile file changes nothing', async () => {
  const page = await open(); await status(page, 'Connected to Linux'); await view(page, 3);
  const good = { app: 'turtle-config', version: 4, layers: FACTORY, light: { mode: 1, brightness: 1, speed: 1, hue: 1, saturation: 1 }, colors: Array.from({ length: 76 }, () => [1, 2, 3]) };
  const each = (f) => ({ ...good, layers: FACTORY.map(f) }), codes = (f) => each((l) => ({ ...l, keys: f(l.keys) }));
  const macro = (m) => ({ ...good, version: 5, macros: withMacros(m) }), step = (s) => macro({ name: 'M', steps: [s] });
  const bad = { 'no macros': { ...good, version: 5 }, '31 macros': { ...good, version: 5, macros: withMacros().slice(1) }, 'macro type': macro('x'), 'macro name': macro({ name: 5, steps: [] }), 'macro steps': macro({ name: 'M', steps: 'x' }), 'empty step': step(null), 'unknown step': step({}), 'step that cannot be typed': step({ text: '😀' }),
    'step key text': step({ key: 'A' }), 'step key too big': step({ key: 0x1FFFFF + 1 }), 'negative wait': step({ wait: -1 }), 'endless wait': step({ wait: 60001 }), 'wait text': step({ wait: '5' }), 'not json': '{', null: 'null', other: { app: 'x' }, version: { ...good, version: 3 }, 'layers type': { ...good, layers: 'x' }, 'no Dvorak': { ...good, layers: FACTORY.slice(1) }, 'no Fn': { ...good, layers: FACTORY.slice(0, -1) }, 'layer type': { ...good, layers: Array(7).fill('x') }, 'empty layer': { ...good, layers: [null] },
    'same place twice': { ...good, layers: [...FACTORY, FACTORY[1]] }, 'place 32': { ...good, layers: [...FACTORY, { ...FACTORY[0], place: 32 }] }, 'place -1': { ...good, layers: [...FACTORY, { ...FACTORY[0], place: -1 }] }, 'place text': each((l) => ({ ...l, place: String(l.place) })), 'name type': each((l) => ({ ...l, name: 5 })),
    'keys type': codes(() => 'x'), 'short layer': codes((k) => k.slice(1)), 'big code': codes((k) => k.map(() => 70000)), 'negative code': codes((k) => k.map(() => -1)), 'text code': codes((k) => k.map(() => '<img src=x onerror=alert(1)>')),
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

// ---- Macros
const macros = (page) => page.evaluate(() => window.Turtle.decodeMacros(window.turtle.sim.macros, 32).filter(Boolean));
const macrosAre = (page, expected) => until(page, (x) => window.turtle.sim.macros.at(-1) === 0 && JSON.stringify(window.Turtle.decodeMacros(window.turtle.sim.macros, 32).filter(Boolean)) === x, JSON.stringify(expected));
ui('macros: create, write, put on a key and delete', {}, async (page) => {
  await status(page, 'Connected to Linux'); await page.key('U').click(); await page.click('[data-group=macros]'); assert.match(await page.innerText('.options'), /There are no macros yet/);
  await view(page, 4); assert.match(await page.innerText('#panel'), /types a text or presses several keys/); await page.locator('.key').first().click();
  await page.click('#addMacro'); await page.keyboard.type('Sign off that is far too long'); assert.equal(await page.inputValue('#macroName'), 'Sign off that is far'); await page.fill('#macroName', 'Sign off');
  assert.match(await page.innerText('.unused'), /No key plays this macro/);
  await page.fill('.steps textarea', 'Año nuevo,\nÑandú'); assert.equal(await page.getAttribute('.steps textarea', 'rows'), '2');
  await macrosAre(page, [{ name: 'Sign off', steps: [{ text: 'Año nuevo,\nÑandú' }] }]);
  await page.click('#addKey'); await page.fill('dialog input[type=search]', 'zzzz'); await page.waitForSelector('dialog >> text=No key has that name'); await page.fill('dialog input[type=search]', '');
  await page.check('dialog >> text=Ctrl'); await page.click('dialog .options >> text="C"'); await count(page, '.steps li', 2);
  await page.click('#addKey'); await press(page, 'Cancel'); await page.click('.steps .options button'); await press(page, 'Cancel');
  await page.click('.steps .options button'); await page.click('dialog [title="Copy"]');
  await page.click('#addWait'); await page.fill('.steps input', '1.24'); await page.keyboard.press('Enter'); assert.equal(await page.inputValue('.steps input'), '1.2');
  await page.locator('.steps .up').last().click(); await macrosAre(page, [{ name: 'Sign off', steps: [{ text: 'Año nuevo,\nÑandú' }, { wait: 1200 }, { key: 0x7E00 }] }]);
  await page.fill('.steps input', ''); await page.keyboard.press('Enter'); assert.equal(await page.inputValue('.steps input'), '0.1');
  await page.locator('.steps .remove').nth(1).click(); await count(page, '.steps li', 2); await page.click('#addText'); await page.keyboard.type('!');
  await macrosAre(page, [{ name: 'Sign off', steps: [{ text: 'Año nuevo,\nÑandú' }, { key: 0x7E00 }, { text: '!' }] }]);
  await page.click('#addMacro'); await page.fill('#macroName', ''); await count(page, '#macros .item', 2); assert.equal(await page.innerText('#macros .current'), 'Macro 2');
  await view(page, 0); await page.key('U').click(); await page.click('[data-group=macros]'); await page.click('.options >> text="Sign off"'); await keyIs(page, 0, U, 0x7700);
  await count(page, '.key[aria-label="Plays the macro Sign off"]', 1);
  await view(page, 4); await page.locator('#macros [role=radio]').first().click(); assert.equal(await page.locator('.unused').count(), 0);
  await page.locator('#macros .delete').first().click(); assert.match(await page.innerText('dialog'), /Delete the macro Sign off\?[\s\S]*stop working: 1/); await press(page, 'Cancel');
  await page.locator('#macros .delete').first().click(); await press(page, 'Delete'); await keyIs(page, 0, U, 0); await macrosAre(page, [{ name: '', steps: [] }]);
  await page.click('#macros .delete'); assert.doesNotMatch(await page.innerText('dialog'), /stop working/); await press(page, 'Delete'); await macrosAre(page, []); assert.match(await page.innerText('#panel'), /types a text/);
});
ui('macros: what cannot be typed or does not fit is not saved', {}, async (page) => {
  await status(page, 'Connected to Linux'); await view(page, 4); await page.click('#addMacro'); await page.fill('.steps textarea', 'ok'); await macrosAre(page, [{ name: 'Macro 1', steps: [{ text: 'ok' }] }]);
  await page.fill('.steps textarea', 'ok 😀'); assert.match(await page.innerText('.warning'), /cannot type: 😀/); await page.waitForTimeout(900); assert.equal((await macros(page))[0].steps[0].text, 'ok');
  await page.click('#addWait'); await notice(page, /cannot type/); await page.locator('.steps .remove').last().click();
  await page.fill('.steps textarea', 'x'.repeat(2100)); await notice(page, /do not fit/); assert.equal((await macros(page))[0].steps[0].text, 'ok');
  await page.fill('.steps textarea', 'fine'); await macrosAre(page, [{ name: 'Macro 1', steps: [{ text: 'fine' }] }]);
  await page.evaluate(() => { window.turtle.sim.keys[0][18] = 0x7700; window.turtle.plug(); }); await page.waitForTimeout(1200); await status(page, 'Connected to Linux');
  await page.evaluate(() => { window.turtle.silent = true; }); await page.click('#macros .delete'); await press(page, 'Delete'); await notice(page, /did not answer/); assert.equal((await macros(page)).length, 1); // the key could not be changed
});
ui('macros: 32 at most, and a save that was interrupted', { init: () => { window.addEventListener('DOMContentLoaded', () => { const t = window.turtle; t.sim = new window.Turtle.DemoLink(); t.sim.mac = false; const all = Array.from({ length: 32 }, (_, i) => (i === 3 ? null : { name: `M${i}`, steps: [{ text: 'a' }] })); t.sim.macros.set(window.Turtle.encodeMacros(all)); t.sim.macros[2026] = 1; }); } }, async (page) => {
  await notice(page, /Saving was interrupted/); await until(page, () => window.turtle.sim.macros[2026] === 0);
  await view(page, 4); await count(page, '#macros .item', 31); await page.click('#addMacro'); await count(page, '#macros .item', 32); assert.equal(await page.isDisabled('#addMacro'), true); assert.equal(await page.inputValue('#macroName'), 'Macro 4');
});
ui('macros: on Windows they warn about the letters, and a name is written with an input method', { init: () => { Object.defineProperty(navigator, 'platform', { value: 'Win32' }); } }, async (page) => {
  await status(page, 'Connected to Windows'); await view(page, 4); assert.match(await page.innerText('#panel'), /On Windows, macros cannot type/); await page.click('#addMacro');
  await page.evaluate(() => { const b = document.querySelector('#macroName'); b.value = 'にほん'; b.dispatchEvent(new InputEvent('input', { isComposing: true })); }); assert.equal(await page.innerText('#macros .current'), 'Macro 1');
  await page.evaluate(() => document.querySelector('#macroName').dispatchEvent(new InputEvent('input'))); assert.equal(await page.innerText('#macros .current'), 'にほん');
});

// ---- The web version ----
const atPage = async (page, where = '/') => { await page.goto(new URL(where, page.url()).href); await page.waitForSelector('#board.ready', { timeout: 30000 }); await page.waitForTimeout(100); await draw(page); };
// Draws the live keyboard once and stops it: without a graphics card, as in CI, drawing all the time leaves no room for the clicks.
const draw = (page) => page.evaluate(() => new Promise((done) => { let drawn = false; window.turtle.each(() => { if (drawn) return; drawn = true; window.turtle.run(false); done(); }); window.turtle.run(false); window.turtle.run(true); }));
// Goes to a section of the page and waits for the live keyboard to look from there.
const section = async (page, id) => { await page.evaluate((i) => { const s = document.getElementById(i); scrollTo(0, s.offsetTop + innerHeight * 0.3); }, id); await page.waitForSelector(`nav a[href="#${id}"][aria-current]`, { state: 'attached' }); await draw(page); };
const calm = { onWeb: true, reducedMotion: 'reduce' };
ui('web: the page of the keyboard speaks both languages, fits everywhere and leads to the app', calm, async (page) => {
  await status(page, 'Connected to Linux'); await atPage(page); assert.match(await page.innerText('h1'), /wrists straight/);
  const words = () => page.evaluate(() => [...document.querySelectorAll('[data-t]')].map((e) => [e.dataset.t, e.innerHTML]).concat([...document.querySelectorAll('[data-t-label]')].map((e) => [e.dataset.tLabel, e.getAttribute('aria-label')])));
  const english = Object.fromEntries(await words()); assert.ok(Object.keys(english).length > 70);
  await page.click('[data-lang=es]'); assert.match(await page.innerText('h1'), /muñecas rectas/);
  assert.deepEqual((await words()).filter(([k, v]) => v === english[k]).map(([k]) => k).sort(), ['light.color', 'l.fw', 'road.2', 'road.3'].sort()); // written the same in both
  assert.match(await page.getAttribute('#expect .plain a', 'href'), /ergonomics\.es\.md$/);
  await page.reload(); await page.waitForSelector('html[lang=es]'); await atPage(page, '/?lang=en'); assert.equal(await page.getAttribute('html', 'lang'), 'en');
  for (const width of [360, 820, 1240]) { await page.setViewportSize({ width, height: 800 }); assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width); }
  await page.setViewportSize({ width: 1240, height: 800 });
  for (const link of await page.locator('a').evaluateAll((all) => all.map((a) => a.href).filter((l) => l.startsWith(location.origin)))) assert.equal((await page.request.get(link)).status(), 200, link);
  assert.equal(await page.evaluate(() => [...document.scripts].every((s) => s.defer || s.type === 'module')), true);
  await page.goto(new URL('/es/', page.url()).href); await page.waitForURL(/\?lang=es$/); await page.waitForSelector('html[lang=es]');
  await page.click('header .go'); await status(page, 'Connected to Linux');
  await page.click('#home'); await page.waitForSelector('#top'); assert.equal(new URL(page.url()).pathname, '/');
});
ui('web: the live keyboard answers to the page and to your own keyboard', calm, async (page) => {
  await atPage(page); const now = (k) => page.evaluate((key) => window.turtle[key] ?? window.turtle.goal[key], k);
  await section(page, 'why'); await page.click('#posture [data-v=turtle]'); assert.ok(parseInt(await page.innerText('#wrist')) < 6);
  await section(page, 'tilt'); await page.click('#angles [data-v="20"]'); assert.equal(await now('tilt'), 20); assert.match(await page.innerText('#angleText'), /only if it feels good/);
  await section(page, 'keys'); await page.click('#layers [data-v="1"]'); assert.equal(await page.getAttribute('#layers [data-v="1"]', 'aria-pressed'), 'true');
  // Looks for a key on the drawing, as a finger would, and touches it.
  const spot = await page.evaluate(() => { for (let y = 200; y < 700; y += 10) for (let x = 500; x < 1200; x += 10) if (window.turtle.keyAt(x, y) === 40) return [x, y]; return null; });
  await page.mouse.click(...spot); await until(page, () => / on QWERTY:/.test(document.querySelector('#keyText').innerText));
  await section(page, 'light'); assert.equal(await now('night'), 1); await page.click('#modes [data-v="17"]'); await page.keyboard.press('a'); await page.fill('#hue', '10');
  await section(page, 'inside'); assert.equal(await page.isVisible('#under'), false);
  const small = page.waitForResponse(/model-180\.bin$/); await page.click('#editions [data-v="180"]'); assert.equal((await small).status(), 200); await until(page, () => window.turtle.edition === '180'); assert.match(await page.innerText('#editionText'), /12 large parts/);
  await page.click('#sees [data-v=one]'); assert.equal(await now('single'), 'one'); await draw(page);
  // On the smallest phone the words leave a third of the screen to the key.
  await page.setViewportSize({ width: 320, height: 568 }); await until(page, () => { const g = window.turtle.goal; return g.bottom - g.top > 0.33; }); await page.setViewportSize({ width: 1240, height: 800 });
  await page.click('#under'); assert.ok(await now('el') < 0); await page.click('#under'); assert.ok(await now('el') > 0);
  await section(page, 'light'); assert.equal(await now('single'), false); await section(page, 'inside'); assert.equal(await now('single'), 'one'); // one key is only seen in its section
  await page.fill('#apart', '0'); assert.equal(await now('apart'), 0); await page.click('#sees [data-v=board]'); assert.match(await page.innerText('#editionText'), /YD-RP2040/); await draw(page);
});
ui('web: without 3D the page shows a picture and all its words', { ...calm, init: () => { delete window.WebGL2RenderingContext; } }, async (page) => {
  await page.goto(new URL('/', page.url()).href); await page.waitForSelector('#poster:not([hidden])'); assert.equal(await page.isVisible('#loading'), false); assert.match(await page.innerText('#make'), /3D printer/);
});
ui('web: you choose the keyboard once, and then it is found by itself', { onWeb: true, plugged: false }, async (page) => {
  await status(page, 'No keyboard'); assert.match(await page.innerText('#panel'), /choose the Turtle in the list/); assert.equal(await page.locator('#again').count(), 0);
  await page.click('#connect'); await status(page, 'No keyboard'); // the list was closed without choosing
  await page.evaluate(() => { window.turtle.offered = true; }); await page.click('#connect'); await status(page, 'Connected to Linux');
  await page.key('U').click(); await page.click('[data-group="q.letters"]'); await page.click('.options >> text="Z"'); await keyIs(page, 0, U, 0x1D);
  await page.evaluate(() => window.turtle.unplug()); await page.waitForSelector('#connect'); await page.evaluate(() => window.turtle.plug()); await status(page, 'Connected to Linux');
});
ui('web: a browser that cannot talk to keyboards says so, and has the demo', { onWeb: true, hid: false, init: () => { Object.defineProperty(navigator, 'hid', { value: undefined, configurable: true }); } }, async (page) => {
  await page.waitForSelector('text=This browser cannot talk to keyboards'); assert.equal(await page.locator('#connect').count(), 0);
  await page.click('#tryDemo'); await status(page, 'Demo, Mac');
});
ui('web: on Linux the permission can be downloaded', { onWeb: true, init: `window.turtle.openError = 'denied'; Object.defineProperty(navigator, 'platform', { value: 'Linux x86_64' });` }, async (page) => {
  const [file] = await Promise.all([page.waitForEvent('download'), page.click('a[download]')]);
  assert.equal(file.suggestedFilename(), '59-turtle.rules'); assert.match(fs.readFileSync(await file.path(), 'utf8'), /uaccess/);
});
ui('web: opens without internet, and a new version replaces the old copy', { onWeb: true }, async (page) => {
  // One after the other they took 6 seconds on a slow server, with the page drawn but dead.
  assert.deepEqual(await page.evaluate(() => [...document.scripts].filter((s) => !s.defer).map((s) => s.src)), []);
  await status(page, 'Connected to Linux'); await page.evaluate(() => navigator.serviceWorker.ready); await until(page, () => navigator.serviceWorker.controller);
  const copies = () => page.evaluate(() => caches.keys()), [old] = await copies(); assert.equal((await copies()).length, 1);
  const { dir } = await web(), files = fs.readdirSync(dir, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).length;
  assert.equal(await page.evaluate(async (n) => (await (await caches.open(n)).keys()).length, old), files - 1); // all of them but sw.js
  await page.context().setOffline(true); await page.reloadCounted(); await status(page, 'Connected to Linux'); await page.context().setOffline(false);
  assert.equal(await page.evaluate(() => document.fonts.check('500 20px Fira')), true);
  const sw = path.join(dir, 'sw.js'), text = fs.readFileSync(sw, 'utf8'); fs.writeFileSync(sw, text.replace(old, 'newer'));
  try { await page.evaluate(async () => { await (await navigator.serviceWorker.ready).update(); }); await until(page, async () => (await caches.keys()).join() === 'newer'); } finally { fs.writeFileSync(sw, text); }
});
ui('web: it can be installed', { onWeb: true }, async (page) => {
  await status(page, 'Connected to Linux');
  const { icons, start_url: start } = await page.evaluate(async () => (await fetch(document.querySelector('link[rel=manifest]').href)).json());
  assert.equal(start, './'); assert.deepEqual(await page.evaluate(async (src) => { const i = new Image(); i.src = src; await i.decode(); return `${i.width}x${i.height}`; }, icons[0].src), icons[0].sizes);
});
// ---- Firmware
const step = (page, re) => until(page, (r) => new RegExp(r).test(document.querySelector('#installer h2')?.textContent), re.source);
const says = async (page, re) => assert.match(await page.innerText('#installer'), re);
const installed = (page, side) => page.evaluate((s) => { const p = window.fakeProgram(s, 2); return p.every((x, i) => window.turtle.board.mem[i] === x) && window.turtle.board.restarted && !window.turtle.board.opened; }, side);
ui('firmware: updates the half that is connected, and finds it again', {}, async (page) => {
  await status(page, 'Connected to Linux'); await view(page, 3); assert.match(await page.innerText('#version'), /Left half: version 1\. Version 2 is available/);
  await page.evaluate(() => { window.turtle.program = window.fakeProgram('L', 1); });
  await page.click('#install'); await step(page, /Which half/); assert.equal(await page.locator('[data-side]').count(), 1); await page.click('[data-side=L]');
  await step(page, /Ready to install/); await status(page, 'No keyboard'); await says(page, /RP2040 chip and 2 MB of memory: it fits[^]*Left half: version 1/); assert.equal(await page.locator('.careful').count(), 0);
  await page.evaluate(() => { const s = window.turtle; s.board.tamper = (what, id) => (what === 'in' && id === 5 ? new Promise((r) => { s.go = () => { s.board.tamper = () => undefined; r(); }; }) : undefined); }); // stops in the middle
  await page.click('#go'); await step(page, /Installing/); await until(page, () => window.turtle.go); await page.keyboard.press('Escape'); await page.keyboard.press('Escape'); assert.equal(await page.isVisible('#installer progress'), true);
  await page.evaluate(() => window.turtle.go()); await step(page, /Firmware installed/); assert.equal(await installed(page, 'L'), true);
  // The first start is slow: the first try fails, and it tries again by itself.
  await page.evaluate(() => { const s = window.turtle; s.board = null; s.sim.version = 2; s.openError = 'starting'; s.plug(); setTimeout(() => { s.openError = null; }, 1500); });
  await status(page, 'Connected to Linux'); await page.click('#installer >> text=Close'); await count(page, '#installer', 0); assert.match(await page.innerText('#version'), /version 2\. It is the latest/);
});
ui('firmware: a new board, from the first screen', { plugged: false }, async (page) => {
  await status(page, 'No keyboard'); await page.click('#install'); assert.equal(await page.locator('[data-side]').count(), 2); await page.click('[data-side=R]'); await step(page, /Looking for the board/); await says(page, /BOOT button/); assert.equal(await page.locator('#pickBoard').count(), 0);
  const [download] = await Promise.all([page.waitForEvent('download'), page.click('#file')]); assert.equal(download.suggestedFilename(), 'turtle-right.uf2');
  const file = path.join(tmp, 'right.uf2'); await download.saveAs(file); assert.deepEqual(programOf(fs.readFileSync(file), 'right'), fakeProgram('R', 2));
  await page.evaluate(() => { window.turtle.board = window.fakeBoard(); }); await step(page, /Ready to install/); await says(page, /empty memory[^]*Install: Right half/);
  await page.click('#go'); await step(page, /Firmware installed/); assert.equal(await installed(page, 'R'), true); await page.keyboard.press('Escape'); await count(page, '#installer', 0);
  await page.evaluate(() => { window.turtle.board = null; }); await page.click('#install'); await page.click('[data-side=L]'); const [left] = await Promise.all([page.waitForEvent('download'), page.click('#file')]); assert.equal(left.suggestedFilename(), 'turtle-left.uf2');
});
ui('firmware: warns before changing the side or erasing another program', { plugged: false }, async (page) => {
  await status(page, 'No keyboard'); await view(page, 3); assert.equal(await page.locator('#version').count(), 0);
  for (const [program, text, careful] of [['R', /Right half: version 7[^]*firmware of the other half/, 1], ['X', /another program, which will be erased/, 0]]) {
    await page.evaluate((s) => { window.turtle.board = window.fakeBoard({ content: window.fakeProgram(s, 7), size: 16 * 1048576 }); }, program);
    await page.click('#install'); await page.click('[data-side=L]'); await step(page, /Ready to install/); await says(page, text); await says(page, /16 MB/); assert.equal(await page.locator('.careful').count(), careful);
    await page.click('#installer >> text=Close'); await count(page, '#installer', 0); await until(page, () => window.turtle.board.restarted && !window.turtle.board.opened); // back to its program
    assert.equal(await page.evaluate((s) => window.fakeProgram(s, 7).every((x, i) => window.turtle.board.mem[i] === x), program), true);
  }
});
ui('firmware: says why a board cannot take it, and tries again', { plugged: false }, async (page) => {
  await page.evaluate(() => Object.defineProperty(navigator, 'platform', { value: 'Linux x86_64' })); await status(page, 'No keyboard'); await page.click('#install');
  const put = (options, broken) => page.evaluate(([o, b]) => { const d = window.turtle.board = window.fakeBoard(o); if (b) d.tamper = (what, id) => { if (what === b[0] && id === b[1]) throw new Error('broken'); }; }, [options, broken]);
  await put({ productId: 0xF }); await page.click('[data-side=L]'); await step(page, /not installed/); await says(page, /does not have an RP2040 chip/);
  await put({ size: 1048576, content: [1, 2, 3] }); await page.click('#retry'); await step(page, /not installed/); await says(page, /less than 2 MB/);
  await put({}, ['open', 0]); await page.click('#retry'); await step(page, /not installed/); await says(page, /could not be opened[^]*59-turtle\.rules/);
  await put({}, ['out', 5]); await page.click('#retry'); await step(page, /Ready/); await page.click('#go'); await step(page, /not installed/); await says(page, /connection with the board was lost[^]*not damaged/);
  await page.evaluate(() => { const d = window.turtle.board = window.fakeBoard(); d.tamper = (what, id) => { if (what === 'in' && id === 5) d.mem[17000] = 0; }; }); await page.click('#retry'); await step(page, /Ready/); await page.click('#go'); await step(page, /not installed/); await says(page, /not what was sent/);
  await page.evaluate(() => { window.turtle.board = window.fakeBoard(); window.TurtleBoard.Board.prototype.inspect = () => { throw new Error('strange'); }; }); await page.click('#retry'); await step(page, /not installed/); await says(page, /strange/);
});
ui('firmware: closing while it looks for the board stops looking', { plugged: false }, async (page) => {
  await status(page, 'No keyboard'); await page.click('#install'); await page.click('[data-side=L]'); await step(page, /Looking/);
  await page.evaluate(() => { const s = window.turtle; window.TurtleBoard.find = undefined; s.board = window.fakeBoard(); document.querySelector('#installer').close(); }); await page.waitForTimeout(900);
  assert.equal(await page.evaluate(() => window.turtle.board.opened), false);
  // The answer arrives after the window was closed.
  await page.evaluate(() => { const s = window.turtle; s.late = { closed: 0, close() { this.closed++; } }; window.TurtleBoard.find = () => new Promise((r) => { s.answer = () => r(s.late); }); });
  await page.click('#install'); await page.click('[data-side=L]'); await until(page, () => window.turtle.answer); await page.keyboard.press('Escape'); await count(page, '#installer', 0); await page.evaluate(() => window.turtle.answer()); await until(page, () => window.turtle.late.closed === 1);
});
ui('firmware: a keyboard that does not say its half can still be updated', { init: () => { addEventListener('DOMContentLoaded', () => { window.turtle.sim = Object.assign(new window.Turtle.DemoLink(), { mac: false, side: '\0', version: 0 }); }); } }, async (page) => {
  await status(page, 'Connected to Linux'); await view(page, 3); assert.equal(await page.locator('#version').count(), 0); await page.click('#install'); assert.equal(await page.locator('[data-side]').count(), 2);
  await page.evaluate(() => { const send = window.Turtle.DemoLink.prototype.send; window.turtle.sim.send = function (p) { if (p[0] === 7 && p[2] === 7) p = Uint8Array.from([7, 0, 99]); return send.call(this, p); }; }); // it does not know the command
  await page.click('[data-side=R]'); await step(page, /Looking/); await page.evaluate(() => { window.turtle.unplug(); window.turtle.board = window.fakeBoard(); }); await step(page, /Ready/);
});
ui('firmware: a copy of the app without it says so', { firmware: false }, async (page) => { await status(page, 'Connected to Linux'); await view(page, 3); assert.match(await page.innerText('#panel'), /does not include the firmware/); assert.equal(await page.locator('#install').count(), 0); });
ui('web: you choose the board, and without WebUSB you save the file', { onWeb: true, plugged: false }, async (page) => {
  await page.click('#install'); await page.evaluate(() => { window.turtle.hidden = true; }); await page.click('[data-side=L]'); await step(page, /Looking/); await says(page, /RP2 Boot/);
  await page.click('#pickBoard'); await page.waitForTimeout(200); await step(page, /Looking/); // nothing was chosen
  await page.evaluate(() => { Object.defineProperty(navigator, 'platform', { value: 'Linux x86_64' }); window.turtle.board = window.fakeBoard(); window.turtle.board.tamper = (what) => { if (what === 'open') throw new Error('denied'); }; }); await page.click('#pickBoard'); await step(page, /not installed/);
  assert.equal(await page.getAttribute('#installer a', 'href'), '59-turtle.rules');
  await page.evaluate(() => { window.turtle.board = null; window.turtle.noUsb = true; }); await page.click('#retry'); await step(page, /Looking/); assert.deepEqual([await page.locator('#pickBoard').count(), await page.locator('#file').count()], [0, 1]);
});

test('100% of app.js is covered', () => {
  const left = uncovered();
  console.log(`# app.js coverage: ${percent().toFixed(2)}%`);
  assert.deepEqual(left, []);
});
