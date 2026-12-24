// SPDX-License-Identifier: GPL-2.0-or-later
// Turtle Keyboard: Programmer Dvorak done in the keyboard.
//
// Layout each computer must have:
//   Mac:   ABC, or ABC - Extended for letters of other languages
//   Linux: English (intl., with AltGr dead keys)  = us / altgr-intl
//
// On both, every programming symbol comes from the same keys and without AltGr or the
// ISO key, so it does not depend on the detected system. The letters of other
// languages (LETTER(x)) are typed differently on each system.
//
// The UNIVERSAL layer is a plain keyboard: there the computer can use any layout
// (Russian, Arabic, French...) and it decides what comes out.
#include QMK_KEYBOARD_H
#include "layers.h"
#include "letters.h"
#include "dynamic_keymap.h"

enum custom_keys {
    MW_COPY = QK_KB_0,    // Copy (same order as in turtle-via.json)
    MW_PASTE,             // Paste
    MW_CUT,               // Cut
    MW_UNDO,              // Undo
    MW_PSCR,              // Screenshot
    MW_WDS,               // Window overview
    MW_LEFT,              // Desktop on the left
    MW_RIGHT,             // Desktop on the right
    MW_HOME,              // Start of line
    MW_END,               // End of line
    N_TILDE,                  // ñ Ñ
    ACUTE,                // ´ and, with Shift, ¨
    INV_QUESTION,            // ¿
    INV_EXCLAM,            // ¡
    SWITCH_OS,            // Switches between Mac and Linux by hand
    LIGHTS,                  // Turns the lights on or off, except the computer color
    MAC_ISO,              // Fixes ` and ~ if the Mac thinks the keyboard is ISO
    NEXT_LANG,               // Next language on the computer
};

// Tap: Shift for the next key. Hold: Alt.
#define ALT_OSS LALT_T(KC_F24)

// Modifiers on the thumbs, to rest the little finger. A tap works for the next key;
// held, they work as usual.
#define SHIFT_1 OSM(MOD_LSFT)
#define CTRL_1  OSM(MOD_LCTL)
#define CTRL_2  OSM(MOD_RCTL)
#define FN_1    OSL(FN)

// A letter from letters.h by its Unicode code, for example LETTER(0x00E7) for ç.
#define LETTER(unicode) (0x8000 | (unicode))

