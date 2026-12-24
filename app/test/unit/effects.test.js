const test = require('node:test');
const assert = require('node:assert/strict');
const { colorOf, hsv } = require('../../src/effects.js');
const DATA = require('../../src/data.js');
const light = { mode: 1, brightness: 255, speed: 128, hue: 0, saturation: 255 };

test('hsv: the main colors, white and black', () => {
  assert.deepEqual([0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6].map((h) => hsv(h, 1, 1)), [[255, 0, 0], [255, 255, 0], [0, 255, 0], [0, 255, 255], [0, 0, 255], [255, 0, 255]]);
  assert.deepEqual(hsv(0.3, 0, 1), [255, 255, 255]); assert.deepEqual(hsv(0.3, 1, 0), [0, 0, 0]); assert.deepEqual(hsv(-1, 1, 1), [255, 0, 0]);
});
test('every mode gives valid colors on every key, at any moment', () => {
  for (const mode of [0, ...DATA.modes.map((m) => m.n), 99]) for (let t = 0; t < 8; t += 0.37) for (const k of DATA.keys) {
    const c = colorOf({ ...light, mode }, k.led, k.x / DATA.width, k.y / DATA.height, t, [10, 20, 30], [{ k: k.led, x: 0.5, y: 0.5, t: t - 0.3 }]);
    assert.ok(c.length === 3 && c.every((v) => Number.isInteger(v) && v >= 0 && v <= 255), `mode ${mode} t ${t}: ${c}`);
  }
});
test('off, solid and per-key', () => {
  const at = (mode, extra = {}) => colorOf({ ...light, mode, ...extra }, 0, 0.5, 0.5, 1, [200, 100, 0], []);
  assert.deepEqual(at(0), [0, 0, 0]); assert.deepEqual(at(1), [255, 0, 0]); assert.deepEqual(at(20), [200, 100, 0]);
  assert.deepEqual(at(20, { brightness: 0 }), [0, 0, 0]); assert.deepEqual(at(99), [255, 0, 0]);
});
test('reactive modes light up only near a touch', () => {
  const touch = [{ k: 0, x: 0.2, y: 0.2, t: 0.95 }], near = colorOf({ ...light, mode: 16 }, 0, 0.2, 0.2, 1, [0, 0, 0], touch), far = colorOf({ ...light, mode: 16 }, 9, 0.9, 0.9, 1, [0, 0, 0], touch);
  assert.ok(near[0] > 150 && far[0] === 0);
});
