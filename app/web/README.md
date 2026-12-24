# Website

[En español](README.es.md)

What is at https://keyboard.turtlenode.dev: the page that describes the keyboard, in the root, and Turtle Config in `/program/`.
`npm run web`, in `app/`, builds both in `dist/web`. Plain HTML, CSS and JavaScript.

To see it: `npm run web`, then `python3 -m http.server -d dist/web`, and open http://localhost:8000.

## Files

| File | What it is |
|---|---|
| `build.js` | Puts everything together. The page takes the keys, the light and the words from `app/src`, so it always shows the real ones |
| `register.js`, `sw.js`, `manifest.webmanifest` | What the app needs to work offline and to be installed. Only for `/program/` |
| `site/index.html` | The page, in English |
| `site/site.js` | Spanish texts, sections, controls and keys. `view()` says where the camera looks from in each section |
| `site/scene.js` | The live 3D keyboard. The page talks to it with `set`, `look`, `press`, `light` and `write` |
| `site/style.css` | Colors come from the keyboard: moss, sage, graphite, and the orange of the Copy key |
| `site/model.bin` | Both editions, simplified from the real print files, with baked soft shadows. It also holds one switch, one keycap and the RP2040 board, by parts. If the 3D parts change, it has to be made again |
| `site/poster.jpg` | Picture for social networks, and for browsers without WebGL 2 |
| `site/lib/three.js` | [three](https://threejs.org) 0.170, MIT, reduced to what the page uses |
| `site/sw.js` | Removes the copy of the app that old visits left in the root |

## To put it online

1. Any server with https works. Without https the app cannot talk to the keyboard.
2. Serve `model.bin` with gzip or brotli: 2.5 MB become 1.7 MB.
3. The links go to the GitHub repository. While it is private, nobody else can open them.

## Rules

- English by default, whatever the browser says. Spanish with the ES button, which is remembered, or with `?lang=es`.
- Every text exists in both languages: English in `index.html` or `words.en`, Spanish in `words.es`. The tests check it.
- Do not promise health benefits. Keep "nobody has typed on it yet" until it stops being true, and move the steps of `.road` as they are
  done.
- The model shows generic parts, without brands: low keycaps as an example, a drawing of an MX-style switch with the usual measures,
  and an RP2040 board measured on a photo.
- The header is slightly translucent on purpose: with an opaque one, Chrome can cut the bottom of the drawing.
