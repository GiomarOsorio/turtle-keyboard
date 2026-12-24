// An emulated RP2040 that runs its real boot ROM: a SPI flash chip and a USB host with the shape of WebUSB on top of rp2040js.
// What it checks by itself: that nothing is written without erasing it first, and the DATA0/DATA1 order of every USB packet.
const { RP2040, ConsoleLogger, LogLevel } = require('rp2040js');

// The 16 kB of the ROM, from its .elf file.
function romOf(elf) {
  const out = new Uint8Array(16384), table = elf.readUInt32LE(28), size = elf.readUInt16LE(42), count = elf.readUInt16LE(44);
  for (let i = 0; i < count; i++) {
    const [type, from, , to, length] = [0, 4, 8, 12, 16].map((o) => elf.readUInt32LE(table + i * size + o));
    if (type === 1 && to < out.length) out.set(elf.subarray(from, from + length), to);
  }
  return new Uint32Array(out.buffer);
}

// Like a W25Q: writing only clears bits, a write wraps inside its page, and a small chip repeats itself.
const READ = 0x03, STATUS = 0x05, ENABLE = 0x06, WRITE = 0x02, ERASE = { 0x20: 4096, 0x52: 32768, 0xD8: 65536 };
class Flash {
  constructor(size) { this.mem = new Uint8Array(size).fill(0xFF); this.enabled = false; this.selected = false; this.bytes = []; this.problems = []; this.onChange = () => {}; }
  select(on) { if (this.selected && !on) this.finish(); if (on && !this.selected) this.bytes = []; this.selected = on; }
  get address() { return ((this.bytes[1] << 16) | (this.bytes[2] << 8) | this.bytes[3]) % this.mem.length; }
  transfer(x) {
    if (!this.selected) return 0xFF;
    const n = this.bytes.push(x);
    if (this.bytes[0] === READ && n > 4) return this.mem[(this.address + n - 5) % this.mem.length];
    return this.bytes[0] === STATUS && n > 1 && this.enabled ? 2 : 0;
  }
  finish() {
    const [what] = this.bytes, n = this.bytes.length;
    if (what === ENABLE) { this.enabled = true; return; }
    if (!(ERASE[what] && n === 4) && !(what === WRITE && n > 4)) return;
    if (!this.enabled) this.problems.push('changed without permission');
    if (ERASE[what]) { const from = this.address & ~(ERASE[what] - 1); this.mem.fill(0xFF, from, from + ERASE[what]); } else {
      const page = this.address & ~255, start = this.address & 255;
      this.bytes.slice(4).forEach((x, i) => { const at = page | ((start + i) & 255); if ((this.mem[at] & x) !== x) this.problems.push('written without erasing: ' + at.toString(16)); this.mem[at] &= x; });
    }
    this.enabled = false; this.onChange();
  }
}

const SSI = 0x18000, QSPI = 0x40018, POWER = 0x40064, WATCHDOG = 0x40058; // peripherals that rp2040js leaves half done
const AVAILABLE = 1 << 10, STALL = 1 << 11, FIRST = 1 << 12, DATA1 = 1 << 13, LAST = 1 << 14, FULL = 1 << 15; // buffer control
const DOUBLE = 1 << 30, EACH = 1 << 29; // endpoint control

