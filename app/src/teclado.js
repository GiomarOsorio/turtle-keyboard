// Conversación con el Turtle por USB (HID en bruto, 32 bytes, protocolo de VIA).
(function (raiz) {
  const DATOS = raiz.DATOS || require('./datos.js');
  const Texto = raiz.Texto || require('./idiomas.js');
  const PROTOCOLO = 2;

  const VID = 0xFEED, PID = 0x7654, PAGINA = 0xFF60, USO = 0x61, LARGO = 32;
  const FILAS = 12, COLUMNAS = 7, CAPAS = 7, LEDS = 76, POR_PAQUETE = 9;
  const CMD = { version: 1, poner: 5, restaurar: 6, fijar: 7, leer: 8, guardar: 9, capas: 17, bloque: 18 };
  const LUZ = { canal: 3, brillo: 1, modo: 2, velocidad: 3, color: 4 };

  class ErrorTeclado extends Error {}

  class Teclado {
    // enlace: { enviar(Uint8Array) -> Promise, alRecibir: fn(Uint8Array), cerrar() }
    constructor(enlace) {
      this.enlace = enlace;
      this.cola = Promise.resolve();
      this.espera = null;
      enlace.alRecibir = (d) => {
        const e = this.espera;
        // Una respuesta atrasada de otro pedido no sirve: se compara el comando y sus datos.
        if (e && (d[0] === e.pedido[0] || d[0] === 0xFF) && e.fijos.every((i) => d[i] === e.pedido[i])) {
          this.espera = null;
          clearTimeout(e.reloj);
          d[0] === 0xFF ? e.falla(new ErrorTeclado(Texto.t('x.firmware'))) : e.listo(d);
        }
      };
    }

    pedir(bytes, fijos = []) {
      const pedido = new Uint8Array(LARGO);
      pedido.set(bytes);
      const turno = this.cola.then(() => new Promise((listo, falla) => {
        const reloj = setTimeout(() => {
          this.espera = null;
          falla(new ErrorTeclado(Texto.t('x.responde')));
        }, 1000);
        this.espera = { pedido, fijos, listo, falla, reloj };
        this.enlace.enviar(pedido).catch(() => { clearTimeout(reloj); this.espera = null; falla(new ErrorTeclado(Texto.t('x.escribir'))); });
      }));
      this.cola = turno.catch(() => {});
      return turno;
    }

    async revisar() {
      await this.pedir([CMD.version]);
      const r = await this.pedir([CMD.leer, 0, 2], [1, 2]);
      if (r[3] !== PROTOCOLO || r[5] !== LEDS) throw new ErrorTeclado(Texto.t('x.firmware'));
      return { protocolo: r[3], mac: r[4] === 1 };
    }

    async leerTeclas() {
      const total = CAPAS * FILAS * COLUMNAS * 2, b = new Uint8Array(total);
      for (let o = 0; o < total; o += 28) {
        const n = Math.min(28, total - o);
        const r = await this.pedir([CMD.bloque, o >> 8, o & 255, n], [1, 2, 3]);
        b.set(r.slice(4, 4 + n), o);
      }
      return Array.from({ length: CAPAS }, (_, c) => Array.from({ length: FILAS * COLUMNAS }, (_, i) => {
        const p = (c * FILAS * COLUMNAS + i) * 2;
        return (b[p] << 8) | b[p + 1];
      }));
    }

    ponerTecla(capa, fila, col, codigo) {
      return this.pedir([CMD.poner, capa, fila, col, codigo >> 8, codigo & 255], [1, 2, 3]);
    }

    async leerLuz() {
      const v = async (id) => this.pedir([CMD.leer, LUZ.canal, id], [1, 2]);
      const c = await v(LUZ.color);
      return { modo: (await v(LUZ.modo))[3], brillo: (await v(LUZ.brillo))[3], velocidad: (await v(LUZ.velocidad))[3], tono: c[3], saturacion: c[4] };
    }

    async ponerLuz(que, ...valores) {
      await this.pedir([CMD.fijar, LUZ.canal, LUZ[que], ...valores], [1, 2]);
    }

    guardarLuz() { return this.pedir([CMD.guardar, LUZ.canal], [1]); }

    async leerColores() {
      const todos = [];
      for (let i = 0; i < LEDS; i += POR_PAQUETE) {
        const n = Math.min(POR_PAQUETE, LEDS - i);
        const r = await this.pedir([CMD.leer, 0, 1, i, n], [1, 2, 3, 4]);
        for (let k = 0; k < n; k++) todos.push([r[5 + k * 3], r[6 + k * 3], r[7 + k * 3]]);
      }
      return todos;
    }

    // Envía solo los tramos donde cambió algún LED.
    async ponerColores(colores, leds) {
      for (const tramo of new Set(leds.map((l) => Math.floor(l / POR_PAQUETE)))) {
        const i = tramo * POR_PAQUETE, parte = colores.slice(i, i + POR_PAQUETE);
        await this.pedir([CMD.fijar, 0, 1, i, parte.length, ...parte.flat()], [1, 2, 3, 4]);
      }
    }

    guardarColores() { return this.pedir([CMD.guardar, 0], [1]); }

    cerrar() { return this.enlace.cerrar(); }
  }

  // ---- Teclado real, por WebHID ----
  class EnlaceHID {
    constructor(aparato) {
      this.aparato = aparato;
      this.oir = (e) => this.alRecibir && this.alRecibir(new Uint8Array(e.data.buffer, e.data.byteOffset, e.data.byteLength));
      aparato.addEventListener('inputreport', this.oir);
    }
    enviar(b) { return this.aparato.sendReport(0, b); }
    async cerrar() { this.aparato.removeEventListener('inputreport', this.oir); try { await this.aparato.close(); } catch (_) { /* ya no está */ } }
  }

  const esTurtle = (d) => d.vendorId === VID && d.productId === PID && d.collections.some((c) => c.usagePage === PAGINA && c.usage === USO);

  async function buscar() {
    if (!raiz.navigator || !raiz.navigator.hid) return null;
    const aparato = (await raiz.navigator.hid.getDevices()).find(esTurtle);
    if (!aparato) return null;
    try { if (!aparato.opened) await aparato.open(); } catch (_) { throw new ErrorTeclado(Texto.t('x.abrir')); }
    return new Teclado(new EnlaceHID(aparato));
  }

  // ---- Teclado de mentira para el modo demo y las pruebas ----
  class EnlaceDemo {
    constructor() {
      this.teclas = DATOS.fabrica.map((c) => c.slice());
      this.luz = { 1: [255], 2: [4], 3: [60], 4: [0, 255] };
      this.colores = Array.from({ length: LEDS }, () => [0x18, 0xC0, 0x58]);
      this.mac = true;
      this.guardados = 0;
    }
    async enviar(p) {
      const d = p.slice(), lugar = () => [(d[1] << 8 | d[2]) / 2, d[3] / 2];
      const plano = (i) => this.teclas[Math.floor(i / 84)][i % 84];
      if (d[0] === CMD.version) { d[1] = 0; d[2] = 12; }
      else if (d[0] === CMD.bloque) { const [o, n] = lugar(); for (let i = 0; i < n; i++) { d[4 + i * 2] = plano(o + i) >> 8; d[5 + i * 2] = plano(o + i) & 255; } }
      else if (d[0] === CMD.poner) this.teclas[d[1]][d[2] * COLUMNAS + d[3]] = d[4] << 8 | d[5];
      else if (d[0] === CMD.guardar) this.guardados++;
      else if (d[1] === 3 && d[0] === CMD.fijar) this.luz[d[2]] = [d[3], d[4]];
      else if (d[1] === 3 && d[0] === CMD.leer) d.set(this.luz[d[2]], 3);
      else if (d[1] === 0 && d[2] === 2 && d[0] === CMD.leer) d.set([PROTOCOLO, this.mac ? 1 : 0, LEDS], 3);
      else if (d[1] === 0 && d[2] === 1 && d[3] + d[4] <= LEDS && d[4] <= POR_PAQUETE) {
        for (let k = 0; k < d[4]; k++) d[0] === CMD.fijar ? (this.colores[d[3] + k] = [...d.slice(5 + k * 3, 8 + k * 3)]) : d.set(this.colores[d[3] + k], 5 + k * 3);
      } else d[0] = 0xFF;
      setTimeout(() => this.alRecibir && this.alRecibir(d), 1);
    }
    async cerrar() {}
  }

  // ---- Qué dice cada tecla ----
  const tabla = new Map(DATOS.codigos.map((c) => [c[0], c]));
  const MODS = [[1, 'Ctrl'], [2, 'Shift'], [4, 'Alt'], [8, 'Cmd']];
  const nombreCapa = (i) => DATOS.capas[i] || Texto.t('t.num');

  function describir(codigo) {
    const c = tabla.get(codigo);
    if (c) {
      const [, fija, shift, clave, grupo, adorno] = c;
      if (grupo === 'q.capas') return { codigo, texto: fija || Texto.t('t.num'), shift: null, nombre: Texto.t(clave, { capa: nombreCapa(adorno) }), grupo };
      const conAdorno = (x) => (typeof adorno === 'string' ? adorno.replace('{}', x) : x);
      const texto = fija || conAdorno(Texto.corto(clave));
      const nombre = clave ? (fija ? fija + '  ' + Texto.largo(clave) : conAdorno(Texto.largo(clave)).replace('◐', Texto.largo(clave))) : Texto.simbolo(fija) || fija;
      return { codigo, texto, shift, nombre, grupo };
    }
    if (codigo >= 0x0100 && codigo <= 0x1FFF) { // combinación: modificadores + tecla
      const base = tabla.get(codigo & 0xFF), m = (codigo >> 8) & 0x0F;
      const t = [...MODS.filter(([b]) => m & b).map(([, x]) => x), base ? describir(codigo & 0xFF).texto : '?'].join('+');
      return { codigo, texto: t, shift: null, nombre: t, grupo: null };
    }
    return { codigo, texto: '?', shift: null, nombre: '0x' + codigo.toString(16).toUpperCase().padStart(4, '0'), grupo: null };
  }

  const lugar = new Map(DATOS.distribuciones.teclas.map((k, i) => [k, i]));
  // Texto normal y con Shift según la capa. En la Universal manda la distribución de la computadora.
  function leyenda(codigo, capa, distribucion) {
    const d = describir(codigo);
    if (capa === 3) {
      const l = DATOS.distribuciones.lista.find((x) => x[0] === distribucion), i = lugar.get(codigo);
      if (!l || i === undefined) return d;
      const x = l[2][i];
      return { ...d, texto: (Array.isArray(x) ? x[0] : x) || d.texto, shift: Array.isArray(x) ? x[1] : null, nombre: Array.isArray(x) ? x.join('  ') : x || d.nombre };
    }
    const cambio = capa === 1 ? DATOS.shift.qwerty : capa === 0 || capa === 4 ? DATOS.shift.dvorak : {};
    return { ...d, shift: cambio[codigo] !== undefined ? describir(cambio[codigo]).texto : d.shift };
  }

  const api = { Teclado, EnlaceDemo, ErrorTeclado, buscar, esTurtle, describir, leyenda, nombreCapa, FILAS, COLUMNAS, CAPAS, LEDS };
  raiz.Turtle = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof window !== 'undefined' ? Object.assign(window, { DATOS: typeof DATOS !== 'undefined' ? DATOS : undefined }) : globalThis);
