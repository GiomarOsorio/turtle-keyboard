// Installs the firmware on an RP2040 board in loading mode, over WebUSB.
// It speaks PICOBOOT, which is in the permanent memory of the chip: a failed installation never breaks the board.
// https://github.com/raspberrypi/pico-sdk/blob/master/src/common/boot_picoboot_headers/include/boot/picoboot.h
(function (root) {
  const RASPBERRY = 0x2E8A, RP2040 = 0x0003, RP2350 = 0x000F;
  const FLASH = 0x10000000, PAGE = 256, SECTOR = 4096, PIECE = 4 * SECTOR, MB = 1024 * 1024;
  const NEEDED = 2 * MB, SAVED = 32 * 1024; // the keyboard saves its settings at the end of the first 2 MB: config.h of the firmware
  const MAGIC = 0x431FD10B, CMD = { exclusive: 1, restart: 2, erase: 3, read: 0x84, write: 5, exitXip: 6 };
  const ID = 'TurtleKeyboardFirmware:'; // then the half and the version: turtle.c
  const PATIENCE = 10000;

  // reason: 'open', 'chip', 'small', 'lost' or 'verify'. The app has a text for each one.
  class BoardError extends Error { constructor(reason, detail = '') { super(detail || reason); this.reason = reason; } }

  const bytesOf = (base64) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
  // Which firmware is this? { side: 'L' or 'R', version }, or null if it is not the one of the Turtle.
  function identify(bytes) {
    const text = Array.from(ID, (c) => c.charCodeAt(0));
    for (let i = bytes.indexOf(text[0]); i >= 0 && i + text.length + 2 <= bytes.length; i = bytes.indexOf(text[0], i + 1)) {
      if (!text.every((c, k) => bytes[i + k] === c)) continue;
      const side = String.fromCharCode(bytes[i + text.length]);
      if (side === 'L' || side === 'R') return { side, version: bytes[i + text.length + 1] };
    }
    return null;
  }

  // The same program as a .uf2 file, to copy it to the RPI-RP2 drive by hand.
  function uf2(image) {
    const total = Math.ceil(image.length / PAGE), out = new Uint8Array(total * 512), v = new DataView(out.buffer);
    for (let n = 0; n < total; n++) {
      const at = n * 512;
      [0x0A324655, 0x9E5D5157, 0x2000, FLASH + n * PAGE, PAGE, n, total, 0xE48BFF56].forEach((x, i) => v.setUint32(at + i * 4, x, true));
      out.set(image.subarray(n * PAGE, (n + 1) * PAGE), at + 32);
      v.setUint32(at + 508, 0x0AB16F30, true);
    }
    return out;
  }

  class Board {
    constructor(device) { this.device = device; this.token = 0; }

    // Everything that goes over the cable passes here: a board that is unplugged or stops answering is always the same error.
    usb(what, ...details) {
      let timer;
      const late = new Promise((_, fail) => { timer = setTimeout(() => fail(new BoardError('lost', what + ': no answer')), PATIENCE); });
      const call = async () => {
        const r = await this.device[what](...details);
        if (r && r.status && r.status !== 'ok') throw new Error(`${what}: ${r.status}`);
        return r;
      };
      return Promise.race([call().catch((x) => { throw new BoardError('lost', x.message); }), late]).finally(() => clearTimeout(timer));
    }

    async open() {
      const d = this.device;
      if (d.productId !== RP2040) throw new BoardError('chip');
      try {
        await d.open();
        if (!d.configuration) await d.selectConfiguration(1);
        const own = d.configuration.interfaces.find((i) => i.alternate.interfaceClass === 0xFF); // the other one is the drive
        this.number = own.interfaceNumber;
        for (const p of own.alternate.endpoints) this[p.direction] = p.endpointNumber;
        await d.claimInterface(this.number);
      } catch (x) { throw new BoardError('open', x.message); }
      // Forgets whatever another program left halfway.
      await this.usb('clearHalt', 'in', this.in); await this.usb('clearHalt', 'out', this.out);
      await this.usb('controlTransferOut', { requestType: 'vendor', recipient: 'interface', request: 0x41, value: 0, index: this.number });
      await this.command(CMD.exclusive, [1], 1); // the drive does not write meanwhile
      await this.command(CMD.exitXip);
    }

    // numbers: up to four of 32 bits. data: what is sent, or how many bytes are asked for.
    async command(id, numbers = [], size = numbers.length * 4, data = null) {
      const p = new DataView(new ArrayBuffer(32)), read = typeof data === 'number';
      p.setUint32(0, MAGIC, true); p.setUint32(4, ++this.token, true); p.setUint8(8, id); p.setUint8(9, size);
      p.setUint32(12, read ? data : data ? data.length : 0, true);
      numbers.forEach((x, i) => p.setUint32(16 + i * 4, x, true));
      await this.usb('transferOut', this.out, p.buffer);
      if (read) {
        const r = await this.usb('transferIn', this.in, data);
        if (r.data.byteLength !== data) throw new BoardError('lost', 'short answer');
        await this.usb('transferOut', this.out, new Uint8Array(1)); // received
        return new Uint8Array(r.data.buffer, r.data.byteOffset, data);
      }
      if (data) await this.usb('transferOut', this.out, data);
      await this.usb('transferIn', this.in, 64); // done
      return null;
    }
    read(at, size) { return this.command(CMD.read, [FLASH + at, size], 8, size); }
    write(at, data) { return this.command(CMD.write, [FLASH + at, data.length], 8, data); }
    erase(at, size) { return this.command(CMD.erase, [FLASH + at, size]); }

    // Bytes of memory. A small one repeats itself: what is at the start shows up again further on. Null if it is empty.
    async size() {
      const start = await this.read(0, 2 * PAGE);
      if (same(start.subarray(0, PAGE), start.subarray(PAGE))) return null;
      let size = 16 * MB;
      while (size > MB / 4 && same(start, await this.read(size / 2, 2 * PAGE))) size /= 2;
      return size;
    }

    // What the board is and has, without changing anything: { size, firmware }.
    async inspect() {
      const size = await this.size();
      if (size && size < NEEDED) throw new BoardError('small');
      const seen = new Uint8Array(MB / 4);
      for (let o = 0; size && o < seen.length; o += PIECE) {
        const part = await this.read(o, PIECE); seen.set(part, o);
        if (part.every((x) => x === 0xFF)) break;
      }
      return { size, firmware: identify(seen) };
    }

    // progress: function that gets a number from 0 to 1. The saved settings are not touched.
    async install(program, progress = () => {}) {
      const image = new Uint8Array(Math.ceil(program.length / SECTOR) * SECTOR).fill(0xFF); image.set(program);
      if (image.length > NEEDED - SAVED) throw new BoardError('small');
      const steps = Math.ceil(image.length / PIECE) * 3; let done = 0;
      const each = async (from, f) => { for (let o = from; o < image.length; o += PIECE) { await f(o, image.subarray(o, o + PIECE)); progress(++done / steps); } };
      // The first piece is erased first and written last. If the cable comes out halfway, the board finds no program and goes
      // back to loading mode by itself.
      await each(0, (o, part) => this.erase(o, part.length));
      await this.write(0, image.subarray(0, PIECE));
      const size = await this.size(); // now it is never empty
      if (size < NEEDED) { await this.erase(0, PIECE); throw new BoardError('small'); }
      await this.erase(0, SECTOR);
      await each(PIECE, (o, part) => this.write(o, part));
      await this.write(0, image.subarray(0, SECTOR)); progress(++done / steps);
      await each(0, async (o, part) => { if (!same(part, await this.read(o, part.length))) { await this.erase(0, SECTOR); throw new BoardError('verify'); } });
    }

    async restart() { try { await this.command(CMD.restart, [0, 0, 500]); } catch (_) { /* it was faster than its answer */ } }
    async close() { try { await this.device.close(); } catch (_) { /* already gone */ } }
  }

  const usb = () => root.navigator && root.navigator.usb;
  const isBoard = (d) => d.vendorId === RASPBERRY && (d.productId === RP2040 || d.productId === RP2350);
  // The one that is already allowed, or null.
  async function find() {
    const d = usb() && (await usb().getDevices()).find(isBoard);
    return d ? new Board(d) : null;
  }
  // Only the web version needs it, from a click. Null if nothing was chosen.
  async function choose() {
    try { return new Board(await usb().requestDevice({ filters: [RP2040, RP2350].map((productId) => ({ vendorId: RASPBERRY, productId })) })); } catch (_) { return null; }
  }

  const api = { Board, BoardError, find, choose, identify, uf2, bytesOf, NEEDED };
  root.TurtleBoard = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