// clang-format off
const uint16_t PROGMEM keymaps[][MATRIX_ROWS][MATRIX_COLS] = {
    [BASE] = LAYOUT(
        KC_DLR,  KC_AMPR, KC_LBRC, KC_LCBR, KC_RCBR, KC_LPRN, TG(NUM),     MW_UNDO, KC_EQL,  KC_ASTR, KC_RPRN, KC_PLUS, KC_RBRC, KC_EXLM,
        KC_ESC,  KC_SCLN, KC_COMM, KC_DOT,  KC_P,    KC_Y,    MW_COPY,     MW_CUT,  KC_F,    KC_G,    KC_C,    KC_R,    KC_L,    KC_SLSH,
        KC_LCTL, KC_A,    KC_O,    KC_E,    KC_U,    KC_I,    MW_PASTE,    ACUTE, KC_D,    KC_H,    KC_T,    KC_N,    KC_S,    KC_MINS,
        KC_LSFT, KC_QUOT, KC_Q,    KC_J,    KC_K,    KC_X,                          KC_B,    KC_M,    KC_W,    KC_V,    KC_Z,    KC_RSFT,
        MO(FN),  KC_HASH, KC_BSLS, KC_LEFT, KC_RGHT,                                         KC_UP,   KC_DOWN, KC_AT,   N_TILDE, MO(FN),
        KC_LGUI, KC_LALT, SHIFT_1, CTRL_1,  KC_DEL,  KC_BSPC,              KC_SPC,  KC_ENT,  FN_1,    CTRL_2,  KC_TAB,  ALT_OSS
    ),
    [QWERTY] = LAYOUT(
        KC_PIPE, KC_1,    KC_2,    KC_3,    KC_4,    KC_5,    _______,     _______, KC_6,    KC_7,    KC_8,    KC_9,    KC_0,    KC_QUOT,
        KC_ESC,  KC_Q,    KC_W,    KC_E,    KC_R,    KC_T,    _______,     _______, KC_Y,    KC_U,    KC_I,    KC_O,    KC_P,    KC_BSPC,
        KC_LCTL, KC_A,    KC_S,    KC_D,    KC_F,    KC_G,    _______,     _______, KC_H,    KC_J,    KC_K,    KC_L,    N_TILDE, ACUTE,
        KC_LSFT, KC_Z,    KC_X,    KC_C,    KC_V,    KC_B,                          KC_N,    KC_M,    KC_COMM, KC_DOT,  KC_MINS, KC_RSFT,
        _______, KC_LT,   KC_GT,   _______, _______,                                         _______, _______, _______, _______, _______,
        _______, _______, _______, _______, _______, _______,              _______, _______, _______, _______, _______, _______
    ),
    [MAPLE] = LAYOUT(
        XXXXXXX, KC_1,    KC_2,    KC_3,    KC_4,    KC_5,    _______,     _______, KC_6,    KC_7,    KC_8,    KC_9,    KC_0,    XXXXXXX,
        KC_ESC,  KC_1,    KC_2,    KC_3,    KC_4,    KC_5,    _______,     _______, KC_I,    KC_E,    KC_UP,   KC_S,    KC_K,    KC_BSPC,
        KC_LSFT, KC_INS,  KC_HOME, KC_PGUP, KC_Z,    KC_X,    _______,     _______, KC_Q,    KC_LEFT, KC_DOWN, KC_RGHT, KC_M,    KC_W,
        KC_LCTL, KC_DEL,  KC_END,  KC_PGDN, KC_C,    KC_V,                          KC_G,    KC_L,    KC_B,    KC_H,    KC_N,    KC_P,
        _______, _______, _______, _______, _______,                                         _______, _______, _______, _______, _______,
        _______, KC_LALT, _______, _______, KC_LCTL, KC_SPC,               KC_ENT,  KC_TAB,  _______, _______, _______, _______
    ),
    // The keys of a plain keyboard, by position. Fn + A turns it on and off.
    [UNIVERSAL] = LAYOUT(
        KC_GRV,  KC_1,    KC_2,    KC_3,    KC_4,    KC_5,    _______,     _______, KC_6,    KC_7,    KC_8,    KC_9,    KC_0,    KC_MINS,
        KC_ESC,  KC_Q,    KC_W,    KC_E,    KC_R,    KC_T,    _______,     _______, KC_Y,    KC_U,    KC_I,    KC_O,    KC_P,    KC_LBRC,
        KC_LCTL, KC_A,    KC_S,    KC_D,    KC_F,    KC_G,    _______,     KC_INT1, KC_H,    KC_J,    KC_K,    KC_L,    KC_SCLN, KC_QUOT,
        KC_LSFT, KC_Z,    KC_X,    KC_C,    KC_V,    KC_B,                          KC_N,    KC_M,    KC_COMM, KC_DOT,  KC_SLSH, KC_RSFT,
        _______, KC_NUBS, KC_BSLS, _______, _______,                                         _______, _______, KC_EQL,  KC_RBRC, _______,
        _______, _______, _______, _______, _______, _______,              _______, _______, _______, _______, _______, KC_RALT
    ),
    // Numbers on the right hand and mouse on the left. The same key turns it on and off.
    [NUM] = LAYOUT(
        _______, _______, _______, _______, _______, _______, _______,     _______, XXXXXXX, KC_SLSH, KC_ASTR, KC_MINS, _______, _______,
        _______, MS_WHLU, MS_BTN1, MS_UP,   MS_BTN2, MS_BTN3, _______,     _______, XXXXXXX, KC_7,    KC_8,    KC_9,    KC_PLUS, _______,
        _______, MS_WHLD, MS_LEFT, MS_DOWN, MS_RGHT, XXXXXXX, _______,     _______, XXXXXXX, KC_4,    KC_5,    KC_6,    KC_EQL,  _______,
        _______, XXXXXXX, MS_WHLL, MS_WHLR, XXXXXXX, XXXXXXX,                       XXXXXXX, KC_1,    KC_2,    KC_3,    KC_ENT,  _______,
        _______, _______, _______, _______, _______,                                         KC_0,    KC_COMM, KC_DOT,  _______, _______,
        _______, _______, _______, _______, _______, _______,              _______, _______, _______, _______, _______, _______
    ),
    // Fn: F1-F12, lights, sound, desktops and layers. Fn + arrows: Home, End, Page Up and Page Down.
    [FN] = LAYOUT(
        KC_F11,  KC_F1,   KC_F2,   KC_F3,   KC_F4,   KC_F5,   QK_BOOT,     QK_BOOT, KC_F6,   KC_F7,   KC_F8,   KC_F9,   KC_F10,  KC_F12,
        TO(BASE),LIGHTS, RM_VALU, RM_HUEU, RM_SATU, RM_NEXT, _______,     _______, XXXXXXX, KC_MPRV, KC_MPLY, KC_MNXT, MW_PSCR, INV_QUESTION,
        KC_CAPS, TG(UNIVERSAL), RM_VALD, RM_HUED, RM_SATD, RM_PREV, _______,     _______, XXXXXXX, KC_VOLD, KC_VOLU, KC_MUTE, KC_INS,  XXXXXXX,
        _______, RM_SPDD, SWITCH_OS, TG(QWERTY), TG(MAPLE), RM_SPDU,                XXXXXXX, XXXXXXX, MW_WDS,  MW_LEFT, MW_RIGHT, _______,
        _______, MAC_ISO, XXXXXXX, MW_HOME, MW_END,                                          KC_PGUP, KC_PGDN, XXXXXXX, INV_EXCLAM, _______,
        _______, _______, _______, _______, _______, _______,              NEXT_LANG,  _______, _______, _______, KC_RGUI, KC_RALT
    ),
};
// clang-format on

