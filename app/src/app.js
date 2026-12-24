(() => {
  const { Teclado, EnlaceDemo, buscar, describir, nombreCapa, COLUMNAS } = window.Turtle;
  const { t: tx } = window.Texto;
  const UNIVERSAL = 3, FN = 5;
  const leyenda = (codigo, capa) => window.Turtle.leyenda(codigo, capa, e.compu);
  const memoria = { leer(k) { try { return localStorage.getItem(k); } catch (_) { return null; } }, poner(k, v) { try { localStorage.setItem(k, v); } catch (_) { /* sin memoria */ } } };
  const $ = (q, r = document) => r.querySelector(q);
  const SVG = 'http://www.w3.org/2000/svg';
  const movimiento = !matchMedia('(prefers-reduced-motion: reduce)').matches;

  const e = {
    vista: 'teclas', capa: 0, elegida: null, grupo: 'q.letras', busca: '', mods: 0,
    kb: null, demo: false, fase: 'buscando', error: '', mac: null,
    teclas: DATOS.fabrica.map((c) => c.slice()), luz: null, colores: null,
    compu: 'us', alfabeto: '', pincel: '#18c058', deshacer: [], toques: [],
  };
  const PINCELES = ['#ff2a1f', '#ff8a00', '#ffe600', '#18c058', '#00d5ff', '#1f5bff', '#a020ff', '#ff3fa4', '#ffffff', '#000000'];

  // Crea elementos sin innerHTML: el texto nunca se interpreta como código.
  function h(tag, attrs = {}, ...hijos) {
    const n = tag.startsWith('svg:') ? document.createElementNS(SVG, tag.slice(4)) : document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k.startsWith('on')) n.addEventListener(k.slice(2), v);
      else if (v === true) n.setAttribute(k, '');
      else if (v !== false && v != null) n.setAttribute(k, v);
    }
    n.append(...hijos.flat().filter((x) => x != null && x !== false));
    return n;
  }
  const boton = (texto, al, clase = '', extra = {}) => h('button', { type: 'button', class: 'boton ' + clase, onclick: al, ...extra }, texto);

  let relojAviso;
  function avisar(texto, mal = false) {
    const a = $('#aviso');
    a.textContent = texto; a.className = mal ? 'mal' : ''; a.hidden = false;
    clearTimeout(relojAviso); relojAviso = setTimeout(() => { a.hidden = true; }, mal ? 7000 : 2600);
  }
  async function intentar(f, bien) {
    try { const r = await f(); if (bien) avisar(bien); return r === undefined ? true : r; } catch (x) { avisar(x.message, true); return false; }
  }

  // ---------------------------------------------------------------- dibujo
  const nodos = new Map(), pozos = new Map();
  const indice = (t) => t.f * COLUMNAS + t.c;
  function crearDibujo() {
    $('#logo path').setAttribute('d', DATOS.logo);
    const s = $('#dibujo');
    s.setAttribute('viewBox', `-2 -2 ${DATOS.ancho + 4} ${DATOS.alto + 4}`);
    const grad = (id) => h('svg:linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, h('svg:stop', { offset: 0 }), h('svg:stop', { offset: 1 }));
    s.append(h('svg:defs', {}, grad('gConcha'), grad('gTecla'), h('svg:filter', { id: 'difuso', x: '-20%', y: '-20%', width: '140%', height: '140%' }, h('svg:feGaussianBlur', { stdDeviation: 4 }))));
    const fondo = h('svg:g');
    s.append(fondo);
    for (const d of DATOS.siluetas) fondo.append(h('svg:path', { d, class: 'sombra', transform: 'translate(0 5)', filter: 'url(#difuso)' }));
    for (const d of DATOS.siluetas) fondo.append(h('svg:path', { d, class: 'concha' }), h('svg:path', { d, class: 'filo', transform: 'translate(0 .9)' }));
    for (const d of DATOS.surcos) fondo.append(h('svg:path', { d, class: 'surco-luz', transform: 'translate(0 .8)' }), h('svg:path', { d, class: 'surco' })); // placas del caparazón
    const caja = (clase, w, alto, x, y, rx) => h('svg:rect', { class: clase, x: x - w / 2, y: y - alto / 2, width: w, height: alto, rx });
    for (const t of DATOS.teclas) { // el hueco de cada tecla: por ahí se asoma la luz
      const p = caja('pozo', t.w + 2.8, t.h + 2.8, 0, 0, 4);
      p.setAttribute('transform', `translate(${t.x} ${t.y}) rotate(${t.a})`);
      pozos.set(t, p); fondo.append(p);
    }
    for (const t of DATOS.teclas) {
      const g = h('svg:g', { class: 'tecla', transform: `translate(${t.x} ${t.y}) rotate(${t.a})`, tabindex: 0, role: 'button',
        onpointerdown: (ev) => { ev.preventDefault(); g.focus({ preventScroll: true }); alTocar(t); },
        onpointerenter: (ev) => { if (ev.buttons === 1 && e.vista === 'colores') pintar(t); },
        onkeydown: (ev) => { if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); alTocar(t); } } },
      caja('lado', t.w, t.h, 0, 0, 2.8), caja('cara', t.w - 2, t.h - 2.6, 0, -0.7, 2.4), caja('tinte', t.w - 2, t.h - 2.6, 0, -0.7, 2.4),
      h('svg:circle', { class: 'marca', cx: t.w / 2 - 3.2, cy: -t.h / 2 + 2.7, r: 1 }));
      nodos.set(t, g); s.append(g);
    }
    addEventListener('pointerup', () => { if (e.trazo) { e.trazo = null; guardarColores(); } });
  }
  // Achica la letra si no cabe en la tecla (las palabras cambian de largo con el idioma).
  const regla = document.createElement('canvas').getContext('2d');
  function texto(x, y, tam, t, clase) {
    regla.font = '500 100px ' + getComputedStyle(document.body).fontFamily;
    const ancho = regla.measureText(t).width * tam / 100;
    return h('svg:text', { x, y, 'font-size': ancho > 14.4 ? (tam * 14.4 / ancho).toFixed(2) : tam, class: clase || '' }, t);
  }
  function rotular() {
    for (const [t, g] of nodos) {
      g.querySelectorAll('text').forEach((n) => n.remove());
      const i = indice(t), codigo = e.teclas[e.capa][i];
      const l = leyenda(codigo === 1 ? e.teclas[0][i] : codigo, codigo === 1 ? 0 : e.capa);
      if (codigo !== 0) {
        if (l.shift) g.append(texto(0, -2.2, 5.2, l.shift, 's'), texto(0, 5, 6.3, l.texto));
        else {
          const partes = l.texto.length > 7 && /[ +]/.test(l.texto) ? partir(l.texto) : [l.texto];
          const largo = Math.max(...partes.map((p) => p.length)), tam = largo === 1 ? 7.6 : largo <= 3 ? 6 : 5;
          partes.forEach((p, k) => g.append(texto(0, tam * 0.35 + (k - (partes.length - 1) / 2) * tam * 1.1 - 0.7, tam, p, '')));
        }
      }
      g.classList.toggle('tenue', codigo === 1);
      g.classList.toggle('cambiada', e.vista === 'teclas' && codigo !== DATOS.fabrica[e.capa][i]);
      g.classList.toggle('elegida', e.vista === 'teclas' && e.elegida === t);
      g.setAttribute('aria-label', l.nombre);
      g.dataset.led = t.led;
    }
  }
  const partir = (s) => { const m = Math.max(s.lastIndexOf(' '), s.lastIndexOf('+') + 1); return [s.slice(0, m).trim(), s.slice(m).trim()]; };

  const t0 = performance.now();
  // Como en el teclado real: la luz sale por el hueco y por las letras, y tiñe un poco la tecla.
  const estilo = (t, g, c) => {
    c = c.map((v) => 255 * (v / 255) ** 0.6); // el ojo ve la luz baja más clara
    const max = Math.max(...c), n = max / 255, puro = max ? c.map((v) => v / max * 255) : [0, 0, 0];
    const claro = puro.map((v) => Math.round(v + (255 - v) * 0.45));
    pozos.get(t).style.fill = max ? `rgb(${c.map((v) => Math.round(28 + v * 0.89)).join()})` : '';
    g.children[2].style.fill = max ? `rgb(${puro.map(Math.round).join()} / ${(0.34 * n).toFixed(2)})` : '';
    g.style.color = max ? `rgb(${claro.map((v) => Math.round(120 + (v - 120) * n)).join()})` : '#8b9691';
  };
  let ultimo = 0;
  function animar(ahora) {
    const luz = e.vista === 'luz' || e.vista === 'colores';
    if (luz && e.luz && ahora - ultimo > 40) {
      ultimo = ahora;
      const t = movimiento ? (ahora - t0) / 1000 : 0.4;
      const l = e.vista === 'colores' ? { modo: 20, brillo: 255, velocidad: 0, tono: 0, saturacion: 0 } : e.luz;
      if (e.vista === 'luz' && [14, 16, 17].includes(l.modo) && movimiento && Math.random() < 0.12) toque(DATOS.teclas[Math.floor(Math.random() * 76)], t);
      e.toques = e.toques.filter((q) => t - q.t < 1.1);
      for (const [k, g] of nodos) {
        const pc = k.c === 6 && k.f % 6 === 1; // Copiar y Cortar
        estilo(k, g, pc ? (e.mac ? [225, 225, 225] : [255, 110, 20]) : window.Efectos.colorDe(l, k.led, k.x / DATOS.ancho, k.y / DATOS.alto, t, e.colores[k.led], e.toques));
      }
    }
    requestAnimationFrame(animar);
  }
  const toque = (k, t) => e.toques.push({ k: k.led, x: k.x / DATOS.ancho, y: k.y / DATOS.alto, t });
  function limpiarLuz() { for (const [k, g] of nodos) { pozos.get(k).style.fill = g.children[2].style.fill = g.style.color = ''; } }

  function alTocar(t) {
    if (e.vista === 'colores') return pintar(t);
    if (e.vista === 'luz') return toque(t, (performance.now() - t0) / 1000);
    if (e.vista === 'ajustes') return;
    e.elegida = t;
    const d = describir(e.teclas[e.capa][indice(t)]);
    if (d.grupo) { e.grupo = d.grupo; e.busca = ''; }
    e.mods = 0;
    rotular(); pintarPanel();
  }

  // ---------------------------------------------------------------- teclas
  async function asignar(codigo) {
    const t = e.elegida, capa = e.capa, i = indice(t);
    if (!await intentar(() => e.kb.ponerTecla(capa, t.f, t.c, codigo))) return;
    e.teclas[capa][i] = codigo;
    rotular(); pintarPanel(true);
  }
  const lista = (valor, pares, al, extra = {}) => h('select', { onchange: (ev) => al(ev.target.value), ...extra }, pares.map(([v, n]) => h('option', { value: v, selected: v === valor }, n)));
  const elegirCompu = () => h('label', { class: 'filtro' }, tx('k.compu'), lista(e.compu, DATOS.distribuciones.lista, (v) => { e.compu = v; memoria.poner('compu', v); rotular(); pintarPanel(true); }, { id: 'compu' }));
  const esLetra = (d) => d.texto.length === 1 && d.texto.toLowerCase() !== d.texto.toUpperCase();
  function panelTeclas(p) {
    const t = e.elegida;
    if (!t) {
      return p.append(h('div', { class: 'vacio' }, h('h2', {}, tx('k.toca')), h('p', {}, tx('k.tocaTexto')),
        e.capa === FN ? h('p', {}, tx('k.tocaFn')) : null,
        e.capa === UNIVERSAL ? [h('p', {}, tx('k.compuTexto')), elegirCompu()] : null));
    }
    const i = indice(t), codigo = e.teclas[e.capa][i], fabrica = DATOS.fabrica[e.capa][i];
    const l = codigo === 1 ? leyenda(e.teclas[0][i], 0) : leyenda(codigo, e.capa), letra = esLetra(l) && !l.shift;
    const buscador = h('input', { type: 'search', placeholder: tx('k.buscar'), 'aria-label': tx('k.buscar'), value: e.busca, oninput: (ev) => { e.busca = ev.target.value; opciones(); } });
    const teclas = h('div', { class: 'opciones' }), grupos = h('div', { class: 'grupos' }), filtro = h('div', { class: 'filtro' });
    // En la Universal decide la computadora: las letras que escribe el Turtle por su cuenta no sirven ahí.
    const sirve = (c) => e.capa !== UNIVERSAL || (c.codigo < 0x8000 && !(c.grupo === 'q.letras' && c.codigo > 0xFF));
    const nombres = ['q.letras', 'q.otras', 'q.simbolos', 'q.edicion', 'q.mods', 'q.atajos', 'q.capas', 'F1 – F12', 'q.sonido', 'luz', 'q.raton', 'q.cambio', 'q.teclado'].filter((g) => g !== 'q.otras' || e.capa !== UNIVERSAL);
    const plano = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    function opciones() {
      grupos.replaceChildren(...nombres.map((g) => h('button', { type: 'button', 'data-grupo': g, 'aria-pressed': String(!e.busca && g === e.grupo), onclick: () => { e.grupo = g; e.busca = buscador.value = ''; opciones(); } }, tx(g))));
      const q = e.busca.trim(), otras = !q && e.grupo === 'q.otras' && !e.mods;
      filtro.replaceChildren(...(otras ? [tx('k.letrasDe'), lista(e.alfabeto, [['', tx('k.todas')], ...DATOS.alfabetos.map((a) => [a[0], a[0]])], (v) => { e.alfabeto = v; opciones(); }, { id: 'alfabeto' })] : []));
      let ver = DATOS.codigos.map((c) => leyenda(c[0], e.capa)).filter(sirve);
      if (q) ver = ver.filter((c) => c.texto === q || c.shift === q || plano(c.nombre + ' ' + c.texto).includes(plano(q)));
      else if (otras && e.alfabeto) { const de = DATOS.alfabetos.find((a) => a[0] === e.alfabeto)[1]; ver = ver.filter((c) => de.includes(c.codigo)); }
      else ver = ver.filter((c) => c.grupo === e.grupo);
      if (e.mods) ver = ver.filter((c) => c.codigo > 3 && c.codigo < 0xE0);
      teclas.replaceChildren(...ver.map((c) => {
        const cod = e.mods ? c.codigo | e.mods << 8 : c.codigo;
        return h('button', { type: 'button', class: cod === codigo ? 'actual' : '', title: c.nombre, 'aria-label': c.nombre, onclick: () => asignar(cod) }, c.texto, c.shift && !e.mods ? h('small', {}, c.shift) : null);
      }));
      if (!ver.length) teclas.append(h('p', {}, tx(e.mods ? 'k.sinCombinar' : 'k.sinResultados')));
      if (otras) teclas.append(h('p', { style: 'margin-top:8px' }, tx('k.macExt')));
    }
    const mods = h('div', { class: 'mods' }, tx('k.combinar'), [[1, 'Ctrl'], [2, 'Shift'], [4, 'Alt'], [8, 'Cmd']].map(([b, n]) =>
      h('label', {}, h('input', { type: 'checkbox', checked: Boolean(e.mods & b), onchange: (ev) => { e.mods = ev.target.checked ? e.mods | b : e.mods & ~b; opciones(); } }), n)));
    p.append(h('div', { class: 'dos' },
      h('div', { style: 'overflow:auto' },
        h('h2', {}, codigo === 1 ? tx('k.igual') : l.nombre),
        h('div', { class: 'da' },
          h('div', {}, h('b', {}, letra ? l.texto.toLowerCase() : l.texto), h('span', {}, tx('k.sola'))),
          l.shift || letra ? h('div', {}, h('b', {}, l.shift || l.texto.toUpperCase()), h('span', {}, tx('k.shift'))) : null),
        h('p', {}, tx('k.donde', { capa: nombreCapa(e.capa), mitad: tx(t.mitad === 'izquierda' ? 'k.izq' : 'k.der') })),
        codigo !== fabrica ? boton(tx('k.volver', { tecla: leyenda(fabrica, e.capa).texto }), () => asignar(fabrica)) : null),
      h('div', { class: 'elegir' }, h('div', { class: 'cabeza' }, buscador, e.capa === UNIVERSAL ? elegirCompu() : mods, filtro), grupos, teclas)));
    opciones();
  }

  // ---------------------------------------------------------------- luz
  let relojLuz;
  const enviando = {};
  // Mientras se arrastra un control solo se envía el último valor; se guarda al terminar.
  async function cambiarLuz(que, ...v) {
    if (que === 'color') [e.luz.tono, e.luz.saturacion] = v; else e.luz[que] = v[0];
    enviando[que] = v;
    if (enviando[que + '*']) return;
    enviando[que + '*'] = true;
    while (enviando[que]) { const x = enviando[que]; enviando[que] = null; if (!await intentar(() => e.kb.ponerLuz(que, ...x))) break; }
    enviando[que + '*'] = false;
    clearTimeout(relojLuz); relojLuz = setTimeout(() => intentar(() => e.kb.guardarLuz()), 600);
  }
  function panelLuz(p) {
    const l = e.luz, usaColor = ![3, 4, 5, 6, 7, 8, 9, 11, 13, 14, 15, 20].includes(l.modo);
    const rango = (n, que, extra = {}) => h('label', {}, n, h('input', { type: 'range', min: 0, max: 255, value: l[que], oninput: (ev) => cambiarLuz(que, +ev.target.value), ...extra }));
    const color = () => cambiarLuz('color', +$('.tono').value, +$('.sat').value);
    p.append(h('div', { class: 'dos' },
      h('div', { class: 'mandos' }, rango(tx('l.brillo'), 'brillo'), rango(tx('l.velocidad'), 'velocidad', { disabled: [1, 20].includes(l.modo) }),
        h('label', {}, tx('l.color'), h('input', { type: 'range', class: 'tono', min: 0, max: 255, value: l.tono, disabled: !usaColor, oninput: color })),
        h('label', {}, tx('l.intensidad'), h('input', { type: 'range', class: 'sat', min: 0, max: 255, value: l.saturacion, disabled: [14, 15, 20].includes(l.modo), oninput: color }))),
      h('div', {}, h('div', { class: 'modos' }, ['g.olas', 'g.lluvia', 'g.escribir', 'g.tranquilos'].map((g) => h('div', {}, h('h3', {}, tx(g)),
        DATOS.modos.filter((m) => m.grupo === g).map((m) => h('button', { type: 'button', 'aria-pressed': String(m.n === l.modo), onclick: async () => { await cambiarLuz('modo', m.n); pintarPanel(); } }, tx('m.' + m.n)))))),
      h('p', { class: 'nota' }, tx('l.nota')))));
  }

  // ---------------------------------------------------------------- colores por tecla
  const aRGB = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
  let relojColores;
  function guardarColores() { clearTimeout(relojColores); relojColores = setTimeout(() => intentar(() => e.kb.guardarColores()), 800); }
  async function enviarColores(leds) {
    if (!await intentar(async () => { await e.kb.ponerColores(e.colores, leds); if (e.luz.modo !== 20) { await e.kb.ponerLuz('modo', 20); e.luz.modo = 20; await e.kb.guardarLuz(); } })) return;
    guardarColores();
  }
  function recordar() { e.deshacer.push(e.colores.map((c) => c.slice())); if (e.deshacer.length > 50) e.deshacer.shift(); }
  function pintar(t) {
    const c = aRGB(e.pincel);
    if (!e.trazo) { recordar(); e.trazo = true; $('#deshacer').disabled = false; }
    if (String(e.colores[t.led]) === String(c)) return;
    e.colores[t.led] = c; enviarColores([t.led]);
  }
  function pintarVarias(cuales) {
    recordar();
    const leds = DATOS.teclas.filter(cuales).map((t) => t.led), c = aRGB(e.pincel);
    leds.forEach((l) => { e.colores[l] = c.slice(); });
    enviarColores(leds); pintarPanel();
  }
  function panelColores(p) {
    const de = (t) => describir(e.teclas[0][indice(t)]);
    const pincel = (c) => h('button', { type: 'button', style: `background:${c}`, 'data-color': c, 'aria-pressed': String(c === e.pincel), 'aria-label': c === '#000000' ? tx('c.apagada') : c, title: c === '#000000' ? tx('c.apagada') : c, onclick: () => { e.pincel = c; pintarPanel(); } });
    p.append(h('h2', {}, tx('c.titulo')), h('p', {}, tx('c.texto')),
      h('div', { class: 'pinceles' }, PINCELES.map(pincel),
        h('label', { class: 'fila' }, h('input', { type: 'color', value: e.pincel, oninput: (ev) => { e.pincel = ev.target.value; }, onchange: () => pintarPanel() }), tx('c.otro'))),
      h('div', { class: 'fila' }, boton(tx('c.todas'), () => pintarVarias(() => true)), boton(tx('c.letras'), () => pintarVarias((t) => esLetra(de(t)))),
        boton(tx('c.simbolos'), () => pintarVarias((t) => de(t).grupo === 'q.simbolos')), boton(tx('c.pulgar'), () => pintarVarias((t) => t.f % 6 === 5)),
        boton(tx('c.deshacer'), () => { e.colores = e.deshacer.pop(); enviarColores(e.colores.map((_, i) => i)); pintarPanel(); }, '', { id: 'deshacer', disabled: !e.deshacer.length })),
      h('p', { style: 'margin-top:16px;max-width:none' }, tx('c.nota')));
  }

  // ---------------------------------------------------------------- ajustes
  function exportar() {
    const copia = { app: 'turtle-config', version: 2, teclas: e.teclas, luz: e.luz, colores: e.colores };
    const a = h('a', { href: URL.createObjectURL(new Blob([JSON.stringify(copia)], { type: 'application/json' })), download: 'turtle-copia.json' });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function revisarCopia(c) {
    const byte = (n) => Number.isInteger(n) && n >= 0 && n <= 255;
    const bien = c && c.app === 'turtle-config' && Array.isArray(c.teclas) && c.version === 2 && c.teclas.length === 7 && c.teclas.every((x) => Array.isArray(x) && x.length === 84 && x.every((n) => Number.isInteger(n) && n >= 0 && n <= 0xFFFF))
      && Array.isArray(c.colores) && c.colores.length === 76 && c.colores.every((x) => Array.isArray(x) && x.length === 3 && x.every(byte)) && c.luz && ['modo', 'brillo', 'velocidad', 'tono', 'saturacion'].every((k) => byte(c.luz[k]));
    if (!bien) throw new Error(tx('x.copia'));
  }
  async function ponerTeclas(nuevas) { // la capa 6 la usa el teclado para saber si es una Mac
    for (let c = 0; c < 6; c++) for (const t of DATOS.teclas) { const i = indice(t); if (e.teclas[c][i] !== nuevas[c][i]) { await e.kb.ponerTecla(c, t.f, t.c, nuevas[c][i]); e.teclas[c][i] = nuevas[c][i]; } }
  }
  async function importar(archivo) {
    await intentar(async () => {
      let c; try { c = JSON.parse(await archivo.text()); } catch (_) { throw new Error(tx('x.copia')); }
      revisarCopia(c);
      await ponerTeclas(c.teclas);
      e.colores = c.colores; await e.kb.ponerColores(e.colores, e.colores.map((_, i) => i)); await e.kb.guardarColores();
      e.luz = c.luz; await e.kb.ponerLuz('modo', c.luz.modo); await e.kb.ponerLuz('brillo', c.luz.brillo); await e.kb.ponerLuz('velocidad', c.luz.velocidad); await e.kb.ponerLuz('color', c.luz.tono, c.luz.saturacion); await e.kb.guardarLuz();
      dibujarTodo();
    }, tx('s.cargada'));
  }
  function panelAjustes(p) {
    const archivo = h('input', { type: 'file', accept: '.json', hidden: true, onchange: (ev) => ev.target.files[0] && importar(ev.target.files[0]) });
    const cambios = DATOS.teclas.reduce((n, t) => n + [0, 1, 2, 3, 4, 5].filter((c) => e.teclas[c][indice(t)] !== DATOS.fabrica[c][indice(t)]).length, 0);
    const volver = boton(tx('a.volver'), () => {
      if (volver.dataset.seguro) { delete volver.dataset.seguro; return intentar(async () => { await ponerTeclas(DATOS.fabrica); dibujarTodo(); }, tx('s.original')); }
      volver.dataset.seguro = 1; volver.textContent = tx('a.seguro', { n: cambios });
    }, '', { id: 'volver', disabled: !cambios });
    p.append(h('div', { class: 'ajustes' },
      h('div', {}, h('section', {}, h('h2', {}, tx('a.distribucion')), h('p', {}, tx('a.distTexto')),
        h('dl', {}, h('dt', {}, 'Mac'), h('dd', {}, 'ABC / ABC – Extended'), h('dt', {}, 'Linux'), h('dd', {}, 'English (intl., with AltGr dead keys)')),
        h('p', {}, tx('a.fnq')))),
      h('div', {}, h('section', {}, h('h2', {}, tx('a.copia')), h('p', {}, tx('a.copiaTexto')),
        h('div', { class: 'fila' }, boton(tx('a.guardar'), exportar, 'fuerte', { id: 'guardar' }), boton(tx('a.cargar'), () => archivo.click()), archivo)),
      h('section', {}, h('h2', {}, tx('teclas')), h('p', {}, cambios ? tx('a.cambiadas', { n: cambios }) : tx('a.original')), volver)),
      h('div', {}, elegirAspecto())));
  }
  function elegirAspecto() {
    return [h('section', {}, h('h2', {}, tx('a.idioma')), lista(window.Texto.actual, window.Texto.lista, ponerIdioma, { id: 'idioma', 'aria-label': tx('a.idioma') })),
      h('section', {}, h('h2', {}, tx('a.aspecto')), h('div', { class: 'fila' }, ['claro', 'oscuro', 'auto'].map((n) => boton(tx('a.' + n), () => { ponerTema(n); pintarPanel(); }, e.tema === n ? 'fuerte' : '', { 'data-tema': n }))))];
  }
  const nocturno = matchMedia('(prefers-color-scheme: dark)');
  function ponerTema(n) {
    e.tema = n; memoria.poner('tema', n);
    document.documentElement.dataset.tema = n === 'auto' ? (nocturno.matches ? 'oscuro' : 'claro') : n;
    const b = $('#tema'), otro = document.documentElement.dataset.tema === 'oscuro' ? 'claro' : 'oscuro';
    b.title = tx('a.' + otro); b.setAttribute('aria-label', tx('a.' + otro)); b.onclick = () => { ponerTema(otro); if (e.vista === 'ajustes') pintarPanel(); };
  }
  function ponerIdioma(i) {
    const real = window.Texto.usar(i);
    memoria.poner('idioma', real);
    document.documentElement.lang = real; document.documentElement.dir = window.Texto.dir;
    ponerTema(e.tema || 'auto'); dibujarTodo();
  }

  // ---------------------------------------------------------------- general
  function pintarPanel(conservar = false) {
    const p = $('#panel'), antes = conservar ? [...p.querySelectorAll('.opciones, .grupos')].map((n) => n.scrollTop) : [];
    p.replaceChildren();
    if (e.fase !== 'listo') {
      if (e.vista === 'ajustes') return p.append(h('div', { class: 'ajustes' }, elegirAspecto().map((x) => h('div', {}, x))));
      const buscando = e.fase === 'buscando', mal = e.fase === 'error';
      return p.append(h('div', { class: 'vacio' }, h('h2', {}, tx(buscando ? 'v.buscando' : mal ? 'v.error' : 'v.nada')),
        h('p', {}, mal ? e.error : tx('v.nadaTexto')),
        mal && navigator.platform.startsWith('Linux') ? h('p', {}, tx('v.permiso')) : null,
        buscando ? null : h('div', { class: 'fila' }, boton(tx('v.otra'), conectar, 'fuerte', { id: 'otra' }), boton(tx('v.probar'), usarDemo, '', { id: 'probar' }))));
    }
    ({ teclas: panelTeclas, luz: panelLuz, colores: panelColores, ajustes: panelAjustes })[e.vista](p);
    [...p.querySelectorAll('.opciones, .grupos')].forEach((n, i) => { n.scrollTop = antes[i] || 0; });
  }
  function pintarEstado() {
    const t = e.fase === 'buscando' ? tx('e.buscando') : e.fase !== 'listo' ? tx('e.sin') : tx(e.demo ? 'e.demo' : 'e.con', { pc: e.mac ? 'Mac' : 'Linux' });
    $('#estado').replaceChildren(h('span', { class: 'pc ' + (e.fase !== 'listo' ? 'nada' : e.mac ? 'mac' : 'linux') }, h('i')), t);
  }
  function dibujarTodo() {
    document.querySelectorAll('nav button').forEach((b) => { b.textContent = tx(b.dataset.vista); b.setAttribute('aria-selected', String(b.dataset.vista === e.vista)); });
    $('#capas').setAttribute('aria-label', tx('q.capas')); $('#dibujo').setAttribute('aria-label', tx('q.teclado'));
    const luz = (e.vista === 'luz' || e.vista === 'colores') && e.fase === 'listo';
    $('#dibujo').classList.toggle('luz', luz);
    if (!luz) limpiarLuz();
    const verCapas = e.vista === 'teclas' && e.fase === 'listo';
    $('#capas').hidden = !verCapas;
    $('#capas').replaceChildren(...(verCapas ? DATOS.capas.map((_, i) => h('button', { type: 'button', role: 'radio', 'aria-checked': String(i === e.capa), onclick: () => { e.capa = i; e.mods = 0; dibujarTodo(); } }, nombreCapa(i))) : []));
    if (e.vista !== 'teclas') e.capa = 0;
    rotular(); pintarPanel(); pintarEstado();
  }

  async function usar(kb, demo) {
    e.kb = kb; e.demo = demo;
    const info = await kb.revisar();
    e.mac = info.mac;
    e.teclas = await kb.leerTeclas(); e.luz = await kb.leerLuz(); e.colores = await kb.leerColores();
    e.fase = 'listo'; e.deshacer = [];
  }
  let conectando = false;
  async function conectar() {
    if (conectando) return;
    conectando = true; e.fase = 'buscando'; e.demo = false; dibujarTodo();
    try {
      const kb = await buscar();
      if (kb) await usar(kb, false); else e.fase = 'nada';
    } catch (x) { e.fase = 'error'; e.error = x.message; if (e.kb) e.kb.cerrar(); e.kb = null; }
    conectando = false; dibujarTodo();
  }
  async function usarDemo() { await usar(new Teclado(new EnlaceDemo()), true); dibujarTodo(); }
  function perder() { if (e.demo) return; if (e.kb) e.kb.cerrar(); e.kb = null; e.fase = 'nada'; e.elegida = null; dibujarTodo(); }

  if (navigator.hid) {
    navigator.hid.addEventListener('connect', (ev) => { if (!e.demo && window.Turtle.esTurtle(ev.device)) setTimeout(conectar, 700); });
    navigator.hid.addEventListener('disconnect', (ev) => { if (window.Turtle.esTurtle(ev.device)) perder(); });
  }
  setInterval(async () => { // el identificador puede cambiar con Fn + Q
    if (e.demo || conectando) return;
    if (e.fase === 'nada' && navigator.hid && (await navigator.hid.getDevices()).some(window.Turtle.esTurtle)) return conectar();
    if (e.fase !== 'listo') return;
    try { const i = await e.kb.revisar(); if (i.mac !== e.mac) { e.mac = i.mac; pintarEstado(); } } catch (_) { /* se avisa al usarlo */ }
  }, 2500);

  document.querySelectorAll('nav button').forEach((b) => b.addEventListener('click', () => { e.vista = b.dataset.vista; dibujarTodo(); }));
  nocturno.addEventListener('change', () => { if (e.tema === 'auto') ponerTema('auto'); });
  e.tema = memoria.leer('tema') || 'auto';
  const compu = memoria.leer('compu');
  if (DATOS.distribuciones.lista.some((d) => d[0] === compu)) e.compu = compu;
  crearDibujo(); requestAnimationFrame(animar);
  document.fonts.load('500 20px Fira').then(rotular);
  ponerIdioma(memoria.leer('idioma') || window.Texto.preferido(navigator.languages));
  if (location.hash === '#demo') usarDemo(); else conectar();
})();
