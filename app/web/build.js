// Builds the web version in dist/web: the same src/ as the desktop app, plus what only a browser needs.
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');

const APP = path.join(__dirname, '..');

function build(out = path.join(APP, 'dist/web')) {
  const from = (...p) => path.join(APP, ...p), to = (...p) => path.join(out, ...p);
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(from('src'), out, { recursive: true });
  for (const [file, name] of [['build/icon.png', 'icon.png'], ['59-turtle.rules', '59-turtle.rules'], ['web/register.js', 'register.js'], ['web/manifest.webmanifest', 'manifest.webmanifest']]) fs.copyFileSync(from(file), to(name));
  const page = fs.readFileSync(to('index.html'), 'utf8')
    .replace('</head>', '<meta name="description" content="Change the keys, lighting and colors of the Turtle Keyboard">\n<link rel="icon" href="icon.png">\n<link rel="manifest" href="manifest.webmanifest">\n</head>')
    .replace('</body>', '<script src="register.js"></script>\n</body>');
  fs.writeFileSync(to('index.html'), page);
  // The version changes whenever any file does.
  const files = fs.readdirSync(out, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.relative(out, path.join(f.parentPath, f.name)).split(path.sep).join('/')).sort();
  const hash = createHash('sha256');
  for (const f of files) hash.update(f + '\0').update(fs.readFileSync(to(f)));
  const list = ['./', ...files.filter((f) => f !== 'index.html')];
  fs.writeFileSync(to('sw.js'), fs.readFileSync(from('web/sw.js'), 'utf8').replace('{version}', hash.digest('hex').slice(0, 16)).replace('[/* files */]', JSON.stringify(list)));
  return out;
}
if (require.main === module) console.log(build());
module.exports = build;
