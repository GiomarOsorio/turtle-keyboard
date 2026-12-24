const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Texto = require('../src/idiomas.js');
const carpeta = path.join(__dirname, '../src/idiomas');
for (const f of fs.readdirSync(carpeta)) new Function('IDIOMAS', fs.readFileSync(path.join(carpeta, f), 'utf8'))(IDIOMAS);
Texto.usar('es');
const DATOS = require('../src/datos.js');
const T = require('../src/teclado.js');

const nuevo = () => { const enlace = new T.EnlaceDemo(); return { enlace, kb: new T.Teclado(enlace) }; };

test('lee las 7 capas de fábrica', async () => {
  const { kb } = nuevo();
  assert.deepEqual(await kb.revisar(), { protocolo: 2, mac: true });
  assert.deepEqual(await kb.leerTeclas(), DATOS.fabrica);
});
test('cambia una tecla y solo esa', async () => {
  const { enlace, kb } = nuevo();
  await kb.ponerTecla(3, 7, 4, 0x7E0A);
  const t = await kb.leerTeclas();
  assert.equal(t[3][7 * 7 + 4], 0x7E0A);
  t[3][7 * 7 + 4] = DATOS.fabrica[3][7 * 7 + 4];
  assert.deepEqual(t, DATOS.fabrica);
  assert.equal(enlace.guardados, 0);
});
test('luz: cada valor va y vuelve', async () => {
  const { kb } = nuevo();
  await kb.ponerLuz('modo', 15); await kb.ponerLuz('brillo', 200); await kb.ponerLuz('velocidad', 9); await kb.ponerLuz('color', 130, 77);
  assert.deepEqual(await kb.leerLuz(), { modo: 15, brillo: 200, velocidad: 9, tono: 130, saturacion: 77 });
});
test('colores: los 76, incluido el último tramo corto', async () => {
  const { kb } = nuevo();
  const c = Array.from({ length: 76 }, (_, i) => [i, 255 - i, i * 3 % 256]);
  await kb.ponerColores(c, c.map((_, i) => i));
  assert.deepEqual(await kb.leerColores(), c);
  c[75] = [9, 9, 9]; await kb.ponerColores(c, [75]);
  assert.deepEqual((await kb.leerColores())[75], [9, 9, 9]);
});
test('pedidos a la vez no se mezclan', async () => {
  const { kb } = nuevo();
  await Promise.all([kb.ponerTecla(0, 0, 0, 4), kb.leerColores(), kb.ponerLuz('modo', 7), kb.ponerTecla(0, 1, 1, 5)]);
  const t = await kb.leerTeclas();
  assert.equal(t[0][0], 4); assert.equal(t[0][8], 5);
  assert.equal((await kb.leerLuz()).modo, 7);
});
test('avisa si el teclado no responde y sigue con el siguiente pedido', async () => {
  const { enlace, kb } = nuevo();
  const enviar = enlace.enviar.bind(enlace); let mudo = true;
  enlace.enviar = async (p) => { if (mudo) { mudo = false; return; } return enviar(p); };
  await assert.rejects(kb.leerLuz(), /no respondió/);
  assert.equal((await kb.leerLuz()).modo, 4);
});
test('un comando desconocido da un error claro', async () => {
  const { kb } = nuevo();
  await assert.rejects(kb.pedir([0x55]), /firmware/);
});
test('leyendas: lo que sale con Shift en cada capa', () => {
  const ver = (n, capa) => { const c = DATOS.codigos.find((x) => x[1] === n && x[4] !== 'q.capas')[0]; const l = T.leyenda(c, capa); return [l.texto, l.shift]; };
  const dvorak = { '$': '~', '&': '%', '[': '7', '{': '5', '}': '3', '(': '1', '=': '9', '*': '0', ')': '2', '+': '4', ']': '6', '!': '8', '#': '`', '@': '^', ',': '<', '.': '>', ';': ':', '/': '?', "'": '"', '\\': '|', '-': '_', '´': '¨' };
  for (const [a, b] of Object.entries(dvorak)) assert.deepEqual(ver(a, 0), [a, b]);
  const qwerty = { ',': ';', '.': ':', "'": '?', 2: '"', 7: '/', 0: '=' };
  for (const [a, b] of Object.entries(qwerty)) assert.deepEqual(ver(a, 1), [a, b]);
});
test('todas las teclas de fábrica tienen nombre', () => {
  for (let c = 0; c < 6; c++) for (const t of DATOS.teclas) assert.notEqual(T.describir(DATOS.fabrica[c][t.f * 7 + t.c]).texto, '?');
  assert.equal(T.describir(0x0100 | 6).texto, 'Ctrl+C');
  assert.equal(T.describir(0x0A00 | 0x1D).texto, 'Shift+Cmd+Z');
});

test('cada idioma tiene todos los textos y los mismos datos', () => {
  const datos = (x) => (x.match(/\{\w+\}/g) || []).sort();
  const base = IDIOMAS.en.textos;
  for (const [id, i] of Object.entries(IDIOMAS)) {
    assert.deepEqual(Object.keys(i.textos).sort(), Object.keys(base).sort(), id);
    for (const k of Object.keys(base)) { assert.ok(i.textos[k].trim(), id + ' ' + k); assert.deepEqual(datos(i.textos[k]), datos(base[k]), id + ' ' + k); }
  }
  const html = fs.readFileSync(path.join(__dirname, '../src/index.html'), 'utf8');
  for (const id of Object.keys(IDIOMAS)) assert.ok(html.includes(`idiomas/${id}.js`), id + ' falta en index.html');
});
test('elige el idioma de la computadora, o inglés', () => {
  assert.equal(Texto.preferido(['pt-BR', 'en']), 'pt'); assert.equal(Texto.preferido(['zh-Hant-TW']), 'zh'); assert.equal(Texto.preferido(['xx']), 'en');
});
test('capa Universal: las letras salen de la distribución elegida', () => {
  const v = (c, d) => { const l = T.leyenda(c, 3, d); return [l.texto, l.shift]; };
  assert.deepEqual(v(0x14, 'ru'), ['Й', null]); assert.deepEqual(v(0x14, 'fr'), ['A', null]); assert.deepEqual(v(0x1F, 'fr'), ['é', '2']);
  assert.deepEqual(v(0x33, 'latam'), ['Ñ', null]); assert.deepEqual(v(0x14, 'kr'), ['ㅂ', 'ㅃ']); assert.equal(v(0x29, 'ru')[0], 'Esc');
});
test('Shift, Ctrl y Fn están en los pulgares y siguen en el meñique', () => {
  const en = (f, c) => T.describir(DATOS.fabrica[0][f * 7 + c]).texto;
  assert.deepEqual([en(5, 4), en(5, 2), en(11, 4), en(11, 2)], ['Shift 1×', 'Ctrl 1×', 'Ctrl → 1×', 'Fn 1×']);
  assert.deepEqual([en(3, 0), en(2, 0), en(4, 0), en(10, 0)], ['Shift', 'Ctrl', 'Fn', 'Fn']);
  const fn = (f, c) => T.describir(DATOS.fabrica[5][f * 7 + c]).texto;
  assert.deepEqual([fn(4, 3), fn(4, 4), fn(10, 4), fn(10, 3)], ['Inicio', 'Fin', 'Re Pág', 'Av Pág']);
});
