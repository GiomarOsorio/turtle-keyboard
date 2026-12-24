const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const I18n = require('../../src/i18n.js');
const folder = path.join(__dirname, '../../src/languages');
for (const f of fs.readdirSync(folder)) new Function('LANGUAGES', fs.readFileSync(path.join(folder, f), 'utf8'))(LANGUAGES);
I18n.use('en');
const DATA = require('../../src/data.js');
const T = require('../../src/keyboard.js');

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
  const html = fs.readFileSync(path.join(__dirname, '../../src/index.html'), 'utf8');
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

// ---- WebHID ----
class FakeDevice extends EventTarget {
  constructor(over = {}) { super(); Object.assign(this, { vendorId: 0xFEED, productId: 0x7654, collections: [{ usagePage: 0xFF60, usage: 0x61 }], opened: false, sent: [] }, over); }
  async open() { this.opened = true; }
  async close() { this.opened = false; }
  async sendReport(id, b) {
    this.sent.push([id, b.length]);
    const demo = this.demo ||= new T.DemoLink();
    demo.onReceive = (d) => this.dispatchEvent(Object.assign(new Event('inputreport'), { data: new DataView(d.buffer) }));
    await demo.send(b);
  }
}
const withHid = async (hid, run) => {
  const old = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', { value: hid === undefined ? undefined : { hid }, configurable: true });
  try { return await run(); } finally { if (old) Object.defineProperty(globalThis, 'navigator', old); else delete globalThis.navigator; }
};
test('hid: finds only the Turtle, talks to it and closes it', async () => {
  const other = new FakeDevice({ vendorId: 1 }), noRaw = new FakeDevice({ collections: [{ usagePage: 1, usage: 6 }] }), good = new FakeDevice();
  assert.deepEqual([other, noRaw, new FakeDevice({ productId: 2 }), good].map(T.isTurtle), [false, false, false, true]);
  const kb = await withHid({ getDevices: async () => [other, noRaw, good] }, T.search);
  assert.equal(good.opened, true);
  assert.deepEqual(await kb.check(), { protocol: 2, mac: true });
  assert.ok(good.sent.every(([id, n]) => id === 0 && n === 32));
  await kb.close(); assert.equal(good.opened, false);
  const again = new FakeDevice({ opened: true, open: async () => { throw new Error('must not open twice'); }, close: async () => { throw new Error('gone'); } });
  await (await withHid({ getDevices: async () => [again] }, T.search)).close(); // an unplugged device must not throw
});
test('hid: nothing connected, no WebHID, or a device that does not open', async () => {
  assert.equal(await withHid(undefined, T.search), null);
  assert.equal(await withHid(null, T.search), null);
  assert.equal(await withHid({ getDevices: async () => [] }, T.search), null);
  const busy = new FakeDevice({ open: async () => { throw new Error('busy'); } });
  await assert.rejects(withHid({ getDevices: async () => [busy] }, T.search), /could not be opened/);
});
test('hid: an input report without a listener is ignored', async () => {
  const d = new FakeDevice(), kb = await withHid({ getDevices: async () => [d] }, T.search);
  kb.link.onReceive = null;
  d.dispatchEvent(Object.assign(new Event('inputreport'), { data: new DataView(new ArrayBuffer(32)) }));
  const demo = new T.DemoLink(); await demo.send(new Uint8Array(32)); await new Promise((r) => setTimeout(r, 5)); await demo.close();
});
test('late or foreign answers are dropped', async () => {
  const link = { send: async () => {}, close: async () => {} }, kb = new T.Keyboard(link);
  link.onReceive(new Uint8Array(32)); // nobody is waiting
  const p = kb.request([8, 3, 1], [1, 2]);
  await new Promise((r) => setImmediate(r));
  link.onReceive(Uint8Array.from([9, 3, 1])); link.onReceive(Uint8Array.from([8, 3, 2, 77])); // other command, other value
  link.onReceive(Uint8Array.from([8, 3, 1, 42]));
  assert.equal((await p)[3], 42);
});
test('reports a cable that fails while writing', async () => {
  const kb = new T.Keyboard({ send: async () => { throw new Error('unplugged'); }, close: async () => {} });
  await assert.rejects(kb.request([1]), /Could not write/);
});
test('refuses a firmware with another protocol or another number of LEDs', async () => {
  for (const [i, v] of [[3, 1], [5, 75]]) {
    const { link, kb } = fresh(), send = link.send.bind(link), get = link.onReceive;
    link.onReceive = (d) => { if (d[0] === 8 && d[2] === 2) d[i] = v; get(d); };
    link.send = send;
    await assert.rejects(kb.check(), /firmware/);
  }
});
test('saves lights and colors, and reports a Linux computer', async () => {
  const { link, kb } = fresh(); link.mac = false;
  await kb.saveLight(); await kb.saveColors(); assert.equal(link.saves, 2);
  assert.equal((await kb.check()).mac, false);
  await assert.rejects(kb.request([7, 0, 1, 70, 9]), /firmware/); // more LEDs than there are
});
test('legends: combinations, unknown codes and odd layouts', () => {
  assert.equal(T.describe(0x0100 | 0xFE).text, 'Ctrl+?');
  assert.deepEqual([T.describe(0x7777).text, T.describe(0x7777).name], ['?', '0x7777']);
  assert.equal(T.layerName(4), 'Num'); assert.equal(T.layerName(1), 'QWERTY');
  assert.deepEqual(T.legend(0x14, 3, 'nope').text, 'Q'); // unknown layout: the plain legend
  assert.equal(T.legend(0x14, 2).text, 'Q'); assert.equal(T.legend(0x04, 4).text, 'A');
  for (const c of DATA.codes) for (let l = 0; l < 6; l++) for (const [id] of DATA.layouts.list) { const g = T.legend(c[0], l, id); assert.ok(g.text && g.name, `${c[0]} ${l} ${id}`); if (l !== 3) break; }
});
test('works the same when loaded in a page', () => {
  const files = ['i18n', 'data', 'keyboard', 'effects'].map((f) => require.resolve(`../../src/${f}.js`)), old = files.map((f) => require.cache[f]);
  globalThis.window = {}; globalThis.DATA = DATA;
  try {
    files.forEach((f) => { delete require.cache[f]; });
    require(files[0]); window.LANGUAGES.en = LANGUAGES.en; require(files[2]); require(files[3]);
    assert.equal(window.DATA, DATA); assert.ok(window.Turtle.Keyboard && window.Effects.colorOf); assert.equal(window.Turtle.describe(4).text, 'A');
    delete globalThis.DATA; delete require.cache[files[2]]; delete window.DATA; delete window.I18n; require(files[2]); assert.ok(window.Turtle);
  } finally { delete globalThis.window; delete globalThis.DATA; files.forEach((f, i) => { require.cache[f] = old[i]; }); }
});
