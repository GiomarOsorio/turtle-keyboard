// The page: language, sections and controls. The keyboard itself is in scene.js.
import { createScene } from './scene.js';

const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
const { DATA, Turtle, I18n } = window;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- words. English is in the HTML; what changes by itself is here too.
const words = {
  en: {
    a0: '<b>Folded.</b> To carry it, or to type flat.', a8: '<b>8°, to begin.</b> Give your arms a few days here.', a14: '<b>14°, the one with a study behind it.</b> Among six keyboards, a 14° tilt came with the most neutral posture.', a20: '<b>20°, only if it feels good.</b> More is not always better.',
    e256: '<b>8 large parts and 8 hinges</b> for the whole keyboard. The easier one to print.', e180: '<b>12 large parts and 8 hinges</b>, for small printers such as the A1 mini. The shells come in two pieces and need more support.',
    'k.cap': 'Keycap', 'k.up': 'Clear upper housing', 'k.stem': 'Stem', 'k.spring': 'Spring', 'k.low': 'Lower housing', 'k.pcb': 'Plum Twist board', 'k.sock': 'Hot-swap socket', 'b.usb': 'USB-C', 'b.chip': 'RP2040 chip', 'b.flash': 'Memory', 'b.boot': 'BOOT button', 'b.rgb': 'RGB light', 'b.jack': 'TRRS', 'b.pins': 'Pins', plate: '<b>The YD-RP2040 board.</b> Each half has its own. It reads the keys, moves the light and keeps your layers. The TRRS jack joins the two halves.', one: '<b>An MX-style switch.</b> The spring pushes the stem back up, and the clear housing lets the light through. The Plum Twist board holds its socket, its light and its diode.', 'p.caps': 'Keycaps', 'p.switches': 'Switches', 'p.top': 'Upper shell', 'p.topPalm': 'Palm rest', 'p.board': 'RP2040 board', 'p.bottom': 'Lower shell', 'p.hinge': 'Hinges', 'p.prop': 'Prop', 'p.base': 'Base',
    does: '{key} on {layer}:', alone: 'does the same as the layer below', withShift: 'With Shift: {x}', ripple: 'Ripple',
    noThree: 'This browser cannot show the live model.', title: 'Turtle Keyboard',
  },
  es: {
    skip: 'Saltar al contenido', 'nav.why': 'Por qué', 'nav.tilt': 'Inclinación', 'nav.keys': 'Teclas', 'nav.light': 'Luz', 'nav.inside': 'Por dentro', 'nav.expect': 'Qué esperamos', 'nav.make': 'Hazlo', open: 'Abrir la app', board: 'Modelo 3D en vivo del Turtle Keyboard', loading: 'Trayendo el teclado',
    h1: 'Escribe con las muñecas rectas.', lead: 'Turtle Keyboard viene en dos mitades que se inclinan, giran y siguen la curva de tus dedos. Tú lo imprimes, lo cableas y haces tuya cada tecla.',
    hint: 'Arrástralo para girarlo. Escribe en tu propio teclado y te responde.', hintTouch: 'Desliza hacia los lados para girarlo. Toca sus teclas.',
    'why.h': 'Un teclado plano te dobla los brazos', 'why.1': 'En un teclado de una pieza las manos se juntan en el centro y las muñecas se doblan hacia afuera. Las palmas giran hacia abajo y se quedan así por horas.', 'why.2': 'Esas posturas cargan dos nervios de tus manos: el mediano, en la muñeca, y el cubital, en el codo. Este teclado existe para que las muñecas y los antebrazos se doblen lo menos posible.',
    'why.group': 'Posición de las mitades', 'why.flat': 'Una pieza', 'why.turtle': 'Dos mitades', 'why.read': 'que se dobla cada muñeca hacia afuera en este dibujo. La línea naranja es el antebrazo y la blanca, la mano.', 'why.fine': 'Es un dibujo, no una medición. En un estudio, los teclados divididos pasaron de unos 12° a menos de 5° de la posición recta.',
    'tilt.h': 'Inclínalo como si dieras la mano', 'tilt.1': 'Al subir el lado del pulgar, el antebrazo se relaja. El soporte plegable tiene tres ángulos, y las teclas nunca suben hacia atrás, porque eso doblaría la muñeca.', 'tilt.group': 'Inclinación', 'tilt.fine': 'Seis teclados comparados en laboratorio.',
    'keys.h': 'Cada tecla la decides tú', 'keys.1': 'Las teclas van en pozos curvos y en columnas rectas. Shift, Ctrl y Fn también están bajo los pulgares, para que el meñique descanse. Letras como ñ, ç o ß viven en el propio teclado.', 'keys.group': 'Capa', 'keys.pick': 'Elige una tecla del teclado para ver qué hace.',
    'light.h': 'Una luz que sigue tus manos', 'light.1': 'Hay una luz bajo cada una de las 76 teclas y 20 formas de moverla. Oprime algunas. Copiar y Cortar además te dicen en qué computador estás: blancas en Mac, naranjas en Linux.', 'light.group': 'Iluminación', 'light.color': 'Color',
    'inside.h': 'Desármalo', 'inside.1': 'El caparazón es hueco y cierra con tornillos. Los interruptores entran a presión y se cambian sin soldar, y una placa pequeña maneja cada mitad.', 'inside.slide': 'Separar las piezas', 'inside.group': 'Edición', 'inside.big': 'Cama de 256 mm', 'inside.small': 'Cama de 180 mm',
    'app.h': 'Cámbialo sin instalar nada', 'app.1': 'Turtle Config funciona en el navegador. Mueve teclas, crea capas, escribe macros y pinta la luz, y el teclado lo guarda todo. Habla 16 idiomas y muestra las letras de 63.', 'app.2': 'Necesitas Chrome, Edge u Opera en un computador. ¿Aún no tienes el teclado? <a href="program/#demo">Abre la demostración</a>.', 'app.install': 'Instalarla en Mac, Windows o Linux', 'app.alt': 'Turtle Config, con el teclado, sus capas y las letras de varios idiomas',
    'exp.h': 'Qué esperamos de él, y qué no sabemos todavía', 'exp.a': 'Menos dobleces.', 'exp.a1': 'Muñecas más rectas y antebrazos más tranquilos en un día entero de escribir.', 'exp.b': 'Menos trabajo para el meñique.', 'exp.b1': 'Los pulgares se encargan de Shift, Ctrl y Fn.', 'exp.c': 'No volver a pelear por una letra.', 'exp.c1': 'Tu idioma, tus símbolos y tu distribución, iguales en Mac y en Linux.', 'exp.d': 'Un teclado que puedes reparar.', 'exp.d1': 'Cada pieza se imprime, se desatornilla y se cambia.',
    'exp.no1': '<b>Nadie ha escrito en él todavía.</b> El primero no se ha construido. Todo lo que ves se comprobó en un computador.', 'exp.no2': '<b>No es un tratamiento.</b> Los estudios midieron otros teclados. Muestran mejor postura, no una cura. Si tienes adormecimiento, hormigueo o debilidad en las manos, consulta a un profesional de la salud.', 'exp.no3': '<b>Para el codo importa más cómo te sientas.</b> Ningún teclado arregla el apoyarse en él.', 'exp.link': 'Lee los 19 estudios y sus límites',
    'road.label': 'En qué va el proyecto', 'road.1': 'Forma', 'road.1a': 'Holguras y resistencia, comprobadas en computador', 'road.2': 'Firmware', 'road.2a': 'Probado en un simulador', 'road.3': 'App', 'road.3a': 'Mac, Windows, Linux y web', 'road.4': 'Primer par', 'road.4a': 'Lo que sigue: imprimirlo, cablearlo y escribir', 'road.5': 'Uso diario', 'road.5a': 'Semanas de trabajo real, y cambios a la forma',
    'make.h': 'Haz el tuyo', 'make.1': 'Necesitas una impresora 3D, un cautín y paciencia para 76 teclas. Los archivos, el cableado y la lista de compras están en un solo lugar.', 'f.keys': 'teclas, con interruptores que se cambian', 'f.boards': 'placas RP2040, una por mitad', 'f.layers': 'capas como máximo', 'f.bed': 'mm de cama bastan, como en la A1 mini',
    'l.3d': 'Piezas para imprimir', 'l.3da': 'Dos ediciones, según el tamaño de tu cama', 'l.asm': 'Guía de armado', 'l.asma': 'Impresión, tornillos y orden', 'l.wire': 'Diagrama de conexión', 'l.wirea': 'Cada cable, por color', 'l.buy': 'Lista de compras', 'l.buya': 'Qué buscar y qué evitar', 'l.fw': 'Firmware', 'l.fwa': 'QMK, para las dos mitades',
    'foot.1': 'Turtle Keyboard no es un dispositivo médico.', 'foot.lic': 'Licencia: MITNC, firmware GPL',
    a0: '<b>Plegado.</b> Para llevarlo, o para escribir plano.', a8: '<b>8°, para empezar.</b> Dales a tus brazos unos días aquí.', a14: '<b>14°, el que tiene un estudio detrás.</b> Entre seis teclados, una inclinación de 14° dio la postura más neutral.', a20: '<b>20°, solo si te sienta bien.</b> Más no siempre es mejor.',
    e256: '<b>8 piezas grandes y 8 bisagras</b> para el teclado completo. La más fácil de imprimir.', e180: '<b>12 piezas grandes y 8 bisagras</b>, para impresoras pequeñas como la A1 mini. Las cubiertas van en dos partes y llevan más soportes.',
    'k.cap': 'Tecla', 'k.up': 'Carcasa transparente', 'k.stem': 'Vástago', 'k.spring': 'Resorte', 'k.low': 'Carcasa inferior', 'k.pcb': 'Placa Plum Twist', 'k.sock': 'Zócalo', 'b.usb': 'USB-C', 'b.chip': 'Chip RP2040', 'b.flash': 'Memoria', 'b.boot': 'Botón BOOT', 'b.rgb': 'Luz RGB', 'b.jack': 'TRRS', 'b.pins': 'Pines', 'inside.board': 'La placa', plate: '<b>La placa YD-RP2040.</b> Cada mitad tiene la suya. Lee las teclas, mueve la luz y guarda tus capas. El conector TRRS une las dos mitades.', one: '<b>Un interruptor tipo MX.</b> El resorte devuelve el vástago, y la carcasa transparente deja pasar la luz. La placa Plum Twist lleva el zócalo, la luz y el diodo.', 'inside.under': 'Ver por debajo', 'inside.view': 'Qué se ve', 'inside.half': 'Una mitad', 'inside.one': 'Una tecla', 'p.caps': 'Teclas', 'p.switches': 'Interruptores', 'p.top': 'Cubierta', 'p.topPalm': 'Apoyapalmas', 'p.board': 'Placa RP2040', 'p.bottom': 'Casco', 'p.hinge': 'Bisagras', 'p.prop': 'Puntal', 'p.base': 'Base',
    does: '{key} en {layer}:', alone: 'hace lo mismo que la capa de abajo', withShift: 'Con Shift: {x}', ripple: 'Onda', noThree: 'Este navegador no puede mostrar el modelo en vivo.', title: 'Turtle Keyboard',
  },
};
for (const el of $$('[data-t]')) words.en[el.dataset.t] ??= el.innerHTML;
for (const el of $$('[data-t-label]')) words.en[el.dataset.tLabel] ??= el.getAttribute('aria-label');
for (const el of $$('[data-t-alt]')) words.en[el.dataset.tAlt] ??= el.alt;
let lang = 'en';
// Writes a text, where only <b> and <a> count as HTML.
const put = (el, text) => el.replaceChildren(...text.split(/(<b>.*?<\/b>|<a href="[^"]*">.*?<\/a>)/).map((part) => {
  const m = part.match(/^<(b|a)(?: href="([^"]*)")?>(.*)<\/\1>$/); if (!m) return part;
  const x = document.createElement(m[1]); x.textContent = m[3]; if (m[2]) x.href = m[2]; return x;
}));
const t = (k, d = {}) => (words[lang][k] ?? words.en[k]).replace(/\{(\w+)\}/g, (_, x) => d[x]);
const store = { get() { try { return localStorage.getItem('lang'); } catch { return null; } }, set(v) { try { localStorage.setItem('lang', v); } catch { /* private window */ } } };

