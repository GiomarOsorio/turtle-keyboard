// A fake RP2040 in loading mode, with the shape of WebUSB. It is as strict as the real one: test/board runs the same code on
// an emulated chip. It also runs inside the page, so it cannot use anything from outside.
function fakeBoard({ size = 2 * 1024 * 1024, content = [], productId = 3, configured = false } = {}) {
  const mem = new Uint8Array(size).fill(0xFF); mem.set(content);
  const configuration = { interfaces: [{ interfaceNumber: 0, alternate: { interfaceClass: 8, endpoints: [{ endpointNumber: 1, direction: 'in' }, { endpointNumber: 2, direction: 'out' }] } },
    { interfaceNumber: 1, alternate: { interfaceClass: 255, endpoints: [{ endpointNumber: 3, direction: 'out' }, { endpointNumber: 4, direction: 'in' }] } }] };
  const FLASH = 0x10000000, ok = { status: 'ok' }, stall = { status: 'stall' };
  let ready = false, wants = null, answer = null; // what comes next through each endpoint
  function run({ id, at, length, data }) {
    const o = at - FLASH, inside = o >= 0 && o + length <= 16 * 1024 * 1024;
    if (id === 1) return new Uint8Array(0);
    if (id === 6) { ready = true; return new Uint8Array(0); }
    if (id === 2) { device.restarted = true; return new Uint8Array(0); }
    if (!ready || !inside) return null;
    if (id === 3) { if (o % 4096 || length % 4096) return null; for (let i = 0; i < length; i++) mem[(o + i) % size] = 0xFF; return new Uint8Array(0); }
    if (id === 5) { if (o % 256) return null; for (let i = 0; i < length; i++) mem[(o + i) % size] &= data[i]; return new Uint8Array(0); }
    return Uint8Array.from({ length }, (_, i) => mem[(o + i) % size]); // a small memory repeats itself
  }
  // tamper(what, id): a test can break one call. It answers something else, or throws.
  const call = async (what, id, f) => { const broken = await device.tamper(what, id); return broken === undefined ? f() : broken; };
  const device = {
    vendorId: 0x2E8A, productId, configuration: configured ? configuration : null, mem, restarted: false, opened: false, last: 0, tamper: () => undefined,
    open: () => call('open', 0, () => { device.opened = true; }), close: () => call('close', 0, () => { device.opened = false; }),
    async selectConfiguration() { device.configuration = configuration; },
    async claimInterface(n) { if (n !== 1) throw new Error('protected'); },
    async clearHalt() { wants = answer = null; },
    async controlTransferOut(o) { return o.request === 0x41 && o.index === 1 ? ok : stall; },
    transferOut(n, x) {
      const b = new Uint8Array(x instanceof ArrayBuffer ? x : x.slice()), v = new DataView(b.buffer);
      if (!wants && !answer && b.length === 32) device.last = b[8];
      return call('out', device.last, () => {
        if (n !== 3) return stall;
        if (wants) { answer = run({ ...wants, data: b }); wants = null; return answer ? ok : stall; }
        if (answer) { if (b.length > 1) return stall; answer = null; return ok; }
        if (b.length !== 32 || v.getUint32(0, true) !== 0x431FD10B) return stall;
        const [id, , ] = b.subarray(8), c = { id, at: v.getUint32(16, true), length: v.getUint32(20, true) }, total = v.getUint32(12, true);
        if (b[9] !== { 1: 1, 2: 12, 6: 0 }[id] && b[9] !== 8) return stall;
        if (id === 5) { if (total !== c.length) return stall; wants = c; return ok; }
        answer = run(c); return answer ? ok : stall;
      });
    },
    transferIn: (n, length) => call('in', device.last, () => {
      if (n !== 4 || !answer) return stall;
      const data = new DataView(answer.slice(0, length).buffer); if (!answer.length) answer = null;
      return { status: 'ok', data };
    }),
  };
  return device;
}
// A program with the mark of the Turtle, as long as the real one or less.
function fakeProgram(side, version, length = 20 * 1024) {
  const out = Uint8Array.from({ length }, (_, i) => (i * 31 + (i >> 8)) & 255), mark = 'TurtleKeyboardFirmware:' + side;
  Array.from(mark).forEach((c, i) => { out[9000 + i] = c.charCodeAt(0); }); out[9000 + mark.length] = version;
  return out;
}
module.exports = { fakeBoard, fakeProgram };
