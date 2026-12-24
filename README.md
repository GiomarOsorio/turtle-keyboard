# Turtle Keyboard

A split, 76-key, 3D-printed keyboard shaped like a turtle shell. It is designed around research on wrist, forearm and elbow
posture, with carpal tunnel and cubital tunnel syndrome in mind. It has sunken keys, flat palm rests, a folding stand and
per-key RGB.
Programmer Dvorak by default, on Mac and Linux. [En español](README.es.md)

![Turtle Config, light and dark](docs/img/turtle-config-en.png)

> **Status: not built yet.** Everything was checked on a computer only: clearances, QMK simulator and the app with a
> simulated keyboard. Have someone experienced review the wiring and the parts before you build it.

| Folder | What is inside |
|---|---|
| [`3d/`](3d) | STL files in two editions: 256 mm bed, or 180 mm bed such as the A1 mini. [Which one to print](3d/README.md) |
| [`docs/`](docs) | [Ergonomics and evidence](docs/ergonomics.md), [assembly guide](docs/assembly.md), [wiring diagram](docs/wiring-diagram.pdf) and [shopping list](docs/shopping-list.xlsx) |
| [`firmware/`](firmware) | QMK firmware for two YD-RP2040 boards ([guide](firmware/README.md)) |
| [`app/`](app) | Turtle Config: change keys, macros, lighting and colors, in 16 languages. [In the browser](https://keyboard.turtlenode.dev/program/), or **[download it for Mac, Windows or Linux](https://github.com/GiomarOsorio/turtle-keyboard/releases/latest)** |

## Ergonomics

![The two halves and the folding stand](docs/img/overview.png)

| Feature | Value | Why |
|---|---|---|
| Halves | Separate, turned 10 to 12.5° each | Straighter wrists from side to side |
| Sideways tilt | 8, 14 or 20° | 14° gave the most neutral posture among six keyboards studied |
| Slope of the home row | 0° | Less backward wrist bend |
| Palm rest | 2° | Follows the keys, so it does not bend the wrist |
| Modifiers | Also on the thumbs, one tap | Less work for the little finger (reasoning, not tested) |

**[Read the evidence, the setup guide and the 19 references](docs/ergonomics.md).**

This is not a medical device. Nobody has tested it on people, and reviews have not shown that ergonomic keyboards treat
carpal tunnel syndrome. For the cubital tunnel, elbow position matters more than the keyboard. See a clinician if you have
numbness, tingling or weakness.

## Languages

1. **Latin letters** such as ñ, ç, ß, ø, ğ, ł or ő: in Turtle Config, turn on the languages you write and drag their
   letters onto any key. `<`, `>` and the other symbols that layouts move around are there too. The keyboard types them on
   Mac and Linux.
2. **Any other language**, such as Russian, Arabic, Hindi, Japanese or Korean: press Fn + A for the Universal layer and
   choose that language's layout on the computer. The app shows the legends of 67 layouts.
3. Fn + Space switches the computer to its next language.

Layouts to set on the computer for the Dvorak and QWERTY layers:

- **Mac:** ABC, or ABC – Extended for letters from other languages
- **Linux:** English (intl., with AltGr dead keys)
- **Windows:** English (US). The keyboard's own letters, ñ and accents do not work there yet: for those, use the Universal
  layer.

## Less work for the pinky

Shift, Ctrl and Fn are also on the thumbs. Tap one for the next key only, or hold it as usual. Fn + arrows gives Home,
End, Page Up and Page Down. The Num layer types numbers without Shift.

## Mac and Linux

The keyboard detects the computer and changes Copy, Paste, Cut, screenshot and desktop shortcuts. The Copy and Cut keys
glow white on Mac and orange on Linux and Windows. Fn + Q switches by hand.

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
- **three.js:** [MIT](app/web/site/lib/three-LICENSE.txt), in the web page.
- **Plum Twist board** drawn in the web page: [rianadon](https://github.com/rianadon/Cosmos-Keyboard-PCBs/tree/main/plum-twist), [CERN-OHL-P-2.0](app/web/site/lib/PLUM-TWIST-LICENSE.txt).
- **Fira Sans:** [SIL Open Font License 1.1](app/src/fonts/OFL.txt).
- **`3d/`:** original design. The Plum Twist socket shape comes from
  [Cosmos](https://github.com/rianadon/Cosmos-Keyboards) (CC0 1.0).

Key tables come from XKB and Unicode CLDR.