// ---------------------------------------------------------------- what is chosen
const BANDS = ['app', 'expect', 'make'];
let scene = null, chapter = 'top', layer = 0, posture = 'flat', angle = 14, apart = 1, edition = '256', single = false, under = false, mode = 4, picked = -1, touched = false;
const MODES = [4, 17, 8, 14, 19, 18];
const upright = matchMedia('(max-width: 820px) and (orientation: portrait)'), low = matchMedia('(max-height: 520px) and (orientation: landscape)');
const phone = () => upright.matches;
const choose = (group, v) => { for (const b of $$('button', group)) b.setAttribute('aria-pressed', String(b.dataset.v === String(v))); };

function drawLegends() {
  if (!scene) return;
  scene.write(DATA.keys.map((k) => {
    const i = k.f * 7 + k.c, code = DATA.factory[layer][i], through = code === 1;
    const l = Turtle.legend(through ? DATA.factory[0][i] : code, through ? 0 : layer);
    return { text: l.text, shift: l.shift, faint: through };
  }));
}
function drawKeyText() {
  const el = $('#keyText');
  if (picked < 0) { put(el, t('keys.pick')); return; }
  const k = DATA.keys[picked], code = DATA.factory[layer][k.f * 7 + k.c], l = Turtle.legend(code, layer), below = Turtle.legend(DATA.factory[0][k.f * 7 + k.c], 0);
  const name = code === 1 ? t('alone') : l.name === l.text && l.text.length < 2 ? l.text : l.name;
  const title = document.createElement('b'); title.textContent = t('does', { key: code === 1 ? below.text : l.text, layer: Turtle.layerName(layer) });
  el.replaceChildren(title, ' ', name, ...(l.shift && code !== 1 ? [document.createElement('br'), t('withShift', { x: l.shift })] : []));
}
const drawAngle = () => { put($('#angleText'), t('a' + angle)); };
const drawEdition = () => { put($('#editionText'), t(single === 'board' ? 'plate' : single || 'e' + edition)); $('#editions').hidden = !!single; $('#under').hidden = single !== 'one'; $('#apart').parentElement.hidden = single === 'board'; };
function drawChoices() {
  $('#layers').replaceChildren(...[0, 1, 30, 31].map((v) => button(Turtle.layerName(v), v, v === layer)));
  $('#modes').replaceChildren(...MODES.map((v) => button(v === 17 ? t('ripple') : I18n.t('m.' + v), v, v === mode)));
  $('#labels').replaceChildren(...(SINGLE[single] || LABELS).map(([p]) => { const s = document.createElement('span'); s.textContent = t(({ one: 'k.', board: 'b.' }[single] || 'p.') + p); s.dataset.p = p; return s; }));
}
function button(text, v, on) { const b = document.createElement('button'); b.type = 'button'; b.className = 'key'; b.dataset.v = v; b.textContent = text; b.setAttribute('aria-pressed', String(on)); return b; }

