// SPDX-License-Identifier: GPL-2.0-or-later
// Turtle Keyboard: Programmer Dvorak hecho en el teclado, con los atajos del Corne.
//
// Distribución que debe tener cada computadora:
//   Mac:   ABC, o ABC - Extended para letras de otros idiomas
//   Linux: Inglés (intl., con teclas muertas por AltGr)  = us / altgr-intl
//
// En las dos, todos los símbolos de programar salen de las mismas teclas y sin
// AltGr ni la tecla ISO, así que no dependen del sistema detectado. Las letras de
// otros idiomas (LETRA(x)) sí se escriben distinto en cada sistema.
//
// La capa UNIVERSAL es un teclado común: ahí la computadora puede tener cualquier
// distribución (rusa, árabe, francesa...) y ella decide qué sale.
#include QMK_KEYBOARD_H
#include "letras.h"

// CAPA_MAC es una capa vacía: solo recuerda que la computadora es una Mac.
// Viaja a la otra mitad junto con las demás capas para que las dos muestren el color.
enum capas { BASE, QWERTY, MAPLE, UNIVERSAL, NUM, FN, CAPA_MAC };

enum teclas {
    MW_COPY = QK_KB_0,    // Copiar (en este orden también en turtle-via.json)
    MW_PASTE,             // Pegar
    MW_CUT,               // Cortar
    MW_UNDO,              // Deshacer
    MW_PSCR,              // Captura de pantalla
    MW_WDS,               // Vista de ventanas
    MW_LEFT,              // Escritorio a la izquierda
    MW_RIGHT,             // Escritorio a la derecha
    MW_HOME,              // Inicio de línea
    MW_END,               // Fin de línea
    ENE,                  // ñ Ñ
    TILDE,                // ´ y, con Shift, ¨
    ABRE_PREG,            // ¿
    ABRE_EXCL,            // ¡
    CAMBIA_OS,            // Cambia a mano entre Mac y Linux
    LUZ,                  // Prende o apaga la luz, menos el color de la computadora
    MAC_ISO,              // Arregla ` y ~ si la Mac cree que el teclado es ISO
    IDIOMA,               // Siguiente idioma de la computadora
};

// Toque: Shift para la próxima tecla. Mantener: Alt. Igual que en el Corne.
#define ALT_OSS LALT_T(KC_F24)

// Modificadores en los pulgares, para descansar el meñique. Un toque sirve para la
// próxima tecla; mantenidos, funcionan como siempre.
#define SHIFT_1 OSM(MOD_LSFT)
#define CTRL_1  OSM(MOD_LCTL)
#define CTRL_2  OSM(MOD_RCTL)
#define FN_1    OSL(FN)

// Una letra de letras.h por su código Unicode, por ejemplo LETRA(0x00E7) para ç.
#define LETRA(unicode) (0x8000 | (unicode))

