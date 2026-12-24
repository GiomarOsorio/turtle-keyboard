# Turtle Config

Desktop app for the Turtle Keyboard on Mac, Windows and Linux. Works offline. [En español](README.es.md)

- **Keys:** see what every key does alone and with Shift, and change it with a click.
- **Layers:** add, rename and delete them. The app shows the space left in the keyboard, live.
- **Macros:** up to 32. Each one types a text, presses keys or shortcuts and waits. They are saved in the keyboard, so they work on any
  computer. Any key stops a macro while it types. Do not save passwords: whoever has the keyboard can read them.
- **My languages:** turn on only the languages you write. Their letters show up ready to drag onto any key.
- **Lighting:** 20 modes with a live preview, brightness, speed and color.
- **Per-key colors:** paint on the drawing of the keyboard.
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

## Run from the code

```
npm install
npm run demo     # no keyboard needed
npm start        # with the keyboard
npm run dist     # builds the installer in dist/
npm run web      # builds the web version in dist/web
```

The web version is the same app, with everything it does, in Chrome, Edge or Opera on a computer. Firefox and Safari cannot talk
to keyboards: there it only has the demo. The browser asks you to choose the keyboard the first time. After one visit it also
opens without internet, and it can be installed from the address bar. `dist/web` has the page that describes the keyboard, and the app in `program/`. Put it at the root of any server with https. On Linux the
browser needs `59-turtle.rules` too.

To publish a version: change it in `package.json` and create a release on GitHub with a tag of the same number, such as
`v0.6.3`. The installers are added by themselves in about 10 minutes, if the tests pass.

## Tests

| Command | What it checks |
|---|---|
| `npm test` | The code without a window. Fails below 100% of lines, branches and functions |
| `npm run test:ui` | The interface and the web version in Chromium with a simulated keyboard. Fails below 100% of `app.js`. The first time: `npx playwright install chromium` |
| `npm run test:e2e` | The real app: a full session, and that a page can not reach your computer or the internet |

GitHub runs them all on every change to the app, and the last one on the app packaged for Mac, Windows and Linux. It also tests the firmware in a
simulator, checks the 3D parts and the documents, and looks for vulnerable packages, leaked passwords and unsafe code.
Nothing here replaces trying it on a real keyboard.

## Add or fix a language

Copy `src/languages/en.js`, translate the values and add the file to the list in `src/index.html`.
Keep `{names}` as they are. In `"Short|Long"`, the short part goes on the key. `npm test` checks that nothing is missing.

## Files

`main.js` opens the window. `web/` holds the page of the keyboard and what only the web version needs ([guide](web/README.md)). `src/keyboard.js` talks to the keyboard (VIA protocol, plus channel 0 for layers and per-key colors, described in
`turtle.c`; the bytes of a macro are described in `keymap.c`).
`src/data.js` holds the key positions, key codes and computer layouts, generated from the 3D model, the firmware and XKB.
