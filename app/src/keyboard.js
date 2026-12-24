// Talks to the Turtle over USB (raw HID, 32 bytes, VIA protocol).
(function (root) {
  const DATA = root.DATA || require('./data.js');
  const I18n = root.I18n || require('./i18n.js');
  const PROTOCOL = 2;

  const VID = 0xFEED, PID = 0x7654, PAGE = 0xFF60, USAGE = 0x61, LENGTH = 32;
  const ROWS = 12, COLUMNS = 7, LAYERS = 7, LEDS = 76, PER_PACKET = 9;
  const CMD = { version: 1, put: 5, reset: 6, set: 7, get: 8, save: 9, layers: 17, block: 18 };
  const LIGHT = { channel: 3, brightness: 1, mode: 2, speed: 3, color: 4 };

  class KeyboardError extends Error {}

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
          d[0] === 0xFF ? e.fail(new KeyboardError(I18n.t('x.firmware'))) : e.ready(d);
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
        }, 1000);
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
      return { protocol: r[3], mac: r[4] === 1 };
    }

    async readKeys() {
      const total = LAYERS * ROWS * COLUMNS * 2, b = new Uint8Array(total);
      for (let o = 0; o < total; o += 28) {
        const n = Math.min(28, total - o);
        const r = await this.request([CMD.block, o >> 8, o & 255, n], [1, 2, 3]);
        b.set(r.slice(4, 4 + n), o);
      }
      return Array.from({ length: LAYERS }, (_, c) => Array.from({ length: ROWS * COLUMNS }, (_, i) => {
        const p = (c * ROWS * COLUMNS + i) * 2;
        return (b[p] << 8) | b[p + 1];
      }));
    }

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

  const isTurtle = (d) => d.vendorId === VID && d.productId === PID && d.collections.some((c) => c.usagePage === PAGE && c.usage === USAGE);

  async function search() {
    if (!root.navigator || !root.navigator.hid) return null;
    const device = (await root.navigator.hid.getDevices()).find(isTurtle);
    if (!device) return null;
    try { if (!device.opened) await device.open(); } catch (_) { throw new KeyboardError(I18n.t('x.open')); }
    return new Keyboard(new HidLink(device));
  }

  // ---- Fake keyboard for demo mode and tests ----
  class DemoLink {
    constructor() {
      this.keys = DATA.factory.map((c) => c.slice());
      this.light = { 1: [255], 2: [4], 3: [60], 4: [0, 255] };
      this.colors = Array.from({ length: LEDS }, () => [0x18, 0xC0, 0x58]);
      this.mac = true;
      this.saves = 0;
    }
    async send(p) {
      const d = p.slice(), place = () => [(d[1] << 8 | d[2]) / 2, d[3] / 2];
      const plain = (i) => this.keys[Math.floor(i / 84)][i % 84];
      if (d[0] === CMD.version) { d[1] = 0; d[2] = 12; }
      else if (d[0] === CMD.block) { const [o, n] = place(); for (let i = 0; i < n; i++) { d[4 + i * 2] = plain(o + i) >> 8; d[5 + i * 2] = plain(o + i) & 255; } }
      else if (d[0] === CMD.put) this.keys[d[1]][d[2] * COLUMNS + d[3]] = d[4] << 8 | d[5];
      else if (d[0] === CMD.save) this.saves++;
      else if (d[1] === 3 && d[0] === CMD.set) this.light[d[2]] = [d[3], d[4]];
      else if (d[1] === 3 && d[0] === CMD.get) d.set(this.light[d[2]], 3);
      else if (d[1] === 0 && d[2] === 2 && d[0] === CMD.get) d.set([PROTOCOL, this.mac ? 1 : 0, LEDS], 3);
      else if (d[1] === 0 && d[2] === 1 && d[3] + d[4] <= LEDS && d[4] <= PER_PACKET) {
        for (let k = 0; k < d[4]; k++) d[0] === CMD.set ? (this.colors[d[3] + k] = [...d.slice(5 + k * 3, 8 + k * 3)]) : d.set(this.colors[d[3] + k], 5 + k * 3);
      } else d[0] = 0xFF;
      setTimeout(() => this.onReceive && this.onReceive(d), 1);
    }
    async close() {}
  }

  // ---- What each key says ----
  const table = new Map(DATA.codes.map((c) => [c[0], c]));
  const MODS = [[1, 'Ctrl'], [2, 'Shift'], [4, 'Alt'], [8, 'Cmd']];
  const layerName = (i) => DATA.layers[i] || I18n.t('t.num');

  function describe(code) {
    const c = table.get(code);
    if (c) {
      const [, fixed, shift, textKey, group, decor] = c;
      if (group === 'q.layers') return { code, text: fixed || I18n.t('t.num'), shift: null, name: I18n.t(textKey, { layer: layerName(decor) }), group };
      const decorated = (x) => (typeof decor === 'string' ? decor.replace('{}', x) : x);
      const text = fixed || decorated(I18n.brief(textKey));
      const name = textKey ? (fixed ? fixed + '  ' + I18n.full(textKey) : decorated(I18n.full(textKey)).replace('◐', I18n.full(textKey))) : I18n.symbol(fixed) || fixed;
      return { code, text, shift, name, group };
    }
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
    if (layer === 3) {
      const l = DATA.layouts.list.find((x) => x[0] === layout), i = place.get(code);
      if (!l || i === undefined) return d;
      const x = l[2][i];
      return { ...d, text: (Array.isArray(x) ? x[0] : x) || d.text, shift: Array.isArray(x) ? x[1] : null, name: Array.isArray(x) ? x.join('  ') : x || d.name };
    }
    const override = layer === 1 ? DATA.shift.qwerty : layer === 0 || layer === 4 ? DATA.shift.dvorak : {};
    return { ...d, shift: override[code] !== undefined ? describe(override[code]).text : d.shift };
  }

  const api = { Keyboard, DemoLink, KeyboardError, search, isTurtle, describe, legend, layerName, ROWS, COLUMNS, LAYERS, LEDS };
  root.Turtle = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? Object.assign(window, { DATA: typeof DATA !== 'undefined' ? DATA : undefined }) : globalThis);