// What each key gives with Shift when it is not the usual English one.
#define SHIFT_GIVES_IF(on_layers, base, result, when)                                \
    &(const key_override_t) {                                               \
        .trigger_mods = MOD_MASK_SHIFT, .layers = (on_layers), .suppressed_mods = MOD_MASK_SHIFT, \
        .options = ko_option_activation_trigger_down | ko_option_no_reregister_trigger, \
        .negative_mod_mask = 0, .custom_action = NULL, .context = NULL,     \
        .trigger = (base), .replacement = (result), .enabled = (when)          \
    }
#define ON_DVORAK (((layer_state_t)1 << BASE) | ((layer_state_t)1 << NUM))
#define DV(base, result) SHIFT_GIVES_IF(ON_DVORAK, base, result, NULL)
#define QW(base, result) SHIFT_GIVES_IF((layer_state_t)1 << QWERTY, base, result, NULL)

static bool grave_normal = true;  // ` is on its usual key
static bool grave_iso    = false; // the Mac swapped it with the ISO key

const key_override_t *key_overrides[] = {
    // Programmer Dvorak
    SHIFT_GIVES_IF(ON_DVORAK, KC_DLR, KC_TILD, &grave_normal),
    SHIFT_GIVES_IF(ON_DVORAK, KC_DLR, S(KC_NUBS), &grave_iso),
    SHIFT_GIVES_IF(ON_DVORAK, KC_HASH, KC_GRV, &grave_normal),
    SHIFT_GIVES_IF(ON_DVORAK, KC_HASH, KC_NUBS, &grave_iso),
    DV(KC_AMPR, KC_PERC), DV(KC_LBRC, KC_7), DV(KC_LCBR, KC_5), DV(KC_RCBR, KC_3),
    DV(KC_LPRN, KC_1),    DV(KC_EQL, KC_9),  DV(KC_ASTR, KC_0), DV(KC_RPRN, KC_2),
    DV(KC_PLUS, KC_4),    DV(KC_RBRC, KC_6), DV(KC_EXLM, KC_8), DV(KC_AT, KC_CIRC),
    // QWERTY with the symbols of the Latin American Spanish layout
    QW(KC_2, KC_DQUO), QW(KC_6, KC_AMPR), QW(KC_7, KC_SLSH), QW(KC_8, KC_LPRN),
    QW(KC_9, KC_RPRN), QW(KC_0, KC_EQL),  QW(KC_COMM, KC_SCLN), QW(KC_DOT, KC_COLN),
    QW(KC_QUOT, KC_QUES),
};

