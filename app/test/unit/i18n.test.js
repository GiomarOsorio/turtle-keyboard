const test = require('node:test');
const assert = require('node:assert/strict');
const I18n = require('../../src/i18n.js');

test.beforeEach(() => {
  for (const k of Object.keys(LANGUAGES)) delete LANGUAGES[k];
  LANGUAGES.en = { name: 'English', strings: { a: 'Hello {who}', b: 'Copy|Copy the text', only: 'english' }, symbols: { '@': 'At' } };
  LANGUAGES.xx = { name: 'Test', dir: 'rtl', strings: { a: 'Hola {who}' } };
});
test('translates, fills in values and falls back to English', () => {
  assert.equal(I18n.use('xx'), 'xx'); assert.equal(I18n.current, 'xx'); assert.equal(I18n.dir, 'rtl');
  assert.equal(I18n.t('a', { who: 'Ada' }), 'Hola Ada');
  assert.equal(I18n.t('a'), 'Hola {who}'); // a missing value stays visible
  assert.equal(I18n.t('only'), 'english'); assert.equal(I18n.t('nothing'), 'nothing');
});
test('short and long texts', () => {
  I18n.use('en');
  assert.equal(I18n.brief('b'), 'Copy'); assert.equal(I18n.full('b'), 'Copy the text'); assert.equal(I18n.full('only'), 'english');
});
test('symbols and text direction', () => {
  I18n.use('en'); assert.equal(I18n.symbol('@'), 'At'); assert.equal(I18n.dir, 'ltr');
  I18n.use('xx'); assert.equal(I18n.symbol('@'), undefined);
  delete LANGUAGES.xx; assert.equal(I18n.symbol('@'), undefined); assert.equal(I18n.dir, 'ltr'); // the current language disappeared
});
test('an unknown language becomes English', () => { assert.equal(I18n.use('zz'), 'en'); });
test('lists and picks languages', () => {
  assert.deepEqual(I18n.list, [['en', 'English'], ['xx', 'Test']]);
  assert.equal(I18n.preferred(['zz', 'XX-yy', 'en']), 'xx'); assert.equal(I18n.preferred(['zz']), 'en'); assert.equal(I18n.preferred(), 'en');
});
