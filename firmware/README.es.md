# Firmware del Turtle Keyboard

[In English](README.md)

Firmware QMK para dos placas YD-RP2040 o YD-RP2040-Lite, con Programmer Dvorak. Este es el código. [Turtle Config](../app)
ya lo trae compilado, y lo instala.

## Compilar

Ya compilado: `turtle-left.uf2` (izquierda) y `turtle-right.uf2` (derecha), en el
[último release](https://github.com/GiomarOsorio/turtle-keyboard/releases/latest).

En tu computadora, con QMK instalado, copia `keyboards/turtle` dentro de `qmk_firmware/keyboards` y corre:

```
make turtle:default SIDE=left
make turtle:default SIDE=right
```

Si cambias algo que va al teclado, sube `TURTLE_FIRMWARE` en `config.h`: así sabe Turtle Config que hay una versión nueva. La compilación no
lleva fecha, porque VIA borraría las teclas y macros guardadas con cada una nueva.

## Cargarlo (una mitad a la vez, con el cable TRRS desconectado)

Lo fácil es [Turtle Config](../app/README.es.md#instalar-el-firmware). A mano:

1. Mantén apretado BOOT en la RP2040, enchufa el USB y suelta.
2. Aparece una unidad llamada RPI-RP2. Copia ahí el `.uf2` de ESA mitad.
3. Repite con la otra mitad y su archivo.
4. Desenchufa el USB, conecta el TRRS y enchufa el USB a una sola mitad.

Carga las placas antes de soldar: así sabes que funcionan.

Los mismos archivos sirven para las dos placas, incluso mezcladas, una de cada una. La YD-RP2040-Lite no trae botón RESET: usa BOOT como
arriba, Fn + Núm o Fn + Deshacer. No hemos comprobado si la Lite entra en la cuna de las piezas 3D ni su tope de corriente: mide
las dos cosas.

## Configurar cada computadora (una vez)

- **Mac:** Ajustes del Sistema > Teclado > Fuentes de entrada > Editar > + > Inglés > ABC, o ABC - Extended si vas a usar letras
  de otros idiomas. Elígela en el menú de teclado de la barra de arriba. Si la Mac pregunta qué tipo de teclado es, elige ANSI.
- **Linux:** agrega "Inglés (intl., con teclas muertas por AltGr)" y elígela. En consola, solo con X11:
  `setxkbmap -layout us -variant altgr-intl`
- **Windows:** Configuración > Hora e idioma > Idioma y región > Inglés (Estados Unidos), con el teclado Estados Unidos.

No pongas Dvorak en la computadora: el teclado ya lo hace.

¿Por qué no "Latinoamericano"? En Mac, la tecla `< >` de esa distribución cambia según el tipo de teclado que la Mac cree tener, y
sale `|` en vez de `<`. Con estas, todos los símbolos de programar salen iguales aunque falle la detección. Solo ñ, ´, ¨, ¿ y ¡
y las letras de otros idiomas dependen de ella.

Prueba en cada computadora, en este orden:

```
$ & [ { } ( = * ) + ] !      con Shift: ~ % 7 5 3 1 9 0 2 4 6 8
; , . / - ' # \ @            con Shift: : < > ? _ " ` | ^
ñ Ñ á ü ¿ ¡
```

- Si en Mac solo fallan ` y ~: oprime Fn + # una vez. Queda guardado.
- Si fallan ñ, tildes, ¿ y ¡: oprime Fn + Q.

## Mac y Linux

| Teclas | Linux | Mac |
|---|---|---|
| Copiar, Pegar, Cortar | Ctrl + C, V, X | Cmd + C, V, X |
| Deshacer | Ctrl + Z | Cmd + Z |
| Fn + ← y Fn + → | Inicio y Fin | Cmd + izquierda y derecha |
| Fn + L, captura | Impr Pant | Ctrl + Cmd + Shift + 4 |
| Fn + W, ventanas | Super + W | Ctrl + arriba |
| Fn + V y Fn + Z, escritorios | Ctrl + Super + flecha | Ctrl + flecha |

Windows usa la columna de Linux, menos en la captura (Win + Shift + S) y las ventanas (Win + Tab).

Copiar y Cortar se ven blancas en Mac y naranjas en Linux y Windows. Fn + Q cambia a mano si la detección se equivoca. En una terminal de
Linux, Shift + Copiar da Ctrl + Shift + C.

Con un switch USB: si lo deja encendido al cambiar de computadora, el teclado se reinicia solo para volver a detectar. Algunos
switches le hablan al teclado ellos mismos y engañan a la detección: en ese caso usa Fn + Q.

## Capas

- **Pulgares:** Shift, Ctrl y Fn también están ahí, para descansar el meñique. Un toque sirve para la próxima tecla; mantenidos,
  funcionan como siempre. Si no escribes nada, el toque se olvida a los 3 segundos.
- **Fn + flechas:** Inicio, Fin, Re Pág y Av Pág.
- **Fn:** F1 a F12, luz a la izquierda (mira Luz), música y volumen a la derecha.
- **Fn + Ctrl:** Bloq Mayús. **Fn + /:** ¿. **Fn + Ñ:** ¡. **Fn + Tab:** Cmd derecho. **Fn + ⇧/Alt:** AltGr.
- **Fn + Núm o Fn + Deshacer:** modo de carga de la mitad que tiene el USB.
- **Fn + J:** QWERTY. **Fn + K:** Maple. **Fn + A:** Universal. **Fn + Esc:** vuelve a Dvorak.
- **Núm:** números a la derecha y ratón a la izquierda.
- **Tus propias capas:** créalas y bórralas en Turtle Config. Puede haber 32 en total, en cualquiera de las dos placas: es lo máximo de
  QMK, y cada una ocupa 188 bytes. Dvorak y Fn se quedan siempre. Lo que no cabe lo rechaza el teclado, lo mande el programa que lo mande.
- **Los dos Shift del meñique a la vez:** Caps Word.
- **Fn + Espacio:** siguiente idioma de la computadora.

## Otros idiomas

1. **Letras latinas** (ç, ß, ø, ğ, ł, ő...): ponlas en cualquier tecla con Turtle Config. En Mac necesitan la distribución ABC -
   Extended. En el keymap se escriben `LETTER(0x00E7)`. No están ș y ț rumanas ni ẞ mayúscula, porque la distribución de Linux no
   las tiene.
2. **Cualquier otro idioma** (ruso, árabe, hindi, japonés, coreano...): prende la capa Universal con Fn + A y pon en la
   computadora la distribución de ese idioma.

Windows: las letras propias y ñ todavía no funcionan. Usa la capa Universal.

## Luz

- Copiar y Cortar siguen blancas o naranjas aunque apagues lo demás con Fn + ;.
- Fn + Y y Fn + I: modo siguiente y anterior. Fn + X y Fn + ': más rápido y más lento.
- Fn + , y Fn + O: brillo. Fn + . y Fn + E: color. Fn + P y Fn + U: saturación.

El teclado suma la luz de cada mitad y la baja si pasa del tope (`TURTLE_MAX_LIGHT` en `config.h`). Por eso los modos con pocas
teclas prendidas se ven más fuertes. No subas ese número sin medir: el diodo aguanta unos 200 mA.

## Cambiar teclas y luz en vivo

Usa [Turtle Config](../app/README.es.md). También sirve VIA:

1. Conecta el teclado por USB y abre https://usevia.app en Chrome o Edge.
2. Settings > prende "Show Design tab". En Design carga `turtle-via.json`.
3. Autoriza el teclado. Las teclas están en Configure > Keymap y la luz en Configure > Lights.

Macros: hazlas en Turtle Config, no en VIA. Usan la misma memoria pero escritas de otra forma, para poder escribir ñ y tildes.

Los cambios quedan guardados en la mitad que tiene el USB: usa siempre la misma.
