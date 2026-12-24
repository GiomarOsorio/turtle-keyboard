# Turtle Keyboard

A split, 76-key, 3D-printed keyboard with sunken keys, built-in palm rests, a folding stand and per-key RGB.
Programmer Dvorak by default, on Mac and Linux. [En español](README.es.md)

![Turtle Config, light and dark](docs/img/app.png)

> **Status: not built yet.** Everything was checked on a computer only: clearances, QMK simulator and the app with a
> simulated keyboard. Have someone experienced review the wiring and the parts before you build it.

| Folder | What is inside |
|---|---|
| [`3d/`](3d) | STL files. Print one of each, and 8 of `bisagra.stl` |
| [`docs/`](docs) | Wiring diagram, shopping list and assembly guide (in Spanish) |
| [`firmware/`](firmware) | QMK firmware for two YD-RP2040 boards ([guide in Spanish](firmware/README.es.md)) |
| [`app/`](app) | Turtle Config: change keys, lighting and colors, in 16 languages |

## Languages

1. **Latin letters** such as ç, ß, ø, ğ, ł or ő: put them on any key with Turtle Config. The keyboard types them on
   Mac and Linux. More than 100 letters and accents.
2. **Any other language**, such as Russian, Arabic, Hindi, Japanese or Korean: press Fn + A for the Universal layer and
   choose that language's layout on the computer. The app shows the legends of 67 layouts.
3. Fn + Space switches the computer to its next language.

Layouts to set on the computer for the Dvorak and QWERTY layers:

- **Mac:** ABC, or ABC – Extended for letters from other languages
- **Linux:** English (intl., with AltGr dead keys)

Windows: use the Universal layer. The keyboard's own letters do not work there yet.

## Less work for the pinky

Shift, Ctrl and Fn are also on the thumbs. Tap one for the next key only, or hold it as usual. Fn + arrows gives Home,
End, Page Up and Page Down. The Num layer types numbers without Shift.

## Mac and Linux

The keyboard detects the computer and changes Copy, Paste, Cut, screenshot and desktop shortcuts. The Copy and Cut keys
glow white on Mac and orange on Linux. Fn + Q switches by hand.

## Safety

- Never plug or unplug the TRRS cable while USB is connected.
- Connect USB to one half only.
- All current goes through a small diode rated around 200 mA. The firmware limits the light. Do not raise the limit
  without measuring.

## Contributing

The translations were written with AI and have not been reviewed by native speakers. Corrections are very welcome: see
[`app/README.md`](app/README.md#add-or-fix-a-language).

## License

- **Everything except the items below:** [MITNC-1.0](LICENSE) (MIT + NO CLAUDE). MIT-style terms for everyone except
  Anthropic. This is source-available, not OSI open source.
- **`firmware/`:** [GPL-2.0-or-later](firmware/LICENSE), because it is built on QMK.
- **Fira Sans:** [SIL Open Font License 1.1](app/src/fuentes/OFL.txt).
- **`3d/`:** original design. The Plum Twist socket shape comes from
  [Cosmos](https://github.com/rianadon/Cosmos-Keyboards) (CC0 1.0).

Key tables come from XKB and Unicode CLDR.
