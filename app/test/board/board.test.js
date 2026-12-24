// Installs the real firmware on an emulated RP2040, with the code that every one of those chips has inside. Nothing is pretended
// between the app and the chip but the cable. It needs the two .uf2 files inside the app: see build/firmware.js.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { Chip, Flash } = require('./chip.js');
const { Board, bytesOf } = require('../../src/board.js');
require('../../src/i18n.js');
const { Keyboard } = require('../../src/keyboard.js');

const MB = 1024 * 1024, SETTINGS = 2 * MB - 32 * 1024;
// The boot ROM is downloaded, not copied here, because a part of it has its own license.
const ROM = path.join(__dirname, '../../dist/rom/rp2040-b2.elf'), URL = 'https://github.com/raspberrypi/pico-bootrom-rp2040/releases/download/b2/b2.elf', SHA256 = '3a3c4c617d83bc9b910a6fa7bfdffa11ce26ff89370271d861507be821cc49aa';
let rom, firmware;
test.before(async () => {
  if (!fs.existsSync(ROM)) { fs.mkdirSync(path.dirname(ROM), { recursive: true }); fs.writeFileSync(ROM, Buffer.from(await (await fetch(URL)).arrayBuffer())); }
  rom = fs.readFileSync(ROM); assert.equal(createHash('sha256').update(rom).digest('hex'), SHA256, 'the ROM is not the official one');
  const window = {}; new Function('window', fs.readFileSync(path.join(__dirname, '../../src/firmware.js'), 'utf8'))(window); firmware = window.TURTLE_FIRMWARE;
});

const chipOf = (size) => { const flash = new Flash(size * MB), chip = new Chip(rom, flash); chip.power(true); return { flash, chip }; };
const boardOf = async (chip) => { const board = new Board(chip.device()); await board.open(); return board; };
async function keyboardOf(chip) {
  const device = chip.device(); assert.deepEqual([device.vendorId, device.productId], [0xFEED, 0x7654]);
  await device.selectConfiguration(1); chip.run(1500); // the first time it writes the factory keys
  return new Keyboard({ async send(b) { chip.packet(3, b); const answer = chip.packet(2); queueMicrotask(() => this.onReceive(answer)); }, async close() {} });
}

for (const [size, side] of [[2, 'L'], [4, 'R'], [16, 'L']]) test(`a board with ${size} MB: installs, checks and restarts`, async () => {
  const { flash, chip } = chipOf(size); flash.mem.fill(0x5A, SETTINGS, 2 * MB);
  for (let i = 0; i < 300 * 1024; i++) flash.mem[i] = (i * 31 + (i >> 8)) & 255; // another program
  const before = flash.mem.slice(), board = await boardOf(chip), program = bytesOf(firmware[side]), seen = [];
  assert.deepEqual(await board.inspect(), { size: size * MB, firmware: null }); assert.deepEqual(flash.mem, before); // looking changes nothing
  await board.install(program, (n) => seen.push(n));
  assert.deepEqual(flash.mem.slice(0, program.length), program); assert.ok(flash.mem.subarray(SETTINGS, 2 * MB).every((x) => x === 0x5A));
  const end = Math.ceil(program.length / 4096) * 4096; assert.deepEqual(flash.mem.slice(end), before.slice(end)); // only what it needs
  assert.deepEqual(flash.problems, []); assert.deepEqual([seen.at(-1), seen.every((n, i) => !i || n > seen[i - 1])], [1, true]);
  assert.deepEqual(await board.inspect(), { size: size * MB, firmware: { side, version: firmware.version } });
  await board.restart(); assert.equal(chip.restarted, false); chip.run(600); assert.equal(chip.restarted, true);
});
test('a board without space is refused, empty or not', async () => {
  const { flash, chip } = chipOf(1), board = await boardOf(chip);
  await assert.rejects(board.install(bytesOf(firmware.L)), { reason: 'small' }); assert.ok(flash.mem.every((x) => x === 0xFF));
  flash.mem.set(bytesOf(firmware.L)); await assert.rejects(board.inspect(), { reason: 'small' });
});
test('the cable comes out halfway: the board waits in loading mode, without holding any button', async () => {
  const { chip, flash } = chipOf(2), board = await boardOf(chip); flash.mem.set(bytesOf(firmware.R));
  await assert.rejects(board.install(bytesOf(firmware.L), (n) => { if (n > 0.55) throw new Error('unplugged'); }), /unplugged/);
  chip.power(); const again = await boardOf(chip); assert.deepEqual(await again.inspect(), { size: null, firmware: null });
  await again.install(bytesOf(firmware.L)); assert.deepEqual((await again.inspect()).firmware, { side: 'L', version: firmware.version });
});
test('from an empty board to a keyboard that is updated from the app and keeps its keys', async () => {
  const { chip, flash } = chipOf(2), install = async () => { const board = await boardOf(chip); await board.install(bytesOf(firmware.L)); await board.restart(); chip.run(600); chip.restart(); };
  await install(); let keyboard = await keyboardOf(chip);
  const info = await keyboard.check(); assert.deepEqual([info.side, info.version, info.layers.length], ['L', firmware.version, 6]);
  await keyboard.setKey(0, 2, 1, 0x1D); await keyboard.addLayer(undefined, 'Games');
  await keyboard.loadingMode(); chip.run(5000); chip.restart(); // to the loading mode by itself
  await install(); keyboard = await keyboardOf(chip);
  assert.equal((await keyboard.readKeys([0]))[0][2 * 7 + 1], 0x1D); assert.deepEqual(await keyboard.readNames([4]), { 4: 'Games' }); assert.deepEqual(flash.problems, []);
});
