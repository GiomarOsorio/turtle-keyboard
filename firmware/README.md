# Turtle Keyboard firmware

[En español](README.es.md)

QMK firmware for two YD-RP2040 or YD-RP2040-Lite boards, with Programmer Dvorak. This is the source. [Turtle Config](../app) already carries it built,
and installs it.

## Build

Built: `turtle-left.uf2` and `turtle-right.uf2`, in the [latest release](https://github.com/GiomarOsorio/turtle-keyboard/releases/latest).

On your computer, with QMK installed, copy `keyboards/turtle` into `qmk_firmware/keyboards` and run:

```
make turtle:default SIDE=left
make turtle:default SIDE=right
```

If you change what goes to the keyboard, raise `TURTLE_FIRMWARE` in `config.h`: that is how Turtle Config knows that there is a new version. The
build carries no date, because VIA would erase the saved keys and macros with every new one.

## Load (one half at a time, with the TRRS cable disconnected)

The easy way is [Turtle Config](../app/README.md#install-the-firmware). By hand:

1. Hold BOOT on the RP2040, plug in the USB and release.
2. A drive called RPI-RP2 shows up. Copy the `.uf2` of THAT half to it.
3. Repeat with the other half and its file.
4. Unplug the USB, connect the TRRS and plug the USB into one half only.

Load the boards before you solder them: that way you know they work.

The same files work on both boards, even mixed, one of each. On the YD-RP2040-Lite there is no RESET button: use BOOT as above, Fn + Num
or Fn + Undo. We have not checked if the Lite fits the cradle of the 3D parts, nor its current limit: measure both.

## Set up each computer (once)

- **Mac:** System Settings > Keyboard > Input Sources > Edit > + > English > ABC, or ABC - Extended if you will use letters of
  other languages. Pick it in the keyboard menu of the top bar. If the Mac asks what type of keyboard it is, choose ANSI.
- **Linux:** add "English (intl., with AltGr dead keys)" and pick it. In a console, X11 only:
  `setxkbmap -layout us -variant altgr-intl`
- **Windows:** Settings > Time & language > Language & region > English (United States), with the US keyboard.

Do not set Dvorak on the computer: the keyboard already does it.

With these layouts every programming symbol is the same even if the detection fails. Only ñ, ´, ¨, ¿ and ¡ and the letters of
other languages depend on it.

Try this on each computer, in this order:

```
$ & [ { } ( = * ) + ] !      with Shift: ~ % 7 5 3 1 9 0 2 4 6 8
; , . / - ' # \ @            with Shift: : < > ? _ " ` | ^
ñ Ñ á ü ¿ ¡
```

- If only ` and ~ fail on Mac: press Fn + # once. It is saved.
- If ñ, accents, ¿ and ¡ fail: press Fn + Q.

## Mac and Linux

| Keys | Linux | Mac |
|---|---|---|
| Copy, Paste, Cut | Ctrl + C, V, X | Cmd + C, V, X |
| Undo | Ctrl + Z | Cmd + Z |
| Fn + ← and Fn + → | Home and End | Cmd + left and right |
| Fn + L, screenshot | Print Screen | Ctrl + Cmd + Shift + 4 |
| Fn + W, windows | Super + W | Ctrl + up |
| Fn + V and Fn + Z, desktops | Ctrl + Super + arrow | Ctrl + arrow |

Windows uses the Linux column, except for the screenshot (Win + Shift + S) and the windows (Win + Tab).

Copy and Cut glow white on Mac and orange on Linux and Windows. Fn + Q switches by hand if the detection is wrong. In a Linux terminal,
Shift + Copy gives Ctrl + Shift + C.

With a USB switch: if it stays powered when you change computers, the keyboard restarts by itself to detect again. Some switches talk
to the keyboard themselves and fool the detection: in that case use Fn + Q.

## Layers

- **Thumbs:** Shift, Ctrl and Fn are also there, to rest the little finger. A tap works for the next key; held, they work as usual.
  If you type nothing, the tap is forgotten after 3 seconds.
- **Fn + arrows:** Home, End, Page Up and Page Down.
- **Fn:** F1 to F12, light on the left (see Light), music and volume on the right.
- **Fn + Ctrl:** Caps Lock. **Fn + /:** ¿. **Fn + Ñ:** ¡. **Fn + Tab:** right Cmd. **Fn + ⇧/Alt:** AltGr.
- **Fn + Num or Fn + Undo:** loading mode of the half that has the USB.
- **Fn + J:** QWERTY. **Fn + K:** Maple. **Fn + A:** Universal. **Fn + Esc:** back to Dvorak.
- **Num:** numbers on the right and mouse on the left.
- **Your own layers:** create and delete them in Turtle Config. There can be 32 in all, on any of the two boards: that is the most QMK
  has, and each one takes 188 bytes. Dvorak and Fn always stay. What does not fit is refused by the keyboard, whatever program sends it.
- **Both little-finger Shifts at once:** Caps Word.
- **Fn + Space:** next language on the computer.

## Other languages

1. **Latin letters** (ç, ß, ø, ğ, ł, ő...): put them on any key with Turtle Config. On Mac they need the ABC - Extended layout. In
   the keymap they are written `LETTER(0x00E7)`. Romanian ș and ț and capital ẞ are missing, because the Linux layout does not have
   them.
2. **Any other language** (Russian, Arabic, Hindi, Japanese, Korean...): turn on the Universal layer with Fn + A and set that
   language's layout on the computer.

Windows: the keyboard's own letters and ñ do not work there yet. Use the Universal layer.

## Light

- Copy and Cut stay white or orange even if you turn off the rest with Fn + ;.
- Fn + Y and Fn + I: next and previous mode. Fn + X and Fn + ': faster and slower.
- Fn + , and Fn + O: brightness. Fn + . and Fn + E: color. Fn + P and Fn + U: saturation.

The keyboard adds up the light of each half and dims it if it goes over the limit (`TURTLE_MAX_LIGHT` in `config.h`). That is why modes
with few lit keys look brighter. Do not raise that number without measuring: the diode is rated around 200 mA.

## Change keys and light live

Use [Turtle Config](../app). VIA also works:

1. Connect the keyboard over USB and open https://usevia.app in Chrome or Edge.
2. Settings > turn on "Show Design tab". In Design, load `turtle-via.json`.
3. Authorize the keyboard. Keys are in Configure > Keymap and light in Configure > Lights.

Macros: make them in Turtle Config, not in VIA. They use the same memory but are written in another way, so that they can type ñ and accents.

Changes are saved in the half that has the USB: always use the same one.