function speak(id) {
  lang = id; document.documentElement.lang = id; I18n.use(id);
  for (const el of $$('[data-t]')) put(el, t(el.dataset.t));
  for (const el of $$('[data-t-label]')) el.setAttribute('aria-label', t(el.dataset.tLabel));
  for (const el of $$('[data-t-alt]')) el.alt = t(el.dataset.tAlt);
  for (const el of $$('[data-href-es]')) { el.dataset.hrefEn ??= el.href; el.href = id === 'es' ? el.dataset.hrefEs : el.dataset.hrefEn; }
  for (const b of $$('[data-lang]')) b.setAttribute('aria-pressed', String(b.dataset.lang === id));
  $('#appShot').src = `app-${id}.webp`;
  drawChoices(); drawAngle(); drawEdition(); drawKeyText(); drawLegends(); showWrist();
}

// ---------------------------------------------------------------- views. Each section is a place to look from.
// w and h: millimetres that must be seen. The box is the part of the screen that is free of words.
function view(name) {
  // The free part of the screen: what the words of this section leave
  const tall = $('.stage').clientHeight || innerHeight, words = $$('[data-scene]').find((s) => s.dataset.scene === name).querySelector('.copy'), start = low.matches ? 0.47 : Math.max(0.37, (words.offsetLeft + words.offsetWidth + 20) / innerWidth);
  const side = phone() ? { left: 0.02, right: 0.98, top: 64 / tall, bottom: Math.max(0.3, (tall - words.offsetHeight + 18) / tall) } : { left: start, right: 0.985, top: low.matches ? 0.15 : 0.1, bottom: 0.96 };
  const first = low.matches ? side : { left: phone() ? 0.01 : 0.05, right: phone() ? 0.99 : 0.95, top: Math.min(0.6, (words.offsetHeight + 12) / tall), bottom: (tall - 76) / tall };
  const calm = { tilt: 14, dx: 150, turn: 5, night: 0, arms: 0, apart: 0, solo: 0, x: 0, y: -28, z: 22 };
  return {
    top: { ...calm, az: -16, el: 34, w: 610, h: 250, ...first, ...(phone() ? { dx: 128, az: -12, el: 44, w: 510 } : {}) },
    why: { ...calm, ...side, tilt: posture === 'flat' ? 0 : 14, dx: posture === 'flat' ? 111 : 138, turn: posture === 'flat' ? 0 : 7, arms: 1, az: 0, el: 80, w: 540, h: 420, y: -108 },
    tilt: { ...calm, ...side, tilt: angle, az: 0, el: 7, w: 560, h: 170, z: 30 },
    keys: { ...calm, ...side, dx: 134, az: -7, el: 60, w: 500, h: 255 },
    light: { ...calm, ...side, night: 1, dx: 136, az: 12, el: 50, w: 510, h: 255 },
    inside: single === 'board' ? { ...calm, ...side, solo: 1, az: 9, el: 56, w: phone() ? 390 : 330, h: phone() ? 300 : 280, x: phone() ? 0 : 10, y: 0, z: 30 } : single ? { ...calm, ...side, solo: 1, apart, az: under ? 24 : -32, el: under ? -34 : 20, w: 330, h: 270 + 330 * apart, y: 0, z: 118 + 172 * apart } : { ...calm, ...side, tilt: apart > 0.02 ? 0 : 14, solo: 1, apart, az: -36, el: 24, w: 330, h: 180 + 330 * apart, z: 22 + 34 * apart },
  }[name];
}
function look(name = chapter) {
  chapter = name;
  document.body.classList.toggle('dark', name === 'light');
  $('#labels').classList.toggle('on', name === 'inside' && (apart > 0.75 || single === 'board'));
  scene?.set({ single: name === 'inside' && single }); // one key and the board are only seen in their chapter
  scene?.look(view(name)); showWrist(); mark();
}
// Beside the keyboard, the words stay in the middle of the screen; if they do not fit, their end does.
function place() {
  const tall = $('.stage').clientHeight || innerHeight;
  for (const c of $$('.story section:not(.hero) .copy')) { const h = c.offsetHeight; c.style.top = (h < tall - 90 ? Math.max(64, (tall - h) / 2) : tall - h - 14) + 'px'; }
}
addEventListener('resize', place);
function showWrist() { if (scene) { if (chapter === 'why') $('#wrist').textContent = Math.round(scene.wrist()) + '°'; } }

