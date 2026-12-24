// Puts the firmware of both halves inside the app: node build/firmware.js folder-with-the-uf2-files
// It writes src/firmware.js, which is not in the repository. Without it, the app works but cannot install the firmware.
const fs = require('node:fs');
const path = require('node:path');
const { identify, NEEDED } = require('../src/board.js');

// The program inside a .uf2 file: https://github.com/microsoft/uf2
function programOf(file, name) {
  const wrong = (why) => { throw new Error(`${name}: ${why}`); };
  if (!file.length || file.length % 512) wrong('not a .uf2 file');
  const out = new Uint8Array(file.length / 2);
  for (let n = 0; n * 512 < file.length; n++) {
    const b = file.subarray(n * 512, n * 512 + 512), word = (i) => b.readUInt32LE(i * 4);
    if (word(0) !== 0x0A324655 || word(1) !== 0x9E5D5157 || b.readUInt32LE(508) !== 0x0AB16F30) wrong('not a .uf2 file');
    if (word(7) !== 0xE48BFF56) wrong('not for the RP2040');
    if (word(3) !== 0x10000000 + n * 256 || word(4) !== 256) wrong('the program has holes');
    out.set(b.subarray(32, 288), n * 256);
  }
  return out;
}
function pack(folder, out = path.join(__dirname, '../src/firmware.js')) {
  const found = {}; let version;
  for (const [side, letter] of [['left', 'L'], ['right', 'R']]) {
    const name = `turtle-${side}.uf2`, program = programOf(fs.readFileSync(path.join(folder, name)), name), id = identify(program);
    if (!id || id.side !== letter) throw new Error(`${name}: not the firmware of the ${side} half`);
    if (version && version !== id.version) throw new Error('the halves have different versions');
    if (program.length > NEEDED - 32 * 1024) throw new Error(`${name}: it does not fit in the board`);
    version = id.version; found[letter] = Buffer.from(program).toString('base64');
  }
  fs.writeFileSync(out, `// Made by build/firmware.js. Firmware of the Turtle Keyboard, GPL-2.0-or-later. Its code is in firmware/ of
// https://github.com/GiomarOsorio/turtle-keyboard and in https://github.com/qmk/qmk_firmware
window.TURTLE_FIRMWARE = ${JSON.stringify({ version, ...found })};\n`);
  return version;
}
if (require.main === module) console.log(`Firmware ${pack(process.argv[2] || path.join(__dirname, '../dist/firmware'))} is in the app`);
module.exports = { pack, programOf };
