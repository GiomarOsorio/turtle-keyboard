#pragma once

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

// One saved color per key (76 LEDs x 3 bytes), copied to the other half.
#define EECONFIG_KB_DATA_SIZE 228
#define SPLIT_TRANSACTION_IDS_KB TURTLE_SYNC_COLORS