// name of the part, then the point that its label marks
const LABELS = [['caps', 66, 20, 50], ['switches', 66, 8, 34], ['top', 84, -30, 34], ['topPalm', 72, -100, 22], ['board', -85, 40, 17], ['bottom', 60, -90, 18], ['hinge', 46, -114, 1], ['prop', -20, 30, 2], ['base', 54, -30, 1]];
const PIECES = [['cap', 9, 0, 9], ['up', 6.5, 0, 4], ['stem', 3.4, 0, 4], ['spring', 2.4, 0, 0], ['low', 7.5, 0, 0], ['pcb', 8.6, 0, -5.6], ['sock', -5.5, 2.5, -7]];
// Parts of the board: the point, and the x of the edge (left if it is negative) where the label goes, so that it covers nothing. They change sides when the board is turned around
const CHIPS = [['usb', -4, -4, 4.8, -13], ['boot', -5.3, -20.8, 3.6, -13], ['chip', -3.4, -31.8, 2.6, -13], ['rgb', -2.4, -46.5, 3.1, -13], ['jack', 18, -7, 6, 21], ['flash', 2.7, -21, 3.2, 13], ['pins', 9, -37, 1.6, 13]], SINGLE = { one: PIECES, board: CHIPS };
const PART = { top: { 256: 'top', 180: 'topKeys' }, bottom: { 256: 'bottom', 180: 'bottomKeys' } };
function placeLabels() {
  if (chapter !== 'inside' || !scene) return;
  let last = -99;
  const spots = single ? SINGLE[single].map(([p, x, y, z, edge]) => { const at = scene.where(p, x, y, z), far = edge ? scene.where(p, edge, y, 1.6)[0] - at[0] : 0; return { p, at, left: far < 0, line: edge && Math.abs(far) + 8 }; }) : LABELS.map(([p, x, y, z]) => ({ p, at: p === 'topPalm' && scene.edition === '256' ? null : scene.where(PART[p]?.[scene.edition] || p, x, y, z) }));
  // The board stands out to the left, and so does its label
  const toLeft = (s) => s.left || (single === 'one' && s.p === 'sock') || (!single && s.p === 'board');
  for (const s of spots.filter((q) => q.at).sort((a, b) => a.at[1] - b.at[1])) { if (toLeft(s)) { s.y = s.at[1]; continue; } s.y = Math.max(s.at[1], last + 22); last = s.y; }
  for (const el of $('#labels').children) { const s = spots.find((q) => q.p === el.dataset.p); el.hidden = !s.at; if (s.at) { const left = toLeft(s), line = s.line || (phone() ? 18 : 36); el.style.setProperty('--line', line + 'px'); el.classList.toggle('left', left); el.style.transform = `translate(${left ? Math.max(8, s.at[0] - el.offsetWidth - line) : Math.min(s.at[0], innerWidth - el.offsetWidth - line - 8)}px, calc(${s.y}px - 50%))`; } }
}

