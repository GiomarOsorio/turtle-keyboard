# Sitio web

[In English](README.md)

Lo que está en https://keyboard.turtlenode.dev: la página que describe el teclado, en la raíz, y Turtle Config en `/program/`.
`npm run web`, en `app/`, construye las dos en `dist/web`. HTML, CSS y JavaScript sin más.

Para verlo: `npm run web`, luego `python3 -m http.server -d dist/web`, y abre http://localhost:8000.

## Archivos

| Archivo | Qué es |
|---|---|
| `build.js` | Junta todo. La página toma las teclas, la luz y las palabras de `app/src`, así siempre muestra las reales |
| `register.js`, `sw.js`, `manifest.webmanifest` | Lo que la app necesita para funcionar sin internet y para instalarse. Solo para `/program/` |
| `site/index.html` | La página, en inglés |
| `site/site.js` | Textos en español, secciones, controles y teclas. `view()` dice desde dónde mira la cámara en cada sección |
| `site/scene.js` | El teclado 3D en vivo. La página le habla con `set`, `look`, `press`, `light` y `write` |
| `site/style.css` | Los colores salen del teclado: musgo, salvia, grafito, y el naranja de la tecla Copiar |
| `site/model.bin` | Las dos ediciones, simplificadas a partir de los archivos reales de impresión, con sombras suaves ya calculadas. También trae un interruptor, una tecla y la placa RP2040, por piezas. Si cambian las piezas 3D, hay que hacerlo de nuevo |
| `site/poster.jpg` | Imagen para redes sociales, y para navegadores sin WebGL 2 |
| `site/lib/three.js` | [three](https://threejs.org) 0.170, MIT, reducida a lo que usa la página |
| `site/sw.js` | Quita la copia de la app que dejaron las visitas viejas en la raíz |

## Para publicarlo

1. Sirve cualquier servidor con https. Sin https la app no puede hablar con el teclado.
2. Sirve `model.bin` con gzip o brotli: 2,5 MB quedan en 1,7 MB.
3. Los enlaces van al repositorio de GitHub. Mientras sea privado, nadie más puede abrirlos.

## Reglas

- Inglés por defecto, diga lo que diga el navegador. Español con el botón ES, que se recuerda, o con `?lang=es`.
- Cada texto existe en los dos idiomas: inglés en `index.html` o `words.en`, español en `words.es`. Las pruebas lo revisan.
- No prometer beneficios de salud. Mantener "nadie ha escrito en él todavía" hasta que deje de ser cierto, y mover los pasos de `.road`
  a medida que se cumplan.
- El modelo muestra piezas genéricas, sin marcas: teclas bajas como ejemplo, el dibujo de un interruptor tipo MX con las medidas usuales,
  y una placa RP2040 medida sobre una foto.
- El encabezado es un poco translúcido a propósito: con uno opaco, Chrome puede cortar la parte de abajo del dibujo.
