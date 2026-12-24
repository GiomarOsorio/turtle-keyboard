| Computer | File |
|---|---|
| Mac with Apple chip (M1 or later) | `mac-arm64.dmg` |
| Mac with Intel chip | `mac-x64.dmg` |
| Windows 10 or 11, 64-bit | `win-x64.exe` |
| Linux | `linux-x86_64.AppImage`, and `59-turtle.rules` to use the real keyboard |
| Your own web server | `web.zip`: the page of the keyboard, and in `program/` the same app for Chrome, Edge and Opera. It needs https |

**New: the app installs the firmware** on each half, in Settings > Firmware. It checks the chip and the memory first, and keeps your keys, macros and lighting. The files are also here, to load them by hand: `turtle-left.uf2` and `turtle-right.uf2`. On Linux, copy `59-turtle.rules` again.

How to install: [English](https://github.com/GiomarOsorio/turtle-keyboard/blob/main/app/README.md#install) · [Español](https://github.com/GiomarOsorio/turtle-keyboard/blob/main/app/README.es.md#instalar)

You can try it without a keyboard, in demo mode. Not tested yet on a real keyboard: the firmware is installed and started on an emulated board.
