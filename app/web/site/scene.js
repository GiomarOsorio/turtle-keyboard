// The live keyboard. Units are millimetres and z points up, as in the 3D files.
// It knows nothing about the page: site.js tells it what to show with set(), look() and press().
import * as T from './lib/three.js';

const MIRROR = [1, -1]; // right half, left half (the left one is the mirror image)
const DEG = Math.PI / 180;
const ease = (x) => 1 - (1 - x) ** 3;
const css = (hex) => new T.Color(hex);

// The models are gzip files made by us: a JSON head and, for each part, runs of bytes that hold differences.
async function readModel(url, onProgress = () => {}) {
  const res = await fetch(url);
  if (!res.ok) throw new Error('model ' + res.status);
  let got = 0;
  const count = new TransformStream({ transform(x, c) { got += x.length; onProgress(Math.min(0.99, got / 340000)); c.enqueue(x); } });
  const buf = await new Response(res.body.pipeThrough(count).pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const size = new DataView(buf).getUint32(0, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, size))), geometry = {};
  let at = 4 + size;
  const take = (n) => { const a = new Uint8Array(buf, at, n); at += n; return a; };
  for (const [name, { v, i: n, s }] of Object.entries(head.parts)) {
    const pos = new Float32Array(v * 3), normal = new Int8Array(v * 3), ao = new Uint8Array(v), index = new (v > 65535 ? Uint32Array : Uint16Array)(n);
    for (let k = 0; k < 3; k++) { const lo = take(v), hi = take(v); for (let i = 0, x = 0; i < v; i++) { const z = lo[i] | hi[i] << 8; x += z & 1 ? -(z + 1 >> 1) : z >> 1; pos[i * 3 + k] = x / s; } }
    const a = take(v), b = take(v), c = take(v);
    for (let i = 0, p = 0, q = 0, w = 0; i < v; i++) {
      p = p + a[i] << 24 >> 24; q = q + b[i] << 24 >> 24; w = w + c[i] & 255;
      let x = p / 127, y = q / 127; const z = 1 - Math.abs(x) - Math.abs(y);
      if (z < 0) [x, y] = [(1 - Math.abs(y)) * (x >= 0 ? 1 : -1), (1 - Math.abs(x)) * (y >= 0 ? 1 : -1)];
      const l = 127 / Math.hypot(x, y, z); normal[i * 3] = Math.round(x * l); normal[i * 3 + 1] = Math.round(y * l); normal[i * 3 + 2] = Math.round(z * l); ao[i] = Math.round(w * 255 / 31);
    }
    const lo = take(n), hi = take(n);
    for (let i = 0, top = 0; i < n; i++) { const back = lo[i] | hi[i] << 8; index[i] = back ? top - back : top++; }
    const g = geometry[name] = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(normal, 3, true)); g.setAttribute('ao', new T.BufferAttribute(ao, 1, true)); g.setIndex(new T.BufferAttribute(index, 1));
  }
  return { head, geometry };
}