class Chip {
  // boot: true when the BOOT button is held.
  constructor(elf, flash) { this.rom = romOf(elf); this.flash = flash; }
  power(boot = false) {
    const { flash } = this, r = this.r = new RP2040(), clock = this.clock = r.clock, regs = {}, answers = [];
    this.restarted = false; this.restartAt = Infinity;
    r.logger = new ConsoleLogger(LogLevel.Error, false); r.loadBootrom(this.rom);
    for (const pin of r.gpio) pin.rawInputValue = true; // no key is pressed
    const { sio } = r, readSio = sio.readUint32.bind(sio); sio.readUint32 = (o) => (o === 0x08 ? (boot ? 0x3D : 0x3F) : readSio(o)); // the button shorts the select pin of the flash
    r.peripherals[POWER].readUint32 = (o) => (o === 0x08 ? 0x100 : 0); // it was off
    // The program runs from a copy of the flash.
    flash.onChange = () => { for (let at = 0; at < r.flash.length; at += flash.mem.length) r.flash.set(flash.mem, at); }; flash.onChange();
    let byHand = false; const ssi = r.peripherals[SSI], qspi = r.peripherals[QSPI], readSsi = ssi.readUint32.bind(ssi), writeSsi = ssi.writeUint32.bind(ssi);
    qspi.readUint32 = (o) => regs[o] || 0;
    qspi.writeUint32 = (o, x) => { regs[o] = x; if (o === 0x0C) { byHand = Boolean((x >> 8) & 3); flash.select(((x >> 8) & 3) === 2); } };
    ssi.readUint32 = (o) => ({ 0x60: () => answers.shift() || 0, 0x24: () => answers.length, 0x20: () => 0, 0x28: () => 6 | (answers.length ? 8 : 0) }[o] || (() => readSsi(o)))();
    ssi.writeUint32 = (o, x) => {
      if (o === 0x08 && !x) answers.length = 0;
      if (o !== 0x60) return writeSsi(o, x);
      if (!byHand && !answers.length) { flash.select(false); flash.select(true); }
      answers.push(flash.transfer(x & 255)); if (answers.length > 16) answers.shift();
    };
    // It counts down twice per microsecond (erratum E1).
    const dog = r.peripherals[WATCHDOG], writeDog = dog.writeUint32.bind(dog); let left = 0;
    dog.writeUint32 = (o, x) => {
      if (o === 0x04) { left = (x & 0xFFFFFF) * 500; if (this.restartAt < Infinity) this.restartAt = clock.nanos + left; } else if (o === 0) this.restartAt = x & (1 << 31) ? clock.nanos : x & (1 << 30) ? clock.nanos + left : Infinity;
      else writeDog(o, x);
    };
    for (const pio of r.pio) pio.run = () => {}; // run() moves them
    const usb = this.usb = r.usbCtrl, readUsb = usb.readUint32.bind(usb); Object.assign(this, { data1: {}, half: {}, which: 0 });
    usb.DPRAMUpdated = () => {}; usb.onUSBEnabled = () => {}; // packet() does the transfers
    usb.readUint32 = (o) => (o === 0x5C ? this.which : readUsb(o));
  }
  // Goes on after a restart. The watchdog keeps what the program left there: that is how it asks for the loading mode.
  restart() {
    if (!this.restarted) throw new Error('it did not restart');
    const kept = this.r.peripherals[WATCHDOG].scratchData; this.power(); this.r.peripherals[WATCHDOG].scratchData.set(kept);
  }
  run(ms) {
    const { r, clock } = this, end = clock.nanos + ms * 1e6;
    while (clock.nanos < end && !this.restarted) {
      if (clock.nanos >= this.restartAt) { this.restarted = true; return; }
      for (const pio of r.pio) if (!pio.stopped) pio.step();
      clock.tick(r.core.waiting ? Math.max(Math.min(clock.nanosToNextAlarm, end - clock.nanos, this.restartAt - clock.nanos), 1000) : r.core.executeInstruction() * 8);
    }
  }
  until(ready, ms = 5000) { for (let t = 0; t < ms * 20 && !this.restarted; t++) { if (ready()) return; this.run(0.05); } throw new Error('the chip did not answer'); }