// ---------------------------------------------------------------- controls
const on = (group, f) => group.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { f(b.dataset.v ?? b.dataset.lang); if (b.dataset.v !== undefined) choose(group, b.dataset.v); } });
on($('.lang'), (v) => { store.set(v); speak(v); look(); });
on($('#posture'), (v) => { posture = v; look(); });
on($('#angles'), (v) => { angle = +v; drawAngle(); look(); });
on($('#layers'), (v) => { layer = +v; drawLegends(); drawKeyText(); });
on($('#modes'), (v) => { mode = +v; scene?.light({ mode }); if (mode === 17 || mode === 14) wave(); });
on($('#editions'), async (v) => { edition = v; drawEdition(); if (v === '180') { try { await scene?.small180(); } catch (x) { console.warn(x); edition = '256'; choose($('#editions'), edition); drawEdition(); return; } } if (edition === v) scene?.set({ edition }); });
on($('#sees'), (v) => { single = v !== 'half' && v; drawChoices(); drawEdition(); look(); });
$('#under').addEventListener('click', () => { under = !under; $('#under').setAttribute('aria-pressed', String(under)); look(); });
$('#hue').addEventListener('input', (e) => { scene?.light({ hue: +e.target.value }); });
$('#apart').addEventListener('input', (e) => { apart = e.target.value / 100; look(); });

