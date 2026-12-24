# Turtle Config

App de escritorio para el Turtle Keyboard, en Mac y Linux. No necesita internet.

- **Teclas:** qué hace cada tecla sola y con Shift. Se cambia con un clic, en 6 capas.
- **Mis idiomas:** prende solo los idiomas que escribes. Sus letras salen listas para arrastrarlas a cualquier tecla.
- **Luz:** 20 modos con vista previa, brillo, velocidad y color.
- **Colores por tecla:** pintas sobre el dibujo del teclado.
- **Ajustes:** copia de seguridad, orden original, tema claro, oscuro o automático, y 16 idiomas.

## Usarla

```
npm install
npm run demo     # sin teclado
npm start        # con el teclado
npm test
npm run dist  # arma el instalador en dist/
```

GitHub también arma el `.dmg` y el `.AppImage`: Actions > App > el último resultado.

- **Mac:** la app no está firmada por Apple. Ábrela una vez y autorízala en Ajustes del Sistema > Privacidad y seguridad.
- **Linux:** `sudo cp 59-turtle.rules /etc/udev/rules.d/ && sudo udevadm control --reload-rules && sudo udevadm trigger`

## Pruebas

| Comando | Qué revisa |
|---|---|
| `npm test` | El código sin ventana. Falla por debajo del 100 % de líneas, ramas y funciones |
| `npm run test:ui` | La interfaz en Chromium con un teclado simulado. Falla por debajo del 100 % de `app.js`. La primera vez: `npx playwright install chromium` |
| `npm run test:e2e` | La app real: una sesión completa, y que la página no pueda llegar a tu computador ni a internet |

GitHub las corre todas con cada cambio a la app, y la última sobre los instaladores de Mac y Linux. También prueba el firmware en un
simulador, revisa las piezas 3D y los documentos, y busca paquetes vulnerables, contraseñas filtradas y código inseguro.
Nada de esto reemplaza probarlo en un teclado real.

## Agregar o corregir un idioma

Copia `src/languages/en.js`, traduce los valores y suma el archivo a la lista de `src/index.html`.
Deja los `{nombres}` como están. En `"Corto|Largo"`, lo corto va en la tecla. `npm test` revisa que no falte nada.

## Archivos

`main.js` abre la ventana. `src/keyboard.js` habla con el teclado (protocolo de VIA, más el canal 0 para los colores por tecla).
`src/data.js` tiene la posición de las teclas, sus códigos y las distribuciones de computadora, generados desde el modelo 3D, el
firmware y XKB.