  // One packet with an endpoint, as in chapter 4.1 of the datasheet. With data it is sent; without it, one is received.
  packet(number, data) {
    const v = this.r.usbDPRAMView, { usb } = this, out = data ? 1 : 0, id = number * 2 + out, at = 0x80 + id * 4;
    const control = number ? v.getUint32(8 + (number - 1) * 8 + out * 4, true) : usb.sieCtrl, state = (half) => v.getUint16(at + half * 2, true), put = (half, x) => v.setUint16(at + half * 2, x, true);
    let half = 0;
    this.until(() => {
      if (usb.buffStatus & (1 << id)) return false; // it did not handle the last one yet
      if (state(0) & FIRST) { this.half[id] = 0; put(0, state(0) & ~FIRST); }
      half = control & DOUBLE ? this.half[id] || 0 : 0;
      return (number && state(0) & STALL) || (state(half) & AVAILABLE && (out || state(half) & FULL));
    });
    if (number && state(0) & STALL) throw new Error('stall');
    const now = state(half), length = now & 0x3FF, where = (number ? control & 0xFFC0 : 0x100) + half * 64;
    if (Boolean(now & DATA1) !== Boolean(this.data1[id])) throw new Error(`wrong DATA0/DATA1 in ${id}`);
    this.data1[id] = !this.data1[id]; this.half[id] = half ^ 1;
    const got = out ? null : this.r.usbDPRAM.slice(where, where + length);
    if (out) this.r.usbDPRAM.set(data, where);
    put(half, out ? (now & ~0x7FF) | FULL | data.length : now & ~(AVAILABLE | FULL));
    this.which = (this.which & ~(1 << id)) | (half << id);
    if (!(control & DOUBLE) || control & EACH || half || now & LAST) { usb.buffStatus |= 1 << id; usb.buffStatusUpdated(); }
    return got;
  }
  setup(type, request, value, index, length = 0) {
    const out = [], low = (x) => [x & 255, x >> 8]; this.data1[0] = this.data1[1] = true; this.half[0] = this.half[1] = 0;
    this.usb.sendSetupPacket(new Uint8Array([type, request, ...low(value), ...low(index), ...low(length)]));
    if (!(type & 0x80)) { this.packet(0); return out; }
    while (out.length < length) { const p = this.packet(0); out.push(...p); if (p.length < 64) break; }
    this.packet(0, new Uint8Array(0)); return out;
  }
  // Plugs it into the "computer". Answers the same as WebUSB would.
  device() {
    const chip = this;
    this.until(() => this.usb.readUint32(0x4C) & (1 << 16)); this.run(5); this.usb.resetDevice(); this.run(30);
    const d = this.setup(0x80, 6, 0x100, 0, 18); this.setup(0, 5, 7, 0); this.run(5);
    const c = this.setup(0x80, 6, 0x200, 0, 255), interfaces = [];
    for (let i = 0; i < c.length; i += c[i]) {
      if (c[i + 1] === 4) interfaces.push({ interfaceNumber: c[i + 2], alternate: { interfaceClass: c[i + 5], endpoints: [] } });
      if (c[i + 1] === 5) interfaces.at(-1).alternate.endpoints.push({ endpointNumber: c[i + 2] & 15, direction: c[i + 2] & 128 ? 'in' : 'out' });
    }
    const bytes = (x) => (x instanceof ArrayBuffer ? new Uint8Array(x) : x);
    const transfer = async (f) => { try { return { status: 'ok', ...f() }; } catch (x) { if (x.message === 'stall') return { status: 'stall' }; throw x; } };
    return {
      vendorId: d[8] | d[9] << 8, productId: d[10] | d[11] << 8, configuration: null,
      async open() {}, async close() {}, async claimInterface() {},
      async selectConfiguration(n) { chip.setup(0, 9, n, 0); chip.data1 = {}; chip.run(2); this.configuration = { interfaces }; },
      async clearHalt(way, n) { chip.setup(0x02, 1, 0, n | (way === 'in' ? 128 : 0)); chip.data1[n * 2 + (way === 'out' ? 1 : 0)] = false; },
      async controlTransferOut(o) { chip.setup(0x41, o.request, o.value, o.index); return { status: 'ok' }; },
      transferOut: (n, data) => transfer(() => { const b = bytes(data); for (let o = 0; o < b.length; o += 64) chip.packet(n, b.subarray(o, o + 64)); }),
      transferIn: (n, length) => transfer(() => { const out = []; while (out.length < length) { const p = chip.packet(n); out.push(...p); if (p.length < 64) break; } return { data: new DataView(Uint8Array.from(out).buffer) }; }),
    };
  }
}
module.exports = { Chip, Flash };