export async function createScene(canvas, { onProgress = () => {}, still = false } = {}) {
  const small = window.matchMedia('(hover: none)').matches || window.innerWidth <= 820; // phones and tablets draw less
  const { head, geometry } = await readModel('model.bin', onProgress);
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate = false; // only when something moves: see frame()
  const scene = new T.Scene(), camera = new T.PerspectiveCamera(26, 1, 40, 20000);
  camera.up.set(0, 0, 1);

  // ---- Light: a studio with two soft boxes, for the reflections, and one lamp for the shadow
  const studio = new T.Scene();
  const panel = (w, h, x, y, z, i) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: css('#ffffff').multiplyScalar(i), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m); };
  studio.add(new T.Mesh(new T.SphereGeometry(20, 24, 16), new T.MeshBasicMaterial({ color: '#54635b', side: T.BackSide })));
  panel(9, 14, -9, 3, 11, 7); panel(3, 16, 13, 0, 7, 6); panel(12, 3, 0, 15, 5, 3);
  const pmrem = new T.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(studio, 0.03).texture;
  const lamp = new T.DirectionalLight('#fff6e8', 2.4);
  lamp.position.set(-330, 260, 620); lamp.castShadow = true;
  lamp.shadow.mapSize.setScalar(small ? 1024 : 2048); lamp.shadow.radius = 5; lamp.shadow.bias = -0.0006; lamp.shadow.normalBias = 0.6;
  Object.assign(lamp.shadow.camera, { left: -400, right: 400, top: 330, bottom: -330, near: 100, far: 1500 });
  scene.add(lamp);
  const fill = new T.DirectionalLight('#eef6ff', 0); fill.position.set(-250, -420, -380); scene.add(fill); // only to look at a key from below
  const floor = new T.Mesh(new T.PlaneGeometry(6000, 6000), new T.ShadowMaterial({ opacity: 0.42 }));
  floor.receiveShadow = true; floor.position.z = -5.4; scene.add(floor);

  // ---- Materials. The shells also receive the light of the 38 LEDs of their half.
  const material = (color, roughness, led) => {
    const m = new T.MeshStandardMaterial({ color, roughness });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute float ao; varying float vAo;${led ? ' varying vec3 vLed; uniform float ledOn; uniform vec3 ledAt[38]; uniform vec3 ledColor[38];' : ''}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\nvAo = ao;${led ? ' vLed = vec3(0.0); if (ledOn > 0.0) for (int i = 0; i < 38; i++) { vec3 d = ledAt[i] - position; float r = dot(d, d) + 30.0; vLed += ledColor[i] * max(0.0, dot(normal, d) + 2.0) * 34.0 / (r * sqrt(r)); }' : ''}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vAo;${led ? ' varying vec3 vLed;' : ''}`)
        .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= mix(0.22, 1.0, vAo);')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>${led ? '\ntotalEmissiveRadiance += diffuse * vLed;' : ''}`);
      if (led) Object.assign(s.uniforms, led);
    };
    m.customProgramCacheKey = () => (led ? 'led' : 'plain');
    return m;
  };
  const stand = material('#5b6f65', 0.6), propColor = material('#86a594', 0.55), rubber = new T.MeshStandardMaterial({ color: '#141816', roughness: 0.9 });
  const keyMaterial = material('#ffffff', 0.46), dark = new T.MeshStandardMaterial({ color: '#1b1f20', roughness: 0.55 }), metal = new T.MeshStandardMaterial({ color: '#c9ced0', roughness: 0.3, metalness: 0.9 });

  // The switch, MX style: black lower housing, clear upper housing (it lets the light through), red stem
  const clear = material('#dfeee9', 0.12); clear.transparent = true; clear.opacity = 0.42; clear.depthWrite = false;
  const steel = material('#c9ced0', 0.28), brass = material('#d8b36a', 0.32); steel.metalness = brass.metalness = 0.45;
  const lens = new T.MeshStandardMaterial({ color: '#fff6df', emissive: '#fff1cf', emissiveIntensity: 0.5, roughness: 0.4 });
  // The board of the key: both sides are in one picture, the upper one at the left
  const plum = material('#ffffff', 0.5);
  { const g = geometry.sw_pcb, p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) { const z = n.getZ(i), side = Math.abs(z) < 0.5; uv[i * 2] = side ? 0.004 : (9.3 - p.getX(i)) / 37.2 + (z < 0 ? 0.5 : 0); uv[i * 2 + 1] = side ? 0.004 : 1 - (p.getY(i) + 9.3) / 18.6; }
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
const img = new Image(); img.onload = () => { const m = plum.map = new T.CanvasTexture(img); m.colorSpace = T.SRGBColorSpace; m.anisotropy = 8; plum.needsUpdate = true; dirty = true; }; img.src = 'plum.webp'; }
  // name: [material, seen only when it is taken apart, how far it goes in the view of one key]
  const SWITCH = { low: [material('#3a4144', 0.42), false, -3], light: [lens, false, -3], metal: [brass, true, -3], pcb: [plum, true, -7], led: [lens, true, -7], smd: [steel, true, -7], diode: [material('#22282a', 0.5), true, -7], sock: [material('#565e61', 0.5), true, -10], pads: [steel, true, -10], spring: [steel, true, 2], stem: [material('#c8352e', 0.4), false, 8], up: [clear, false, 17.5] };
  // The RP2040 board. What is printed on it is drawn with the pixels of the photo it was measured on: 35.1 = 1 mm, USB to the right.
  const PINS = ['15 14 GND 13 12 11 10 GND 9 8 7 6 GND 5 4 3 2 GND 1 0', '16 17 GND 18 19 20 21 GND 22 RUN 26 27 GND 28 29 3V3 23 GND Vin Vout'].map((r) => r.split(' '));
  function print(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')); const m = new T.CanvasTexture(c); m.colorSpace = T.SRGBColorSpace; m.anisotropy = 8; return m; }
  const boardPrint = print(1871, 804, (g) => {
    g.translate(-7, -8); g.fillStyle = '#0c0f10'; g.fillRect(0, 0, 1900, 820);
    // Copper under the black varnish
    g.strokeStyle = '#171d1f'; g.lineWidth = 7; g.lineJoin = 'round'; g.beginPath();
    for (let k = 0; k < 14; k++) { const q = 672 + k * 13.9, a = 90 + (k + 3) * 89.5; g.moveTo(q, 275); g.lineTo(q, 225 - Math.abs(k - 6) * 9); g.lineTo(a, 150); g.lineTo(a, 95); g.moveTo(q, 545); g.lineTo(q, 600 + Math.abs(k - 6) * 8); g.lineTo(a, 680); g.lineTo(a, 725); }
    for (let k = 0; k < 6; k++) { const q = 340 + k * 24; g.moveTo(895, q); g.lineTo(1050, q); g.moveTo(1230, q); g.lineTo(1310, q); g.moveTo(1500, q); g.lineTo(1610, q); g.moveTo(560, q + 20); g.lineTo(630, q); }
    g.stroke();
    const pad = (x, y, square) => { g.fillStyle = '#c9c4b4'; g.beginPath(); if (square) g.rect(x - 28, y - 28, 56, 56); else g.arc(x, y, 29, 0, 7); g.fill(); g.fillStyle = '#050706'; g.beginPath(); g.arc(x, y, 17, 0, 7); g.fill(); };
    const text = (t, x, y, turn = 0, size = 40) => { g.save(); g.translate(x, y); g.rotate(turn); g.fillStyle = '#eef1ec'; g.font = `500 ${size}px Fira`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, 0); g.restore(); };
    PINS.forEach((r, n) => r.forEach((t, i) => { const x = 90 + i * 89.5; pad(x, n ? 725 : 95, n ? i === 0 : i === 19); text(t, x, n ? 774 : 42, n ? 0 : Math.PI, t.length > 3 ? 36 : 40); }));
    [280, 369, 458, 546].forEach((y, i) => pad(98, y, i === 0)); pad(1433, 634); pad(1522, 634);
    text('USR', 366, 212, Math.PI / 2); text('RST', 372, 602, Math.PI / 2); text('BOOT', 1020, 230, Math.PI / 2); text('VREF', 1357, 627, 0, 36); text('GND', 1594, 630, 0, 36); text('PWR', 1855, 632, Math.PI / 2, 36); text('GP25', 1855, 176, Math.PI / 2, 34);
    g.strokeStyle = '#eef1ec'; g.lineWidth = 5; for (const q of [[13, 230, 46, 365], [168, 160, 154, 110], [168, 549, 154, 110], [1070, 169, 150, 110], [1304, 374, 108, 158], [634, 285, 253, 253]]) g.strokeRect(...q);
    g.fillStyle = '#eef1ec'; for (const [x, y] of [[888, 266], [1230, 332]]) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
  });
  const flat = (map, extra) => new T.MeshStandardMaterial({ map, roughness: 0.78, envMapIntensity: 0.55, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, ...extra });
  const chipPrint = print(256, 256, (g) => { g.fillStyle = '#c3c9c6'; g.textAlign = 'center'; g.font = '500 50px Fira'; g.fillText('RP2040', 128, 145); g.beginPath(); g.arc(222, 32, 9, 0, 7); g.fill(); });
  const BOARD = { fr4: material('#23231c', 0.6), black: material('#212628', 0.5), metal: material('#d3d7d8', 0.26), tan: material('#a87d55', 0.5), white: material('#f3efdf', 0.38), lead: material('#d2d6d6', 0.3), knob: material('#4a5156', 0.5) };
  BOARD.metal.metalness = 0.55; BOARD.lead.metalness = 0.5;
  function makeBoard() {
    const g = new T.Group(), face = (map, w, h, x, y, z, extra) => { // the picture is landscape and the board stands with its USB to the back
      const m = shape(new T.PlaneGeometry(w, h), flat(map, extra), false); m.rotation.z = Math.PI / 2; m.position.set(x, y, z); g.add(m);
    };
    for (const [name, mat] of Object.entries(BOARD)) g.add(shape(geometry['board_' + name], mat));
    face(boardPrint, 53.3, 22.9, 0, -26.65, 1.605);
    face(chipPrint, 6.6, 6.6, 0.04, -31.8, 2.61, { transparent: true });
    const lens = new T.Mesh(new T.CircleGeometry(1.85, 32), new T.MeshStandardMaterial({ color: '#b9c2b8', emissive: '#7fd6a4', emissiveIntensity: 0.35, roughness: 0.25 })); lens.position.set(-0.06, -46.5, 3.11); g.add(lens);
    return g;
  }

  // Letters and signs in graphite, the rest in green
  const GRAPHITE = css('#4a5256'), GREEN = css('#38705a');
  const capColor = (id) => { const k = window.DATA.keys[id], code = window.DATA.factory[0][k.f * 7 + k.c], text = window.Turtle.legend(code, 0).text; return text.length === 1 && !'←→↑↓'.includes(text) ? GRAPHITE : GREEN; };

  // A soft round spot, for the glow around each key
  const spot = document.createElement('canvas'); spot.width = spot.height = 64;
  { const c = spot.getContext('2d'), g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0.3, 'rgba(255,255,255,1)'); g.addColorStop(0.55, 'rgba(255,255,255,.42)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); }
  const spotMap = new T.CanvasTexture(spot);

  // ---- Legends: every key has a square in one big picture
  const CELLS = 10, CELL = 204;
  const sheet = document.createElement('canvas'); sheet.width = sheet.height = CELLS * CELL;
  const pen = sheet.getContext('2d'), sheetMap = new T.CanvasTexture(sheet);
  sheetMap.anisotropy = 8; sheetMap.colorSpace = T.SRGBColorSpace;

  const matrices = head.keys.map((k) => new T.Matrix4().set(...k.m));
  const shape = (geo, mat, shadow = true) => { const m = new T.Mesh(geo, mat); m.castShadow = shadow; m.receiveShadow = true; return m; };
  const box = (w, d, h, x, y, z, mat) => { const m = shape(new T.BoxGeometry(w, d, h), mat); m.position.set(x, y, z); return m; };

  const halves = MIRROR.map((side, n) => {
    const led = { ledOn: { value: 0 }, ledAt: { value: matrices.map((m) => new T.Vector3(0, 0, 0.5).applyMatrix4(m)) }, ledColor: { value: matrices.map(() => new T.Vector3()) } };
    const top = material('#a5c6b1', 0.58, led), bottom = material('#53695f', 0.62), palm = material('#c3d6a5', 0.58, led), under = material('#5c7552', 0.62);
    const world = new T.Group(), half = new T.Group(), body = new T.Group(), foot = new T.Group();
    world.scale.x = side; world.add(half); half.add(body, foot); scene.add(world);
    const parts = {}; // name: { node, up: how far it goes when it is taken apart, y, only: edition }
    const add = (name, node, up, y = 0, only = null, into = body, x = 0) => { const g = new T.Group(); g.add(node); into.add(g); parts[name] = { node: g, up, x, y, only }; return g; };

    const caps = [0, 1, 2].map((kind) => {
      const list = head.keys.map((k, i) => i).filter((i) => head.keys[i].kind === kind), m = new T.InstancedMesh(geometry['cap' + kind], keyMaterial, list.length);
      m.castShadow = m.receiveShadow = true; m.userData = { list, half: n };
      list.forEach((i, j) => { m.setMatrixAt(j, matrices[i]); m.setColorAt(j, capColor((side > 0 ? 38 : 0) + i)); });
      return m;
    });
    const legendAt = [], uv = [], index = [], tint = [];
    head.keys.forEach((k, i) => {
      const t = head.tops[k.kind], id = n * 38 + i, cx = id % CELLS, cy = Math.floor(id / CELLS), first = legendAt.length / 3;
      for (let y = 0; y < 13; y++) for (let x = 0; x < 13; x++) {
        const p = new T.Vector3(t.x[0] + (t.x[1] - t.x[0]) * x / 12, t.y[0] + (t.y[1] - t.y[0]) * y / 12, t.h[y * 13 + x] + 0.09).applyMatrix4(matrices[i]);
        legendAt.push(p.x, p.y, p.z); uv.push((cx + x / 12) / CELLS, 1 - (cy + 1 - y / 12) / CELLS); tint.push(1, 1, 1);
        if (x < 12 && y < 12) { const a = first + y * 13 + x; index.push(a, a + 1, a + 14, a, a + 14, a + 13); }
      }
    });
    const lg = new T.BufferGeometry();
    lg.setAttribute('position', new T.BufferAttribute(new Float32Array(legendAt), 3)); lg.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2)); lg.setAttribute('color', new T.BufferAttribute(new Float32Array(tint), 3)); lg.setIndex(index);
    const legends = new T.Mesh(lg, new T.MeshBasicMaterial({ map: sheetMap, transparent: true, vertexColors: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    legends.frustumCulled = false;
    const rest = new Float32Array(legendAt);
    const keys = new T.Group(); keys.add(...caps, legends); add('caps', keys, 176);

    const sw = {};
    for (const [name, [mat]] of Object.entries(SWITCH)) {
      const m = sw[name] = new T.InstancedMesh(geometry['sw_' + name], mat, 38); matrices.forEach((x, i) => m.setMatrixAt(i, x));
      m.castShadow = name === 'low'; m.receiveShadow = true; m.frustumCulled = false; if (name === 'up') m.renderOrder = 1;
    }
    const glow = new T.InstancedMesh(new T.PlaneGeometry(34, 34).translate(0, 0, 2.5), new T.MeshBasicMaterial({ map: spotMap, transparent: true, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }), 38);
    const long = new T.Matrix4().makeScale(1.7, 1, 1);
    matrices.forEach((m, i) => { glow.setMatrixAt(i, head.keys[i].kind === 1 ? m.clone().multiply(long) : m); glow.setColorAt(i, css('#000')); });
    const switches = new T.Group(); switches.add(...Object.values(sw), glow); add('switches', switches, 142);

    add('top', shape(geometry.top, top), 98, 0, '256');
    // The controller board, where it really goes: USB-C to the back
    const pico = new T.Group(); pico.position.set(-75, 66.2, 17); pico.rotation.x = 5 * DEG; pico.add(makeBoard()); add('board', pico, 56, 0, null, body, -46);
    add('bottom', shape(geometry.bottom, bottom), 4, 0, '256');
    const edition = (ed) => {
      const st = head.stand[ed], mini = ed === '180', hinge = new T.Group();
      for (const [x, y] of st.hinges) { const m = shape(geometry.hinge, metal.clone()); m.material.metalness = 0.1; m.material.color.set('#d9a441'); m.position.set(x, y, st.HZ); m.scale.x = x > 0 ? 1 : -1; hinge.add(m); }
      add('hinge' + ed, hinge, -58, 0, ed);
      const arm = new T.Group(), inner = shape(geometry[mini ? 'prop_mini' : 'prop'], propColor); arm.position.set(st.P, 0, st.HZ); inner.position.set(-st.P, 0, -st.HZ); arm.add(inner);
      add('prop' + ed, arm, -88, 0, ed, foot).userData.arm = arm;
      const low = new T.Group(); low.add(shape(geometry[mini ? 'base_mini' : 'base'], stand));
      for (const [x, y] of st.feet) { const f = new T.Mesh(new T.CylinderGeometry(5, 5, 3, 24).rotateX(Math.PI / 2), rubber); f.position.set(x, y, -3.7); low.add(f); }
      add('base' + ed, low, -132, 0, ed, foot);
    };
    edition('256');
    const small180 = () => {
      add('topKeys', shape(geometry.top_keys, top), 98, 20, '180'); add('topPalm', shape(geometry.top_palm, palm), 98, -34, '180');
      add('bottomKeys', shape(geometry.bottom_keys, bottom), 4, 20, '180'); add('bottomPalm', shape(geometry.bottom_palm, under), 4, -34, '180'); edition('180');
    };
    return { side, small180, world, half, body, foot, parts, caps, sw, legends, rest, glow, led, down: new Float32Array(38), goal: new Float32Array(38) };
  });

  // ---- One key on its own, 11 times larger, to see how it works
  const HOME = 16, one = new T.Group(), pieces = {}; one.scale.setScalar(11); one.visible = false; scene.add(one);
  const piece = (name, node, up) => { const g = new T.Group(); g.add(node); one.add(g); pieces[name] = { node: g, up }; };
  for (const [name, [mat, , up]] of Object.entries(SWITCH)) { const m = shape(geometry['sw_' + name], mat, name !== 'up'); if (name === 'up') m.renderOrder = 1; piece(name, m, up); }
  {
    const paint = keyMaterial.clone(); paint.onBeforeCompile = keyMaterial.onBeforeCompile; paint.customProgramCacheKey = keyMaterial.customProgramCacheKey; paint.color.copy(GRAPHITE);
    const t = head.tops[3], g = halves[0].legends.geometry, at = [], uv = [], n = HOME * 169, index = [...g.index.array.slice(HOME * 864, (HOME + 1) * 864)].map((v) => v - n);
    for (let y = 0; y < 13; y++) for (let x = 0; x < 13; x++) at.push(t.x[0] + (t.x[1] - t.x[0]) * x / 12, t.y[0] + (t.y[1] - t.y[0]) * y / 12, t.h[y * 13 + x] + 0.09);
    for (let v = n; v < n + 169; v++) uv.push(g.attributes.uv.getX(v), g.attributes.uv.getY(v));
    const l = new T.BufferGeometry(); l.setAttribute('position', new T.BufferAttribute(new Float32Array(at), 3)); l.setAttribute('uv', new T.BufferAttribute(new Float32Array(uv), 2)); l.setIndex(index);
    const cap = new T.Group(); cap.add(shape(geometry.cap3, paint), new T.Mesh(l, new T.MeshBasicMaterial({ map: sheetMap, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
    piece('cap', cap, 20);
  }
  { // Turned so that its letter reads from the front
    const e = matrices[HOME].elements, a = Math.atan2(e[1], e[0]); one.rotation.z = Math.round(a / (Math.PI / 2)) * Math.PI / 2;
  }
  // The RP2040 board on its own, 5.6 times larger
  const plate = new T.Group(); { const b = makeBoard(); b.position.set(-4, 26, 0); plate.add(b); } plate.scale.setScalar(5.6); plate.position.z = 30; plate.visible = false; scene.add(plate);
  let oneDown = 0, oneGoal = 0;

  // ---- Forearms: an elbow at each side, the hand on the home row
  const ELBOW = new T.Vector3(204, -400, 70), HAND = new T.Vector3(5, 2, 70);
  const amber = new T.MeshBasicMaterial({ color: '#ffb067', transparent: true, depthTest: false, toneMapped: false }), white = new T.MeshBasicMaterial({ color: '#f4fbf5', transparent: true, depthTest: false, toneMapped: false });
  const arms = MIRROR.map(() => { const a = new T.Mesh(new T.PlaneGeometry(1, 9).translate(0.5, 0, 0), amber), b = new T.Mesh(new T.PlaneGeometry(1, 9).translate(0.5, 0, 0), white), c = new T.Mesh(new T.CircleGeometry(9, 32), white); [a, b, c].forEach((m, i) => { m.renderOrder = 10 + i; scene.add(m); }); return { a, b, c }; });

  // ---- State: what is asked for (goal) moves smoothly to what is seen (now)
  const goal = { tilt: 14, apart: 0, dx: 150, turn: 0, night: 0, arms: 0, az: 0, el: 30, w: 560, h: 300, x: 0, y: -20, z: 20, left: 0, right: 1, top: 0, bottom: 1, solo: 0 };
  const now = { ...goal }, drag = { az: 0, el: 0, goalAz: 0, goalEl: 0 };
  const state = { edition: '256', single: false, mode: 0, light: { mode: 0, brightness: 255, speed: 90, hue: 100, saturation: 255 }, mac: true, touches: [] };
  const keysOf = window.DATA.keys, own = keysOf.map((k) => (k.half === 'left' ? [24, 192, 88] : [255, 150, 60]));
  let width = 0, height = 0, running = false, last = 0, dirty = true, drawn = false, slow = 16, waits = 0, quality = 1, drawnAt = 0;

  const TILTED = new T.Vector3();
  function pose() {
    const st = head.stand[state.edition], t = now.tilt * DEG, open = ease(Math.min(1, Math.max(0, now.apart)));
    one.visible = state.single === 'one'; plate.visible = state.single === 'board';
    for (const [name, p] of Object.entries(pieces)) p.node.position.z = p.up * open - (name === 'cap' || name === 'stem' ? 3.3 * oneDown : 0);
    // The spring gets shorter from its lower end
    { const k = 1 - 3.3 * oneDown / 7; pieces.spring.node.scale.z = k; pieces.spring.node.position.z += -3.6 * (1 - k); }
    one.position.z = 92 + 115 * open;
    for (const h of halves) {
      for (const [name, [, inside]] of Object.entries(SWITCH)) h.sw[name].visible = !inside || open > 0.02;
      h.half.position.x = now.dx; h.half.rotation.z = now.turn * DEG;
      h.world.visible = !state.single && !(h.side < 0 && now.solo > 0.98); h.half.position.x += now.solo * (h.side > 0 ? -now.dx : 500);
      // The body turns about the inner hinge and the prop follows it down to its notch
      h.body.position.set(st.A, 0, st.HZ); h.body.rotation.y = t;
      const px = st.A - st.L1 * Math.cos(t), pz = st.HZ + st.L1 * Math.sin(t), fz = st.HZ + st.FO, reach = Math.sqrt(Math.max(0, st.LP ** 2 - (pz - fz) ** 2));
      for (const [name, p] of Object.entries(h.parts)) {
        p.node.visible = !p.only || p.only === state.edition;
        const inBody = p.node.parent === h.body;
        p.node.position.set((inBody ? -st.A : 0) + p.x * open, p.y * open, (inBody ? -st.HZ : 0) + p.up * open);
        if (name.startsWith('prop') && p.node.visible) { const arm = p.node.userData.arm; arm.position.set(px, 0, pz); 
          // Folded it points outwards (0). In use it leans inwards and down, to its notch in the base. In between it swings where the shell hides it.
          const use = Math.atan2(pz - fz, -reach) - 2 * Math.PI, k = Math.min(1, now.tilt / 4); arm.rotation.y = use * k * k * (3 - 2 * k); }
      }
    }
    floor.position.z = state.single ? -5.4 : -5.4 - 132 * open;
    const show = now.arms;
    arms.forEach(({ a, b, c }, i) => {
      const s = MIRROR[i]; for (const m of [a, b, c]) m.visible = show > 0.02;
      if (show <= 0.02) return;
      const r = now.turn * DEG, hx = now.dx + HAND.x * Math.cos(r) - HAND.y * Math.sin(r), hy = HAND.x * Math.sin(r) + HAND.y * Math.cos(r);
      const line = (m, x, y, dx, dy, len) => { m.position.set(s * x, y, 95); m.rotation.z = Math.atan2(dy, s * dx); m.scale.x = len * show; };
      const dx = hx - ELBOW.x, dy = hy - ELBOW.y, len = Math.hypot(dx, dy);
      line(a, ELBOW.x, ELBOW.y, dx, dy, len); line(b, hx, hy, -Math.sin(r), Math.cos(r), 88); c.position.set(s * hx, hy, 96);
    });
    amber.opacity = white.opacity = show;
  }
  // Degrees between the forearm and the hand, in that drawing
  function wrist() {
    const r = goal.turn * DEG, hx = goal.dx + HAND.x * Math.cos(r) - HAND.y * Math.sin(r), hy = HAND.x * Math.sin(r) + HAND.y * Math.cos(r);
    return Math.abs(Math.atan2(ELBOW.x - hx, hy - ELBOW.y) / DEG - goal.turn);
  }

  function aim() {
    const boxW = Math.max(0.1, now.right - now.left), boxH = Math.max(0.1, now.bottom - now.top), aspect = width / height, tan = Math.tan(camera.fov * DEG / 2);
    const dist = Math.max(now.h / (2 * tan * boxH), now.w / (2 * tan * aspect * boxW)) + now.h * 0.2;
    const az = (now.az + drag.az) * DEG, el = Math.min(88, Math.max(state.single === 'one' ? -80 : 4, now.el + drag.el)) * DEG;
    TILTED.set(now.x, now.y, now.z);
    camera.position.set(now.x + dist * Math.sin(az) * Math.cos(el), now.y - dist * Math.cos(az) * Math.cos(el), now.z + dist * Math.sin(el));
    camera.lookAt(TILTED); camera.aspect = aspect;
    camera.setViewOffset(width, height, -((now.left + now.right) / 2 - 0.5) * width, -((now.top + now.bottom) / 2 - 0.5) * height, width, height);
    camera.updateProjectionMatrix();
  }

  const M4 = new T.Matrix4(), UP = new T.Matrix4(), C = new T.Color();
  function keysMove(dt) {
    let moving = false;
    if (oneDown !== oneGoal) { const d = oneGoal - oneDown; oneDown = Math.abs(d) < 0.004 ? oneGoal : oneDown + d * Math.min(1, dt * (d > 0 ? 22 : 12)); moving = dirty = true; }
    halves.forEach((h) => {
      let touched = false;
      for (let i = 0; i < 38; i++) {
        const d = h.goal[i] - h.down[i]; if (Math.abs(d) < 0.004) { if (d) { h.down[i] = h.goal[i]; touched = true; } else continue; } else h.down[i] += d * Math.min(1, dt * (d > 0 ? 38 : 16));
        touched = moving = true;
        UP.makeTranslation(0, 0, -3.3 * h.down[i]); M4.multiplyMatrices(matrices[i], UP);
        const caps = h.caps[head.keys[i].kind]; caps.setMatrixAt(caps.userData.list.indexOf(i), M4); caps.instanceMatrix.needsUpdate = true; h.sw.stem.setMatrixAt(i, M4); h.sw.stem.instanceMatrix.needsUpdate = true;
        const e = matrices[i].elements, p = h.legends.geometry.attributes.position, o = -3.3 * h.down[i];
        for (let k = i * 169; k < (i + 1) * 169; k++) p.setXYZ(k, h.rest[k * 3] + e[8] * o, h.rest[k * 3 + 1] + e[9] * o, h.rest[k * 3 + 2] + e[10] * o);
        p.needsUpdate = true;
      }
      if (touched) dirty = true;
    });
    return moving;
  }
  let lit = true;
  function lights(t) {
    const n = now.night, l = state.light, W = window.DATA.width, H = window.DATA.height, on = n > 0.01;
    if (on || lit) halves.forEach((h) => {
      const tint = h.legends.geometry.attributes.color, to = tint.array;
      for (let i = 0; i < 38; i++) {
        const id = (h.side > 0 ? 38 : 0) + i, k = keysOf[id], rgb = on ? window.Effects.colorOf(l, k.led, k.x / W, k.y / H, t, own[id], state.touches) : [0, 0, 0];
        C.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, T.SRGBColorSpace);
        h.led.ledColor.value[i].set(C.r, C.g, C.b).multiplyScalar(n * 3.4);
        h.glow.setColorAt(i, C.multiplyScalar(n * 1.25 * (1 - now.apart)));
        const b = 1 - n * 0.6, x = b + n * rgb[0] / 255, y = b + n * rgb[1] / 255, z = b + n * rgb[2] / 255;
        for (let v = i * 507; v < (i + 1) * 507; v += 3) { to[v] = x; to[v + 1] = y; to[v + 2] = z; }
      }
      h.led.ledOn.value = on ? 1 : 0; h.glow.instanceColor.needsUpdate = true; tint.needsUpdate = true; h.glow.visible = on;
    });
    lit = on;
    fill.intensity = state.single === 'one' ? 2.2 * Math.min(1, Math.max(0, -(now.el + drag.el) / 25)) : 0;
    lamp.shadow.intensity = 1 - 0.8 * Math.min(1, now.apart * 2);
    lamp.intensity = 2.4 * (1 - n * 0.93); scene.environmentIntensity = (state.single ? 1 : 0.62) * (1 - n * 0.86);
    renderer.toneMappingExposure = 1.02 + n * 0.25;
  }

  // What changes the shadow. The rest only moves the camera.
  const SHAPE = new Set(['tilt', 'apart', 'dx', 'turn', 'solo']);
  let stale = true, typing = false;
  const listeners = [];
  function frame(ms) {
    if (!running) return;
    requestAnimationFrame(frame);
    // On a slow computer or phone, draw fewer pixels
    if (drawn && ms - last < 400) { slow = slow * 0.9 + (ms - last) * 0.1; if (slow > 34 && quality > 0.6 && ++waits > 12) { quality *= 0.8; slow = 20; waits = 0; api.size(); } }
    drawn = false;
    const dt = Math.min(0.05, (ms - last) / 1000 || 0.016); last = ms;
    const typed = keysMove(dt); let moving = typed, shadows = stale || (!typed && typing) || (typed && !!state.single); typing = typed; // the shadow waits for the keys to rest
    const speed = still ? 1 : 1 - Math.exp(-dt * 5.2);
    for (const k in goal) { const d = goal[k] - now[k]; if (Math.abs(d) > 1e-3) { now[k] += d * speed; moving = true; if (SHAPE.has(k)) shadows = true; } else if (d) { now[k] = goal[k]; if (SHAPE.has(k)) shadows = true; } }
    for (const k of ['az', 'el']) { const g = 'goal' + (k === 'az' ? 'Az' : 'El'), d = drag[g] - drag[k]; if (Math.abs(d) > 0.01) { drag[k] += d * Math.min(1, dt * 12); moving = true; } }
    if (moving) dirty = true;
    // The light alone moves at 30 frames per second: the eye does not notice and the battery does
    if (now.night > 0.01) { if (ms - drawnAt > 30) dirty = true; const s = ms / 1000; state.touches = state.touches.filter((q) => s - q.t < 1.4); }
    if (!dirty) return;
    pose(); aim(); lights(ms / 1000);
    renderer.shadowMap.needsUpdate = shadows;
    renderer.render(scene, camera);
    for (const f of listeners) f();
    dirty = stale = false; drawn = true; drawnAt = ms;
  }

  // ---- What the page can use
  const ray = new T.Raycaster(), P2 = new T.Vector2();
  const api = {
    set(what) { for (const [k, v] of Object.entries(what)) { if (k in goal) goal[k] = v; else if (state[k] !== v) { state[k] = v; stale = true; } } dirty = true; },
    jump() { Object.assign(now, goal); dirty = stale = true; },
    look(view) { drag.goalAz = drag.goalEl = 0; api.set(view); },
    light(change) { Object.assign(state.light, change); dirty = true; },
    turn(dx, dy) { drag.goalAz = Math.max(-170, Math.min(170, drag.goalAz - dx * 0.35)); drag.goalEl = Math.max(state.single === 'one' ? -100 : -40, Math.min(60, drag.goalEl + dy * 0.25)); dirty = true; },
    press(id, down = true, at = performance.now() / 1000) { // id: place in DATA.keys
      const h = halves[id >= 38 ? 0 : 1], k = keysOf[id]; h.goal[id % 38] = down ? 1 : 0; oneGoal = down ? 1 : 0; dirty = true;
      if (down) state.touches.push({ k: k.led, x: k.x / window.DATA.width, y: k.y / window.DATA.height, t: at });
    },
    keyAt(x, y) { // canvas pixels
      ray.setFromCamera(P2.set(x / width * 2 - 1, 1 - y / height * 2), camera);
      if (state.single === 'board') return -1;
      if (state.single) return ray.intersectObject(one, true).length ? 38 + HOME : -1;
      const hit = ray.intersectObjects(halves.filter((h) => h.world.visible).flatMap((h) => h.caps), false)[0];
      if (!hit) return -1;
      const { list, half } = hit.object.userData; return (half === 0 ? 38 : 0) + list[hit.instanceId];
    },
    // legends: [{ text, shift }] in the order of DATA.keys
    write(legends) {
      pen.clearRect(0, 0, sheet.width, sheet.height); pen.textAlign = 'center'; pen.textBaseline = 'middle';
      const axes = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      legends.forEach((l, id) => {
        const right = id >= 38, i = id % 38, cell = (right ? 0 : 38) + i, e = matrices[i].elements, wide = head.keys[i].kind === 1, side = right ? 1 : -1;
        // Which way of the key points to the right of the desk, and which to the back
        const best = (wx, wy) => axes.reduce((a, b) => ((b[0] * e[0] + b[1] * e[4]) * wx + (b[0] * e[1] + b[1] * e[5]) * wy > (a[0] * e[0] + a[1] * e[4]) * wx + (a[0] * e[1] + a[1] * e[5]) * wy ? b : a));
        const r = best(side, 0), u = best(0, 1), t = head.tops[head.keys[i].kind], mmX = CELL / (t.x[1] - t.x[0]), mmY = CELL / (t.y[1] - t.y[0]);
        pen.save(); pen.beginPath(); pen.rect(cell % CELLS * CELL + 1, Math.floor(cell / CELLS) * CELL + 1, CELL - 2, CELL - 2); pen.clip();
        pen.setTransform(r[0] * mmX, -r[1] * mmY, -u[0] * mmX, u[1] * mmY, (cell % CELLS + 0.5) * CELL, (Math.floor(cell / CELLS) + 0.5) * CELL);
        const room = 10.4, tall = wide ? 28 : 9.8;
        const put = (text, y, size, alpha) => { pen.globalAlpha = alpha; pen.font = `500 ${size}px Fira`; const w = pen.measureText(text).width, k = Math.min(1, room / w); pen.font = `500 ${size * k}px Fira`; pen.fillText(text, 0, y); };
        pen.fillStyle = '#fff';
        const text = l.text === '' ? '' : String(l.text || ''), words = text.length > 6 && text.includes(' ') ? text.split(' ') : [text];
        if (l.shift && text.length < 3) { put(l.shift, -tall * (wide ? 0.1 : 0.27), 4.5, 0.8); put(text, 2.3, 5.4, 1); }
        else if (words.length > 1) { put(words[0], -2.2, 4, 1); put(words.slice(1).join(' '), 2.4, 4, 1); }
        else put(text, 0.3, text.length === 1 ? 7 : text.length < 4 ? 4.8 : 4.2, l.faint ? 0.35 : 1);
        pen.restore();
      });
      sheetMap.needsUpdate = true; dirty = true;
    },
    wrist,
    // Where a part is on the screen, for its label
    where(name, x, y, z) { if (state.single) { const v = (state.single === 'board' ? plate.children[0] : pieces[name].node).localToWorld(new T.Vector3(x, y, z)).project(camera); return [(v.x + 1) / 2 * width, (1 - v.y) / 2 * height]; } const h = halves[0], p = h.parts[name] || h.parts[name + state.edition]; const v = new T.Vector3(x, y, z); p.node.localToWorld(v); v.project(camera); return [(v.x + 1) / 2 * width, (1 - v.y) / 2 * height]; },
    each(f) { listeners.push(f); },
    size() {
      const r = canvas.getBoundingClientRect(); if (!r.width) return; width = r.width; height = r.height;
      // Never more than so many pixels, whatever the screen
      renderer.setPixelRatio(Math.min(small ? 1.75 : 2, window.devicePixelRatio || 1, Math.sqrt((small ? 1.3e6 : 3e6) / (width * height))) * quality); renderer.setSize(width, height, false); dirty = true;
    },
    // The 180 mm edition is only fetched when it is asked for
    small180() { return api.waiting ??= readModel('model-180.bin').then((m) => { Object.assign(geometry, m.geometry); for (const h of halves) h.small180(); dirty = stale = true; }); },
    run(on) { if (on === running) return; running = on; if (on) { last = performance.now(); dirty = true; requestAnimationFrame(frame); } },
    get goal() { return { ...goal }; },
    get edition() { return state.edition; },
    get single() { return state.single; },
  };
  api.size();
  onProgress(1);
  return api;
}
