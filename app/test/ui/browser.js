// Opens the interface in Chromium with a fake Turtle behind WebHID, and measures the coverage of src/app.js.
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const os = require('node:os');
const { chromium } = require('playwright');
const build = require('../../web/build.js');
const { fakeBoard, fakeProgram } = require('../fake-board.js');

const SRC = path.join(__dirname, '../../src'), INDEX = 'file://' + path.join(SRC, 'index.html'), APP = path.join(SRC, 'app.js');

// Runs inside the page, before the app. window.turtle controls the fake device.
function fakeHid() {
  let device = null;
  const state = window.turtle = { present: false, openError: null, silent: false, sim: null, offered: false };
  class Device extends EventTarget {
    constructor() { super(); this.vendorId = 0xFEED; this.productId = 0x7654; this.collections = [{ usagePage: 0xFF60, usage: 0x61 }]; this.opened = false; }
    async open() { if (state.openError) throw new Error(state.openError); this.opened = true; }
    async close() { this.opened = false; }
    async sendReport(_id, bytes) {
      if (!this.opened) throw new Error('closed');
      if (state.silent) return;
      if (!state.sim) { state.sim = new window.Turtle.DemoLink(); state.sim.mac = false; }
      state.sim.onReceive = (d) => this.dispatchEvent(Object.assign(new Event('inputreport'), { data: new DataView(d.buffer) }));
      await state.sim.send(new Uint8Array(bytes));
      if (state.sim.loading) { state.sim.loading = false; setTimeout(() => { state.unplug(); state.board = window.fakeBoard({ content: state.program }); }, 20); }
    }
  }
  const hid = Object.assign(new EventTarget(), { getDevices: async () => (state.present ? [device ||= new Device()] : []),
    requestDevice: async () => { if (!state.offered) return []; state.present = true; return hid.getDevices(); } });
  Object.defineProperty(navigator, 'hid', { value: hid, configurable: true });
  const fire = (type, d) => hid.dispatchEvent(Object.assign(new Event(type), { device: d }));
  state.plug = () => { state.present = true; device = new Device(); fire('connect', device); };
  state.unplug = () => { const d = device; state.present = false; device = null; fire('disconnect', d); };
  // Its boards in loading mode, over WebUSB. On the web they are not seen until they are chosen.
  const usb = { getDevices: async () => (state.board && !state.hidden ? [state.board] : []),
    requestDevice: async () => { if (!state.board) throw new Error('cancelled'); state.hidden = false; return state.board; } };
  Object.defineProperty(navigator, 'usb', { get: () => (state.noUsb ? undefined : usb), configurable: true });
  state.foreign = (type) => fire(type, { vendorId: 1, productId: 1, collections: [] });
}

// The web version, built and served as in production: http, not files.
const TYPES = { html: 'text/html', js: 'text/javascript', css: 'text/css', jpg: 'image/jpeg', png: 'image/png', ttf: 'font/ttf', webmanifest: 'application/manifest+json' };
let site;
async function web() {
  if (site) return site;
  const root = build(fs.mkdtempSync(path.join(os.tmpdir(), 'turtle-web-')), FIRMWARE), dir = path.join(root, 'program');
  const server = http.createServer((req, res) => {
    const name = path.normalize(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html');
    fs.readFile(path.join(root, name), (error, data) => { res.writeHead(error ? 404 : 200, { 'Content-Type': TYPES[name.split('.').pop()] || 'text/plain' }); res.end(data); });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  return site = { url: `http://127.0.0.1:${server.address().port}/program/`, dir, close: () => { server.closeAllConnections(); server.close(); fs.rmSync(root, { recursive: true, force: true }); } };
}

// The firmware of the tests is one version ahead of the fake keyboard.
const base64 = (x) => Buffer.from(x).toString('base64');
const FIRMWARE = `window.TURTLE_FIRMWARE = ${JSON.stringify({ version: 2, L: base64(fakeProgram('L', 2)), R: base64(fakeProgram('R', 2)) })};`;

let browser;
const source = fs.readFileSync(APP, 'utf8'), hit = new Uint8Array(source.length);

async function open({ hash = '', init, plugged = true, hid = true, onWeb = false, firmware = true, ...options } = {}) {
  browser ||= await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
  const context = await browser.newContext({ viewport: { width: 1240, height: 800 }, locale: 'en-US', colorScheme: 'light', ...options });
  await context.addInitScript({ content: `window.fakeBoard = ${fakeBoard}; window.fakeProgram = ${fakeProgram};` });
  if (hid) await context.addInitScript(fakeHid);
  if (hid && plugged) await context.addInitScript(() => { window.turtle.present = true; });
  if (init) await context.addInitScript(init);
  const start = onWeb ? (await web()).url : INDEX;
  if (!onWeb) await context.route(/\/firmware\.js$/, (r) => r.fulfill({ contentType: 'text/javascript', body: firmware ? FIRMWARE : 'window.TURTLE_FIRMWARE = null;' }));
  const page = await context.newPage(), errors = [], requests = [];
  page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', (r) => { if (!/^(file|blob|data):/.test(r.url()) && !(onWeb && r.url().startsWith(new URL(start).origin))) requests.push(r.url()); });
  await page.coverage.startJSCoverage({ resetOnNavigation: false });
  await page.goto(start + hash);
  return Object.assign(page, {
    errors, requests,
    key: (name) => page.locator(`.key[aria-label="${name}"]`).first(),
    // A reload throws away the coverage of the old page, so it is counted first.
    async reloadCounted() { mark(await page.coverage.stopJSCoverage()); await page.coverage.startJSCoverage({ resetOnNavigation: false }); await page.reload(); },
    async finish() { mark(await page.coverage.stopJSCoverage()); await context.close(); },
  });
}
// V8 gives nested ranges: the inner one decides. A character counts if any run went through it.
function mark(entries) {
  for (const entry of entries.filter((e) => e.url.endsWith('/app.js'))) {
    const count = new Uint32Array(source.length).fill(1);
    for (const f of entry.functions) for (const r of f.ranges) count.fill(r.count, r.startOffset, r.endOffset);
    count.forEach((c, i) => { if (c) hit[i] = 1; });
  }
}
// Pieces of code that no test reached: [line, text].
function uncovered() {
  const out = [];
  for (let i = 0; i < source.length; i++) {
    if (hit[i]) continue;
    let j = i; while (j < source.length && !hit[j]) j++;
    const text = source.slice(i, j).replace(/\/\*.*?\*\//gs, '');
    if (/[^\s(){}\[\];,]/.test(text)) out.push([source.slice(0, i).split('\n').length, text.trim().slice(0, 140)]);
    i = j;
  }
  return out;
}
const percent = () => { let all = 0, done = 0; for (let i = 0; i < source.length; i++) if (/\S/.test(source[i])) { all++; done += hit[i]; } return 100 * done / all; };
const close = async () => { if (browser) await browser.close(); if (site) site.close(); browser = site = null; };

module.exports = { open, close, web, uncovered, percent };