// ---- Operating system ----
static os_variant_t current_os = OS_LINUX;
#define IS_MAC (current_os == OS_MACOS || current_os == OS_IOS)

#ifdef RGB_MATRIX_ENABLE
// Copy and Cut show the computer: white on Mac, orange on Linux.
bool rgb_matrix_indicators_advanced_user(uint8_t led_min, uint8_t led_max) {
    for (uint8_t i = led_min; i < led_max; i++) {
        if (i == g_led_config.matrix_co[1][6] || i == g_led_config.matrix_co[7][6]) {
            if (turtle_mac) {
                rgb_matrix_set_color(i, 60, 60, 60);
            } else {
                rgb_matrix_set_color(i, 90, 30, 0);
            }
        } else if (rgb_matrix_get_flags() == LED_FLAG_NONE) {
            rgb_matrix_set_color(i, 0, 0, 0);
        }
    }
    return false;
}
#endif

static bool mac_iso = false; // saved in the keyboard memory

static void set_os(os_variant_t os) {
    current_os      = os;
    grave_iso    = IS_MAC && mac_iso;
    grave_normal = !grave_iso;
    turtle_mac   = IS_MAC;
}

void keyboard_post_init_user(void) {
    mac_iso = eeconfig_read_user() & 1;
}

bool process_detected_host_os_user(os_variant_t os) {
    if (os != OS_UNSURE) { // If unsure, keep what was there.
        set_os(os);
    }
    return true;
}

static uint16_t shortcut(uint16_t keycode) {
    switch (keycode) {
        case MW_COPY:
            return IS_MAC ? G(KC_C) : C(KC_C);
        case MW_PASTE:
            return IS_MAC ? G(KC_V) : C(KC_V);
        case MW_CUT:
            return IS_MAC ? G(KC_X) : C(KC_X);
        case MW_UNDO:
            return IS_MAC ? G(KC_Z) : C(KC_Z);
        case MW_PSCR:
            if (IS_MAC) return C(S(G(KC_4)));
            return current_os == OS_LINUX ? KC_PSCR : S(G(KC_S));
        case MW_WDS:
            if (IS_MAC) return C(KC_UP);
            return current_os == OS_LINUX ? G(KC_W) : G(KC_TAB);
        case MW_LEFT:
            return IS_MAC ? C(KC_LEFT) : C(G(KC_LEFT));
        case MW_RIGHT:
            return IS_MAC ? C(KC_RGHT) : C(G(KC_RGHT));
        case MW_HOME:
            return IS_MAC ? G(KC_LEFT) : KC_HOME;
        case MW_END:
            return IS_MAC ? G(KC_RGHT) : KC_END;
        case NEXT_LANG:
            return IS_MAC ? C(KC_SPC) : G(KC_SPC);
    }
    return KC_NO;
}

static bool find_letter(uint16_t unicode, letter_t *l) {
    for (uint16_t i = 0; i < ARRAY_SIZE(letters); i++) {
        memcpy_P(l, &letters[i], sizeof(*l));
        if (l->letter == unicode) return true;
    }
    return false;
}

static bool is_accent(uint16_t unicode) {
    return unicode >= 0x0300 && unicode < 0x0370;
}