// clang-format off
const uint16_t PROGMEM keymaps[][MATRIX_ROWS][MATRIX_COLS] = {
    [BASE] = LAYOUT(
        KC_DLR,  KC_AMPR, KC_LBRC, KC_LCBR, KC_RCBR, KC_LPRN, TG(NUM),     MW_UNDO, KC_EQL,  KC_ASTR, KC_RPRN, KC_PLUS, KC_RBRC, KC_EXLM,
        KC_ESC,  KC_SCLN, KC_COMM, KC_DOT,  KC_P,    KC_Y,    MW_COPY,     MW_CUT,  KC_F,    KC_G,    KC_C,    KC_R,    KC_L,    KC_SLSH,
        KC_LCTL, KC_A,    KC_O,    KC_E,    KC_U,    KC_I,    MW_PASTE,    TILDE, KC_D,    KC_H,    KC_T,    KC_N,    KC_S,    KC_MINS,
        KC_LSFT, KC_QUOT, KC_Q,    KC_J,    KC_K,    KC_X,                          KC_B,    KC_M,    KC_W,    KC_V,    KC_Z,    KC_RSFT,
        MO(FN),  KC_HASH, KC_BSLS, KC_LEFT, KC_RGHT,                                         KC_UP,   KC_DOWN, KC_AT,   ENE, MO(FN),
        KC_LGUI, KC_LALT, SHIFT_1, CTRL_1,  KC_DEL,  KC_BSPC,              KC_SPC,  KC_ENT,  FN_1,    CTRL_2,  KC_TAB,  ALT_OSS
    ),
    [QWERTY] = LAYOUT(
        KC_PIPE, KC_1,    KC_2,    KC_3,    KC_4,    KC_5,    _______,     _______, KC_6,    KC_7,    KC_8,    KC_9,    KC_0,    KC_QUOT,
        KC_ESC,  KC_Q,    KC_W,    KC_E,    KC_R,    KC_T,    _______,     _______, KC_Y,    KC_U,    KC_I,    KC_O,    KC_P,    KC_BSPC,
        KC_LCTL, KC_A,    KC_S,    KC_D,    KC_F,    KC_G,    _______,     _______, KC_H,    KC_J,    KC_K,    KC_L,    ENE, TILDE,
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
    // Las teclas de un teclado común, por posición. Fn + A la prende y la apaga.
    [UNIVERSAL] = LAYOUT(
        KC_GRV,  KC_1,    KC_2,    KC_3,    KC_4,    KC_5,    _______,     _______, KC_6,    KC_7,    KC_8,    KC_9,    KC_0,    KC_MINS,
        KC_ESC,  KC_Q,    KC_W,    KC_E,    KC_R,    KC_T,    _______,     _______, KC_Y,    KC_U,    KC_I,    KC_O,    KC_P,    KC_LBRC,
        KC_LCTL, KC_A,    KC_S,    KC_D,    KC_F,    KC_G,    _______,     KC_INT1, KC_H,    KC_J,    KC_K,    KC_L,    KC_SCLN, KC_QUOT,
        KC_LSFT, KC_Z,    KC_X,    KC_C,    KC_V,    KC_B,                          KC_N,    KC_M,    KC_COMM, KC_DOT,  KC_SLSH, KC_RSFT,
        _______, KC_NUBS, KC_BSLS, _______, _______,                                         _______, _______, KC_EQL,  KC_RBRC, _______,
        _______, _______, _______, _______, _______, _______,              _______, _______, _______, _______, _______, KC_RALT
    ),
    // Números en la mano derecha y ratón en la izquierda. La misma tecla lo prende y lo apaga.
    [NUM] = LAYOUT(
        _______, _______, _______, _______, _______, _______, _______,     _______, XXXXXXX, KC_SLSH, KC_ASTR, KC_MINS, _______, _______,
        _______, MS_WHLU, MS_BTN1, MS_UP,   MS_BTN2, MS_BTN3, _______,     _______, XXXXXXX, KC_7,    KC_8,    KC_9,    KC_PLUS, _______,
        _______, MS_WHLD, MS_LEFT, MS_DOWN, MS_RGHT, XXXXXXX, _______,     _______, XXXXXXX, KC_4,    KC_5,    KC_6,    KC_EQL,  _______,
        _______, XXXXXXX, MS_WHLL, MS_WHLR, XXXXXXX, XXXXXXX,                       XXXXXXX, KC_1,    KC_2,    KC_3,    KC_ENT,  _______,
        _______, _______, _______, _______, _______,                                         KC_0,    KC_COMM, KC_DOT,  _______, _______,
        _______, _______, _______, _______, _______, _______,              _______, _______, _______, _______, _______, _______
    ),
    // Fn: F1-F12, luz, sonido, escritorios y cambio de capa. Fn + flechas: Inicio, Fin, Re Pág y Av Pág.
    [FN] = LAYOUT(
        KC_F11,  KC_F1,   KC_F2,   KC_F3,   KC_F4,   KC_F5,   QK_BOOT,     QK_BOOT, KC_F6,   KC_F7,   KC_F8,   KC_F9,   KC_F10,  KC_F12,
        TO(BASE),LUZ, RM_VALU, RM_HUEU, RM_SATU, RM_NEXT, _______,     _______, XXXXXXX, KC_MPRV, KC_MPLY, KC_MNXT, MW_PSCR, ABRE_PREG,
        KC_CAPS, TG(UNIVERSAL), RM_VALD, RM_HUED, RM_SATD, RM_PREV, _______,     _______, XXXXXXX, KC_VOLD, KC_VOLU, KC_MUTE, KC_INS,  XXXXXXX,
        _______, RM_SPDD, CAMBIA_OS, TG(QWERTY), TG(MAPLE), RM_SPDU,                XXXXXXX, XXXXXXX, MW_WDS,  MW_LEFT, MW_RIGHT, _______,
        _______, MAC_ISO, XXXXXXX, MW_HOME, MW_END,                                          KC_PGUP, KC_PGDN, XXXXXXX, ABRE_EXCL, _______,
        _______, _______, _______, _______, _______, _______,              IDIOMA,  _______, _______, _______, KC_RGUI, KC_RALT
    ),
    [CAPA_MAC] = LAYOUT(
        _______, _______, _______, _______, _______, _______, _______,     _______, _______, _______, _______, _______, _______, _______,
        _______, _______, _______, _______, _______, _______, _______,     _______, _______, _______, _______, _______, _______, _______,
        _______, _______, _______, _______, _______, _______, _______,     _______, _______, _______, _______, _______, _______, _______,
        _______, _______, _______, _______, _______, _______,                       _______, _______, _______, _______, _______, _______,
        _______, _______, _______, _______, _______,                                         _______, _______, _______, _______, _______,
        _______, _______, _______, _______, _______, _______,              _______, _______, _______, _______, _______, _______
    ),
};
// clang-format on

// Lo que da cada tecla con Shift cuando no es lo normal del inglés.
#define CON_SHIFT_SI(capas, base, nuevo, si)                                \
    &(const key_override_t) {                                               \
        .trigger_mods = MOD_MASK_SHIFT, .layers = (capas), .suppressed_mods = MOD_MASK_SHIFT, \
        .options = ko_option_activation_trigger_down | ko_option_no_reregister_trigger, \
        .negative_mod_mask = 0, .custom_action = NULL, .context = NULL,     \
        .trigger = (base), .replacement = (nuevo), .enabled = (si)          \
    }
#define DV(base, nuevo) CON_SHIFT_SI((1 << BASE) | (1 << NUM), base, nuevo, NULL)
#define QW(base, nuevo) CON_SHIFT_SI(1 << QWERTY, base, nuevo, NULL)

static bool grave_normal = true;  // ` está en la tecla de siempre
static bool grave_iso    = false; // la Mac la cambió por la tecla ISO

const key_override_t *key_overrides[] = {
    // Programmer Dvorak
    CON_SHIFT_SI((1 << BASE) | (1 << NUM), KC_DLR, KC_TILD, &grave_normal),
    CON_SHIFT_SI((1 << BASE) | (1 << NUM), KC_DLR, S(KC_NUBS), &grave_iso),
    CON_SHIFT_SI((1 << BASE) | (1 << NUM), KC_HASH, KC_GRV, &grave_normal),
    CON_SHIFT_SI((1 << BASE) | (1 << NUM), KC_HASH, KC_NUBS, &grave_iso),
    DV(KC_AMPR, KC_PERC), DV(KC_LBRC, KC_7), DV(KC_LCBR, KC_5), DV(KC_RCBR, KC_3),
    DV(KC_LPRN, KC_1),    DV(KC_EQL, KC_9),  DV(KC_ASTR, KC_0), DV(KC_RPRN, KC_2),
    DV(KC_PLUS, KC_4),    DV(KC_RBRC, KC_6), DV(KC_EXLM, KC_8), DV(KC_AT, KC_CIRC),
    // QWERTY con los símbolos del español latinoamericano
    QW(KC_2, KC_DQUO), QW(KC_6, KC_AMPR), QW(KC_7, KC_SLSH), QW(KC_8, KC_LPRN),
    QW(KC_9, KC_RPRN), QW(KC_0, KC_EQL),  QW(KC_COMM, KC_SCLN), QW(KC_DOT, KC_COLN),
    QW(KC_QUOT, KC_QUES),
};

// ---- Sistema operativo ----
static os_variant_t sistema = OS_LINUX;
#define ES_MAC (sistema == OS_MACOS || sistema == OS_IOS)

#ifdef RGB_MATRIX_ENABLE
// Copiar y Cortar muestran la computadora: blanco en Mac, naranja en Linux.
bool rgb_matrix_indicators_advanced_user(uint8_t led_min, uint8_t led_max) {
    const bool mac = layer_state_is(CAPA_MAC);

    for (uint8_t i = led_min; i < led_max; i++) {
        if (i == g_led_config.matrix_co[1][6] || i == g_led_config.matrix_co[7][6]) {
            if (mac) {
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

static bool mac_iso = false; // se guarda en la memoria del teclado

static void poner_sistema(os_variant_t os) {
    sistema      = os;
    grave_iso    = ES_MAC && mac_iso;
    grave_normal = !grave_iso;
    layer_state_set(layer_state); // vuelve a poner o quitar CAPA_MAC
}

layer_state_t layer_state_set_user(layer_state_t state) {
    return ES_MAC ? (state | ((layer_state_t)1 << CAPA_MAC)) : (state & ~((layer_state_t)1 << CAPA_MAC));
}

void keyboard_post_init_user(void) {
    mac_iso = eeconfig_read_user() & 1;
}

bool process_detected_host_os_user(os_variant_t os) {
    if (os != OS_UNSURE) { // Si no está seguro, deja lo que había.
        poner_sistema(os);
    }
    return true;
}

static uint16_t atajo(uint16_t keycode) {
    switch (keycode) {
        case MW_COPY:
            return ES_MAC ? G(KC_C) : C(KC_C);
        case MW_PASTE:
            return ES_MAC ? G(KC_V) : C(KC_V);
        case MW_CUT:
            return ES_MAC ? G(KC_X) : C(KC_X);
        case MW_UNDO:
            return ES_MAC ? G(KC_Z) : C(KC_Z);
        case MW_PSCR:
            if (ES_MAC) return C(S(G(KC_4)));
            return sistema == OS_LINUX ? KC_PSCR : S(G(KC_S));
        case MW_WDS:
            if (ES_MAC) return C(KC_UP);
            return sistema == OS_LINUX ? G(KC_W) : G(KC_TAB);
        case MW_LEFT:
            return ES_MAC ? C(KC_LEFT) : C(G(KC_LEFT));
        case MW_RIGHT:
            return ES_MAC ? C(KC_RGHT) : C(G(KC_RGHT));
        case MW_HOME:
            return ES_MAC ? G(KC_LEFT) : KC_HOME;
        case MW_END:
            return ES_MAC ? G(KC_RGHT) : KC_END;
        case IDIOMA:
            return ES_MAC ? C(KC_SPC) : G(KC_SPC);
    }
    return KC_NO;
}

static bool buscar_letra(uint16_t unicode, letra_t *l) {
    for (uint16_t i = 0; i < ARRAY_SIZE(letras); i++) {
        memcpy_P(l, &letras[i], sizeof(*l));
        if (l->letra == unicode) return true;
    }
    return false;
}

static bool es_acento(uint16_t unicode) {
    return unicode >= 0x0300 && unicode < 0x0370;
}

// Un paso de letras.h.
static void paso(uint8_t p) {
    if (!p) return;
    uint16_t tecla = p & 0x3F;
    if (tecla == KC_GRV && grave_iso) tecla = KC_NUBS;
    if (p & 0x40) tecla = S(tecla);
    if (p & 0x80) tecla = ES_MAC ? A(tecla) : ALGR(tecla);
    tap_code16(tecla);
}

// Escribe una letra. Primero suelta Shift, porque en Mac cambia la tecla muerta.
static void escribir(uint16_t unicode) {
    const uint8_t mods  = get_mods();
    const uint8_t todos = mods | get_weak_mods() | get_oneshot_mods();
    const bool    shift = todos & MOD_MASK_SHIFT;
    letra_t       l;

    if (todos & ~MOD_MASK_SHIFT) { // Atajos como Ctrl + ñ: no hay nada que escribir.
        return;
    }
    if (unicode == 0x0301 && shift) unicode = 0x0308; // ´ con Shift da ¨
    const bool acento = unicode == 0x0301;            // el agudo es el único que no está en la tabla
    if (!acento && !buscar_letra(unicode, &l)) return;

    clear_oneshot_mods();
    clear_weak_mods();
    unregister_mods(mods);
    if (acento) {
        tap_code16(ES_MAC ? A(KC_E) : ALGR(KC_QUOT));
    } else {
        const bool     mayuscula = shift || (is_caps_word_on() && !es_acento(unicode));
        const uint8_t *pasos     = ES_MAC ? (mayuscula ? l.mac_may : l.mac_min) : (mayuscula ? l.linux_may : l.linux_min);
        paso(pasos[0]);
        paso(pasos[1]);
    }
    register_mods(mods);
}

bool process_record_user(uint16_t keycode, keyrecord_t *record) {
    if (keycode >= LETRA(0)) {
        if (record->event.pressed) {
            escribir(keycode & 0x7FFF);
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
        case IDIOMA:
            if (record->event.pressed) {
                register_code16(atajo(keycode));
            } else {
                unregister_code16(atajo(keycode));
            }
            return false;
        case ENE ... ABRE_EXCL:
            if (record->event.pressed) {
                static const uint16_t cual[] = {0x00F1, 0x0301, 0x00BF, 0x00A1};
                escribir(cual[keycode - ENE]);
            }
            return false;
#ifdef RGB_MATRIX_ENABLE
        case LUZ: // Fn + ;
            if (record->event.pressed) {
                rgb_matrix_set_flags(rgb_matrix_get_flags() == LED_FLAG_NONE ? LED_FLAG_ALL : LED_FLAG_NONE);
            }
            return false;
#endif
        case MAC_ISO: // Fn + #
            if (record->event.pressed) {
                mac_iso = !mac_iso;
                eeconfig_update_user(mac_iso);
                poner_sistema(sistema);
            }
            return false;
        case CAMBIA_OS: // Fn + Q, por si la detección se equivoca.
            if (record->event.pressed) {
                poner_sistema(ES_MAC ? OS_LINUX : OS_MACOS);
            }
            return false;
    }
    return true;
}

// Caps Word (los dos Shift a la vez).
bool caps_word_press_user(uint16_t keycode) {
    switch (keycode) {
        case KC_A ... KC_Z:
        case ENE:
            add_weak_mods(MOD_BIT(KC_LSFT));
            return true;
        case KC_1 ... KC_0:
        case KC_BSPC:
        case KC_DEL:
        case KC_MINS:
        case KC_UNDS:
        case TILDE:
            return true;
        default:
            return false;
    }
}
