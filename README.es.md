# Turtle Keyboard

Teclado partido de 76 teclas, impreso en 3D, con teclas hundidas, apoyapalmas, soporte plegable y luz RGB por tecla.
Viene con Programmer Dvorak, para Mac y Linux. [In English](README.md)

![Turtle Config, claro y oscuro](docs/img/app.png)

> **Estado: todavía no se ha armado.** Todo se comprobó solo en la computadora: espacios libres, simulador de QMK y la
> app con un teclado simulado. Pide a alguien con experiencia que revise la conexión y las piezas antes de armarlo.

| Carpeta | Qué trae |
|---|---|
| [`3d/`](3d) | Archivos STL. Imprime uno de cada uno, y 8 de `bisagra.stl` |
| [`docs/`](docs) | Diagrama de conexión, lista de compras y [guía de armado](docs/armado.es.md) |
| [`firmware/`](firmware) | Firmware QMK para dos YD-RP2040 ([guía](firmware/README.es.md)) |
| [`app/`](app) | Turtle Config: cambia teclas, luz y colores, en 16 idiomas |

## Idiomas

1. **Letras latinas** como ç, ß, ø, ğ, ł u ő: ponlas en cualquier tecla con Turtle Config. El teclado las escribe en Mac y
   Linux. Son más de 100 letras y acentos.
2. **Cualquier otro idioma**, como ruso, árabe, hindi, japonés o coreano: oprime Fn + A para la capa Universal y elige la
   distribución de ese idioma en la computadora. La app muestra las letras de 67 distribuciones.
3. Fn + Espacio cambia al siguiente idioma de la computadora.

Distribución que debe tener la computadora para las capas Dvorak y QWERTY:

- **Mac:** ABC, o ABC – Extended para letras de otros idiomas
- **Linux:** Inglés (intl., con teclas muertas por AltGr)

Windows: usa la capa Universal. Las letras propias del teclado todavía no funcionan ahí.

## Menos trabajo para el meñique

Shift, Ctrl y Fn también están en los pulgares. Un toque sirve solo para la próxima tecla; mantenidos, funcionan como
siempre. Fn + flechas da Inicio, Fin, Re Pág y Av Pág. La capa Núm escribe números sin Shift.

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
- **Fira Sans:** [SIL Open Font License 1.1](app/src/fuentes/OFL.txt).
- **`3d/`:** diseño propio. La forma del encaje Plum Twist viene de
  [Cosmos](https://github.com/rianadon/Cosmos-Keyboards) (CC0 1.0).

Las tablas de teclas salen de XKB y Unicode CLDR.