// One step from letters.h.
static void type_step(uint8_t p) {
    if (!p) return;
    uint16_t code = p & 0x3F;
    if (code == KC_GRV && grave_iso) code = KC_NUBS;
    if (p & 0x40) code = S(code);
    if (p & 0x80) code = IS_MAC ? A(code) : ALGR(code);
    tap_code16(code);
}

static void send_letter(uint16_t unicode, bool upper) {
    letter_t l;
    if (unicode == 0x0301) { // the acute accent is the only one missing from the table
        tap_code16(IS_MAC ? A(KC_E) : ALGR(KC_QUOT));
    } else if (find_letter(unicode, &l)) {
        const uint8_t *steps = IS_MAC ? (upper ? l.mac_upper : l.mac_lower) : (upper ? l.linux_upper : l.linux_lower);
        type_step(steps[0]);
        type_step(steps[1]);
    }
}

// Types a letter. Releases Shift first, because on Mac it changes the dead key.
static void type_letter(uint16_t unicode) {
    const uint8_t mods  = get_mods();
    const uint8_t all = mods | get_weak_mods() | get_oneshot_mods();
    const bool    shift = all & MOD_MASK_SHIFT;

    if (all & ~MOD_MASK_SHIFT) { // Shortcuts such as Ctrl + ñ: nothing to type.
        return;
    }
    if (unicode == 0x0301 && shift) unicode = 0x0308; // ´ with Shift gives ¨

    clear_oneshot_mods();
    clear_weak_mods();
    unregister_mods(mods);
    send_letter(unicode, shift || (is_caps_word_on() && !is_accent(unicode)));
    register_mods(mods);
}

// The keys of this keyboard. Answers false if it was one of them.
static bool own_key(uint16_t keycode, keyrecord_t *record) {
    if (keycode >= LETTER(0)) {
        if (record->event.pressed) {
            type_letter(keycode & 0x7FFF);
        }
        return false;
    }
    switch (keycode) {
        case ALT_OSS:
            if (record->tap.count) {
                if (record->event.pressed) {
                    add_oneshot_mods(MOD_BIT(KC_RSFT));
                }
                return false;
            }
            return true;
        case MW_COPY ... MW_END:
        case NEXT_LANG:
            if (record->event.pressed) {
                register_code16(shortcut(keycode));
            } else {
                unregister_code16(shortcut(keycode));
            }
            return false;
        case N_TILDE ... INV_EXCLAM:
            if (record->event.pressed) {
                static const uint16_t which[] = {0x00F1, 0x0301, 0x00BF, 0x00A1};
                type_letter(which[keycode - N_TILDE]);
            }
            return false;
#ifdef RGB_MATRIX_ENABLE
        case LIGHTS: // Fn + ;
            if (record->event.pressed) {
                rgb_matrix_set_flags(rgb_matrix_get_flags() == LED_FLAG_NONE ? LED_FLAG_ALL : LED_FLAG_NONE);
            }
            return false;
#endif
        case MAC_ISO: // Fn + #
            if (record->event.pressed) {
                mac_iso = !mac_iso;
                eeconfig_update_user(mac_iso);
                set_os(current_os);
            }
            return false;
        case SWITCH_OS: // Fn + Q, in case the detection is wrong.
            if (record->event.pressed) {
                set_os(IS_MAC ? OS_LINUX : OS_MACOS);
            }
            return false;
    }
    return true;
}

// ---- Macros ----
// They live in the macro memory of VIA, one after another, and each one ends with a 0. Inside:
//   its name (UTF-8), MACRO_NAME, and what it types: text (UTF-8, as in letters.h) mixed with
//   MACRO_KEY + 3 bytes: taps a key, with its code in groups of 7 bits, each with the high bit on
//   MACRO_WAIT + 2 bytes: waits, in units of 10 ms, written the same way
//   MACRO_UPPER: the next letter, which is not one of A to Z, goes in upper case
// QMK can also play them, but it only knows ASCII and the keyboard stops until it ends.
// While Turtle Config writes, the last byte of the memory is not 0, and nothing is played.
enum macro_bytes { MACRO_END, MACRO_KEY, MACRO_WAIT, MACRO_UPPER, MACRO_NAME };
#define MACRO_PACE 10 // ms from one letter to the next

