(() => {
  const { Keyboard, DemoLink, search, describe, layerName, COLUMNS } = window.Turtle;
  const { t: tx } = window.I18n;
  const UNIVERSAL = 3, FN = 5;
  const legend = (code, layer) => window.Turtle.legend(code, layer, e.pcLayout);
  const store = { get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }, put(k, v) { try { localStorage.setItem(k, v); } catch (_) { /* no storage */ } } };
  const $ = (q, r = document) => r.querySelector(q);
  const SVG = 'http://www.w3.org/2000/svg';
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;

  const e = {
    view: 'keys', layer: 0, selected: null, group: 'q.letters', query: '', mods: 0,
    kb: null, demo: false, phase: 'searching', error: '', mac: null,
    keys: DATA.factory.map((c) => c.slice()), light: null, colors: null,
    pcLayout: 'us', langs: [], choosing: false, dragged: 0, brush: '#18c058', undo: [], touches: [],
  };
  const BRUSHES = ['#ff2a1f', '#ff8a00', '#ffe600', '#18c058', '#00d5ff', '#1f5bff', '#a020ff', '#ff3fa4', '#ffffff', '#000000'];

  // Creates elements without innerHTML: text is never parsed as code.
  function h(tag, attrs = {}, ...children) {
    const n = tag.startsWith('svg:') ? document.createElementNS(SVG, tag.slice(4)) : document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (v === true) n.setAttribute(k, '');
      else if (v !== false && v != null) n.setAttribute(k, v);
    }
    n.append(...children.flat().filter((x) => x != null && x !== false));
    return n;
  }
  const button = (text, action, cls = '', extra = {}) => h('button', { type: 'button', class: 'button ' + cls, onclick: action, ...extra }, text);

  let noticeTimer;
  function notify(text, bad = false) {
    const a = $('#notice');
    a.textContent = text; a.className = bad ? 'bad' : ''; a.hidden = false;
    clearTimeout(noticeTimer); noticeTimer = setTimeout(() => { a.hidden = true; }, bad ? 7000 : 2600);
  }
  async function attempt(f, ok) {
    try { const r = await f(); if (ok) notify(ok); return r === undefined ? true : r; } catch (x) { notify(x.message, true); return false; }
  }

  // ---------------------------------------------------------------- drawing
  const nodes = new Map(), sockets = new Map();
  const keyIndex = (t) => t.f * COLUMNS + t.c;
  function createDrawing() {
    $('#logo path').setAttribute('d', DATA.logo);
    const s = $('#drawing');
    s.setAttribute('viewBox', `-2 -2 ${DATA.width + 4} ${DATA.height + 4}`);
    const grad = (id) => h('svg:linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, h('svg:stop', { offset: 0 }), h('svg:stop', { offset: 1 }));
    s.append(h('svg:defs', {}, grad('gShell'), grad('gKey'), h('svg:filter', { id: 'blur', x: '-20%', y: '-20%', width: '140%', height: '140%' }, h('svg:feGaussianBlur', { stdDeviation: 4 }))));
    const back = h('svg:g');
    s.append(back);
    for (const d of DATA.outlines) back.append(h('svg:path', { d, class: 'shadow', transform: 'translate(0 5)', filter: 'url(#blur)' }));
    for (const d of DATA.outlines) back.append(h('svg:path', { d, class: 'shell' }), h('svg:path', { d, class: 'rim', transform: 'translate(0 .9)' }));
    for (const d of DATA.grooves) back.append(h('svg:path', { d, class: 'groove-light', transform: 'translate(0 .8)' }), h('svg:path', { d, class: 'groove' })); // shell plates
    const box = (cls, w, height, x, y, rx) => h('svg:rect', { class: cls, x: x - w / 2, y: y - height / 2, width: w, height: height, rx });
    for (const t of DATA.keys) { // the hole around each key: the light comes out here
      const p = box('socket', t.w + 2.8, t.h + 2.8, 0, 0, 4);
      p.setAttribute('transform', `translate(${t.x} ${t.y}) rotate(${t.a})`);
      sockets.set(t, p); back.append(p);
    }
    for (const t of DATA.keys) {
      const g = h('svg:g', { class: 'key', transform: `translate(${t.x} ${t.y}) rotate(${t.a})`, tabindex: 0, role: 'button',
        onpointerdown: (ev) => { ev.preventDefault(); g.focus({ preventScroll: true }); onPress(t); },
        onpointerenter: (ev) => { if (ev.buttons === 1 && e.view === 'colors') paint(t); },
        ondragover: (ev) => { if (e.dragged && e.view === 'keys') { ev.preventDefault(); g.classList.add('over'); } },
        ondragleave: () => g.classList.remove('over'),
        ondrop: (ev) => { ev.preventDefault(); g.classList.remove('over'); if (!e.dragged) return; if (!e.selected) e.group = 'q.mine'; e.selected = t; assign(e.dragged); }, // keeps the same letters at hand
        onkeydown: (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); onPress(t); } } },
      box('side', t.w, t.h, 0, 0, 2.8), box('face', t.w - 2, t.h - 2.6, 0, -0.7, 2.4), box('tint', t.w - 2, t.h - 2.6, 0, -0.7, 2.4),
      h('svg:circle', { class: 'mark', cx: t.w / 2 - 3.2, cy: -t.h / 2 + 2.7, r: 1 }));
      nodes.set(t, g); s.append(g);
    }
    addEventListener('pointerup', () => { if (e.stroke) { e.stroke = null; saveColors(); } });
  }
  // Shrinks the text if it does not fit on the key (words change length with the language).
  const ruler = document.createElement('canvas').getContext('2d');
  function text(x, y, size, t, cls) {
    ruler.font = '500 100px ' + getComputedStyle(document.body).fontFamily;
    const width = ruler.measureText(t).width * size / 100;
    return h('svg:text', { x, y, 'font-size': width > 14.4 ? (size * 14.4 / width).toFixed(2) : size, class: cls || '' }, t);
  }
  function drawLabels() {
    for (const [t, g] of nodes) {
      g.querySelectorAll('text').forEach((n) => n.remove());
      const i = keyIndex(t), code = e.keys[e.layer][i];
      const l = legend(code === 1 ? e.keys[0][i] : code, code === 1 ? 0 : e.layer);
      if (code !== 0) {
        if (l.shift) g.append(text(0, -2.2, 5.2, l.shift, 's'), text(0, 5, 6.3, l.text));
        else {
          const parts = l.text.length > 7 && /[ +]/.test(l.text) ? splitLabel(l.text) : [l.text];
          const longest = Math.max(...parts.map((p) => p.length)), size = longest === 1 ? 7.6 : longest <= 3 ? 6 : 5;
          parts.forEach((p, k) => g.append(text(0, size * 0.35 + (k - (parts.length - 1) / 2) * size * 1.1 - 0.7, size, p, '')));
        }
      }
      g.classList.toggle('dim', code === 1);
      g.classList.toggle('changed', e.view === 'keys' && code !== DATA.factory[e.layer][i]);
      g.classList.toggle('selected', e.view === 'keys' && e.selected === t);
      g.setAttribute('aria-label', l.name);
      g.dataset.led = t.led;
    }
  }
  const splitLabel = (s) => { const m = Math.max(s.lastIndexOf(' '), s.lastIndexOf('+') + 1); return [s.slice(0, m).trim(), s.slice(m).trim()]; };

  const t0 = performance.now();
  // Like on the real keyboard: light comes out of the hole and the letters, and tints the key a little.
  const applyLight = (t, g, c) => {
    c = c.map((v) => 255 * (v / 255) ** 0.6); // the eye sees dim light as brighter
    const max = Math.max(...c), n = max / 255, pure = max ? c.map((v) => v / max * 255) : [0, 0, 0];
    const light = pure.map((v) => Math.round(v + (255 - v) * 0.45));
    sockets.get(t).style.fill = max ? `rgb(${c.map((v) => Math.round(28 + v * 0.89)).join()})` : '';
    g.children[2].style.fill = max ? `rgb(${pure.map(Math.round).join()} / ${(0.34 * n).toFixed(2)})` : '';
    g.style.color = max ? `rgb(${light.map((v) => Math.round(120 + (v - 120) * n)).join()})` : '#8b9691';
  };
  let last = 0;
  function animate(now) {
    const light = e.view === 'light' || e.view === 'colors';
    if (light && e.phase === 'ready' && now - last > 40) {
      last = now;
      const t = motion ? (now - t0) / 1000 : 0.4;
      const l = e.view === 'colors' ? { mode: 20, brightness: 255, speed: 0, hue: 0, saturation: 0 } : e.light;
      if (e.view === 'light' && [14, 16, 17].includes(l.mode) && motion && Math.random() < 0.12) touch(DATA.keys[Math.floor(Math.random() * 76)], t);
      e.touches = e.touches.filter((q) => t - q.t < 1.1);
      for (const [k, g] of nodes) {
        const pc = k.c === 6 && k.f % 6 === 1; // Copy and Cut
        applyLight(k, g, pc ? (e.mac ? [225, 225, 225] : [255, 110, 20]) : window.Effects.colorOf(l, k.led, k.x / DATA.width, k.y / DATA.height, t, e.colors[k.led], e.touches));
      }
    }
    requestAnimationFrame(animate);
  }
  const touch = (k, t) => e.touches.push({ k: k.led, x: k.x / DATA.width, y: k.y / DATA.height, t });
  function clearLight() { for (const [k, g] of nodes) { sockets.get(k).style.fill = g.children[2].style.fill = g.style.color = ''; } }

  function onPress(t) {
    if (e.view === 'colors') return paint(t);
    if (e.view === 'light') return touch(t, (performance.now() - t0) / 1000);
    if (e.view === 'settings') return;
    e.selected = t;
    const d = describe(e.keys[e.layer][keyIndex(t)]);
    if (d.group) { e.group = d.group; e.query = ''; }
    e.mods = 0;
    drawLabels(); drawPanel();
  }

  // ---------------------------------------------------------------- keys
  async function assign(code) {
    const t = e.selected, layer = e.layer, i = keyIndex(t);
    if (!await attempt(() => e.kb.setKey(layer, t.f, t.c, code))) return;
    e.keys[layer][i] = code;
    drawLabels(); drawPanel(true);
  }
  const list = (value, pairs, action, extra = {}) => h('select', { onchange: (ev) => action(ev.target.value), ...extra }, pairs.map(([v, n]) => (Array.isArray(n)
    ? h('optgroup', { label: v }, n.map(([v2, n2]) => h('option', { value: v2, selected: v2 === value }, n2)))
    : h('option', { value: v, selected: v === value }, n))));
  function setLayout(v) { e.pcLayout = v; store.put('layout', v); }
  // The layouts of the languages that are on come first.
  function layoutPicker() {
    const mine = myLangs().flatMap((l) => l.layouts), all = DATA.layouts.list, own = all.filter((l) => mine.includes(l[0]));
    const options = own.length ? [[tx('q.mine'), own], [tx('k.all'), all.filter((l) => !mine.includes(l[0]))]] : all;
    return h('label', { class: 'filter' }, tx('k.pcLayout'), list(e.pcLayout, options, (v) => { setLayout(v); drawLabels(); drawPanel(true); }, { id: 'layout' }));
  }

  // ---------------------------------------------------------------- my languages
  const myLangs = () => DATA.languages.filter((l) => e.langs.includes(l.name));
  const TRICKY = ['<', '>', '|', '\\', '@', '#', '{', '}', '[', ']', '~', '^', '`']; // the ones that layouts move around the most
  const codeOf = (symbol) => DATA.codes.find((c) => c[1] === symbol && c[4] === 'q.symbols')[0];
  // One switch per language.
  function languageSwitches() {
    const keep = (names) => { e.langs = names; store.put('langs', JSON.stringify(names)); };
    return h('div', { class: 'langs' }, DATA.languages.map((l) => h('button', { type: 'button', 'aria-pressed': String(e.langs.includes(l.name)),
      onclick: () => { keep(e.langs.includes(l.name) ? e.langs.filter((n) => n !== l.name) : [...e.langs, l.name]); drawPanel(true); } }, l.name)));
  }
  // A key that can be clicked, or dragged onto the drawing.
  function chip(c, combo, isCurrent, showShift = true, placed = false) {
    return h('button', { type: 'button', class: (isCurrent ? 'current ' : '') + (placed ? 'placed' : ''), title: c.name, 'aria-label': c.name, draggable: 'true',
      ondragstart: (ev) => { e.dragged = combo; ev.dataTransfer.setData('text/plain', c.text); ev.dataTransfer.effectAllowed = 'copy'; }, ondragend: () => { e.dragged = 0; },
      onclick: () => { if (e.selected) assign(combo); else notify(tx('k.drag')); } }, c.text, c.shift && showShift ? h('small', {}, c.shift) : null);
  }
  function myLetters(selectedCode) {
    const langs = myLangs(), row = (title, codes) => [h('h3', {}, title), ...codes.map((c) => chip(describe(c), c, c === selectedCode, false, e.keys[e.layer].includes(c)))];
    return [
      h('div', { class: 'row' }, button(tx('k.choose'), () => { e.choosing = !e.choosing; drawPanel(true); }, langs.length ? '' : 'primary', { id: 'choose', 'aria-expanded': String(e.choosing) }), h('span', { class: 'hint' }, tx(langs.length ? 'k.drag' : 'k.noLangs'))),
      e.choosing ? languageSwitches() : null,
      ...langs.flatMap((l) => (l.letters.length ? row(l.name, l.letters)
        : [h('h3', {}, l.name), h('p', {}, tx('k.universalLang', { lang: l.name })), button(tx('k.seeLetters'), () => { if (l.layouts[0]) setLayout(l.layouts[0]); e.layer = UNIVERSAL; e.selected = null; drawAll(); })])),
      langs.some((l) => l.letters.length) ? h('p', {}, tx('k.macExt')) : null,
      ...row(tx('q.symbols'), TRICKY.map(codeOf)),
    ].filter(Boolean);
  }
  const isLetter = (d) => d.text.length === 1 && d.text.toLowerCase() !== d.text.toUpperCase();
  function keysPanel(p) {
    const t = e.selected;
    if (!t) {
      return p.append(h('div', { class: 'columns' }, h('div', {}, h('h2', {}, tx('k.click')), h('p', {}, tx('k.clickText')),
        e.layer === FN ? h('p', {}, tx('k.clickFn')) : null,
        e.layer === UNIVERSAL ? [h('p', {}, tx('k.pcLayoutText')), layoutPicker()] : null),
        e.layer === UNIVERSAL ? null : h('div', { class: 'mine' }, h('h2', {}, tx('q.mine')), h('div', { class: 'options' }, myLetters()))));
    }
    const i = keyIndex(t), code = e.keys[e.layer][i], factory = DATA.factory[e.layer][i];
    const l = code === 1 ? legend(e.keys[0][i], 0) : legend(code, e.layer), letter = isLetter(l) && !l.shift;
    const searchBox = h('input', { type: 'search', placeholder: tx('k.search'), 'aria-label': tx('k.search'), value: e.query, oninput: (ev) => { e.query = ev.target.value; options(); } });
    const keys = h('div', { class: 'options' }), groups = h('div', { class: 'groups' });
    // On the Universal layer the computer decides: the letters the Turtle types by itself do not work there.
    const usable = (c) => e.layer !== UNIVERSAL || (c.code < 0x8000 && !(c.group === 'q.letters' && c.code > 0xFF));
    const names = ['q.letters', 'q.mine', 'q.symbols', 'q.editing', 'q.mods', 'q.shortcuts', 'q.layers', 'F1 – F12', 'q.sound', 'light', 'q.mouse', 'q.switching', 'q.keyboard'].filter((g) => g !== 'q.mine' || e.layer !== UNIVERSAL);
    const plain = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    function options() {
      groups.replaceChildren(...names.map((g) => h('button', { type: 'button', 'data-group': g, 'aria-pressed': String(!e.query && g === e.group), onclick: () => { e.group = g; e.query = searchBox.value = ''; options(); } }, tx(g))));
      const q = e.query.trim();
      if (!q && e.group === 'q.mine' && !e.mods) return keys.replaceChildren(...myLetters(code));
      let shown = DATA.codes.map((c) => legend(c[0], e.layer)).filter(usable);
      if (q) shown = shown.filter((c) => c.text === q || c.shift === q || plain(c.name + ' ' + c.text).includes(plain(q)));
      else shown = shown.filter((c) => c.group === e.group);
      if (e.mods) shown = shown.filter((c) => c.code > 3 && c.code < 0xE0);
      keys.replaceChildren(...shown.map((c) => { const combo = e.mods ? c.code | e.mods << 8 : c.code; return chip(c, combo, combo === code, !e.mods); }));
      if (!shown.length) keys.append(h('p', {}, tx(e.mods ? 'k.noCombine' : 'k.noResults')));
    }
    const mods = h('div', { class: 'mods' }, tx('k.combine'), [[1, 'Ctrl'], [2, 'Shift'], [4, 'Alt'], [8, 'Cmd']].map(([b, n]) =>
      h('label', {}, h('input', { type: 'checkbox', checked: Boolean(e.mods & b), onchange: (ev) => { e.mods = ev.target.checked ? e.mods | b : e.mods & ~b; options(); } }), n)));
    p.append(h('div', { class: 'columns' },
      h('div', { style: 'overflow:auto' },
        h('h2', {}, code === 1 ? tx('k.same') : l.name),
        h('div', { class: 'output' },
          h('div', {}, h('b', {}, letter ? l.text.toLowerCase() : l.text), h('span', {}, tx('k.alone'))),
          l.shift || letter ? h('div', {}, h('b', {}, l.shift || l.text.toUpperCase()), h('span', {}, tx('k.shift'))) : null),
        h('p', {}, tx('k.where', { layer: layerName(e.layer), half: tx(t.half === 'left' ? 'k.left' : 'k.right') })),
        code !== factory ? button(tx('k.backTo', { key: legend(factory, e.layer).text }), () => assign(factory)) : null),
      h('div', { class: 'picker' }, h('div', { class: 'head' }, searchBox, e.layer === UNIVERSAL ? layoutPicker() : mods), groups, keys)));
    options();
  }

  // ---------------------------------------------------------------- light
  let lightTimer;
  const sending = {};
  // While a slider is dragged only the last value is sent; it is saved at the end.
  async function changeLight(what, ...v) {
    if (what === 'color') [e.light.hue, e.light.saturation] = v; else e.light[what] = v[0];
    sending[what] = v;
    if (sending[what + '*']) return;
    sending[what + '*'] = true;
    while (sending[what]) { const x = sending[what]; sending[what] = null; if (!await attempt(() => e.kb.setLight(what, ...x))) break; }
    sending[what + '*'] = false;
    clearTimeout(lightTimer); lightTimer = setTimeout(() => attempt(() => e.kb.saveLight()), 600);
  }
  function lightPanel(p) {
    const l = e.light, usesColor = ![3, 4, 5, 6, 7, 8, 9, 11, 13, 14, 15, 20].includes(l.mode);
    const slider = (n, what, extra = {}) => h('label', {}, n, h('input', { type: 'range', min: 0, max: 255, value: l[what], oninput: (ev) => changeLight(what, +ev.target.value), ...extra }));
    const color = () => changeLight('color', +$('.hue').value, +$('.sat').value);
    p.append(h('div', { class: 'columns' },
      h('div', { class: 'controls' }, slider(tx('l.brightness'), 'brightness'), slider(tx('l.speed'), 'speed', { disabled: [1, 20].includes(l.mode) }),
        h('label', {}, tx('l.color'), h('input', { type: 'range', class: 'hue', min: 0, max: 255, value: l.hue, disabled: !usesColor, oninput: color })),
        h('label', {}, tx('l.intensity'), h('input', { type: 'range', class: 'sat', min: 0, max: 255, value: l.saturation, disabled: [14, 15, 20].includes(l.mode), oninput: color }))),
      h('div', {}, h('div', { class: 'modes' }, ['g.waves', 'g.rain', 'g.typing', 'g.calm'].map((g) => h('div', {}, h('h3', {}, tx(g)),
        DATA.modes.filter((m) => m.group === g).map((m) => h('button', { type: 'button', 'aria-pressed': String(m.n === l.mode), onclick: async () => { await changeLight('mode', m.n); drawPanel(); } }, tx('m.' + m.n)))))),
      h('p', { class: 'note' }, tx('l.note')))));
  }

  // ---------------------------------------------------------------- per-key colors
  const toRGB = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
  let colorsTimer;
  function saveColors() { clearTimeout(colorsTimer); colorsTimer = setTimeout(() => attempt(() => e.kb.saveColors()), 800); }
  async function sendColors(leds) {
    if (!await attempt(async () => { await e.kb.setColors(e.colors, leds); if (e.light.mode !== 20) { await e.kb.setLight('mode', 20); e.light.mode = 20; await e.kb.saveLight(); } })) return;
    saveColors();
  }
  function remember() { e.undo.push(e.colors.map((c) => c.slice())); if (e.undo.length > 50) e.undo.shift(); }
  function paint(t) {
    const c = toRGB(e.brush);
    if (!e.stroke) { remember(); e.stroke = true; $('#undo').disabled = false; }
    if (String(e.colors[t.led]) === String(c)) return;
    e.colors[t.led] = c; sendColors([t.led]);
  }
  function paintMany(which) {
    remember();
    const leds = DATA.keys.filter(which).map((t) => t.led), c = toRGB(e.brush);
    leds.forEach((l) => { e.colors[l] = c.slice(); });
    sendColors(leds); drawPanel();
  }
  function colorsPanel(p) {
    const de = (t) => describe(e.keys[0][keyIndex(t)]);
    const brush = (c) => h('button', { type: 'button', style: `background:${c}`, 'data-color': c, 'aria-pressed': String(c === e.brush), 'aria-label': c === '#000000' ? tx('c.off') : c, title: c === '#000000' ? tx('c.off') : c, onclick: () => { e.brush = c; drawPanel(); } });
    p.append(h('h2', {}, tx('c.title')), h('p', {}, tx('c.text')),
      h('div', { class: 'brushes' }, BRUSHES.map(brush),
        h('label', { class: 'row' }, h('input', { type: 'color', value: e.brush, oninput: (ev) => { e.brush = ev.target.value; }, onchange: () => drawPanel() }), tx('c.other'))),
      h('div', { class: 'row' }, button(tx('c.all'), () => paintMany(() => true)), button(tx('c.letters'), () => paintMany((t) => isLetter(de(t)))),
        button(tx('c.symbols'), () => paintMany((t) => de(t).group === 'q.symbols')), button(tx('c.thumb'), () => paintMany((t) => t.f % 6 === 5)),
        button(tx('c.undo'), () => { e.colors = e.undo.pop(); sendColors(e.colors.map((_, i) => i)); drawPanel(); }, '', { id: 'undo', disabled: !e.undo.length })),
      h('p', { style: 'margin-top:16px;max-width:none' }, tx('c.note')));
  }

  // ---------------------------------------------------------------- settings
  function exportBackup() {
    const backup = { app: 'turtle-config', version: 3, keys: e.keys, light: e.light, colors: e.colors };
    const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(backup)], { type: 'application/json' })), download: 'turtle-backup.json' });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function checkBackup(c) {
    const byte = (n) => Number.isInteger(n) && n >= 0 && n <= 255;
    const ok = c && c.app === 'turtle-config' && Array.isArray(c.keys) && c.version === 3 && c.keys.length === 7 && c.keys.every((x) => Array.isArray(x) && x.length === 84 && x.every((n) => Number.isInteger(n) && n >= 0 && n <= 0xFFFF))
      && Array.isArray(c.colors) && c.colors.length === 76 && c.colors.every((x) => Array.isArray(x) && x.length === 3 && x.every(byte)) && c.light && ['mode', 'brightness', 'speed', 'hue', 'saturation'].every((k) => byte(c.light[k]));
    if (!ok) throw new Error(tx('x.backup'));
  }
  async function setKeys(next) { // the keyboard uses layer 6 to remember that it is on a Mac
    for (let c = 0; c < 6; c++) for (const t of DATA.keys) { const i = keyIndex(t); if (e.keys[c][i] !== next[c][i]) { await e.kb.setKey(c, t.f, t.c, next[c][i]); e.keys[c][i] = next[c][i]; } }
  }
  async function importBackup(file) {
    await attempt(async () => {
      let c; try { c = JSON.parse(await file.text()); } catch (_) { throw new Error(tx('x.backup')); }
      checkBackup(c);
      await setKeys(c.keys);
      e.colors = c.colors; await e.kb.setColors(e.colors, e.colors.map((_, i) => i)); await e.kb.saveColors();
      e.light = c.light; await e.kb.setLight('mode', c.light.mode); await e.kb.setLight('brightness', c.light.brightness); await e.kb.setLight('speed', c.light.speed); await e.kb.setLight('color', c.light.hue, c.light.saturation); await e.kb.saveLight();
      drawAll();
    }, tx('s.loaded'));
  }
  function settingsPanel(p) {
    const file = h('input', { type: 'file', accept: '.json', hidden: true, onchange: async (ev) => { await importBackup(ev.target.files[0]); ev.target.value = ''; } });
    const changes = DATA.keys.reduce((n, t) => n + [0, 1, 2, 3, 4, 5].filter((c) => e.keys[c][keyIndex(t)] !== DATA.factory[c][keyIndex(t)]).length, 0);
    const restore = button(tx('a.restore'), () => {
      if (restore.dataset.sure) { delete restore.dataset.sure; return attempt(async () => { await setKeys(DATA.factory); drawAll(); }, tx('s.original')); }
      restore.dataset.sure = 1; restore.textContent = tx('a.sure', { n: changes });
    }, '', { id: 'restore', disabled: !changes });
    p.append(h('div', { class: 'settings' },
      h('div', {}, h('section', {}, h('h2', {}, tx('a.layout')), h('p', {}, tx('a.layoutText')),
        h('dl', {}, h('dt', {}, 'Mac'), h('dd', {}, 'ABC / ABC – Extended'), h('dt', {}, 'Linux'), h('dd', {}, 'English (intl., with AltGr dead keys)')),
        h('p', {}, tx('a.fnq')))),
      h('div', {}, h('section', {}, h('h2', {}, tx('a.backup')), h('p', {}, tx('a.backupText')),
        h('div', { class: 'row' }, button(tx('a.save'), exportBackup, 'primary', { id: 'save' }), button(tx('a.load'), () => file.click()), file)),
      h('section', {}, h('h2', {}, tx('keys')), h('p', {}, changes ? tx('a.changed', { n: changes }) : tx('a.original')), restore)),
      h('div', {}, appearancePicker()),
      h('section', { class: 'wide' }, h('h2', {}, tx('q.mine')), h('p', {}, tx('a.myText')), languageSwitches())));
  }
  function appearancePicker() {
    return [h('section', {}, h('h2', {}, tx('a.language')), list(window.I18n.current, window.I18n.list, setLanguage, { id: 'language', 'aria-label': tx('a.language') })),
      h('section', {}, h('h2', {}, tx('a.appearance')), h('div', { class: 'row' }, ['light', 'dark', 'auto'].map((n) => button(tx('a.' + n), () => { setTheme(n); drawPanel(); }, e.theme === n ? 'primary' : '', { 'data-theme': n }))))];
  }
  const night = matchMedia('(prefers-color-scheme: dark)');
  function setTheme(n) {
    e.theme = n; store.put('theme', n);
    document.documentElement.dataset.theme = n === 'auto' ? (night.matches ? 'dark' : 'light') : n;
    const b = $('#theme'), other = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    b.title = tx('a.' + other); b.setAttribute('aria-label', tx('a.' + other)); b.onclick = () => { setTheme(other); if (e.view === 'settings') drawPanel(); };
  }
  function setLanguage(i) {
    const used = window.I18n.use(i);
    store.put('language', used);
    document.documentElement.lang = used; document.documentElement.dir = window.I18n.dir;
    setTheme(e.theme); drawAll();
  }

  // ---------------------------------------------------------------- general
  function drawPanel(keep = false) {
    const p = $('#panel'), before = keep ? [...p.querySelectorAll('.options, .groups')].map((n) => n.scrollTop) : [];
    p.replaceChildren();
    if (e.phase !== 'ready') {
      if (e.view === 'settings') return p.append(h('div', { class: 'settings' }, appearancePicker().map((x) => h('div', {}, x))));
      const searching = e.phase === 'searching', bad = e.phase === 'error';
      return p.append(h('div', { class: 'empty' }, h('h2', {}, tx(searching ? 'v.searching' : bad ? 'v.error' : 'v.none')),
        h('p', {}, bad ? e.error : tx('v.noneText')),
        bad && navigator.platform.startsWith('Linux') ? h('p', {}, tx('v.permission')) : null,
        searching ? null : h('div', { class: 'row' }, button(tx('v.again'), connect, 'primary', { id: 'again' }), button(tx('v.tryDemo'), useDemo, '', { id: 'tryDemo' }))));
    }
    ({ keys: keysPanel, light: lightPanel, colors: colorsPanel, settings: settingsPanel })[e.view](p);
    [...p.querySelectorAll('.options, .groups')].forEach((n, i) => { n.scrollTop = before[i] || 0; });
  }
  function drawStatus() {
    const t = e.phase === 'searching' ? tx('e.searching') : e.phase !== 'ready' ? tx('e.none') : tx(e.demo ? 'e.demo' : 'e.connected', { pc: e.mac ? 'Mac' : 'Linux' });
    $('#status').replaceChildren(h('span', { class: 'pc ' + (e.phase !== 'ready' ? 'none' : e.mac ? 'mac' : 'linux') }, h('i')), t);
  }
  function drawAll() {
    document.querySelectorAll('nav button').forEach((b) => { b.textContent = tx(b.dataset.view); b.setAttribute('aria-selected', String(b.dataset.view === e.view)); });
    $('#layers').setAttribute('aria-label', tx('q.layers')); $('#drawing').setAttribute('aria-label', tx('q.keyboard'));
    const light = (e.view === 'light' || e.view === 'colors') && e.phase === 'ready';
    $('#drawing').classList.toggle('light', light);
    if (!light) clearLight();
    const showLayers = e.view === 'keys' && e.phase === 'ready';
    $('#layers').hidden = !showLayers;
    $('#layers').replaceChildren(...(showLayers ? DATA.layers.map((_, i) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(i === e.layer), onclick: () => { e.layer = i; e.mods = 0; drawAll(); } }, layerName(i))) : []));
    if (e.view !== 'keys') e.layer = 0;
    drawLabels(); drawPanel(); drawStatus();
  }

  async function use(kb, demo) {
    e.kb = kb; e.demo = demo;
    const info = await kb.check();
    e.mac = info.mac;
    e.keys = await kb.readKeys(); e.light = await kb.readLight(); e.colors = await kb.readColors();
    e.phase = 'ready'; e.undo = [];
  }
  let connecting = false;
  async function connect() {
    if (connecting) return;
    connecting = true; e.phase = 'searching'; e.demo = false; drawAll();
    try {
      const kb = await search();
      if (kb) await use(kb, false); else e.phase = 'none';
    } catch (x) { e.phase = 'error'; e.error = x.message; if (e.kb) e.kb.close(); e.kb = null; }
    connecting = false; drawAll();
  }
  async function useDemo() { await use(new Keyboard(new DemoLink()), true); drawAll(); }
  function onLost() { if (e.demo) return; if (e.kb) e.kb.close(); e.kb = null; e.phase = 'none'; e.selected = null; drawAll(); }

  if (navigator.hid) {
    navigator.hid.addEventListener('connect', (ev) => { if (!e.demo && window.Turtle.isTurtle(ev.device)) setTimeout(connect, 700); });
    navigator.hid.addEventListener('disconnect', (ev) => { if (window.Turtle.isTurtle(ev.device)) onLost(); });
  }
  setInterval(async () => { // the detected computer can change with Fn + Q
    if (e.demo || connecting) return;
    if (e.phase === 'none' && navigator.hid && (await navigator.hid.getDevices()).some(window.Turtle.isTurtle)) return connect();
    if (e.phase !== 'ready') return;
    try { const i = await e.kb.check(); if (i.mac !== e.mac) { e.mac = i.mac; drawStatus(); } } catch (_) { /* reported when it is used */ }
  }, 2500);

  document.querySelectorAll('nav button').forEach((b) => b.addEventListener('click', () => { e.view = b.dataset.view; drawAll(); }));
  night.addEventListener('change', () => { if (e.theme === 'auto') setTheme('auto'); });
  e.theme = store.get('theme') || 'auto';
  const pcLayout = store.get('layout');
  if (DATA.layouts.list.some((d) => d[0] === pcLayout)) e.pcLayout = pcLayout;
  // The first time, the languages of the computer.
  try { e.langs = JSON.parse(store.get('langs')); } catch (_) { e.langs = null; }
  if (!Array.isArray(e.langs)) e.langs = DATA.languages.filter((l) => navigator.languages.some((n) => l.codes.includes(n.toLowerCase()) || l.codes.includes(n.toLowerCase().split('-')[0]))).map((l) => l.name);
  createDrawing(); requestAnimationFrame(animate);
  document.fonts.load('500 20px Fira').then(drawLabels);
  setLanguage(store.get('language') || window.I18n.preferred(navigator.languages));
  if (location.hash === '#demo') useDemo(); else connect();
})();
