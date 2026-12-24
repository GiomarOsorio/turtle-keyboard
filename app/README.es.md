# Turtle Config

App de escritorio para el Turtle Keyboard, en Mac, Windows y Linux. No necesita internet.

- **Teclas:** qué hace cada tecla sola y con Shift. Se cambia con un clic.
- **Capas:** añádelas, cámbiales el nombre y bórralas. La app muestra en vivo el espacio que queda en el teclado.
- **Macros:** hasta 32. Cada una escribe un texto, oprime teclas o atajos y espera. Se guardan en el teclado, así que sirven en
  cualquier computadora. Cualquier tecla detiene la macro mientras escribe. No guardes contraseñas: quien tenga el teclado puede leerlas.
- **Mis idiomas:** prende solo los idiomas que escribes. Sus letras salen listas para arrastrarlas a cualquier tecla.
- **Luz:** 20 modos con vista previa, brillo, velocidad y color.
- **Colores por tecla:** pintas sobre el dibujo del teclado.
- **Ajustes:** copia de seguridad, orden original, tema claro, oscuro o automático, y 16 idiomas.

## Instalar

**[Descarga la última versión](https://github.com/GiomarOsorio/turtle-keyboard/releases/latest)**

- **Mac:** `mac-arm64.dmg` para chips de Apple (M1 en adelante), `mac-x64.dmg` para Intel. Arrastra la app a Aplicaciones. No está
  firmada por Apple: ábrela una vez y autorízala en Ajustes del Sistema > Privacidad y seguridad.
- **Windows:** `win-x64.exe`. No está firmada, así que Windows puede mostrar un aviso azul: elige Más información > Ejecutar de
  todas formas.
- **Linux:** descarga el `.AppImage` y `59-turtle.rules`. En la carpeta de las descargas:

```
chmod +x Turtle-Config-*.AppImage
sudo cp 59-turtle.rules /etc/udev/rules.d/ && sudo udevadm control --reload-rules && sudo udevadm trigger
./Turtle-Config-*.AppImage
```

Si no tienes teclado, elige la demostración.

## Correrla desde el código

```
npm install
npm run demo     # sin teclado
npm start        # con el teclado
npm run dist     # arma el instalador en dist/
npm run web      # arma la versión web en dist/web
```

La versión web es la misma app, con todo lo que hace, en Chrome, Edge u Opera en una computadora. Firefox y Safari no pueden hablar
con teclados: ahí solo queda la demostración. El navegador te pide elegir el teclado la primera vez. Después de una visita también
abre sin internet, y se puede instalar desde la barra de direcciones. `dist/web` trae la página que describe el teclado, y la app en `program/`. Ponla en la raíz de cualquier servidor con https. En Linux el
navegador también necesita `59-turtle.rules`.

Para publicar una versión: cámbiala en `package.json` y crea en GitHub un release con una etiqueta del mismo número,
como `v0.6.1`. Los instaladores se agregan solos en unos 10 minutos, si pasan las pruebas.

## Pruebas

| Comando | Qué revisa |
|---|---|
| `npm test` | El código sin ventana. Falla por debajo del 100 % de líneas, ramas y funciones |
| `npm run test:ui` | La interfaz y la versión web en Chromium con un teclado simulado. Falla por debajo del 100 % de `app.js`. La primera vez: `npx playwright install chromium` |
| `npm run test:e2e` | La app real: una sesión completa, y que la página no pueda llegar a tu computador ni a internet |

GitHub las corre todas con cada cambio a la app, y la última sobre la app empaquetada para Mac, Windows y Linux. También prueba el firmware en un
simulador, revisa las piezas 3D y los documentos, y busca paquetes vulnerables, contraseñas filtradas y código inseguro.
Nada de esto reemplaza probarlo en un teclado real.

## Agregar o corregir un idioma

Copia `src/languages/en.js`, traduce los valores y suma el archivo a la lista de `src/index.html`.
Deja los `{nombres}` como están. En `"Corto|Largo"`, lo corto va en la tecla. `npm test` revisa que no falte nada.

## Archivos

`main.js` abre la ventana. `web/` tiene la página del teclado y lo que solo necesita la versión web ([guía](web/README.es.md)). `src/keyboard.js` habla con el teclado (protocolo de VIA, más el canal 0 para las capas y los colores por tecla,
descrito en `turtle.c`; los bytes de una macro se describen en `keymap.c`).
`src/data.js` tiene la posición de las teclas, sus códigos y las distribuciones de computadora, generados desde el modelo 3D, el
firmware y XKB.
