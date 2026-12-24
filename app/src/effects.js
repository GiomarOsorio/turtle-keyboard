// Preview of the lighting modes on the drawing. It approximates what the keyboard does.
(function (root) {
  const f = (x) => x - Math.floor(x);
  function hsv(h, s, v) {
    h = f(h) * 6;
    const i = Math.floor(h), q = h - i, p = v * (1 - s), a = v * (1 - s * q), b = v * (1 - s * (1 - q));
    return [[v, b, p], [a, v, p], [p, v, b], [p, a, v], [b, p, v], [v, p, a]][i % 6].map((c) => Math.round(c * 255));
  }
  const random = (n) => f(Math.sin(n * 127.1 + 3.7) * 43758.5453);

  // t in seconds; l = { mode, brightness, speed, hue, saturation } from 0 to 255; x, y from 0 to 1.
  function colorOf(l, k, x, y, t, own, touches) {
    const h = l.hue / 255, s = l.saturation / 255, v = l.brightness / 255, w = t * (0.05 + l.speed / 255 * 0.9);
    const dx = x - 0.5, dy = (y - 0.5) * 0.5, r = Math.hypot(dx, dy), ang = Math.atan2(dy, dx) / 6.2832;
    const falls = (step) => { const c = Math.floor(x * 17), q = f(w * step + random(c)) * 1.6 - 0.2; return Math.max(0, 1 - Math.abs(q - y) * (y > q ? 9 : 2.6)); };
    const touch = (radio) => touches.reduce((m, q) => { const e = t - q.t, d = Math.hypot(x - q.x, (y - q.y) * 0.5); return Math.max(m, radio ? Math.max(0, 1 - Math.abs(d - e * 0.9) * 9) * Math.max(0, 1 - e) : q.k === k ? Math.max(0, 1 - e) : 0); }, 0);
    switch (l.mode) {
      case 0: return [0, 0, 0];
      case 1: return hsv(h, s, v);
      case 2: return hsv(h, s, v * (0.5 - 0.5 * Math.cos(w * 5)));
      case 3: return hsv(w, s, v);
      case 4: return hsv(x - w, s, v);
      case 5: return hsv(y * 0.5 - w, s, v);
      case 6: return hsv(Math.abs(y - 0.5) * 0.6 + x - w, s, v);
      case 7: return hsv(r * 1.6 + w, s, v);
      case 8: return hsv(ang + w, s, v);
      case 9: return hsv(r * 1.6 - ang + w, s, v);
      case 10: { const n = random(k + Math.floor(w * 3 + random(k) * 3)); return hsv(h + (n > 0.8 ? 0.45 : 0), s, v); }
      case 11: return hsv(random(k * 7 + Math.floor(w * 3 + random(k) * 5)), s, v);
      case 12: return hsv(h + 0.07 * Math.sin((x - w) * 6.2832), s, v);
      case 13: { const n = random(k * 3 + Math.floor(w * 4)); return n > 0.55 ? hsv(random(n * 99), s, v) : [0, 0, 0]; }
      case 14: { const q = touch(false); return hsv(0.6 * (1 - q), 1, v * Math.min(1, q * 2)); }
      case 15: { const q = falls(0.8); return q > 0.93 ? hsv(0.33, 0.35, v) : hsv(0.33, 1, v * q * q); }
      case 16: return hsv(h, s, v * touch(false));
      case 17: return hsv(h, s, v * touch(true));
      case 18: return hsv(h, s, v * (0.5 + 0.5 * Math.sin(w * 4 + random(k) * 6.2832)));
      case 19: return hsv(h, s, v * (0.5 + 0.5 * Math.sin(w * 3 + x * 9 + Math.sin(y * 5) * 1.5)));
      case 20: return own.map((c) => Math.round(c * v));
      default: return hsv(h, s, v);
    }
  }
  root.Effects = { colorOf, hsv };
  if (typeof module !== 'undefined') module.exports = root.Effects;
})(typeof window !== 'undefined' ? window : globalThis);
