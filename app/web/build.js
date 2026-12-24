// Builds the web version in dist/web: the description of the keyboard, and in program/ the same src/ as the desktop app,
// plus what only a browser needs.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const I18n = require('../src/i18n.js');
const DATA = require('../src/data.js');
const { legend } = require('../src/keyboard.js');

const APP = path.join(__dirname, '..');
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');

function program(out) {
  const from = (...p) => path.join(APP, ...p), to = (...p) => path.join(out, ...p);
  fs.cpSync(from('src'), out, { recursive: true });
  for (const [file, name] of [['build/icon.png', 'icon.png'], ['59-turtle.rules', '59-turtle.rules'], ['web/register.js', 'register.js'], ['web/manifest.webmanifest', 'manifest.webmanifest']]) fs.copyFileSync(from(file), to(name));
  const page = read(out, 'index.html')
    .replace('</head>', '<meta name="description" content="Change the keys, macros, lighting and colors of the Turtle Keyboard">\n<link rel="icon" href="icon.png">\n<link rel="manifest" href="manifest.webmanifest">\n</head>')
    .replace('</body>', '<script defer src="register.js"></script>\n</body>');
  fs.writeFileSync(to('index.html'), page);
  // The version changes whenever any file does.
  const files = fs.readdirSync(out, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.relative(out, path.join(f.parentPath, f.name)).split(path.sep).join('/')).sort();
  const hash = createHash('sha256');
  for (const f of files) hash.update(f + '\0').update(fs.readFileSync(to(f)));
  const list = ['./', ...files.filter((f) => f !== 'index.html')];
  fs.writeFileSync(to('sw.js'), read(APP, 'web/sw.js').replace('{version}', hash.digest('hex').slice(0, 16)).replace('[/* files */]', JSON.stringify(list)));
}

// The drawing of the keyboard, with the Dvorak layer.
function drawing(label) {
  const escape = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`), rect = (cls, k, grow, y) => `<rect class="${cls}" x="${-(k.w + grow) / 2}" y="${y - (k.h + grow) / 2}" width="${k.w + grow}" height="${k.h + grow}" rx="3.5"/>`;
  const key = (k) => {
    const { text } = legend(DATA.factory[0][k.f * 7 + k.c], 0), cut = text.lastIndexOf(' '), lines = text.length > 5 && cut > 0 ? [text.slice(0, cut), text.slice(cut + 1)] : [text];
    const longest = Math.max(...lines.map((l) => l.length)), size = longest === 1 ? 8 : Math.min(6, (k.w - 2) / (longest * 0.58));
    return `<g transform="translate(${k.x} ${k.y}) rotate(${k.a})">${rect('socket', k, 2.8, 0)}${rect('side', k, 0, 0)}${rect('key', k, -1.6, -0.9)}${lines.map((l, i) => `<text y="${(size * 0.35 - 0.9 + (i - (lines.length - 1) / 2) * size * 1.1).toFixed(2)}" font-size="${size.toFixed(2)}">${escape(l)}</text>`).join('')}</g>`;
  };
  return `<svg class="keyboard" viewBox="-2 -2 ${DATA.width + 4} ${DATA.height + 4}" role="img" aria-label="${label}">${DATA.outlines.map((d) => `<path class="shell" d="${d}"/>`).join('')}${DATA.grooves.map((d) => `<path class="groove" d="${d}"/>`).join('')}${DATA.keys.map(key).join('')}</svg>`;
}
function description(out) {
  fs.cpSync(path.join(__dirname, 'site'), out, { recursive: true });
  const before = I18n.current;
  for (const [language, file, label] of [['en', 'index.html', 'The two halves of the keyboard, from above'], ['es', 'es/index.html', 'Las dos mitades del teclado, desde arriba']]) {
    if (!global.LANGUAGES[language]) new Function('LANGUAGES', read(APP, 'src/languages', language + '.js'))(global.LANGUAGES);
    I18n.use(language);
    fs.writeFileSync(path.join(out, file), read(out, file).replace('<!-- logo -->', `<svg viewBox="3 6 27 19" aria-hidden="true"><path d="${DATA.logo}"/></svg>`).replace('<!-- keyboard -->', drawing(label)));
  }
  I18n.use(before);
}

function build(out = path.join(APP, 'dist/web')) {
  fs.rmSync(out, { recursive: true, force: true });
  description(out);
  program(path.join(out, 'program'));
  return out;
}
if (require.main === module) console.log(build());
module.exports = build;
