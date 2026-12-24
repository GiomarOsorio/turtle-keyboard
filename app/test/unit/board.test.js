const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { Board, find, choose, identify, uf2, bytesOf } = require('../../src/board.js');
const { pack, programOf } = require('../../build/firmware.js');
const { fakeBoard, fakeProgram } = require('../fake-board.js');

const MB = 1024 * 1024, LEFT = fakeProgram('L', 1), SETTINGS = 2 * MB - 32 * 1024;
const opened = async (options) => { const device = fakeBoard(options), board = new Board(device); await board.open(); return { device, board }; };
const breaks = (device, what, id, result) => { device.tamper = (w, i) => { if (w === what && i === id) { if (result instanceof Error) throw result; return result; } return undefined; }; };

test('knows its own firmware, and only that one', () => {
  assert.deepEqual(identify(LEFT), { side: 'L', version: 1 }); assert.deepEqual(identify(fakeProgram('R', 200)), { side: 'R', version: 200 });
  const text = (x) => Uint8Array.from(x, (c) => c.charCodeAt(0));
  for (const x of ['', 'T', 'TurtleKeyboard', 'TurtleKeyboardFirmware:', 'TurtleKeyboardFirmware:L', 'TurtleKeyboardFirmware:X1', 'turtlekeyboardfirmware:L1']) assert.equal(identify(text(x)), null, x);
  assert.deepEqual(identify(text('TurtleKeyboardFirmware:X.TurtleKeyboardFirmware:R1')), { side: 'R', version: 49 });
});
test('looks at a board without changing it', async () => {
  for (const [size, content, firmware] of [[2, LEFT, { side: 'L', version: 1 }], [16, fakeProgram('R', 9), { side: 'R', version: 9 }], [4, fakeProgram('X', 1, 300 * 1024), null]]) {
    const { device, board } = await opened({ size: size * MB, content }), before = device.mem.slice();
    assert.deepEqual(await board.inspect(), { size: size * MB, firmware }); assert.deepEqual(device.mem, before);
  }
  assert.deepEqual(await (await opened({ configured: true })).board.inspect(), { size: null, firmware: null });
});
test('installs, checks, keeps the settings and restarts', async () => {
  const { device, board } = await opened({ content: fakeProgram('X', 1, 300 * 1024) }), seen = []; device.mem.fill(0x5A, SETTINGS);
  const rest = device.mem.slice(LEFT.length);
  await board.install(LEFT, (n) => seen.push(n));
  assert.deepEqual(device.mem.slice(0, LEFT.length), LEFT); assert.deepEqual(device.mem.slice(LEFT.length), rest);
  assert.equal(seen.length, 6); assert.equal(seen.at(-1), 1); assert.deepEqual(seen, [...seen].sort());
  await board.restart(); assert.equal(device.restarted, true); await board.close(); assert.equal(device.opened, false);
  const empty = await opened(); await empty.board.install(LEFT); assert.deepEqual(await empty.board.inspect(), { size: 2 * MB, firmware: { side: 'L', version: 1 } });
});
test('refuses another chip and a small memory', async () => {
  await assert.rejects(new Board(fakeBoard({ productId: 0xF })).open(), { reason: 'chip' });
  const small = await opened({ size: MB, content: LEFT }); await assert.rejects(small.board.inspect(), { reason: 'small' }); assert.deepEqual(small.device.mem.slice(0, LEFT.length), LEFT);
  const empty = await opened({ size: MB }); await assert.rejects(empty.board.install(LEFT), { reason: 'small' }); assert.ok(empty.device.mem.every((x) => x === 0xFF));
  const { device, board } = await opened({ content: LEFT }); await assert.rejects(board.install(new Uint8Array(SETTINGS + 1)), { reason: 'small' }); assert.deepEqual(device.mem.slice(0, LEFT.length), LEFT);
});
test('says what went wrong', async () => {
  const busy = fakeBoard(); breaks(busy, 'open', 0, new Error('busy')); await assert.rejects(new Board(busy).open(), { reason: 'open', message: 'busy' });
  for (const [what, result] of [['out', new Error('unplugged')], ['out', { status: 'stall' }], ['in', { status: 'ok', data: new DataView(new ArrayBuffer(7)) }]]) {
    const { device, board } = await opened({ content: LEFT }); breaks(device, what, 0x84, result); await assert.rejects(board.inspect(), { reason: 'lost' });
  }
  const { device, board } = await opened(); breaks(device, 'out', 2, new Error('gone')); breaks(device, 'close', 0, new Error('gone')); await board.close();
  breaks(device, 'out', 2, new Error('gone')); await board.restart(); // the board restarted before it could answer
});
test('a board that stores something else has no program at the end', async () => {
  const { device, board } = await opened(); let writes = 0;
  device.tamper = (what, id) => { if (what === 'in' && id === 5 && ++writes === 3) device.mem[17000] ^= 1; };
  await assert.rejects(board.install(LEFT), { reason: 'verify' }); assert.ok(device.mem.subarray(0, 4096).every((x) => x === 0xFF));
});
test('a board that stops answering is not waited for forever', async (t) => {
  const { device, board } = await opened({ content: LEFT }); device.tamper = () => new Promise(() => {});
  t.mock.timers.enable({ apis: ['setTimeout'] }); const wait = assert.rejects(board.inspect(), { reason: 'lost' }); t.mock.timers.tick(10000); await wait;
});
test('finds the board, or lets you choose it', async (t) => {
  const real = Object.getOwnPropertyDescriptor(globalThis, 'navigator'); t.after(() => Object.defineProperty(globalThis, 'navigator', real));
  const browser = (navigator) => Object.defineProperty(globalThis, 'navigator', { value: navigator, configurable: true });
  const other = { vendorId: 1, productId: 3 }, pico = { vendorId: 0x2E8A, productId: 0xA }, board = fakeBoard();
  browser(undefined); assert.equal(await find(), null); browser({}); assert.equal(await find(), null);
  browser({ usb: { getDevices: async () => [other, pico] } }); assert.equal(await find(), null);
  browser({ usb: { getDevices: async () => [other, board] } }); assert.equal((await find()).device, board);
  browser({ usb: { getDevices: async () => [{ ...board, productId: 0xF }] } }); assert.equal((await find()).device.productId, 0xF); // to say that it is not the right chip
  let asked; browser({ usb: { requestDevice: async (x) => { asked = x; return board; } } }); assert.equal((await choose()).device, board);
  assert.deepEqual(asked, { filters: [{ vendorId: 0x2E8A, productId: 3 }, { vendorId: 0x2E8A, productId: 0xF }] });
  browser({ usb: { requestDevice: async () => { throw new Error('cancelled'); } } }); assert.equal(await choose(), null);
});
test('the .uf2 file has the same program, and the app only takes the right ones', (t) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'turtle-uf2-')), out = path.join(folder, 'firmware.js'); t.after(() => fs.rmSync(folder, { recursive: true }));
  const put = (side, content) => fs.writeFileSync(path.join(folder, `turtle-${side}.uf2`), content), RIGHT = fakeProgram('R', 1), good = Buffer.from(uf2(LEFT));
  assert.deepEqual(programOf(good, 'x'), LEFT); assert.equal(uf2(new Uint8Array(257)).length, 1024);
  put('left', good); put('right', uf2(RIGHT)); assert.equal(pack(folder, out), 1);
  const window = {}; new Function('window', fs.readFileSync(out, 'utf8'))(window); assert.deepEqual([window.TURTLE_FIRMWARE.version, bytesOf(window.TURTLE_FIRMWARE.L), bytesOf(window.TURTLE_FIRMWARE.R)], [1, LEFT, RIGHT]);
  const changed = (o, x) => { const b = Buffer.from(good); b.writeUInt32LE(x, o); return b; };
  for (const [content, why] of [['', /not a/], ['x', /not a/], [changed(0, 1), /not a/], [changed(28, 1), /RP2040/], [changed(512 + 12, 0x10000200), /holes/], [uf2(RIGHT), /left half/], [uf2(new Uint8Array(512)), /left half/], [uf2(fakeProgram('L', 2)), /different/], [uf2(fakeProgram('L', 1, 2 * MB)), /fit/]]) {
    put('left', content); assert.throws(() => pack(folder, out), why);
  }
});
