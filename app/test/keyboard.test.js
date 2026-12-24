const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const I18n = require('../src/i18n.js');
const folder = path.join(__dirname, '../src/languages');
for (const f of fs.readdirSync(folder)) new Function('LANGUAGES', fs.readFileSync(path.join(folder, f), 'utf8'))(LANGUAGES);
I18n.use('en');
const DATA = require('../src/data.js');
const T = require('../src/keyboard.js');

const fresh = () => { const link = new T.DemoLink(); return { link, kb: new T.Keyboard(link) }; };

test('reads the 7 factory layers', async () => {
  const { kb } = fresh();
  assert.deepEqual(await kb.check(), { protocol: 2, mac: true });
  assert.deepEqual(await kb.readKeys(), DATA.factory);
});
test('changes one key and nothing else', async () => {
  const { link, kb } = fresh();
  await kb.setKey(3, 7, 4, 0x7E0A);
  const t = await kb.readKeys();
  assert.equal(t[3][7 * 7 + 4], 0x7E0A);
  t[3][7 * 7 + 4] = DATA.factory[3][7 * 7 + 4];
  assert.deepEqual(t, DATA.factory);
  assert.equal(link.saves, 0);
});
test('light: every value goes and comes back', async () => {
  const { kb } = fresh();
  await kb.setLight('mode', 15); await kb.setLight('brightness', 200); await kb.setLight('speed', 9); await kb.setLight('color', 130, 77);
  assert.deepEqual(await kb.readLight(), { mode: 15, brightness: 200, speed: 9, hue: 130, saturation: 77 });
});
test('colors: all 76, including the last short chunk', async () => {
  const { kb } = fresh();
  const c = Array.from({ length: 76 }, (_, i) => [i, 255 - i, i * 3 % 256]);
  await kb.setColors(c, c.map((_, i) => i));
  assert.deepEqual(await kb.readColors(), c);
  c[75] = [9, 9, 9]; await kb.setColors(c, [75]);
  assert.deepEqual((await kb.readColors())[75], [9, 9, 9]);
});
test('simultaneous requests do not mix', async () => {
  const { kb } = fresh();
  await Promise.all([kb.setKey(0, 0, 0, 4), kb.readColors(), kb.setLight('mode', 7), kb.setKey(0, 1, 1, 5)]);
  const t = await kb.readKeys();
  assert.equal(t[0][0], 4); assert.equal(t[0][8], 5);
  assert.equal((await kb.readLight()).mode, 7);
});
test('reports a silent keyboard and goes on with the next request', async () => {
  const { link, kb } = fresh();
  const send = link.send.bind(link); let mute = true;
  link.send = async (p) => { if (mute) { mute = false; return; } return send(p); };
  await assert.rejects(kb.readLight(), /did not answer/);
  assert.equal((await kb.readLight()).mode, 4);
});
test('an unknown command gives a clear error', async () => {
  const { kb } = fresh();
  await assert.rejects(kb.request([0x55]), /firmware/);
});
test('legends: what Shift gives on each layer', () => {
  const shown = (n, layer) => { const c = DATA.codes.find((x) => x[1] === n && x[4] !== 'q.layers')[0]; const l = T.legend(c, layer); return [l.text, l.shift]; };
  const dvorak = { '$': '~', '&': '%', '[': '7', '{': '5', '}': '3', '(': '1', '=': '9', '*': '0', ')': '2', '+': '4', ']': '6', '!': '8', '#': '`', '@': '^', ',': '<', '.': '>', ';': ':', '/': '?', "'": '"', '\\': '|', '-': '_', '´': '¨' };
  for (const [a, b] of Object.entries(dvorak)) assert.deepEqual(shown(a, 0), [a, b]);
  const qwerty = { ',': ';', '.': ':', "'": '?', 2: '"', 7: '/', 0: '=' };
  for (const [a, b] of Object.entries(qwerty)) assert.deepEqual(shown(a, 1), [a, b]);
});
test('every factory key has a name', () => {
  for (let c = 0; c < 6; c++) for (const t of DATA.keys) assert.notEqual(T.describe(DATA.factory[c][t.f * 7 + t.c]).text, '?');
  assert.equal(T.describe(0x0100 | 6).text, 'Ctrl+C');
  assert.equal(T.describe(0x0A00 | 0x1D).text, 'Shift+Cmd+Z');
});

test('every language has all strings and the same placeholders', () => {
  const details = (x) => (x.match(/\{\w+\}/g) || []).sort();
  const base = LANGUAGES.en.strings;
  for (const [id, i] of Object.entries(LANGUAGES)) {
    assert.deepEqual(Object.keys(i.strings).sort(), Object.keys(base).sort(), id);
    for (const k of Object.keys(base)) { assert.ok(i.strings[k].trim(), id + ' ' + k); assert.deepEqual(details(i.strings[k]), details(base[k]), id + ' ' + k); }
  }
  const html = fs.readFileSync(path.join(__dirname, '../src/index.html'), 'utf8');
  for (const id of Object.keys(LANGUAGES)) assert.ok(html.includes(`languages/${id}.js`), id + ' missing in index.html');
});
test('picks the language of the computer, or English', () => {
  assert.equal(I18n.preferred(['pt-BR', 'en']), 'pt'); assert.equal(I18n.preferred(['zh-Hant-TW']), 'zh'); assert.equal(I18n.preferred(['xx']), 'en');
});
test('Universal layer: letters come from the chosen layout', () => {
  const v = (c, d) => { const l = T.legend(c, 3, d); return [l.text, l.shift]; };
  assert.deepEqual(v(0x14, 'ru'), ['Й', null]); assert.deepEqual(v(0x14, 'fr'), ['A', null]); assert.deepEqual(v(0x1F, 'fr'), ['é', '2']);
  assert.deepEqual(v(0x33, 'latam'), ['Ñ', null]); assert.deepEqual(v(0x14, 'kr'), ['ㅂ', 'ㅃ']); assert.equal(v(0x29, 'ru')[0], 'Esc');
});
test('Shift, Ctrl and Fn are on the thumbs and stay on the pinky', () => {
  const en = (f, c) => T.describe(DATA.factory[0][f * 7 + c]).text;
  assert.deepEqual([en(5, 4), en(5, 2), en(11, 4), en(11, 2)], ['Shift 1×', 'Ctrl 1×', 'Ctrl → 1×', 'Fn 1×']);
  assert.deepEqual([en(3, 0), en(2, 0), en(4, 0), en(10, 0)], ['Shift', 'Ctrl', 'Fn', 'Fn']);
  const fn = (f, c) => T.describe(DATA.factory[5][f * 7 + c]).text;
  assert.deepEqual([fn(4, 3), fn(4, 4), fn(10, 4), fn(10, 3)], ['Start', 'End', 'PgUp', 'PgDn']);
});
test('my languages: every letter exists and every language can be written', () => {
  const codes = new Set(DATA.codes.map((c) => c[0])), layouts = new Set(DATA.layouts.list.map((l) => l[0]));
  for (const l of DATA.languages) {
    assert.ok(l.letters.length || l.layouts.length, l.name);
    assert.ok(l.letters.every((c) => codes.has(c)) && l.layouts.every((x) => layouts.has(x)), l.name);
  }
  const es = DATA.languages.find((l) => l.name === 'Español');
  assert.ok(es.codes.includes('es') && es.letters.map((c) => T.describe(c).text).includes('Ñ') && es.layouts.includes('latam'));
});
