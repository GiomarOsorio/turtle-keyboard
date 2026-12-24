(() => {
  const { Keyboard, DemoLink, search, describe, layerName, layerCodes, useLayers, useMacros, macroName, macroCodes, encodeMacros, cannotType, fitsMacro, MACRO, opens, isMine, cutName, factoryPlaces, ANY, UNIVERSAL, FN, PLACES, FREE, COLUMNS } = window.Turtle;
  const { t: tx } = window.I18n;
  const EMPTY = Array(84).fill(1);
  const factoryKeys = (place) => DATA.factory[place] || EMPTY; // a new layer starts with every key like the one below
  const legend = (code, layer) => window.Turtle.legend(code, layer, e.pcLayout);
  const store = { get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }, put(k, v) { try { localStorage.setItem(k, v); } catch (_) { /* no storage */ } } };
  const $ = (q, r = document) => r.querySelector(q);
  const SVG = 'http://www.w3.org/2000/svg';
  const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;

  const e = {
    view: 'keys', layer: 0, selected: null, group: 'q.letters', query: '', mods: 0,
    kb: null, demo: false, phase: 'searching', error: '', mac: null,
    keys: structuredClone(DATA.factory), places: factoryPlaces, names: {}, space: null, macros: [], macro: null, macroSpace: 0, light: null, colors: null,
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
    try { const r = await f(); if (ok) notify(ok); return r === undefined ? true : r; } catch (x) { notify(x.message, true); if (x.reason) readLayers().catch(() => {}); return false; }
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
      g.classList.toggle('dim', code === 1 || Boolean(l.gone));
      g.classList.toggle('changed', e.view === 'keys' && code !== factoryKeys(e.layer)[i]);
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
    if (e.view !== 'keys') return;
    e.selected = t;
    const d = describe(e.keys[e.layer][keyIndex(t)]);
    if (d.group) { e.group = d.group; e.query = ''; }
    e.mods = 0;
    drawLabels(); drawPanel();
  }

  // ---------------------------------------------------------------- layers
  // Everything comes from the keyboard: which layers there are, what they are called and how much fits.
  async function readLayers(info) {
    info ||= await e.kb.check();
    const names = await e.kb.readNames(info.layers), keys = await e.kb.readKeys(info.layers);
    Object.assign(e, { mac: info.mac, places: info.layers, space: info, names, keys });
    useLayers(e.places, names);
    if (!e.places.includes(e.layer)) { e.layer = 0; e.selected = null; }
    if (e.phase === 'ready') drawAll();
  }
  const isFull = () => e.space.used + e.space.each > e.space.total;
  const missing = () => factoryPlaces.filter((p) => !e.places.includes(p));
  const freePlace = () => e.places.filter(isMine).length <= FREE[1] - FREE[0];
  const openers = (place) => e.places.reduce((n, p) => n + e.keys[p].filter((c) => opens(c, place)).length, 0);
  // Asks something in a window. Answers what the pressed button is worth, or '' if it was cancelled.
  function ask(title, body, action, cls = 'primary') {
    return new Promise((done) => {
      const d = h('dialog', { 'aria-label': title, onclose: () => { d.remove(); done(d.returnValue); } }, h('form', { method: 'dialog' }, h('h2', {}, title), body,
        h('div', { class: 'row end' }, button(tx('y.cancel'), () => d.close(''), '', { autofocus: cls === 'danger' }),
          action ? h('button', { class: 'button ' + cls, value: 'ok' }, action) : null)));
      document.body.append(d); d.showModal();
    });
  }
  const spaceMeter = () => h('div', { class: 'space' }, h('meter', { min: 0, max: e.space.total, value: e.space.used, 'aria-label': tx('y.space') }),
    h('span', {}, tx('y.count', { n: e.places.length, total: Math.floor(e.space.total / e.space.each) })),
    h('span', {}, tx('y.kb', { used: (e.space.used / 1024).toFixed(1), total: (e.space.total / 1024).toFixed(1) })));
  // cutName leaves out what does not fit in the keyboard: it is seen while typing.
  const nameBox = (value = '') => h('input', { type: 'text', id: 'layerName', required: true, pattern: '.*\\S.*', autofocus: true, autocomplete: 'off', value,
    oninput: (ev) => { const n = ev.target.value; if (!ev.isComposing && cutName(n) !== n.trim()) ev.target.value = cutName(n); } });
  async function createLayer(place, name) {
    await attempt(async () => { const at = await e.kb.addLayer(place, name); e.view = 'keys'; await readLayers(); e.layer = at; e.selected = null; drawAll(); }, tx('y.created'));
  }
  let adding = false; // a double click opens one window, not two
  async function addLayer() {
    if (adding) return;
    adding = true;
    const read = await attempt(() => readLayers()); // the space there is right now, not the one there was
    adding = false;
    if (!read || $('dialog')) return;
    if (isFull()) return notify(tx('y.full'), true);
    const box = nameBox(), own = freePlace();
    const answer = await ask(tx('y.add'), [
      own ? h('label', { class: 'field' }, tx('y.name'), box) : h('p', {}, tx('y.full')),
      missing().length ? h('div', { class: 'field' }, tx('y.back'), h('div', { class: 'row' }, missing().map((p) => button(layerName(p), (ev) => ev.target.closest('dialog').close(String(p)))))) : null,
      spaceMeter()], own ? tx('y.create') : null);
    if (answer === 'ok') await createLayer(ANY, box.value); else if (answer) await createLayer(+answer);
  }
  async function renameLayer(place) {
    const box = nameBox(layerName(place));
    if (await ask(tx('y.rename'), h('label', { class: 'field' }, tx('y.name'), box), tx('y.rename')) !== 'ok') return;
    await attempt(async () => { await e.kb.renameLayer(place, box.value); await readLayers(); });
  }
  async function deleteLayer(place) {
    const n = openers(place), layer = layerName(place);
    const sure = await ask(tx('y.deleteTitle', { layer }), [h('p', {}, tx(isMine(place) ? 'y.deleteText' : 'y.deleteBack')), n ? h('p', {}, tx('y.opened', { n })) : null], tx('y.delete'), 'danger');
    if (sure !== 'ok') return;
    await attempt(async () => { await e.kb.deleteLayer(place); await readLayers(); }, tx('y.deleted', { layer }));
  }
  function drawLayers() {
    const bar = $('#layers'), old = $('.list', bar), top = old ? old.scrollTop : 0;
    bar.hidden = e.view !== 'keys' || e.phase !== 'ready';
    if (bar.hidden) return bar.replaceChildren();
    const item = (p) => h('div', { class: 'item' + (p === e.layer ? ' current' : '') },
      h('button', { type: 'button', role: 'radio', 'aria-checked': String(p === e.layer), title: layerName(p), onclick: () => { e.layer = p; e.mods = 0; drawAll(); } }, layerName(p)),
      isMine(p) ? small('rename', 'M3 13l.6-2.900L10.500 3.200l2.300 2.300-6.900 6.900z', tx('y.renameOf', { layer: layerName(p) }), () => renameLayer(p)) : null,
      p !== 0 && p !== FN ? small('delete', CROSS, tx('y.deleteOf', { layer: layerName(p) }), () => deleteLayer(p)) : null);
    const list = h('div', { class: 'list', role: 'radiogroup', 'aria-label': tx('q.layers') }, e.places.map(item)), full = isFull();
    bar.replaceChildren(list, h('button', { type: 'button', id: 'addLayer', class: 'add', disabled: full, title: full ? tx('y.full') : false, onclick: addLayer }, '+ ' + tx('y.add')), spaceMeter());
    list.scrollTop = top; $('.current', list).scrollIntoView({ block: 'nearest' });
  }

  // ---------------------------------------------------------------- macros
  const usesOf = (i) => e.places.reduce((n, p) => n + e.keys[p].filter((c) => c === MACRO + i).length, 0);
  const small = (cls, path, text, action) => h('button', { type: 'button', class: 'small ' + cls, title: text, 'aria-label': text, onclick: action }, h('svg:svg', { viewBox: '0 0 16 16', 'aria-hidden': 'true' }, h('svg:path', { d: path })));
  const CROSS = 'M4.500 4.500l7 7M11.500 4.500l-7 7';
  async function readMacros() {
    const { macros, total, interrupted } = await e.kb.readMacros();
    setMacros(macros); e.macroSpace = total;
    if (interrupted) { await e.kb.saveMacros(macros); notify(tx('r.broken'), true); } // what is shown is what it plays
  }
  function setMacros(macros) {
    e.macros = macros; useMacros(macros);
    if (!macros[e.macro]) e.macro = macros.findIndex(Boolean);
  }
  let macrosTimer, savingMacros = Promise.resolve();
  function saveMacros(wait = 0) {
    clearTimeout(macrosTimer);
    return new Promise((done) => {
      macrosTimer = setTimeout(() => {
        const kb = e.kb, macros = structuredClone(e.macros);
        done(savingMacros = savingMacros.then(() => attempt(() => kb.saveMacros(macros))));
      }, wait);
    });
  }
  function addMacro() {
    const i = e.macros.findIndex((m) => !m);
    e.macros[i] = { name: tx('r.default', { n: i + 1 }), steps: [{ text: '' }] }; e.macro = i;
    drawPanel(); saveMacros();
    $('#macroName').select();
  }
  async function deleteMacro(i) {
    const macro = macroName(i), n = usesOf(i);
    if (await ask(tx('r.deleteTitle', { macro }), [h('p', {}, tx('r.deleteText')), n ? h('p', {}, tx('r.uses', { n })) : null], tx('y.delete'), 'danger') !== 'ok') return;
    // The keys first: another macro may take this place.
    if (!await attempt(() => setKeys(Object.fromEntries(e.places.map((p) => [p, e.keys[p].map((c) => (c === MACRO + i ? 0 : c))]))))) return;
    e.macros[i] = null; setMacros(e.macros);
    drawPanel(); await saveMacros();
  }
  // A window with everything a macro can press.
  async function chooseKey() {
    let mods = 0, chosen = null;
    const all = DATA.codes.map((c) => describe(c[0])).filter((c) => fitsMacro(c.code) && c.group !== 'q.mouse'), keys = h('div', { class: 'options' });
    const box = h('input', { type: 'search', placeholder: tx('k.search'), 'aria-label': tx('k.search'), autofocus: true, oninput: () => options() });
    const options = () => {
      const found = all.filter((c) => (!mods || (c.code < 0xE0)) && matches(c, box.value.trim()));
      keys.replaceChildren(...[...new Set(found.map((c) => c.group))].flatMap((g) => [h('h3', {}, tx(g)), ...found.filter((c) => c.group === g).map((c) => h('button', { type: 'button', title: c.name, 'aria-label': c.name,
        onclick: (ev) => { chosen = c.code | mods << 8; ev.target.closest('dialog').close(); } }, c.text))]));
      if (!found.length) keys.append(h('p', {}, tx('k.noResults')));
    };
    options();
    await ask(tx('r.key'), [h('div', { class: 'row head' }, box, modBoxes(() => mods, (m) => { mods = m; options(); })), keys]);
    return chosen;
  }
  function macroStep(macro, step, i) {
    const changed = (wait) => { drawMacroInfo(); saveMacros(wait); };
    let what;
    if (step.text !== undefined) {
      const warning = h('p', { class: 'warning', role: 'alert' });
      const check = () => { const bad = cannotType(step.text); warning.hidden = !bad.length; warning.textContent = tx('r.cannot', { list: bad.join(' ') }); return !bad.length; };
      const grow = () => Math.min(6, step.text.split('\n').length);
      const box = h('textarea', { rows: grow(), spellcheck: 'false', 'aria-label': tx('r.text'), placeholder: tx('r.placeholder'),
        oninput: () => { step.text = box.value; box.rows = grow(); if (check()) changed(700); else clearTimeout(macrosTimer); } }, step.text);
      check(); what = h('div', { class: 'what' }, box, warning);
    } else if (step.key !== undefined) {
      const d = describe(step.key);
      what = h('div', { class: 'what options' }, h('button', { type: 'button', title: d.name, 'aria-label': d.name, onclick: async () => { const code = await chooseKey(); if (code) { step.key = code; drawPanel(true); changed(); } } }, d.text));
    } else {
      what = h('label', { class: 'what' }, tx('r.wait'), h('input', { type: 'number', min: 0.1, max: 60, step: 0.1, value: step.wait / 1000,
        onchange: (ev) => { step.wait = Math.round(Math.min(60, Math.max(0.1, +ev.target.value || 0)) * 10) * 100; ev.target.value = step.wait / 1000; changed(); } }), tx('r.seconds'));
    }
    const redraw = () => { drawPanel(true); changed(); };
    return h('li', {}, what,
      i ? small('up', 'M8 13V3.500M4 7.500l4-4 4 4', tx('r.up'), () => { macro.steps.splice(i - 1, 0, ...macro.steps.splice(i, 1)); redraw(); }) : null,
      small('remove', CROSS, tx('r.remove'), () => { macro.steps.splice(i, 1); redraw(); }));
  }
  const macroMeter = () => {
    let used; try { used = encodeMacros(e.macros).length - e.macros.length; } catch (_) { return null; } // a letter that cannot be typed: it is said next to it
    const total = e.macroSpace - e.macros.length;
    return h('div', { class: 'space' }, h('meter', { min: 0, max: total, value: used, 'aria-label': tx('y.space') }), h('span', {}, tx('y.kb', { used: (used / 1024).toFixed(1), total: (total / 1024).toFixed(1) })));
  };
  // The list, without touching the box where someone is typing.
  function drawMacroInfo() {
    $('#macros').replaceChildren(
      h('div', { class: 'list', role: 'radiogroup', 'aria-label': tx('macros') }, macroCodes().map((c) => c - MACRO).map((i) => h('div', { class: 'item' + (i === e.macro ? ' current' : '') },
        h('button', { type: 'button', role: 'radio', 'aria-checked': String(i === e.macro), onclick: () => { e.macro = i; drawPanel(); } }, macroName(i)),
        small('delete', CROSS, tx('r.deleteOf', { macro: macroName(i) }), () => deleteMacro(i))))),
      h('button', { type: 'button', id: 'addMacro', class: 'add', disabled: e.macros.every(Boolean), onclick: addMacro }, '+ ' + tx('r.add')), macroMeter() || '');
  }
  function macrosPanel(p) {
    const macro = e.macros[e.macro], add = (step) => { macro.steps.push(step); drawPanel(true); $('.steps li:last-child :is(textarea, input)')?.focus(); saveMacros(); };
    p.append(h('div', { class: 'columns' }, h('div', { id: 'macros' }), h('div', { class: 'macro' }, macro ? [
      h('label', { class: 'filter' }, tx('y.name'), h('input', { type: 'text', id: 'macroName', autocomplete: 'off', value: macro.name,
        oninput: (ev) => { if (ev.isComposing) return; const n = ev.target.value; if (cutName(n) !== n.trim()) ev.target.value = cutName(n); macro.name = cutName(ev.target.value); drawMacroInfo(); saveMacros(700); } })),
      h('ol', { class: 'steps' }, macro.steps.map((s, i) => macroStep(macro, s, i))),
      h('div', { class: 'row' }, button('+ ' + tx('r.text'), () => add({ text: '' }), '', { id: 'addText' }),
        button('+ ' + tx('r.key'), async () => { const key = await chooseKey(); if (key) add({ key }); }, '', { id: 'addKey' }), button('+ ' + tx('r.wait'), () => add({ wait: 500 }), '', { id: 'addWait' })),
      usesOf(e.macro) ? null : h('p', { class: 'unused' }, tx('r.unused'))]
      : [h('h2', {}, tx('macros')), h('p', {}, tx('r.what'))],
      h('p', {}, tx('r.note')), ON_WINDOWS ? h('p', {}, tx('r.windows')) : null)));
    drawMacroInfo();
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
  const WEB = location.protocol !== 'file:'; // the same code runs in the desktop app and in the browser
  const ON_WINDOWS = navigator.platform.startsWith('Win'); // the keyboard only tells whether it is on a Mac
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
        : [h('h3', {}, l.name), h('p', {}, tx('k.universalLang', { lang: l.name })), button(tx('k.seeLetters'), async () => { if (l.layouts[0]) setLayout(l.layouts[0]); if (!e.places.includes(UNIVERSAL)) return createLayer(UNIVERSAL); e.layer = UNIVERSAL; e.selected = null; drawAll(); })])),
      langs.some((l) => l.letters.length) ? h('p', {}, tx(ON_WINDOWS ? 'k.windows' : 'k.macExt')) : null,
      ...row(tx('q.symbols'), TRICKY.map(codeOf)),
    ].filter(Boolean);
  }
  const isLetter = (d) => d.text.length === 1 && d.text.toLowerCase() !== d.text.toUpperCase();
  const plain = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const matches = (c, q) => c.text === q || c.shift === q || plain(c.name + ' ' + c.text).includes(plain(q));
  const modBoxes = (get, set) => h('div', { class: 'mods' }, tx('k.combine'), [[1, 'Ctrl'], [2, 'Shift'], [4, 'Alt'], [8, 'Cmd']].map(([b, n]) =>
    h('label', {}, h('input', { type: 'checkbox', checked: Boolean(get() & b), onchange: (ev) => set(ev.target.checked ? get() | b : get() & ~b) }), n)));
  function keysPanel(p) {
    const t = e.selected;
    if (!t) {
      return p.append(h('div', { class: 'columns' }, h('div', {}, h('h2', {}, tx('k.click')), h('p', {}, tx('k.clickText')),
        e.layer === FN ? h('p', {}, tx('k.clickFn')) : null,
        isMine(e.layer) && !openers(e.layer) ? h('p', { class: 'unused' }, tx('y.unused')) : null,
        e.layer === UNIVERSAL ? [h('p', {}, tx('k.pcLayoutText')), layoutPicker()] : null),
        e.layer === UNIVERSAL ? null : h('div', { class: 'mine' }, h('h2', {}, tx('q.mine')), h('div', { class: 'options' }, myLetters()))));
    }
    const i = keyIndex(t), code = e.keys[e.layer][i], factory = factoryKeys(e.layer)[i];
    const l = code === 1 ? legend(e.keys[0][i], 0) : legend(code, e.layer), letter = isLetter(l) && !l.shift;
    const searchBox = h('input', { type: 'search', placeholder: tx('k.search'), 'aria-label': tx('k.search'), value: e.query, oninput: (ev) => { e.query = ev.target.value; options(); } });
    const keys = h('div', { class: 'options' }), groups = h('div', { class: 'groups' });
    // On the Universal layer the computer decides: the letters the Turtle types by itself do not work there.
    const usable = (c) => e.layer !== UNIVERSAL || (c.code < 0x8000 && !(c.group === 'q.letters' && c.code > 0xFF));
    const names = ['q.letters', 'q.mine', 'q.symbols', 'q.editing', 'q.mods', 'q.shortcuts', 'macros', 'q.layers', 'F1 – F12', 'q.sound', 'light', 'q.mouse', 'q.switching', 'q.keyboard'].filter((g) => g !== 'q.mine' || e.layer !== UNIVERSAL);
    function options() {
      groups.replaceChildren(...names.map((g) => h('button', { type: 'button', 'data-group': g, 'aria-pressed': String(!e.query && g === e.group), onclick: () => { e.group = g; e.query = searchBox.value = ''; options(); } }, tx(g))));
      const q = e.query.trim();
      if (!q && e.group === 'q.mine' && !e.mods) return keys.replaceChildren(...myLetters(code));
      let shown = [...DATA.codes.map((c) => c[0]), ...macroCodes(), ...layerCodes()].map((c) => legend(c, e.layer)).filter(usable);
      if (q) shown = shown.filter((c) => matches(c, q));
      else shown = shown.filter((c) => c.group === e.group);
      if (e.mods) shown = shown.filter((c) => c.code > 3 && c.code < 0xE0);
      keys.replaceChildren(...shown.map((c) => { const combo = e.mods ? c.code | e.mods << 8 : c.code; return chip(c, combo, combo === code, !e.mods); }));
      if (!shown.length) keys.append(h('p', {}, tx(e.mods ? 'k.noCombine' : !q && e.group === 'macros' ? 'r.none' : 'k.noResults')));
    }
    const mods = modBoxes(() => e.mods, (m) => { e.mods = m; options(); });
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
  function download(name, content, type) {
    const a = h('a', { href: URL.createObjectURL(new Blob([content], { type })), download: name });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function exportBackup() {
    const backup = { app: 'turtle-config', version: 5, macros: e.macros, layers: e.places.map((place) => ({ place, name: e.names[place] || '', keys: e.keys[place] })), light: e.light, colors: e.colors };
    download('turtle-backup.json', JSON.stringify(backup), 'application/json');
  }
  const validStep = (s) => s && (typeof s.text === 'string' ? !cannotType(s.text).length : s.key !== undefined ? Number.isInteger(s.key) && fitsMacro(s.key) : Number.isInteger(s.wait) && s.wait >= 0 && s.wait <= 60000);
  function checkBackup(c) {
    const byte = (n) => Number.isInteger(n) && n >= 0 && n <= 255;
    const codes = (x) => Array.isArray(x) && x.length === 84 && x.every((n) => Number.isInteger(n) && n >= 0 && n <= 0xFFFF);
    const ok = c && c.app === 'turtle-config' && [4, 5].includes(c.version) && Array.isArray(c.layers) && c.layers.every((l) => l && Number.isInteger(l.place) && l.place >= 0 && l.place < PLACES && typeof l.name === 'string' && codes(l.keys))
      && new Set(c.layers.map((l) => l.place)).size === c.layers.length && [0, FN].every((p) => c.layers.some((l) => l.place === p))
      && Array.isArray(c.colors) && c.colors.length === 76 && c.colors.every((x) => Array.isArray(x) && x.length === 3 && x.every(byte)) && c.light && ['mode', 'brightness', 'speed', 'hue', 'saturation'].every((k) => byte(c.light[k]))
      && (c.version === 4 || (Array.isArray(c.macros) && c.macros.length === e.macros.length && c.macros.every((m) => m === null || (m && typeof m.name === 'string' && Array.isArray(m.steps) && m.steps.every(validStep)))));
    if (!ok) throw new Error(tx('x.backup'));
  }
  // next: { place: codes }. Sends only the keys that change.
  async function setKeys(next) {
    for (const [c, codes] of Object.entries(next)) for (const t of DATA.keys) { const i = keyIndex(t); if (e.keys[c][i] !== codes[i]) { await e.kb.setKey(+c, t.f, t.c, codes[i]); e.keys[c][i] = codes[i]; } }
  }
  // Leaves the keyboard with exactly these layers, and with these macros if there are any.
  async function setLayers(layers, macros) {
    await readLayers();
    if (layers.length * e.space.each > e.space.total) throw new Error(tx('x.space')); // checked before touching anything
    if (macros) { await e.kb.saveMacros(macros); setMacros(macros); } // this checks their space too, before writing
    const wanted = layers.map((l) => l.place);
    for (const p of e.places.filter((x) => !wanted.includes(x))) await e.kb.deleteLayer(p);
    for (const l of layers) if (!e.places.includes(l.place)) await e.kb.addLayer(l.place, l.name); else if (isMine(l.place) && e.names[l.place] !== cutName(l.name)) await e.kb.renameLayer(l.place, l.name);
    await readLayers();
    await setKeys(Object.fromEntries(layers.map((l) => [l.place, l.keys])));
  }
  async function importBackup(file) {
    await attempt(async () => {
      let c; try { c = JSON.parse(await file.text()); } catch (_) { throw new Error(tx('x.backup')); }
      checkBackup(c);
      await setLayers(c.layers, c.version === 5 ? c.macros : null);
      e.colors = c.colors; await e.kb.setColors(e.colors, e.colors.map((_, i) => i)); await e.kb.saveColors();
      e.light = c.light; await e.kb.setLight('mode', c.light.mode); await e.kb.setLight('brightness', c.light.brightness); await e.kb.setLight('speed', c.light.speed); await e.kb.setLight('color', c.light.hue, c.light.saturation); await e.kb.saveLight();
      drawAll();
    }, tx('s.loaded'));
  }
  function settingsPanel(p) {
    const file = h('input', { type: 'file', accept: '.json', hidden: true, onchange: async (ev) => { await importBackup(ev.target.files[0]); ev.target.value = ''; } });
    // The layers you made are not touched by the original order.
    const changes = missing().length + DATA.keys.reduce((n, t) => n + e.places.filter((c) => !isMine(c) && e.keys[c][keyIndex(t)] !== DATA.factory[c][keyIndex(t)]).length, 0);
    const original = () => [...factoryPlaces.map((place) => ({ place, name: '', keys: DATA.factory[place] })), ...e.places.filter(isMine).map((place) => ({ place, name: e.names[place], keys: e.keys[place] }))];
    const restore = button(tx('a.restore'), () => {
      if (restore.dataset.sure) { delete restore.dataset.sure; return attempt(async () => { await setLayers(original()); drawAll(); }, tx('s.original')); }
      restore.dataset.sure = 1; restore.textContent = tx('a.sure', { n: changes });
    }, '', { id: 'restore', disabled: !changes });
    p.append(h('div', { class: 'settings' },
      h('div', {}, h('section', {}, h('h2', {}, tx('a.layout')), h('p', {}, tx('a.layoutText')),
        h('dl', {}, h('dt', {}, 'Mac'), h('dd', {}, 'ABC / ABC – Extended'), h('dt', {}, 'Linux'), h('dd', {}, 'English (intl., with AltGr dead keys)'), h('dt', {}, 'Windows'), h('dd', {}, 'English (US)')),
        h('p', {}, tx('a.fnq')))),
      h('div', {}, h('section', {}, h('h2', {}, tx('a.backup')), h('p', {}, tx('a.backupText')),
        h('div', { class: 'row' }, button(tx('a.save'), exportBackup, 'primary', { id: 'save' }), button(tx('a.load'), () => file.click()), file)),
      h('section', {}, h('h2', {}, tx('keys')), h('p', {}, changes ? tx('a.changed', { n: changes }) : tx('a.original')), restore)),
      h('div', {}, appearancePicker(), e.demo ? null : firmwareSection()),
      h('section', { class: 'wide' }, h('h2', {}, tx('q.mine')), h('p', {}, tx('a.myText')), languageSwitches())));
  }

  // ---------------------------------------------------------------- firmware
  const Boards = window.TurtleBoard;
  let firmware = null; // it comes in its own file, which is missing in a copy of the code
  document.head.append(h('script', { src: 'firmware.js', defer: true, onload: () => { firmware = window.TURTLE_FIRMWARE; drawPanel(true); } }));
  let patience = 0; // the first start is slow: until this moment, errors are tried again
  const halfName = (side) => tx(side === 'L' ? 'f.left' : 'f.right');
  const installButton = () => button(tx('f.install'), installFirmware, '', { id: 'install' });
  function firmwareSection() {
    const { version, side } = e.space || {};
    return h('section', {}, h('h2', {}, tx('f.title')), h('p', {}, tx('f.text')),
      e.phase === 'ready' && version ? h('p', { id: 'version' }, tx('f.version', { half: halfName(side), n: version }), ' ', firmware && version < firmware.version ? h('b', {}, tx('f.new', { n: firmware.version })) : tx('f.latest')) : null,
      firmware ? h('div', { class: 'row' }, installButton(), h('a', { href: 'https://github.com/GiomarOsorio/turtle-keyboard/tree/main/firmware', target: '_blank', rel: 'noreferrer' }, tx('f.source'))) : h('p', {}, tx('f.missing')));
  }
  // One window with several steps: which half, wait for its board, check it, install.
  function installFirmware() {
    let board = null, step = 0, untouched = false;
    // A board that was only looked at goes back to what it was doing.
    const leave = async () => { const b = board, back = untouched; step++; board = null; untouched = false; if (back) await b.restart(); if (b) b.close(); };
    const d = h('dialog', { id: 'installer', 'aria-label': tx('f.install'), onclose: () => { leave(); d.remove(); } });
    const close = () => button(tx('f.close'), () => d.close());
    const show = (title, ...body) => d.replaceChildren(h('h2', {}, title), ...body.filter(Boolean));
    const text = (...parts) => h('p', {}, ...parts);
    const row = (...buttons) => h('div', { class: 'row end' }, ...buttons);

    function which() {
      const known = e.phase === 'ready' && ['L', 'R'].includes(e.space.side);
      show(tx('f.which'), text(tx('f.whichText')), row(close(), ...(known ? [e.space.side] : ['L', 'R']).map((side) => button(halfName(side), () => wait(side), 'primary', { 'data-side': side }))));
    }
    async function wait(side) {
      leave(); const mine = step;
      const found = (b) => { if (b && mine === step) { board = b; check(side); } else if (b) b.close(); };
      const file = () => download(side === 'L' ? 'turtle-left.uf2' : 'turtle-right.uf2', Boards.uf2(Boards.bytesOf(firmware[side])), 'application/octet-stream');
      show(tx('f.wait'), text(tx('f.waitText')),
        WEB && navigator.usb ? text(tx('f.chooseText')) : null, text(tx('f.fileText')),
        row(close(), button(tx('f.file'), file, '', { id: 'file' }), WEB && navigator.usb ? button(tx('f.choose'), async () => found(await Boards.choose()), 'primary', { id: 'pickBoard' }) : null));
      if (e.phase === 'ready' && !e.demo) await e.kb.loadingMode().catch(() => {}); // if it cannot, there is the button of the board
      while (mine === step) { found(await Boards.find()); await new Promise((r) => { setTimeout(r, 500); }); }
    }
    async function check(side) {
      step++;
      try {
        await board.open(); const { size, firmware: old } = await board.inspect(); untouched = true;
        show(tx('f.ready'), text(size ? tx('f.board', { mb: size / 1048576 }) : tx('f.empty')),
          size ? text(old ? tx('f.version', { half: halfName(old.side), n: old.version }) : tx('f.other')) : null,
          old && old.side !== side ? h('p', { class: 'careful' }, tx('f.swap')) : null,
          row(close(), button(tx('f.go', { half: halfName(side) }), () => install(side), 'primary', { id: 'go' })));
      } catch (x) { failed(x, side); }
    }
    async function install(side) {
      const bar = h('progress', { max: 1, value: 0, 'aria-label': tx('f.installing') });
      show(tx('f.installing'), bar, text(tx('f.dont'))); d.setAttribute('closedby', 'none'); untouched = false; // Escape does nothing
      try {
        await board.install(Boards.bytesOf(firmware[side]), (n) => { bar.value = n; }); await board.restart();
        patience = Date.now() + 20000; show(tx('f.done'), text(tx('f.doneText')), row(close()));
      } catch (x) { failed(x, side); }
      d.removeAttribute('closedby'); leave();
    }
    function failed(x, side) {
      const linux = x.reason === 'open' && navigator.platform.startsWith('Linux');
      show(tx('f.failed'), text(x.reason ? tx('f.' + x.reason) : x.message),
        linux ? text(tx('f.linux'), WEB ? h('a', { href: '59-turtle.rules', download: '59-turtle.rules' }, ' 59-turtle.rules') : null) : null,
        row(close(), button(tx('f.retry'), () => wait(side), 'primary', { id: 'retry' })));
    }
    document.body.append(d); which(); d.showModal();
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
      if (e.view === 'settings') return p.append(h('div', { class: 'settings' }, [...appearancePicker(), firmwareSection()].map((x) => h('div', {}, x))));
      const searching = e.phase === 'searching', bad = e.phase === 'error';
      return p.append(h('div', { class: 'empty' }, h('h2', {}, tx(searching ? 'v.searching' : bad ? 'v.error' : 'v.none')),
        h('p', {}, bad ? e.error : tx(!WEB ? 'v.noneText' : navigator.hid ? 'v.webText' : 'v.browser')),
        bad && navigator.platform.startsWith('Linux') ? h('p', {}, tx('v.permission'), WEB ? h('a', { href: '59-turtle.rules', download: '59-turtle.rules' }, ' 59-turtle.rules') : null) : null,
        searching ? null : h('div', { class: 'row' }, !WEB ? button(tx('v.again'), connect, 'primary', { id: 'again' }) : navigator.hid ? button(tx('v.connect'), async () => { await window.Turtle.choose(); connect(); }, 'primary', { id: 'connect' }) : null,
          button(tx('v.tryDemo'), useDemo, '', { id: 'tryDemo' }), firmware ? installButton() : null)));
    }
    ({ keys: keysPanel, macros: macrosPanel, light: lightPanel, colors: colorsPanel, settings: settingsPanel })[e.view](p);
    [...p.querySelectorAll('.options, .groups')].forEach((n, i) => { n.scrollTop = before[i] || 0; });
  }
  function drawStatus() {
    const t = e.phase === 'searching' ? tx('e.searching') : e.phase !== 'ready' ? tx('e.none') : tx(e.demo ? 'e.demo' : 'e.connected', { pc: e.mac ? 'Mac' : ON_WINDOWS ? 'Windows' : 'Linux' });
    $('#status').replaceChildren(h('span', { class: 'pc ' + (e.phase !== 'ready' ? 'none' : e.mac ? 'mac' : 'linux') }, h('i')), t);
  }
  function drawAll() {
    document.querySelectorAll('nav button').forEach((b) => { b.textContent = tx(b.dataset.view); b.setAttribute('aria-selected', String(b.dataset.view === e.view)); });
    $('#drawing').setAttribute('aria-label', tx('q.keyboard'));
    const light = (e.view === 'light' || e.view === 'colors') && e.phase === 'ready';
    $('#drawing').classList.toggle('light', light);
    if (!light) clearLight();
    if (e.view !== 'keys') e.layer = 0;
    drawLayers(); drawLabels(); drawPanel(); drawStatus();
  }

  async function use(kb, demo) {
    e.kb = kb; e.demo = demo;
    e.phase = 'searching';
    await readLayers(); await readMacros();
    e.light = await kb.readLight(); e.colors = await kb.readColors();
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
  function onLost() { if (e.demo) return; clearTimeout(macrosTimer); if (e.kb) e.kb.close(); e.kb = null; e.phase = 'none'; e.selected = null; drawAll(); }

  if (navigator.hid) {
    navigator.hid.addEventListener('connect', (ev) => { if (!e.demo && window.Turtle.isTurtle(ev.device)) setTimeout(connect, 700); });
    navigator.hid.addEventListener('disconnect', (ev) => { if (window.Turtle.isTurtle(ev.device)) onLost(); });
  }
  setInterval(async () => { // the detected computer can change with Fn + Q
    if (e.demo || connecting) return;
    if ((e.phase === 'none' || (e.phase === 'error' && Date.now() < patience)) && navigator.hid && (await navigator.hid.getDevices()).some(window.Turtle.isTurtle)) return connect();
    if (e.phase !== 'ready') return;
    try { const i = await e.kb.check(); if (String(i.layers) !== String(e.places)) await readLayers(i); else if (i.mac !== e.mac) { e.mac = i.mac; drawStatus(); } } catch (_) { /* reported when it is used */ }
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
