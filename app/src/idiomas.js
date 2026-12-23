// Textos de la app. Cada idioma es un archivo de src/idiomas/. Lo que falte sale en inglés.
(function (raiz) {
  const IDIOMAS = raiz.IDIOMAS = {};
  let actual = 'es';
  const buscar = (clave) => {
    for (const i of [actual, 'en', 'es']) if (IDIOMAS[i] && IDIOMAS[i].textos[clave] !== undefined) return IDIOMAS[i].textos[clave];
    return clave;
  };
  function t(clave, datos = {}) {
    return buscar(clave).replace(/\{(\w+)\}/g, (todo, k) => (datos[k] === undefined ? todo : datos[k]));
  }
  // "Corto|Largo": lo corto va en la tecla y lo largo la explica.
  const corto = (clave, datos) => t(clave, datos).split('|')[0];
  const largo = (clave, datos) => t(clave, datos).split('|').pop();
  const simbolo = (s) => ((IDIOMAS[actual] || {}).simbolos || {})[s];
  // El mejor idioma para una lista de preferencias, por ejemplo ["pt-BR", "en"].
  function preferido(lista) {
    for (const p of lista || []) { const base = String(p).toLowerCase().split('-')[0]; if (IDIOMAS[base]) return base; }
    return 'en';
  }
  raiz.Texto = {
    t, corto, largo, simbolo, preferido,
    usar(i) { actual = IDIOMAS[i] ? i : 'en'; return actual; },
    get actual() { return actual; },
    get dir() { return (IDIOMAS[actual] || {}).dir || 'ltr'; },
    get lista() { return Object.entries(IDIOMAS).map(([id, i]) => [id, i.nombre]); },
  };
  if (typeof module !== 'undefined') module.exports = raiz.Texto;
})(typeof window !== 'undefined' ? window : globalThis);