// Keys of the visitor: the Turtle key that types the same thing goes down.
const NAMES = { ' ': 'Space', Enter: 'Enter', Backspace: 'Bksp', Delete: 'Del', Tab: 'Tab', Escape: 'Esc', ArrowLeft: '←', ArrowRight: '→', ArrowUp: '↑', ArrowDown: '↓', Shift: 'Shift', Control: 'Ctrl', Alt: 'Alt', Meta: 'Cmd' };
const plain = new Map(), withShift = new Map(), CODES = { ' ': 44, Enter: 40, Backspace: 42, Delete: 76, Tab: 43, Escape: 41, ArrowLeft: 80, ArrowRight: 79, ArrowUp: 82, ArrowDown: 81, Shift: 225, Control: 224, Alt: 226, Meta: 227 };
DATA.keys.forEach((k, id) => { const code = DATA.factory[0][k.f * 7 + k.c], l = Turtle.legend(code, 0); if (l.text.length === 1 && !plain.has(l.text.toLowerCase())) plain.set(l.text.toLowerCase(), id); if (l.shift && !withShift.has(l.shift)) withShift.set(l.shift, id); if (!plain.has('#' + code)) plain.set('#' + code, id); });
const idOf = (key) => plain.get(key.toLowerCase()) ?? withShift.get(key) ?? plain.get('#' + CODES[key]) ?? -1;
const heldDown = new Map();
addEventListener('keydown', (e) => {
  if (!scene || e.repeat) return;
  const id = idOf(e.key); if (id < 0) return;
  touched = true; heldDown.set(e.code, id); scene.press(id);
});
const release = (code) => { const id = heldDown.get(code); if (id !== undefined) { scene.press(id, false); heldDown.delete(code); } };
addEventListener('keyup', (e) => release(e.code));
addEventListener('blur', () => [...heldDown.keys()].forEach(release));
const tap = (id, ms = 120) => { scene.press(id); setTimeout(() => scene.press(id, false), ms); };
function wave() { [...'turtle'].forEach((c, i) => setTimeout(() => tap(idOf(c)), 180 + i * 210)); }

