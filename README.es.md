# Turtle Keyboard

Teclado partido de 76 teclas, impreso en 3D, con forma de caparazón de tortuga. Se diseñó a partir de estudios sobre la
postura de muñeca, antebrazo y codo, pensando en el túnel carpiano y el túnel cubital. Tiene teclas hundidas,
apoyapalmas planos, soporte plegable y luz RGB por tecla.
Viene con Programmer Dvorak, para Mac y Linux. [In English](README.md)

![Turtle Config, claro y oscuro](docs/img/turtle-config-es.png)

> **Estado: todavía no se ha armado.** Todo se comprobó solo en la computadora: espacios libres, simulador de QMK y la
> app con un teclado simulado. Pide a alguien con experiencia que revise la conexión y las piezas antes de armarlo.

| Carpeta | Qué trae |
|---|---|
| [`3d/`](3d) | Archivos STL en dos ediciones: cama de 256 mm, o de 180 mm como la A1 mini. [Cuál imprimir](3d/README.es.md) |
| [`docs/`](docs) | [Ergonomía y evidencia](docs/ergonomics.es.md). [Diagrama de conexión](docs/wiring-diagram.es.pdf), [lista de compras](docs/shopping-list.es.xlsx) y [guía de armado](docs/assembly.es.md) |
| [`firmware/`](firmware) | Firmware QMK para dos YD-RP2040 ([guía](firmware/README.es.md)) |
| [`app/`](app) | Turtle Config: cambia teclas, macros, luz y colores, en 16 idiomas. [En el navegador](https://keyboard.turtlenode.dev/program/), o **[descárgala para Mac, Windows o Linux](https://github.com/GiomarOsorio/turtle-keyboard/releases/latest)** |

## Ergonomía

![Las dos mitades y el soporte plegable](docs/img/overview.png)

| Característica | Valor | Por qué |
|---|---|---|
| Mitades | Separadas, giradas de 10 a 12,5° cada una | Muñecas más rectas de lado a lado |
| Inclinación lateral | 8, 14 o 20° | 14° dio la postura más neutra entre seis teclados estudiados |
| Pendiente de la fila central | 0° | La muñeca se dobla menos hacia atrás |
| Apoyapalmas | 2° | Sigue a las teclas, así no dobla la muñeca |
| Modificadores | También en los pulgares, con un toque | Menos trabajo para el meñique (razonamiento, sin probar) |

**[Lee la evidencia, cómo ajustarlo y las 19 referencias](docs/ergonomics.es.md).**

No es un dispositivo médico. Nadie lo ha probado con personas, y las revisiones no han demostrado que los teclados
ergonómicos traten el túnel carpiano. Para el túnel cubital importa más la posición del codo que el teclado. Consulta a un
profesional si tienes adormecimiento, hormigueo o debilidad.

## Idiomas

1. **Letras latinas** como ñ, ç, ß, ø, ğ, ł u ő: en Turtle Config, prende los idiomas que escribes y arrastra sus letras a
   cualquier tecla. Ahí también están `<`, `>` y los demás símbolos que cambian de lugar según la distribución. El teclado las
   escribe en Mac y Linux.
2. **Cualquier otro idioma**, como ruso, árabe, hindi, japonés o coreano: oprime Fn + A para la capa Universal y elige la
   distribución de ese idioma en la computadora. La app muestra las letras de 67 distribuciones.
3. Fn + Espacio cambia al siguiente idioma de la computadora.

Distribución que debe tener la computadora para las capas Dvorak y QWERTY:

- **Mac:** ABC, o ABC – Extended para letras de otros idiomas
- **Linux:** Inglés (intl., con teclas muertas por AltGr)
- **Windows:** Inglés (Estados Unidos). Las letras propias del teclado, la ñ y las tildes todavía no funcionan ahí: para eso
  usa la capa Universal.

## Menos trabajo para el meñique

Shift, Ctrl y Fn también están en los pulgares. Un toque sirve solo para la próxima tecla; mantenidos, funcionan como
siempre. Fn + flechas da Inicio, Fin, Re Pág y Av Pág. La capa Núm escribe números sin Shift.

## Mac y Linux

El teclado detecta la computadora y cambia los atajos de Copiar, Pegar, Cortar, captura y escritorios. Las teclas Copiar y Cortar
se ven blancas en Mac y naranjas en Linux y Windows. Fn + Q cambia a mano.

## Seguridad

- Nunca pongas ni saques el cable TRRS con el USB conectado.
- Conecta el USB a una sola mitad.
- Toda la corriente pasa por un diodo pequeño, de unos 200 mA. El firmware limita la luz. No subas el tope sin medir.

## Colaborar

Las traducciones se escribieron con IA y no las ha revisado un hablante nativo. Las correcciones son bienvenidas: mira
[`app/README.es.md`](app/README.es.md#agregar-o-corregir-un-idioma).

## Licencia

- **Todo, menos lo de abajo:** [MITNC-1.0](LICENSE) (MIT + NO CLAUDE). Permisos tipo MIT para todos menos Anthropic. El
  código se puede ver y usar, pero no es "open source" según la OSI.
- **`firmware/`:** [GPL-2.0-or-later](firmware/LICENSE), porque se basa en QMK.
- **three.js:** [MIT](app/web/site/lib/three-LICENSE.txt), en la página web.
- **Placa Plum Twist** dibujada en la página web: [rianadon](https://github.com/rianadon/Cosmos-Keyboard-PCBs/tree/main/plum-twist), [CERN-OHL-P-2.0](app/web/site/lib/PLUM-TWIST-LICENSE.txt).
- **Fira Sans:** [SIL Open Font License 1.1](app/src/fonts/OFL.txt).
- **`3d/`:** diseño propio. La forma del encaje Plum Twist viene de
  [Cosmos](https://github.com/rianadon/Cosmos-Keyboards) (CC0 1.0).

Las tablas de teclas salen de XKB y Unicode CLDR.
