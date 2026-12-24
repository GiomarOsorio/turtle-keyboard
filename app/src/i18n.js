// App strings. Each language is a file in src/languages/. Anything missing falls back to English.
(function (root) {
  const LANGUAGES = root.LANGUAGES = {};
  let current = 'es';
  const search = (textKey) => {
    for (const i of [current, 'en', 'es']) if (LANGUAGES[i] && LANGUAGES[i].strings[textKey] !== undefined) return LANGUAGES[i].strings[textKey];
    return textKey;
  };
  function t(textKey, details = {}) {
    return search(textKey).replace(/\{(\w+)\}/g, (whole, k) => (details[k] === undefined ? whole : details[k]));
  }
  // "Short|Long": the short part goes on the key and the long part explains it.
  const brief = (textKey, details) => t(textKey, details).split('|')[0];
  const full = (textKey, details) => t(textKey, details).split('|').pop();
  const symbol = (s) => ((LANGUAGES[current] || {}).symbols || {})[s];
  // Best language for a list of preferences, for example ["pt-BR", "en"].
  function preferred(list) {
    for (const p of list || []) { const base = String(p).toLowerCase().split('-')[0]; if (LANGUAGES[base]) return base; }
    return 'en';
  }
  root.I18n = {
    t, brief, full, symbol, preferred,
    use(i) { current = LANGUAGES[i] ? i : 'en'; return current; },
    get current() { return current; },
    get dir() { return (LANGUAGES[current] || {}).dir || 'ltr'; },
    get list() { return Object.entries(LANGUAGES).map(([id, i]) => [id, i.name]); },
  };
  if (typeof module !== 'undefined') module.exports = root.I18n;
})(typeof window !== 'undefined' ? window : globalThis);
