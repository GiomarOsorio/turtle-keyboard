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

const FACTORY = [0, 1, 2, 3, 30, 31], INFO = { protocol: 4, mac: true, layers: FACTORY, used: 6 * 188, total: 32 * 188, each: 188, side: 'L', version: 1 };
test('reads the 6 factory layers', async () => {
  const { kb } = fresh();
  assert.deepEqual(await kb.check(), INFO);
  assert.deepEqual(await kb.readKeys(), DATA.factory);
});
test('goes into loading mode', async () => { const { link, kb } = fresh(); await kb.loadingMode(); assert.equal(link.loading, true); });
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
  for (const c of FACTORY) for (const t of DATA.keys) assert.notEqual(T.describe(DATA.factory[c][t.f * 7 + t.c]).text, '?');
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
  const fn = (f, c) => T.describe(DATA.factory[31][f * 7 + c]).text;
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
  assert.deepEqual(await kb.check(), INFO);
  assert.ok(good.sent.every(([id, n]) => id === 0 && n === 32));
  await kb.close(); assert.equal(good.opened, false);
  const again = new FakeDevice({ opened: true, open: async () => { throw new Error('must not open twice'); }, close: async () => { throw new Error('gone'); } });
  await (await withHid({ getDevices: async () => [again] }, T.search)).close(); // an unplugged device must not throw
});
test('hid: the browser only offers the Turtle to choose', async () => {
  let asked; await withHid({ requestDevice: async (o) => { asked = o; return []; } }, T.choose);
  assert.deepEqual(asked, { filters: [{ vendorId: 0xFEED, productId: 0x7654, usagePage: 0xFF60, usage: 0x61 }] });
});
test('the Linux permission is for the same keyboard that the app looks for', () => {
  const rule = fs.readFileSync(path.join(__dirname, '../../59-turtle.rules'), 'utf8').split('\n').filter((l) => l && !l.startsWith('#'));
  assert.equal(rule.length, 2); const id = (k) => parseInt(rule[0].match(new RegExp(`ATTRS\\{${k}\\}=="(\\w{4})"`))[1], 16);
  assert.ok(T.isTurtle(new FakeDevice({ vendorId: id('idVendor'), productId: id('idProduct') }))); assert.match(rule[0], /SUBSYSTEM=="hidraw".*TAG\+="uaccess"/);
  assert.match(rule[1], /^SUBSYSTEM=="usb", ATTR\{idVendor\}=="2e8a", ATTR\{idProduct\}=="0003", .*TAG\+="uaccess"$/); // the RP2040 in loading mode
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
test('layers: creates, names, renames and deletes them', async () => {
  const { link, kb } = fresh();
  assert.equal(await kb.addLayer(T.ANY, '  Juegos\n'), 4); assert.equal(await kb.addLayer(T.ANY, 'ñandú 🎮🎮🎮🎮'), 5);
  assert.deepEqual(await kb.readNames([0, 4, 5]), { 4: 'Juegos', 5: 'ñandú 🎮🎮🎮' });
  assert.deepEqual((await kb.readKeys([4]))[4], Array(84).fill(1));
  await kb.renameLayer(4, '12345678901234567890+'); assert.deepEqual(await kb.readNames([4]), { 4: '12345678901234567890' });
  assert.deepEqual({ ...await kb.check(), mac: true }, { ...INFO, layers: [0, 1, 2, 3, 4, 5, 30, 31], used: 8 * 188 });
  const codes = [0x5204, 0x5224, 0x5264, 0x5284, 0x5225, 4];
  for (const [i, c] of codes.entries()) await kb.setKey(5, 0, i, c);
  await kb.deleteLayer(4);
  assert.deepEqual((await kb.readKeys([5]))[5].slice(0, 6), [0, 0, 0, 0, 0x5225, 4]); // only the keys that opened it
  await kb.deleteLayer(3); link.keys[0][0] = 0x5263;
  assert.equal(await kb.addLayer(3), 3); assert.deepEqual((await kb.readKeys([3]))[3], DATA.factory[3]);
  assert.equal(link.keys[0][0], 0x5263); // the keys of a factory layer work again when it comes back
});
test('layers: the keyboard says why it refuses something', async () => {
  const { kb } = fresh(), reason = (n, re) => (x) => x.reason === n && re.test(x.message), space = reason(1, /Not enough space/), other = reason(2, /layers are different/);
  await assert.rejects(kb.setKey(4, 0, 0, 4), space); // a layer that does not exist takes no keys
  for (const p of [0, 31, 4]) await assert.rejects(kb.deleteLayer(p), other);
  await assert.rejects(kb.addLayer(1), other); await assert.rejects(kb.addLayer(32), space);
  await assert.rejects(kb.renameLayer(1, 'x'), other); await assert.rejects(kb.readNames([9]), other);
  for (let p = 4; p <= 29; p++) assert.equal(await kb.addLayer(), p);
  const full = await kb.check(); assert.deepEqual([full.layers.length, full.used], [32, full.total]);
  await assert.rejects(kb.addLayer(), space);
  await assert.rejects(kb.request([0x55]), reason(0, /firmware/));
});
test('layers: how the keys that open them are shown', () => {
  T.useLayers([0, 2, 5, 6, 31], { 5: 'Games' });
  const v = (c) => { const d = T.describe(c); return [d.text, d.name, d.gone]; };
  assert.deepEqual(T.layerCodes().map((c) => T.describe(c).text), ['Dvorak', 'Maple ↓', 'Maple', 'Maple 1×', 'Games ↓', 'Games', 'Games 1×', '6 ↓', '6', '6 1×', 'Fn']);
  assert.deepEqual(v(0x5225), ['Games ↓', 'Games layer while held', false]); assert.deepEqual(v(0x5265), ['Games', 'Turn the Games layer on or off', false]);
  assert.deepEqual(v(0x5285), ['Games 1×', 'Games layer for the next key', false]); assert.deepEqual(v(0x5205), ['Games', 'Turn the Games layer on or off', false]);
  assert.deepEqual(v(0x5200), ['Dvorak', 'Back to the Dvorak layer', false]); assert.deepEqual(v(0x5261), ['QWERTY', 'The QWERTY layer does not exist', true]);
  assert.equal(T.describe(0x5240).text, '?'); // another QMK key in the same range
  T.useLayers(T.factoryPlaces, {});
});
const EXAMPLE = [{ name: 'Año', steps: [{ text: 'Señor Ñandú\n\t~ ¿€? İ' }, { key: 0x0106 }, { wait: 500 }, { text: 'x' }, { key: 0x7E00 }] }, null, { name: '', steps: [] }];
const all32 = (list) => [...list, ...Array(32 - list.length).fill(null)];
test('macros: go to the keyboard and come back', async () => {
  const { kb, link } = fresh(), first = await kb.readMacros();
  assert.deepEqual(first, { macros: all32([]), total: 2027, interrupted: false });
  await kb.saveMacros(all32(EXAMPLE));
  assert.deepEqual((await kb.readMacros()).macros, all32(EXAMPLE));
  // The same bytes that the test of the firmware plays.
  assert.deepEqual([...link.macros.slice(0, 5)], [0x41, 0xC3, 0xB1, 0x6F, 4]);
  assert.deepEqual(T.encodeMacros([{ name: 'x', steps: [{ key: 0x7E00 }, { wait: 2000 }, { text: 'Ñ\r\n' }] }]), [0x78, 4, 1, 0x81, 0xFC, 0x80, 2, 0x81, 0xC8, 3, 0xC3, 0xB1, 10, 0]);
});
test('macros: only what changes is sent, and the keyboard knows when it is complete', async () => {
  const { kb, link } = fresh(); await kb.readMacros(); await kb.saveMacros(all32(EXAMPLE));
  const send = link.send.bind(link), sent = []; link.send = (p) => { sent.push([p[1] << 8 | p[2], p[3], p[4]]); return send(p); };
  await kb.saveMacros(all32([EXAMPLE[0], null, { name: 'z', steps: [] }]));
  assert.equal(sent.length, 3); assert.deepEqual([sent[0], sent[2]], [[2026, 1, 1], [2026, 1, 0]]);
  link.macros[2026] = 1; assert.equal((await kb.readMacros()).interrupted, true);
});
test('macros: what does not fit or cannot be typed is not sent', async () => {
  const { kb, link } = fresh(); await kb.readMacros(); const before = link.macros.slice(), one = (text) => all32([{ name: 'a', steps: [{ text }] }]);
  await assert.rejects(kb.saveMacros(one('x'.repeat(1994))), /do not fit/); await assert.rejects(kb.saveMacros(one('a 😀 я 😀')), /cannot type: 😀 я\./);
  assert.deepEqual(link.macros, before);
  await kb.saveMacros(one('x'.repeat(1993))); assert.equal((await kb.readMacros()).macros[0].steps[0].text.length, 1993);
  assert.deepEqual(T.cannotType('n\u0303 ñ ß “ok”'), []); // a loose tilde is joined to its letter
});
test('macros: odd bytes never break the app', () => {
  assert.deepEqual(T.decodeMacros(Uint8Array.from([65, 66, 0, 4, 1, 0x80]), 4), [null, { name: '', steps: [{ key: 0 }] }, null, null]);
  for (let n = 0; n < 300; n++) { const b = Uint8Array.from({ length: 60 }, () => Math.floor(Math.random() * 256)); assert.equal(T.decodeMacros(b, 32).length, 32); }
});
test('macros: how their keys are shown, and what they can press', () => {
  T.useMacros(EXAMPLE); assert.deepEqual(T.macroCodes(), [0x7700, 0x7702]);
  assert.deepEqual([T.describe(0x7700).text, T.describe(0x7700).name, T.describe(0x7702).text], ['Año', 'Plays the macro Año', 'Macro 3']);
  assert.equal(T.describe(0x7701).gone, true); T.useMacros([]); assert.match(T.describe(0x7700).name, /does not exist/);
  assert.deepEqual([4, 0x0106, 0x7E00, 0x7E11, 0, 0x5201, 0x7700, 0x7E0F].map(T.fitsMacro), [true, true, true, true, false, false, false, false]);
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
  assert.deepEqual([T.describe(0x6777).text, T.describe(0x6777).name], ['?', '0x6777']);
  assert.equal(T.layerName(30), 'Num'); assert.equal(T.layerName(1), 'QWERTY');
  assert.deepEqual(T.legend(0x14, 3, 'nope').text, 'Q'); // unknown layout: the plain legend
  assert.equal(T.legend(0x14, 2).text, 'Q'); assert.equal(T.legend(0x04, 30).text, 'A');
  for (const c of DATA.codes) for (const l of FACTORY) for (const [id] of DATA.layouts.list) { const g = T.legend(c[0], l, id); assert.ok(g.text && g.name, `${c[0]} ${l} ${id}`); if (l !== 3) break; }
});
test('works the same when loaded in a page', () => {
  const files = ['i18n', 'data', 'keyboard', 'effects', 'board'].map((f) => require.resolve(`../../src/${f}.js`)), old = files.map((f) => require.cache[f]);
  globalThis.window = {}; globalThis.DATA = DATA;
  try {
    files.forEach((f) => { delete require.cache[f]; });
    require(files[0]); window.LANGUAGES.en = LANGUAGES.en; require(files[2]); require(files[3]); require(files[4]); assert.ok(window.TurtleBoard.Board);
    assert.equal(window.DATA, DATA); assert.ok(window.Turtle.Keyboard && window.Effects.colorOf); assert.equal(window.Turtle.describe(4).text, 'A');
    delete globalThis.DATA; delete require.cache[files[2]]; delete window.DATA; delete window.I18n; require(files[2]); assert.ok(window.Turtle);
  } finally { delete globalThis.window; delete globalThis.DATA; files.forEach((f, i) => { require.cache[f] = old[i]; }); }
});
