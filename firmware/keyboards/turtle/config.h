#pragma once

// Version of this firmware, from 1 to 255. Raise it with every change that goes to the keyboard: that is how
// Turtle Config knows that there is a new one.
#define TURTLE_FIRMWARE 1

// Double tap on the RESET button of the YD-RP2040: enters loading mode.
#define RP2040_BOOTLOADER_DOUBLE_TAP_RESET
#define RP2040_BOOTLOADER_DOUBLE_TAP_RESET_TIMEOUT 500U

// With a USB switch: if the switch keeps the keyboard powered, restart the connected
// half when the computer changes, so that the system is detected again.
#define OS_DETECTION_KEYBOARD_RESET

// Taps on the thumb Shift, Ctrl and Fn are forgotten after 3 seconds.
#define ONESHOT_TIMEOUT 3000

// LEDs per half.
#define WS2812_LED_COUNT 38

// Light limit of each half: sum of red + green + blue of its 38 LEDs.
// All the current goes through a diode rated around 200 mA. At about 16 mA per channel
// at 255, 400 is about 25 mA per half. Do not raise it without measuring.
#define TURTLE_MAX_LIGHT 400

// Saved by turtle.c: one color per key (76 x 3), which layers exist (4) and the names of the ones you make (26 x 20).
#define EECONFIG_KB_DATA_SIZE 752

// 32 layers is the most QMK can have.
#define DYNAMIC_KEYMAP_LAYER_COUNT 32

// Macros share what is left of the memory, about 2 kB.
#define DYNAMIC_KEYMAP_MACRO_COUNT 32

// Memory for everything that is saved: 8 kB, with 32 kB of flash so that it wears out slowly. They go at the end of the
// first 2 MB, which every board has: YD-RP2040-Lite (2 MB) and YD-RP2040 (4, 8 or 16 MB). The same file works on all.
#define WEAR_LEVELING_LOGICAL_SIZE 8192
#define WEAR_LEVELING_BACKING_SIZE 32768
#define WEAR_LEVELING_RP2040_FLASH_SIZE (2 * 1024 * 1024)
#define SPLIT_TRANSACTION_IDS_KB TURTLE_SYNC_COLORS
