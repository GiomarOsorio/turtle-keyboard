# FIRMWARE DEL TURTLE KEYBOARD (QMK, Programmer Dvorak)
Este es el código. Falta compilarlo para obtener los dos archivos .uf2.

## COMPILAR

En GitHub: pestaña "Actions" > Firmware > el último resultado en verde > "turtle-firmware".
Trae turtle-izquierda.uf2 y turtle-derecha.uf2.

En tu computadora, con QMK instalado: copia keyboards/turtle dentro de qmk_firmware/keyboards y corre:

    make turtle:default LADO=izquierda
    make turtle:default LADO=derecha

## CARGARLO (una mitad a la vez, con el cable TRRS desconectado)

1. Mantén apretado BOOT en la RP2040, enchufa el USB y suelta.
2. Aparece una unidad llamada RPI-RP2. Copia ahí el .uf2 de ESA mitad.
3. Repite con la otra mitad y su archivo.
4. Desenchufa el USB, conecta el TRRS y enchufa el USB a una sola mitad.
Carga las placas antes de soldar: así sabes que funcionan.

## CONFIGURAR LAS COMPUTADORAS (una vez en cada una)

Mac:   Ajustes del Sistema > Teclado > Fuentes de entrada > Editar > + >

       Inglés > ABC (o ABC - Extended, si vas a poner
       letras de otros idiomas). Elígela en el menú de teclado de la barra de arriba.
       Si la Mac pregunta qué tipo de teclado es, elige ANSI.

Linux: agrega "Inglés (intl., con teclas muertas por AltGr)" y elígela.

       En consola: setxkbmap -layout us -variant altgr-intl  (solo X11)

No pongas Dvorak en la computadora: el teclado ya lo hace.

Por qué no "Latinoamericano": en Mac, la tecla < > de esa distribución cambia
según el tipo de teclado que la Mac cree tener, y sale | en vez de <.
Con estas dos, todos los símbolos de programar salen iguales aunque falle la
detección. Solo ñ, ´, ¨, ¿ y ¡ dependen de ella.

Prueba en cada computadora, en este orden:

      $ & [ { } ( = * ) + ] !      con Shift: ~ % 7 5 3 1 9 0 2 4 6 8
      ; , . / - ' # \ @            con Shift: : < > ? _ " ` | ^
      ñ Ñ á ü ¿ ¡

Si en Mac solo fallan ` y ~: oprime Fn+# una vez. Queda guardado.
Si fallan ñ, tildes, ¿ y ¡: oprime Fn+Q.

## MAC Y LINUX

                    Linux                  Mac
      Copiar/Pegar/Cortar  Ctrl + C/V/X           Cmd + C/V/X
      Deshacer             Ctrl + Z               Cmd + Z
      Fn+← / Fn+→          Home / End             Cmd + izquierda / derecha
      Fn+L captura         Impr Pant              Ctrl + Cmd + Shift + 4
      Fn+W ventanas        Super + W              Ctrl + arriba
      Fn+V / Fn+Z          Ctrl + Super + flecha  Ctrl + flecha

Luz de Copiar y Cortar: blanca en Mac, naranja en Linux.
Fn+Q cambia a mano si se equivoca. En una terminal de Linux, Shift + Copiar da
Ctrl + Shift + C.
Con un switch USB: si lo deja encendido al cambiar, el teclado se reinicia solo
para volver a detectar. Algunos switches le hablan al teclado ellos mismos y
engañan a la detección: en ese caso usa Fn+Q.

## CAPAS

Pulgares: Shift, Ctrl y Fn también están ahí, para descansar el meñique. Un toque sirve para la próxima
tecla; mantenidos, funcionan como siempre. Si no escribes nada, el toque se olvida a los 3 segundos.

Fn + flechas: Inicio, Fin, Re Pág y Av Pág.

Fn: F1-F12; luz a la izquierda (ver LUZ); música y volumen a la derecha.

      Fn+Ctrl: Bloq Mayús. Fn+/: ¿  Fn+Ñ: ¡  Fn+Tab: Cmd derecho. Fn+Shift/Alt: AltGr.
      Fn+Núm o Fn+Deshacer: modo de carga de la mitad que tiene el USB.

Fn+J: QWERTY (con < y > abajo a la izquierda).  Fn+K: Maple.  Fn+A: Universal.  Fn+Esc: vuelve a Dvorak.
Núm: números a la derecha y ratón a la izquierda.
Los dos Shift del meñique a la vez: Caps Word.
Fn+Espacio: siguiente idioma de la computadora.

## OTROS IDIOMAS

1. Letras latinas (ç, ß, ø, ğ, ł, ő...): asígnalas a cualquier tecla con Turtle Config. En Mac

       necesitan la distribución ABC - Extended. En el keymap se escriben LETRA(0x00E7).
       No están ș y ț rumanas ni ẞ mayúscula, porque la distribución de Linux no las tiene.

2. Cualquier otro idioma (ruso, árabe, hindi, japonés, coreano...): prende la capa Universal

       con Fn+A y pon en la computadora la distribución de ese idioma.

Windows: las letras propias y ñ todavía no funcionan. Usa la capa Universal.

LUZ
---
Copiar y Cortar: blancas en Mac, naranjas en Linux, aunque apagues lo demás (Fn+;).
Fn+Y / Fn+I: modo siguiente / anterior.   Fn+X / Fn+': más rápido / más lento.
Fn+, y Fn+O: brillo.  Fn+. y Fn+E: color.  Fn+P y Fn+U: saturación.
20 modos: colores por tecla (se pintan en Turtle Config), color fijo, respiración, 7 olas y giros de arcoíris, gotas, ola de un
color, lluvia de píxeles, mapa de calor, lluvia Matrix, se prende al tocar, onda
al tocar, estrellas y río.
El teclado suma la luz de cada mitad y la baja sola si pasa del tope
(TURTLE_LUZ_MAXIMA en config.h). Por eso los modos con pocas teclas prendidas se
ven más fuertes. No subas ese número sin medir: el diodo aguanta unos 200 mA.

## CAMBIAR TECLAS Y LUZ EN VIVO

Con la app Turtle Config (carpeta app). También sirve VIA:
1. Conecta el teclado por USB y abre https://usevia.app en Chrome o Edge.
2. Settings > prende "Show Design tab". En Design carga turtle-via.json.
3. Autoriza el teclado. Teclas en Configure > Keymap; luz en Configure > Luz.
Los cambios quedan guardados en la mitad que tiene el USB: usa siempre la misma.
La capa 6 debe quedar vacía: ahí el teclado recuerda si la computadora es una Mac.
En Linux puede hacer falta permiso. Copia app/59-turtle.rules en /etc/udev/rules.d:

      KERNEL=="hidraw*", SUBSYSTEM=="hidraw", ATTRS{idVendor}=="feed", ATTRS{idProduct}=="7654", MODE="0660", TAG+="uaccess"

y vuelve a conectar el teclado.
Ni la app ni VIA cambian lo que sale con Shift ni los colores de Mac y Linux.
El color de cada tecla por separado se cambia solo con la app.
