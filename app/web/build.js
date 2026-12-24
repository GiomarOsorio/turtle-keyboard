// Builds the web version in dist/web: the description of the keyboard, and in program/ the same src/ as the desktop app,
// plus what only a browser needs.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const APP = path.join(__dirname, '..');
const read = (...p) => fs.readFileSync(path.join(...p), 'utf8');

function program(out, firmware) {
  const from = (...p) => path.join(APP, ...p), to = (...p) => path.join(out, ...p);
  fs.cpSync(from('src'), out, { recursive: true });
  if (firmware) fs.writeFileSync(to('firmware.js'), firmware);
  for (const [file, name] of [['build/icon.png', 'icon.png'], ['59-turtle.rules', '59-turtle.rules'], ['web/register.js', 'register.js'], ['web/manifest.webmanifest', 'manifest.webmanifest']]) fs.copyFileSync(from(file), to(name));
  const page = read(out, 'index.html')
    .replace('<a id="home">', '<a id="home" href="../">')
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

// The page takes the keys, the light and the words from the app, so that it always shows the real ones.
function description(out) {
  fs.cpSync(path.join(__dirname, 'site'), out, { recursive: true });
  for (const file of ['data.js', 'effects.js', 'i18n.js', 'keyboard.js', 'languages/en.js', 'languages/es.js']) fs.copyFileSync(path.join(APP, 'src', file), path.join(out, 'lib', path.basename(file)));
}

// firmware: the tests bring their own. Without it, the one of build/firmware.js goes in, if there is one.
function build(out = path.join(APP, 'dist/web'), firmware = null) {
  fs.rmSync(out, { recursive: true, force: true });
  description(out);
  program(path.join(out, 'program'), firmware);
  return out;
}
if (require.main === module) console.log(build());
module.exports = build;