// Pointer: drag turns it, a tap presses the key under it.
const canvas = $('#board');
let grab = null;
const at = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
canvas.addEventListener('pointerdown', (e) => { if (!scene) return; grab = { x: e.clientX, y: e.clientY, far: 0, id: scene.keyAt(...at(e)) }; if (grab.id >= 0) scene.press(grab.id); canvas.setPointerCapture(e.pointerId); canvas.classList.add('held'); touched = true; });
canvas.addEventListener('pointermove', (e) => {
  if (!scene) return;
  if (!grab) { if (e.pointerType === 'mouse') canvas.classList.toggle('over', scene.keyAt(...at(e)) >= 0); return; }
  const dx = e.clientX - grab.x, dy = e.clientY - grab.y; grab.far += Math.abs(dx) + Math.abs(dy); grab.x = e.clientX; grab.y = e.clientY;
  if (grab.far > 6) { if (grab.id >= 0) { scene.press(grab.id, false); grab.id = -1; } scene.turn(dx, e.pointerType === 'mouse' ? dy : 0); }
});
const drop = () => { if (!grab) return; if (grab.id >= 0) { const id = grab.id; setTimeout(() => scene.press(id, false), 90); if (grab.far <= 6) { picked = id; drawKeyText(); } } grab = null; canvas.classList.remove('held'); };
canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);

// ---------------------------------------------------------------- start
Turtle.useLayers(Turtle.factoryPlaces, {});
speak(new URLSearchParams(location.search).get('lang') === 'es' || (!location.search.includes('lang=') && store.get() === 'es') ? 'es' : 'en');

place(); document.fonts.ready.then(place);
const sections = $$('[data-scene]');
function whereAmI() { const mid = innerHeight * 0.55; let now = sections[0]; for (const s of sections) if (s.getBoundingClientRect().top <= mid) now = s; if (now.dataset.scene !== chapter) look(now.dataset.scene); mark(); }
// Which link of the menu is lit
function mark() { const band = BANDS.filter((id) => document.getElementById(id).getBoundingClientRect().top <= innerHeight * 0.4).pop(); for (const a of $$('nav a')) if (a.hash === '#' + (band || chapter)) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); }
addEventListener('scroll', whereAmI, { passive: true });

try {
  if (!window.WebGL2RenderingContext) throw new Error('no WebGL');
  await Promise.all([400, 500].map((w) => document.fonts.load(`${w} 16px Fira`)));
  const made = await createScene(canvas, { still, onProgress: (p) => { $('#loading b').textContent = Math.round(p * 100) + '%'; } });
  scene = made; scene.light({ mode, hue: +$('#hue').value }); drawLegends();
  whereAmI(); look(); scene.jump(); scene.each(placeLabels);
  $('#loading').hidden = true; $('#loading').style.display = 'none'; canvas.classList.add('ready');
  new IntersectionObserver(([x]) => scene.run(x.isIntersecting && !document.hidden)).observe($('.stage'));
  document.addEventListener('visibilitychange', () => scene.run(!document.hidden && $('.stage').getBoundingClientRect().bottom > 0));
  new ResizeObserver(() => { scene.size(); look(); }).observe(canvas);
  const again = new ResizeObserver(() => { place(); scene.set(view(chapter)); }); for (const c of $$('.story .copy')) again.observe(c);
  // Until somebody touches it, it types by itself so that it is clear that it is alive.
  if (!still) { const say = () => { if (touched) return; if (!document.hidden && ['top', 'light'].includes(chapter)) wave(); setTimeout(say, 5200); }; setTimeout(say, 1200); }
  window.turtle = scene;
} catch (x) {
  console.warn(x); $('#loading').style.display = 'none'; $('#poster').hidden = false; $('#poster').alt = t('noThree');
}
