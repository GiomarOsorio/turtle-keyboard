// main.js with a fake Electron: what the window is allowed to do.
const test = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const { EventEmitter } = require('node:events');
const main = require.resolve('../../main.js');

async function start({ platform = 'linux', lock = true, argv = [] } = {}) {
  const log = { opened: [], quits: 0, menus: [], windows: [] }, app = new EventEmitter(), ses = {};
  Object.assign(app, { requestSingleInstanceLock: () => lock, quit: () => { log.quits++; }, whenReady: async () => {} });
  class BrowserWindow extends EventEmitter {
    constructor(options) {
      super(); Object.assign(this, { options, shown: 0, restored: 0, focused: 0, minimized: false }); log.windows.push(this);
      this.webContents = Object.assign(new EventEmitter(), { setWindowOpenHandler: (f) => { this.openHandler = f; } });
    }
    show() { this.shown++; } isMinimized() { return this.minimized; } restore() { this.restored++; } focus() { this.focused++; }
    loadFile(file, extra) { this.loaded = [file, extra]; }
  }
  for (const k of ['setPermissionCheckHandler', 'setPermissionRequestHandler', 'setDevicePermissionHandler']) ses[k] = (f) => { ses[k.slice(3)] = f; };
  const electron = { app, BrowserWindow, session: { defaultSession: ses }, shell: { openExternal: (u) => log.opened.push(u) }, Menu: { setApplicationMenu: (m) => log.menus.push(m), buildFromTemplate: (t) => t } };
  const load = Module._load, oldPlatform = Object.getOwnPropertyDescriptor(process, 'platform'), oldArgv = process.argv;
  Module._load = (id, ...rest) => (id === 'electron' ? electron : load(id, ...rest));
  Object.defineProperty(process, 'platform', { value: platform, configurable: true }); process.argv = [...oldArgv.slice(0, 2), ...argv];
  const restore = () => { Module._load = load; Object.defineProperty(process, 'platform', oldPlatform); process.argv = oldArgv; };
  delete require.cache[main]; require(main); await new Promise((r) => setImmediate(r));
  return { app, ses, log, win: log.windows[0], restore };
}
const scenario = (name, options, run) => test(name, async () => { const s = await start(options); try { await run(s); } finally { s.restore(); } });

scenario('the page runs without Node, isolated and in a sandbox', {}, ({ win }) => {
  assert.deepEqual(win.options.webPreferences, { contextIsolation: true, nodeIntegration: false, sandbox: true });
  assert.ok(win.loaded[0].endsWith('index.html')); assert.deepEqual(win.loaded[1], {});
  win.emit('ready-to-show'); assert.equal(win.shown, 1);
});
scenario('it never navigates away nor opens windows; only https links go to the browser', {}, ({ win, log }) => {
  let stopped = 0; win.webContents.emit('will-navigate', { preventDefault: () => { stopped++; } }); assert.equal(stopped, 1);
  for (const url of ['https://example.com/', 'http://example.com/', 'file:///etc/passwd', 'javascript:alert(1)', 'httpsx://a']) assert.deepEqual(win.openHandler({ url }), { action: 'deny' });
  assert.deepEqual(log.opened, ['https://example.com/']);
});
scenario('permissions: only from the app itself, only for the Turtle and its boards', {}, ({ ses }) => {
  const check = (permission, origin, details = {}) => ses.PermissionCheckHandler(null, permission, origin, details);
  assert.equal(check('hid', 'file:///'), true); assert.equal(check('hid', 'https://evil.example', { securityOrigin: 'file:///' }), true);
  assert.equal(check('usb', 'file:///'), true); assert.equal(check('usb', 'https://evil.example'), false);
  assert.equal(check('hid', 'https://evil.example'), false); assert.equal(check('hid', undefined), false);
  for (const p of ['media', 'geolocation', 'notifications', 'serial', 'clipboard-read']) assert.equal(check(p, 'file:///'), false, p);
  let answer = null; ses.PermissionRequestHandler(null, 'media', (v) => { answer = v; }); assert.equal(answer, false);
  const device = (over = {}, d = {}) => ses.DevicePermissionHandler({ deviceType: 'hid', origin: 'file:///', device: { vendorId: 0xFEED, productId: 0x7654, ...d }, ...over });
  assert.equal(device(), true); assert.equal(device({ deviceType: 'usb' }), false); assert.equal(device({ origin: 'https://evil.example' }), false);
  const board = (over = {}, d = {}) => device({ deviceType: 'usb', ...over }, { vendorId: 0x2E8A, productId: 3, ...d });
  assert.equal(board(), true); assert.equal(board({}, { productId: 0xF }), true); assert.equal(board({}, { productId: 0xA }), false); assert.equal(board({}, { vendorId: 1 }), false);
  assert.equal(board({ origin: 'https://evil.example' }), false); assert.equal(board({ deviceType: 'hid' }), false); assert.equal(board({ deviceType: 'serial' }), false);
  assert.equal(device({}, { vendorId: 1 }), false); assert.equal(device({}, { productId: 1 }), false);
});
scenario('a second copy focuses the first one', {}, ({ app, win }) => {
  app.emit('second-instance'); assert.deepEqual([win.restored, win.focused], [0, 1]);
  win.minimized = true; app.emit('second-instance'); assert.deepEqual([win.restored, win.focused], [1, 2]);
  win.emit('closed'); app.emit('second-instance'); assert.equal(win.focused, 2);
});
scenario('the second copy quits by itself', { lock: false }, ({ log }) => assert.equal(log.quits, 1));
scenario('demo mode', { argv: ['--demo'] }, ({ win }) => assert.deepEqual(win.loaded[1], { hash: 'demo' }));
scenario('Linux: no menu, and it quits with the last window', {}, ({ app, log }) => { assert.deepEqual(log.menus, [null]); app.emit('window-all-closed'); assert.equal(log.quits, 1); });
scenario('Mac: a menu, it stays open and comes back from the Dock', { platform: 'darwin' }, ({ app, log, win }) => {
  assert.deepEqual(log.menus[0].map((m) => m.role), ['appMenu', 'editMenu', 'windowMenu']);
  app.emit('window-all-closed'); assert.equal(log.quits, 0);
  app.emit('activate'); assert.equal(log.windows.length, 1);
  win.emit('closed'); app.emit('activate'); assert.equal(log.windows.length, 2);
});
