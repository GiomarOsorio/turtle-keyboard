// Talks to the Turtle over USB (raw HID, 32 bytes, VIA protocol).
(function (root) {
  const DATA = root.DATA || require('./data.js');
  const I18n = root.I18n || require('./i18n.js');
  const PROTOCOL = 4;

  const VID = 0xFEED, PID = 0x7654, PAGE = 0xFF60, USAGE = 0x61, LENGTH = 32;
  const ROWS = 12, COLUMNS = 7, LEDS = 76, PER_PACKET = 9;
  const CMD = { version: 1, put: 5, reset: 6, set: 7, get: 8, save: 9, macroCount: 12, macroSize: 13, readMacros: 14, writeMacros: 15, layers: 17, block: 18 };
  const LIGHT = { channel: 3, brightness: 1, mode: 2, speed: 3, color: 4 };

  // Layers live in 32 fixed places, as in layers.h of the firmware. The ones made here use 4 to 29.
  const PLACES = 32, FREE = [4, 29], UNIVERSAL = 3, NUM = 30, FN = 31, NAME_BYTES = 20;
  const ANY = 255; // the first free place
  const factoryPlaces = Object.keys(DATA.factory).map(Number);
  const isMine = (place) => place >= FREE[0] && place <= FREE[1];
  // What fits in the keyboard, without cutting a letter in half.
  function cutName(name) {
    let out = '';
    for (const c of name.replace(/[\x00-\x1f\x7f]/g, ' ').trim()) { if (new TextEncoder().encode(out + c).length > NAME_BYTES) break; out += c; }
    return out.trim();
  }

  // reason: 1, it does not fit in the keyboard; 2, the keyboard does not allow it (the layers are not the ones the app believes).
  class KeyboardError extends Error { constructor(text, reason = 0) { super(text); this.reason = reason; } }
  const refusal = (reason) => new KeyboardError(I18n.t({ 1: 'x.space', 2: 'x.layers' }[reason] || 'x.firmware'), reason);

  class Keyboard {
    // link: { send(Uint8Array) -> Promise, onReceive: fn(Uint8Array), close() }
    constructor(link) {
      this.link = link;
      this.queue = Promise.resolve();
      this.pending = null;
      link.onReceive = (d) => {
        const e = this.pending;
        // A late answer to another request is useless: compare the command and its arguments.
        if (e && (d[0] === e.req[0] || d[0] === 0xFF) && e.fixedBytes.every((i) => d[i] === e.req[i])) {
          this.pending = null;
          clearTimeout(e.timer);
          d[0] === 0xFF ? e.fail(refusal(d[LENGTH - 1])) : e.ready(d);
        }
      };
    }

    request(bytes, fixedBytes = []) {
      const req = new Uint8Array(LENGTH);
      req.set(bytes);
      const turn = this.queue.then(() => new Promise((ready, fail) => {
        const timer = setTimeout(() => {
          this.pending = null;
          fail(new KeyboardError(I18n.t('x.noAnswer')));
        }, 2500); // when the memory is reorganized the keyboard takes a moment
        this.pending = { req, fixedBytes, ready, fail, timer };
        this.link.send(req).catch(() => { clearTimeout(timer); this.pending = null; fail(new KeyboardError(I18n.t('x.write'))); });
      }));
      this.queue = turn.catch(() => {});
      return turn;
    }

    async check() {
      await this.request([CMD.version]);
      const r = await this.request([CMD.get, 0, 2], [1, 2]);
      if (r[3] !== PROTOCOL || r[5] !== LEDS) throw new KeyboardError(I18n.t('x.firmware'));
      const present = (r[6] << 24 | r[7] << 16 | r[8] << 8 | r[9]) >>> 0;
      return { protocol: r[3], mac: r[4] === 1, layers: Array.from({ length: PLACES }, (_, i) => i).filter((i) => present >>> i & 1), used: r[10] << 8 | r[11], total: r[12] << 8 | r[13], each: r[14], side: String.fromCharCode(r[15]), version: r[16] };
    }

    // The half with the cable restarts in loading mode, ready for board.js.
    loadingMode() { return this.request([CMD.set, 0, 7, 71, 79], [1, 2]); }

    // { place: codes } of these layers.
    async readKeys(places = factoryPlaces) {
      const size = ROWS * COLUMNS * 2, out = {};
      for (const place of places) {
        const b = new Uint8Array(size);
        for (let o = 0; o < size; o += 28) {
          const at = place * size + o, r = await this.request([CMD.block, at >> 8, at & 255, 28], [1, 2, 3]);
          b.set(r.slice(4, 32), o);
        }
        out[place] = Array.from({ length: ROWS * COLUMNS }, (_, i) => (b[i * 2] << 8) | b[i * 2 + 1]);
      }
      return out;
    }

    async readNames(places) {
      const out = {};
      for (const place of places.filter(isMine)) {
        const b = (await this.request([CMD.get, 0, 6, place], [1, 2, 3])).slice(4, 4 + NAME_BYTES), end = b.indexOf(0);
        out[place] = cutName(new TextDecoder().decode(end < 0 ? b : b.slice(0, end)));
      }
      return out;
    }

    // Answers the place that the keyboard gave it.
    async addLayer(place = ANY, name = '') {
      const r = await this.request([CMD.set, 0, 4, place, ...new TextEncoder().encode(cutName(name))], [1, 2, 3]);
      return r[4 + NAME_BYTES];
    }
    deleteLayer(place) { return this.request([CMD.set, 0, 5, place], [1, 2, 3]); }
    renameLayer(place, name) { return this.request([CMD.set, 0, 6, place, ...new TextEncoder().encode(cutName(name))], [1, 2, 3]); }

    setKey(layer, row, col, code) {
      return this.request([CMD.put, layer, row, col, code >> 8, code & 255], [1, 2, 3]);
    }

    async readLight() {
      const v = async (id) => this.request([CMD.get, LIGHT.channel, id], [1, 2]);
      const c = await v(LIGHT.color);
      return { mode: (await v(LIGHT.mode))[3], brightness: (await v(LIGHT.brightness))[3], speed: (await v(LIGHT.speed))[3], hue: c[3], saturation: c[4] };
    }

    async setLight(what, ...values) {
      await this.request([CMD.set, LIGHT.channel, LIGHT[what], ...values], [1, 2]);
    }

    saveLight() { return this.request([CMD.save, LIGHT.channel], [1]); }

    async readColors() {
      const all = [];
      for (let i = 0; i < LEDS; i += PER_PACKET) {
        const n = Math.min(PER_PACKET, LEDS - i);
        const r = await this.request([CMD.get, 0, 1, i, n], [1, 2, 3, 4]);
        for (let k = 0; k < n; k++) all.push([r[5 + k * 3], r[6 + k * 3], r[7 + k * 3]]);
      }
      return all;
    }

    // Sends only the chunks where some LED changed.
    async setColors(colors, leds) {
      for (const chunk of new Set(leds.map((l) => Math.floor(l / PER_PACKET)))) {
        const i = chunk * PER_PACKET, part = colors.slice(i, i + PER_PACKET);
        await this.request([CMD.set, 0, 1, i, part.length, ...part.flat()], [1, 2, 3, 4]);
      }
    }

    saveColors() { return this.request([CMD.save, 0], [1]); }

    // Macros share one memory. Answers { macros: [macro or null], total, interrupted }.
    async readMacros() {
      const count = (await this.request([CMD.macroCount]))[1], r = await this.request([CMD.macroSize]), total = r[1] << 8 | r[2];
      const b = this.macroBytes = new Uint8Array(total);
      for (let o = 0; o < total; o += 28) {
        const n = Math.min(28, total - o);
        b.set((await this.request([CMD.readMacros, o >> 8, o & 255, n], [1, 2, 3])).slice(4, 4 + n), o);
      }
      return { macros: decodeMacros(b, count), total, interrupted: b[total - 1] !== 0 };
    }

    // Sends only the parts that change. The last byte is not 0 until everything is there: meanwhile the keyboard plays nothing.
    async saveMacros(macros) {
      const old = this.macroBytes, b = new Uint8Array(old.length), bytes = encodeMacros(macros), end = b.length - 1;
      if (bytes.length > b.length) throw new KeyboardError(I18n.t('r.full'));
      b.set(bytes);
      const write = async (o, part) => { await this.request([CMD.writeMacros, o >> 8, o & 255, part.length, ...part], [1, 2, 3]); old.set(part, o); };
      await write(end, [1]);
      for (let o = 0; o < end; o += 28) {
        const part = b.slice(o, Math.min(o + 28, end));
        if (part.some((x, i) => x !== old[o + i])) await write(o, part);
      }
      await write(end, [0]);
    }

    close() { return this.link.close(); }
  }

  // ---- Real keyboard, over WebHID ----
  class HidLink {
    constructor(device) {
      this.device = device;
      this.listen = (e) => this.onReceive && this.onReceive(new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength));
      device.addEventListener('inputreport', this.listen);
    }
    send(b) { return this.device.sendReport(0, b); }
    async close() { this.device.removeEventListener('inputreport', this.listen); try { await this.device.close(); } catch (_) { /* already gone */ } }
  }

  // ---- Macros ----
  // A macro is { name, steps }, and each step is { text }, { key: code } or { wait: milliseconds }.
  // The bytes are explained in keymap.c of the firmware.
  const MACRO = 0x7700, END = 0, KEY = 1, WAIT = 2, UPPER = 3, NAME = 4;
  const LETTERS = new Set(DATA.codes.filter((c) => c[0] >= 0x8000).map((c) => c[0] & 0x7FFF).filter((u) => u < 0x300 || u > 0x36F)); // without the loose accents
  const utf8 = (text) => [...new TextEncoder().encode(text)];
  const sevenBits = (number, bytes) => Array.from({ length: bytes }, (_, i) => 0x80 | number >> 7 * (bytes - 1 - i) & 0x7F);
  // The bytes of one letter, or null if the keyboard cannot type it.
  function letterBytes(c) {
    if (/^[\n\t -~]$/.test(c) || LETTERS.has(c.codePointAt(0))) return utf8(c);
    const lower = c.toLowerCase();
    return lower !== c && LETTERS.has(lower.codePointAt(0)) ? [UPPER, ...utf8(lower)] : null;
  }
  const lettersOf = (text) => [...text.replace(/\r\n?/g, '\n').normalize('NFC')];
  const cannotType = (text) => [...new Set(lettersOf(text).filter((c) => !letterBytes(c)))];
  const stepBytes = (s) => (s.key !== undefined ? [KEY, ...sevenBits(s.key, 3)] : s.wait !== undefined ? [WAIT, ...sevenBits(Math.round(s.wait / 10), 2)] : lettersOf(s.text).flatMap(letterBytes));
  function encodeMacros(macros) {
    const bad = cannotType(macros.flatMap((m) => (m ? m.steps.map((s) => s.text || '') : [])).join(''));
    if (bad.length) throw new KeyboardError(I18n.t('r.cannot', { list: bad.join(' ') }));
    return macros.flatMap((m) => [...(m ? [...utf8(cutName(m.name)), NAME, ...m.steps.flatMap(stepBytes)] : []), END]);
  }
  function decodeMacros(b, count) {
    const out = []; let i = 0;
    const number = (n) => { let x = 0; while (n--) x = x << 7 | b[i++] & 0x7F; return x; };
    const read = (from) => new TextDecoder().decode(b.slice(from, i));
    while (out.length < count) {
      const start = i;
      while (i < b.length && b[i] > NAME) i++;
      if (b[i] !== NAME) { while (i < b.length && b[i] !== END) i++; i++; out.push(null); continue; }
      const macro = { name: read(start), steps: [] }; i++;
      const text = (x) => { const last = macro.steps.at(-1); if (last && last.text !== undefined) last.text += x; else macro.steps.push({ text: x }); };
      while (i < b.length && b[i] !== END) {
        const what = b[i];
        if (what === KEY) { i++; macro.steps.push({ key: number(3) }); } else if (what === WAIT) { i++; macro.steps.push({ wait: number(2) * 10 }); } else {
          if (what === UPPER) i++;
          const from = i++;
          while (i < b.length && (b[i] & 0xC0) === 0x80) i++; // the rest of the letter
          text(what === UPPER ? read(from).toUpperCase() : read(from));
        }
      }
      i++; out.push(macro);
    }
    return out;
  }
  // What a macro can press: plain keys, combinations and the shortcuts that change with the computer.
  const fitsMacro = (code) => (code > 3 && code < 0x2000) || (code >= 0x7E00 && code <= 0x7E09) || code === 0x7E11;

  const isTurtle = (d) => d.vendorId === VID && d.productId === PID && d.collections.some((c) => c.usagePage === PAGE && c.usage === USAGE);

  // Only the web version needs it: browsers make you choose the keyboard once. It has to be called from a click.
  const choose = () => root.navigator.hid.requestDevice({ filters: [{ vendorId: VID, productId: PID, usagePage: PAGE, usage: USAGE }] });

  async function search() {
    if (!root.navigator || !root.navigator.hid) return null;
    const device = (await root.navigator.hid.getDevices()).find(isTurtle);
    if (!device) return null;
    try { if (!device.opened) await device.open(); } catch (_) { throw new KeyboardError(I18n.t('x.open')); }
    return new Keyboard(new HidLink(device));
  }

  // ---- Fake keyboard for demo mode and tests ----
  const EACH = ROWS * COLUMNS * 2 + NAME_BYTES; // bytes of a layer
  class DemoLink {
    constructor() {
      this.keys = structuredClone(DATA.factory);
      this.names = {};
      this.light = { 1: [255], 2: [4], 3: [60], 4: [0, 255] };
      this.colors = Array.from({ length: LEDS }, () => [0x18, 0xC0, 0x58]);
      this.mac = true;
      this.side = 'L'; this.version = 1; this.loading = false;
      this.saves = 0;
      this.macros = new Uint8Array(2027); // the size of the real one
    }
    async send(p) {
      const d = p.slice(), place = () => [(d[1] << 8 | d[2]) / 2, d[3] / 2];
      const plain = (i) => this.keys[Math.floor(i / 84)][i % 84];
      const refuse = (reason) => { d[0] = 0xFF; d[LENGTH - 1] = reason; };
      const custom = d[1] === 0 && (d[0] === CMD.set || d[0] === CMD.get), set = d[0] === CMD.set, here = Boolean(this.keys[d[3]]);
      if (d[0] === CMD.version) { d[1] = 0; d[2] = 12; }
      else if (d[0] === CMD.block) { const [o, n] = place(); for (let i = 0; i < n; i++) { d[4 + i * 2] = plain(o + i) >> 8; d[5 + i * 2] = plain(o + i) & 255; } }
      else if (d[0] === CMD.put) { if (this.keys[d[1]]) this.keys[d[1]][d[2] * COLUMNS + d[3]] = d[4] << 8 | d[5]; else refuse(1); }
      else if (d[0] === CMD.save) this.saves++;
      else if (d[0] === CMD.macroCount) d[1] = 32;
      else if (d[0] === CMD.macroSize) { d[1] = this.macros.length >> 8; d[2] = this.macros.length & 255; }
      else if (d[0] === CMD.readMacros) d.set(this.macros.slice(d[1] << 8 | d[2], (d[1] << 8 | d[2]) + d[3]), 4);
      else if (d[0] === CMD.writeMacros) this.macros.set(d.slice(4, 4 + d[3]), d[1] << 8 | d[2]);
      else if (d[1] === 3 && d[0] === CMD.set) this.light[d[2]] = [d[3], d[4]];
      else if (d[1] === 3 && d[0] === CMD.get) d.set(this.light[d[2]], 3);
      else if (d[1] === 0 && d[2] === 2 && d[0] === CMD.get) {
        const places = Object.keys(this.keys), used = places.length * EACH, total = PLACES * EACH, bits = places.reduce((n, i) => n | 1 << i, 0);
        d.set([PROTOCOL, this.mac ? 1 : 0, LEDS, bits >>> 24, bits >>> 16, bits >>> 8, bits, used >> 8, used, total >> 8, total, EACH, this.side.charCodeAt(0), this.version], 3);
      } else if (custom && set && d[2] === 7) this.loading = true;
      else if (custom && set && d[2] === 4) this.create(d, refuse);
      else if (custom && set && d[2] === 5) { if (here && d[3] !== 0 && d[3] !== FN) this.remove(d[3]); else refuse(2); }
      else if (custom && d[2] === 6) { if (!here || !isMine(d[3])) refuse(2); else if (set) this.names[d[3]] = d.slice(4, 4 + NAME_BYTES); else d.set(this.names[d[3]], 4); }
      else if (d[1] === 0 && d[2] === 1 && d[3] + d[4] <= LEDS && d[4] <= PER_PACKET) {
        for (let k = 0; k < d[4]; k++) d[0] === CMD.set ? (this.colors[d[3] + k] = [...d.slice(5 + k * 3, 8 + k * 3)]) : d.set(this.colors[d[3] + k], 5 + k * 3);
      } else refuse(0);
      setTimeout(() => this.onReceive && this.onReceive(d), 1);
    }
    // The same as create_command() and delete_layer() in turtle.c.
    create(d, refuse) {
      let place = d[3];
      if (place === ANY) { place = FREE[0]; while (this.keys[place]) place++; if (!isMine(place)) return refuse(1); }
      if (place >= PLACES) return refuse(1);
      if (this.keys[place]) return refuse(2);
      this.keys[place] = isMine(place) ? Array(ROWS * COLUMNS).fill(1) : DATA.factory[place].slice();
      if (isMine(place)) this.names[place] = d.slice(4, 4 + NAME_BYTES);
      d[4 + NAME_BYTES] = place;
    }
    remove(place) {
      delete this.keys[place];
      if (isMine(place)) for (const codes of Object.values(this.keys)) codes.forEach((c, i) => { if (opens(c, place)) codes[i] = 0; });
    }
    async close() {}
  }

  // ---- What each key says ----
  const table = new Map(DATA.codes.map((c) => [c[0], c]));
  const MODS = [[1, 'Ctrl'], [2, 'Shift'], [4, 'Alt'], [8, 'Cmd']];

  // ---- Layers ----
  let layers = { places: factoryPlaces, names: {} };
  const useLayers = (places, names) => { layers = { places, names }; };
  const layerName = (i) => DATA.layers[i] || layers.names[i] || (i === NUM ? I18n.t('t.num') : String(i));
  // Codes that open a layer: kind + place.
  const TO = 0x5200, HOLD = 0x5220, TOGGLE = 0x5260, NEXT = 0x5280;
  const kindOf = (code) => (code >= TO && code < 0x52A0 ? code & ~31 : 0);
  const opens = (code, place) => [TO, HOLD, TOGGLE, NEXT].includes(kindOf(code)) && (code & 31) === place;
  // One key to go back to Dvorak, one to hold Fn, and three ways to open each of the others.
  const layerCodes = () => layers.places.flatMap((p) => (p === 0 ? [TO] : p === FN ? [HOLD | FN] : [HOLD | p, TOGGLE | p, NEXT | p]));
  function describeLayer(code) {
    const kind = kindOf(code), place = code & 31, layer = layerName(place);
    const text = kind === NEXT ? layer + ' 1×' : kind === HOLD && place !== FN ? layer + ' ↓' : layer;
    const textKey = !layers.places.includes(place) ? 'y.gone' : { [TO]: place ? 't.layerToggle' : 't.layerBase', [HOLD]: 't.layerHold', [TOGGLE]: 't.layerToggle' }[kind] || 'y.next';
    return { code, text, shift: null, name: I18n.t(textKey, { layer }), group: 'q.layers', gone: textKey === 'y.gone' };
  }

  let macros = [];
  const useMacros = (list) => { macros = list; };
  const macroName = (i) => macros[i].name || I18n.t('r.default', { n: i + 1 });
  const macroCodes = () => macros.flatMap((m, i) => (m ? [MACRO + i] : []));
  function describeMacro(code) {
    const i = code - MACRO, gone = !macros[i];
    return { code, text: gone ? '?' : macroName(i), shift: null, name: gone ? I18n.t('r.gone') : I18n.t('r.name', { macro: macroName(i) }), group: 'macros', gone };
  }

  function describe(code) {
    if (code >= MACRO && code <= MACRO + 0x7F) return describeMacro(code);
    const c = table.get(code);
    if (c) {
      const [, fixed, shift, textKey, group, decor] = c;
      const decorated = (x) => (typeof decor === 'string' ? decor.replace('{}', x) : x);
      const text = fixed || decorated(I18n.brief(textKey));
      const name = textKey ? (fixed ? fixed + '  ' + I18n.full(textKey) : decorated(I18n.full(textKey)).replace('◐', I18n.full(textKey))) : I18n.symbol(fixed) || fixed;
      return { code, text, shift, name, group };
    }
    if ([TO, HOLD, TOGGLE, NEXT].includes(kindOf(code))) return describeLayer(code);
    if (code >= 0x0100 && code <= 0x1FFF) { // combination: modifiers + key
      const base = table.get(code & 0xFF), m = (code >> 8) & 0x0F;
      const t = [...MODS.filter(([b]) => m & b).map(([, x]) => x), base ? describe(code & 0xFF).text : '?'].join('+');
      return { code, text: t, shift: null, name: t, group: null };
    }
    return { code, text: '?', shift: null, name: '0x' + code.toString(16).toUpperCase().padStart(4, '0'), group: null };
  }

  const place = new Map(DATA.layouts.keys.map((k, i) => [k, i]));
  // Plain and Shift text on each layer. On the Universal layer the computer layout decides.
  function legend(code, layer, layout) {
    const d = describe(code);
    if (layer === UNIVERSAL) {
      const l = DATA.layouts.list.find((x) => x[0] === layout), i = place.get(code);
      if (!l || i === undefined) return d;
      const x = l[2][i];
      return { ...d, text: (Array.isArray(x) ? x[0] : x) || d.text, shift: Array.isArray(x) ? x[1] : null, name: Array.isArray(x) ? x.join('  ') : x || d.name };
    }
    const override = layer === 1 ? DATA.shift.qwerty : layer === 0 || layer === NUM ? DATA.shift.dvorak : {};
    return { ...d, shift: override[code] !== undefined ? describe(override[code]).text : d.shift };
  }

  const api = { Keyboard, DemoLink, KeyboardError, search, choose, isTurtle, describe, legend, layerName, layerCodes, useLayers, useMacros, macroName, macroCodes, encodeMacros, decodeMacros, cannotType, fitsMacro, MACRO, opens, isMine, cutName, factoryPlaces, ANY, UNIVERSAL, FN, PLACES, FREE, ROWS, COLUMNS, LEDS };
  root.Turtle = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? Object.assign(window, { DATA: typeof DATA !== 'undefined' ? DATA : undefined }) : globalThis);