static bool     macro_playing = false;
static uint16_t macro_at;   // next byte
static uint32_t macro_time; // of the next step

static uint8_t macro_byte(void) {
    uint8_t byte = MACRO_END;
    if (macro_at < dynamic_keymap_macro_get_buffer_size()) dynamic_keymap_macro_get_buffer(macro_at++, 1, &byte);
    return byte;
}

static bool macros_complete(void) {
    uint8_t last;
    dynamic_keymap_macro_get_buffer(dynamic_keymap_macro_get_buffer_size() - 1, 1, &last);
    return last == 0;
}

static uint16_t macro_number(uint8_t bytes) {
    uint16_t number = 0;
    while (bytes--) number = number << 7 | (macro_byte() & 0x7F);
    return number;
}

static uint16_t macro_letter(uint8_t first) {
    uint16_t unicode = first & (first < 0xE0 ? 0x1F : 0x0F);
    for (uint8_t i = first < 0xE0 ? 1 : 2; i; i--) unicode = unicode << 6 | (macro_byte() & 0x3F);
    return unicode;
}

static void macro_key(uint16_t keycode) {
    keyrecord_t record = {.event.pressed = true};
    if (own_key(keycode, &record)) {
        if (keycode <= QK_MODS_MAX) tap_code16(keycode);
    } else {
        record.event.pressed = false;
        own_key(keycode, &record);
    }
}

static void macro_start(uint8_t which) {
    uint8_t byte;
    macro_at = 0;
    while (which && macro_at < dynamic_keymap_macro_get_buffer_size()) {
        if (macro_byte() == MACRO_END) which--;
    }
    do {
        byte = macro_byte();
    } while (byte != MACRO_NAME && byte != MACRO_END);
    macro_playing = byte == MACRO_NAME;
    macro_time    = timer_read32();
    clear_oneshot_mods();
    caps_word_off();
}

static void macro_step(void) {
    const uint8_t byte = macros_complete() ? macro_byte() : MACRO_END;
    uint32_t      wait = MACRO_PACE;
    switch (byte) {
        case MACRO_END:
            macro_playing = false;
            break;
        case MACRO_KEY:
            macro_key(macro_number(3));
            break;
        case MACRO_WAIT:
            wait = macro_number(2) * 10UL;
            break;
        case MACRO_UPPER:
            send_letter(macro_letter(macro_byte()), true);
            break;
        case '`':
            type_step(KC_GRV);
            break;
        case '~':
            type_step(KC_GRV | 0x40);
            break;
        case 0x80 ... 0xFF:
            send_letter(macro_letter(byte), false);
            break;
        default:
            send_char(byte);
    }
    macro_time = timer_read32() + wait;
}

// One step at a time, so that the keyboard keeps working. It waits for Shift, Ctrl and the like to be released.
void housekeeping_task_user(void) {
    if (macro_playing && !get_mods() && timer_expired32(timer_read32(), macro_time)) macro_step();
}

bool process_record_user(uint16_t keycode, keyrecord_t *record) {
    if (macro_playing && record->event.pressed) { // any key stops it, and does nothing else
        macro_playing = false;
        return false;
    }
    if (keycode >= QK_MACRO && keycode < QK_MACRO + DYNAMIC_KEYMAP_MACRO_COUNT) {
        if (record->event.pressed) macro_start(keycode - QK_MACRO);
        return false;
    }
    return own_key(keycode, record);
}

// Caps Word (both little-finger Shifts at once).
bool caps_word_press_user(uint16_t keycode) {
    switch (keycode) {
        case KC_A ... KC_Z:
        case N_TILDE:
            add_weak_mods(MOD_BIT(KC_LSFT));
            return true;
        case KC_1 ... KC_0:
        case KC_BSPC:
        case KC_DEL:
        case KC_MINS:
        case KC_UNDS:
        case ACUTE:
            return true;
        default:
            return false;
    }
}
