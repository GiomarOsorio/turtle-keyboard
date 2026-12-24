# Turtle Config

Desktop app for the Turtle Keyboard on Mac, Windows and Linux. Works offline. [En español](README.es.md)

- **Keys:** see what every key does alone and with Shift, and change it with a click.
- **Layers:** add, rename and delete them. The app shows the space left in the keyboard, live.
- **Macros:** up to 32. Each one types a text, presses keys or shortcuts and waits. They are saved in the keyboard, so they work on any
  computer. Any key stops a macro while it types. Do not save passwords: whoever has the keyboard can read them.
- **My languages:** turn on only the languages you write. Their letters show up ready to drag onto any key.
- **Lighting:** 20 modes with a live preview, brightness, speed and color.
- **Per-key colors:** paint on the drawing of the keyboard.
- **Firmware:** installs it on each half, or updates it, and keeps your keys, macros and lighting. It checks first that the board has an
  RP2040 and enough memory.
- **Settings:** backup, original order, light, dark or automatic theme, and 16 languages.

## Install

**[Download the latest version](https://github.com/GiomarOsorio/turtle-keyboard/releases/latest)**

- **Mac:** `mac-arm64.dmg` for Apple chips (M1 or later), `mac-x64.dmg` for Intel. Drag the app to Applications. It is not signed by
  Apple: open it once, then allow it in System Settings > Privacy & Security.
- **Windows:** `win-x64.exe`. It is not signed, so Windows may show a blue notice: choose More info > Run anyway.
- **Linux:** download the `.AppImage` and `59-turtle.rules`. In the folder of the downloads:

```
chmod +x Turtle-Config-*.AppImage
sudo cp 59-turtle.rules /etc/udev/rules.d/ && sudo udevadm control --reload-rules && sudo udevadm trigger
./Turtle-Config-*.AppImage
```

Without a keyboard, choose the demo.

## Install the firmware

Settings > Firmware > Install firmware, one half at a time. With the keyboard connected, the board goes into loading mode by itself. A new
board needs its BOOT button: hold it while you plug in the USB, with the cable that joins the halves disconnected.

The app does not change anything until it knows that the chip is an RP2040 and that at least 2 MB of memory are there (an empty board is
measured with its first 16 kB). Then it writes, reads everything back and compares. If the cable comes out halfway, the board goes back
to loading mode: install again. That mode is in the chip and cannot be erased.

- **Linux:** copy `59-turtle.rules` again if yours is from before 0.7.0. The old one does not cover the boards.
- **Windows:** it usually does not let apps talk to a board in loading mode. Use Save file, and copy the file to the RPI-RP2 drive.

It works the same in the web version, where you choose the board in a list: RP2 Boot.

## Run from the code

```
npm install
npm run demo     # no keyboard needed
npm start        # with the keyboard
npm run dist     # builds the installer in dist/
npm run web      # builds the web version in dist/web
```

The app carries the firmware in `src/firmware.js`, which is not in the repository. Without it, everything else works. To make it, put
`turtle-left.uf2` and `turtle-right.uf2`, built or from a release, in `dist/firmware` and run `npm run firmware`.

The web version is the same app, with everything it does, in Chrome, Edge or Opera on a computer. Firefox and Safari cannot talk
to keyboards: there it only has the demo. The browser asks you to choose the keyboard the first time. After one visit it also
opens without internet, and it can be installed from the address bar. `dist/web` has the page that describes the keyboard, and the app in `program/`. Put it at the root of any server with https. On Linux the
browser needs `59-turtle.rules` too.

To publish a version: change it in `package.json` and create a release on GitHub with a tag of the same number, such as
`v0.7.0`. The installers and the firmware are added by themselves in about 20 minutes, if the tests pass.

## Tests

| Command | What it checks |
|---|---|
| `npm test` | The code without a window. Fails below 100% of lines, branches and functions |
| `npm run test:ui` | The interface and the web version in Chromium with a simulated keyboard. Fails below 100% of `app.js`. The first time: `npx playwright install chromium` |
| `npm run test:board` | Installs the real firmware on an emulated RP2040 that runs the boot ROM of the real chip, starts it and changes a key. It needs `npm run firmware`, and downloads the ROM the first time |
| `npm run test:e2e` | The real app: a full session, and that a page can not reach your computer or the internet |

GitHub runs them all on every change to the app or the firmware, and the last one on the app packaged for Mac, Windows and Linux. It also tests the firmware in a
simulator, checks the 3D parts and the documents, and looks for vulnerable packages, leaked passwords and unsafe code.
Nothing here replaces trying it on a real keyboard.

## Add or fix a language

Copy `src/languages/en.js`, translate the values and add the file to the list in `src/index.html`.
Keep `{names}` as they are. In `"Short|Long"`, the short part goes on the key. `npm test` checks that nothing is missing.

## Files

`main.js` opens the window. `web/` holds the page of the keyboard and what only the web version needs ([guide](web/README.md)). `src/keyboard.js` talks to the keyboard (VIA protocol, plus channel 0 for layers and per-key colors, described in
`turtle.c`; the bytes of a macro are described in `keymap.c`). `src/board.js` installs
the firmware (PICOBOOT, over WebUSB) and `build/firmware.js` puts it in the app.
`src/data.js` holds the key positions, key codes and computer layouts, generated from the 3D model, the firmware and XKB.
