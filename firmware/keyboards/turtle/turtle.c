// SPDX-License-Identifier: GPL-2.0-or-later
#include "quantum.h"
#include "ws2812.h"
#include "via.h"
#include "raw_hid.h"
#include "dynamic_keymap.h"
#include "keymap_introspection.h"
#include "layers.h"
#ifdef SPLIT_KEYBOARD
#    include "transactions.h"
#endif

#ifndef TURTLE_IS_LEFT
#    error "Build with SIDE=left or SIDE=right"
#endif

// The side is built into the file of each half.
bool is_keyboard_left_impl(void) {
    return TURTLE_IS_LEFT;
}

// ---- Lights with a current limit ----
// Before each frame it adds up all the light of this half. Above the limit, it dims every
// LED by the same amount. With few LEDs on (rain) each one can shine brighter.
static uint8_t light[WS2812_LED_COUNT][3];

static void light_set(int i, uint8_t r, uint8_t g, uint8_t b) {
    if (i < 0 || i >= WS2812_LED_COUNT) return;
    light[i][0] = r;
    light[i][1] = g;
    light[i][2] = b;
}

static void light_set_all(uint8_t r, uint8_t g, uint8_t b) {
    for (int i = 0; i < WS2812_LED_COUNT; i++) light_set(i, r, g, b);
}

static void light_flush(void) {
    uint32_t sum = 0;
    for (int i = 0; i < WS2812_LED_COUNT; i++) sum += light[i][0] + light[i][1] + light[i][2];
    const uint32_t den = sum > TURTLE_MAX_LIGHT ? sum : TURTLE_MAX_LIGHT;
    for (int i = 0; i < WS2812_LED_COUNT; i++) {
        ws2812_set_color(i, light[i][0] * TURTLE_MAX_LIGHT / den, light[i][1] * TURTLE_MAX_LIGHT / den, light[i][2] * TURTLE_MAX_LIGHT / den);
    }
    ws2812_flush();
}

const rgb_matrix_driver_t rgb_matrix_driver = {
    .init          = ws2812_init,
    .flush         = light_flush,
    .set_color     = light_set,
    .set_color_all = light_set_all,
};

// ---- What Turtle Config changes ----
// Keys and macros go through the usual VIA commands; what a macro has inside is explained in keymap.c. The rest, through VIA channel 0:
//   value 1: [first LED, how many (9 at most), red, green, blue, red, ...]
//   value 2: read only: [version of this protocol, 1 on a Mac, total LEDs, layers that exist (4 bytes, the last one has
//            layers 0 to 7), bytes in use by the layers (2), bytes for layers (2), bytes of one layer (1)]
//     Then: which half this is ('L' or 'R'), version of the firmware
//   value 4: write only: create a layer: [place, or 255 for the first free one, name (20 bytes)]. Answers the place in byte 24.
//   value 5: write only: delete a layer: [place]
//   value 6: name of a layer: [place, name (20 bytes)]
//   value 7: write only: loading mode of the half with the USB: ['G', 'O']
// Everything that is refused comes back with 255 in the first byte and the reason in the last one.
#define TURTLE_PROTOCOL 4
#define TURTLE_PER_PACKET 9
enum turtle_refusals { REFUSED_UNKNOWN, REFUSED_NO_SPACE, REFUSED_NOT_ALLOWED };

uint8_t turtle_colors[RGB_MATRIX_LED_COUNT][3];
bool    turtle_mac;

static uint32_t layers_present = FACTORY_LAYERS;

// Turtle Config looks for this in the memory of a board in loading mode, to know which half it is and its version.
#define TURTLE_ID "TurtleKeyboardFirmware:"
static const volatile struct {
    char    mark[sizeof(TURTLE_ID) - 1];
    char    side;
    uint8_t version;
} turtle_id = {TURTLE_ID, TURTLE_IS_LEFT ? 'L' : 'R', TURTLE_FIRMWARE};

// Loading mode waits a moment, so that the answer gets to the computer.
static uint16_t loading_since = 0;
static bool     loading       = false;

// Order in the memory of the keyboard.
#define COLORS_AT 0
#define LAYERS_AT (COLORS_AT + sizeof(turtle_colors))
#define NAMES_AT (LAYERS_AT + sizeof(layers_present))
#define NAMED_LAYERS (LAST_FREE - FIRST_FREE + 1)
#define NAME_AT(layer) (NAMES_AT + ((layer) - FIRST_FREE) * LAYER_NAME_LENGTH)
_Static_assert(EECONFIG_KB_DATA_SIZE == NAMES_AT + NAMED_LAYERS * LAYER_NAME_LENGTH, "Update EECONFIG_KB_DATA_SIZE");
_Static_assert(DYNAMIC_KEYMAP_LAYER_COUNT == FN + 1, "Update DYNAMIC_KEYMAP_LAYER_COUNT");

#define KEYS_PER_LAYER (MATRIX_ROWS * MATRIX_COLS)
#define BYTES_PER_LAYER (KEYS_PER_LAYER * 2 + LAYER_NAME_LENGTH)

typedef struct {
    uint8_t first;
    bool    mac;
    uint8_t color[TURTLE_PER_PACKET][3];
} turtle_chunk_t;

// ---- Layers ----
static bool layer_exists(uint8_t layer) {
    return layer <= FN && (layers_present >> layer & 1);
}

static bool layer_is_free_place(uint8_t layer) {
    return layer >= FIRST_FREE && layer <= LAST_FREE;
}

static void save_layers(uint32_t present) {
    layers_present = present;
    eeconfig_update_kb_datablock(&layers_present, LAYERS_AT, sizeof(layers_present));
    layer_state_set(layer_state); // turns off the ones that are gone
}

// A key can point to a layer that does not exist: then it does nothing.
layer_state_t layer_state_set_kb(layer_state_t state) {
    return layer_state_set_user(state) & layers_present;
}

static void save_name(uint8_t layer, const uint8_t *name) {
    eeconfig_update_kb_datablock(name, NAME_AT(layer), LAYER_NAME_LENGTH);
}

// The keys are written before the layer exists: if the power goes out halfway, nothing changes.
static void create_layer(uint8_t layer, const uint8_t *name) {
    for (uint8_t i = 0; i < KEYS_PER_LAYER; i++) {
        const uint8_t row = i / MATRIX_COLS, col = i % MATRIX_COLS;
        dynamic_keymap_set_keycode(layer, row, col, layer_is_free_place(layer) ? KC_TRNS : keycode_at_keymap_location_raw(layer, row, col));
    }
    if (layer_is_free_place(layer)) save_name(layer, name);
    save_layers(layers_present | (1UL << layer));
}

static bool opens_layer(uint16_t keycode, uint8_t layer) {
    return keycode == TO(layer) || keycode == MO(layer) || keycode == TG(layer) || keycode == OSL(layer);
}

static void delete_layer(uint8_t layer) {
    save_layers(layers_present & ~(1UL << layer));
    if (!layer_is_free_place(layer)) return; // it can come back, and its keys will work again
    // Another layer may take this place: the keys that opened this one must not open that one.
    for (uint8_t other = 0; other <= FN; other++) {
        for (uint8_t i = 0; layer_exists(other) && i < KEYS_PER_LAYER; i++) {
            if (opens_layer(dynamic_keymap_get_keycode(other, i / MATRIX_COLS, i % MATRIX_COLS), layer)) {
                dynamic_keymap_set_keycode(other, i / MATRIX_COLS, i % MATRIX_COLS, KC_NO);
            }
        }
    }
}

static void put16(uint8_t *to, uint16_t value) {
    to[0] = value >> 8;
    to[1] = value & 0xFF;
}

static void refuse(uint8_t *data, uint8_t length, uint8_t reason) {
    data[0]          = id_unhandled;
    data[length - 1] = reason;
}

static void create_command(uint8_t *data, uint8_t length) {
    uint8_t layer = data[3];

    if (layer == 255) {
        for (layer = FIRST_FREE; layer_exists(layer) && layer_is_free_place(layer); layer++) {
        }
        if (!layer_is_free_place(layer)) layer = 255;
    }
    if (layer > FN) {
        refuse(data, length, REFUSED_NO_SPACE);
    } else if (layer_exists(layer)) {
        refuse(data, length, REFUSED_NOT_ALLOWED);
    } else {
        create_layer(layer, &data[4]);
        data[4 + LAYER_NAME_LENGTH] = layer;
    }
}

// ---- Commands ----
void via_custom_value_command_kb(uint8_t *data, uint8_t length) {
    // data = [command, channel, value, ...]
    uint8_t   *value = &data[3];
    const bool set   = data[0] == id_custom_set_value;
    const bool get   = data[0] == id_custom_get_value;

    if (data[1] != id_custom_channel || length < 5 + 3 * TURTLE_PER_PACKET) {
        refuse(data, length, REFUSED_UNKNOWN);
    } else if (data[0] == id_custom_save) {
        eeconfig_update_kb_datablock(turtle_colors, COLORS_AT, sizeof(turtle_colors));
    } else if (data[2] == 1 && value[1] <= TURTLE_PER_PACKET && value[0] + value[1] <= RGB_MATRIX_LED_COUNT && (set || get)) {
        if (set) {
            memcpy(turtle_colors[value[0]], &value[2], 3 * value[1]);
        } else {
            memcpy(&value[2], turtle_colors[value[0]], 3 * value[1]);
        }
    } else if (data[2] == 2 && get) {
        value[0] = TURTLE_PROTOCOL;
        value[1] = turtle_mac;
        value[2] = RGB_MATRIX_LED_COUNT;
        put16(&value[3], layers_present >> 16);
        put16(&value[5], layers_present & 0xFFFF);
        put16(&value[7], __builtin_popcountl(layers_present) * BYTES_PER_LAYER);
        put16(&value[9], (FN + 1) * BYTES_PER_LAYER);
        value[11] = BYTES_PER_LAYER;
        value[12] = turtle_id.side;
        value[13] = turtle_id.version;
    } else if (data[2] == 4 && set) {
        create_command(data, length);
    } else if (data[2] == 7 && set && value[0] == 'G' && value[1] == 'O') {
        loading       = true;
        loading_since = timer_read();
    } else if (data[2] == 5 && set && layer_exists(value[0]) && value[0] != BASE && value[0] != FN) {
        delete_layer(value[0]);
    } else if (data[2] == 6 && set && layer_exists(value[0]) && layer_is_free_place(value[0])) {
        save_name(value[0], &value[1]);
    } else if (data[2] == 6 && get && layer_exists(value[0]) && layer_is_free_place(value[0])) {
        eeconfig_read_kb_datablock(&value[1], NAME_AT(value[0]), LAYER_NAME_LENGTH);
    } else {
        refuse(data, length, data[2] == 5 || data[2] == 6 ? REFUSED_NOT_ALLOWED : REFUSED_UNKNOWN);
    }
}

// Is this range of bytes of the keys inside layers that exist?
static bool keys_fit(uint16_t offset, uint8_t size) {
    for (uint16_t i = 0; i < size; i++) {
        if ((uint32_t)offset + i > UINT16_MAX || (offset + i) / (KEYS_PER_LAYER * 2) > FN || !layer_exists((offset + i) / (KEYS_PER_LAYER * 2))) return false;
    }
    return size <= 28;
}

// Looks at the usual VIA commands first: what does not fit is refused instead of being lost without a word.
bool via_command_kb(uint8_t *data, uint8_t length) {
    bool fits = true;

    switch (data[0]) {
        case id_dynamic_keymap_set_keycode:
            fits = layer_exists(data[1]) && data[2] < MATRIX_ROWS && data[3] < MATRIX_COLS;
            break;
        case id_dynamic_keymap_set_buffer:
            fits = keys_fit(data[1] << 8 | data[2], data[3]);
            break;
        case id_dynamic_keymap_macro_set_buffer:
            fits = data[3] <= 28 && (data[1] << 8 | data[2]) + data[3] <= dynamic_keymap_macro_get_buffer_size();
            break;
        case id_dynamic_keymap_reset:
        case id_eeprom_reset:
            save_layers(FACTORY_LAYERS);
            break;
    }
    if (!fits) {
        refuse(data, length, REFUSED_NO_SPACE);
        raw_hid_send(data, length);
    }
    return !fits;
}

#ifdef SPLIT_KEYBOARD
static void receive_chunk(uint8_t len, const void *data, uint8_t reply_len, void *reply) {
    const turtle_chunk_t *t = data;
    turtle_mac              = t->mac;
    for (uint8_t i = 0; i < TURTLE_PER_PACKET && t->first + i < RGB_MATRIX_LED_COUNT; i++) {
        memcpy(turtle_colors[t->first + i], t->color[i], 3);
    }
}
#endif

// The first time: every key in turtle green and the layers of the factory.
void nvm_eeconfig_init_kb_datablock(void);
void eeconfig_init_kb_datablock(void) {
    nvm_eeconfig_init_kb_datablock();
    for (uint8_t i = 0; i < RGB_MATRIX_LED_COUNT; i++) {
        turtle_colors[i][0] = 0x18;
        turtle_colors[i][1] = 0xC0;
        turtle_colors[i][2] = 0x58;
    }
    eeconfig_update_kb_datablock(turtle_colors, COLORS_AT, sizeof(turtle_colors));
    save_layers(FACTORY_LAYERS);
}

void keyboard_post_init_kb(void) {
    eeconfig_read_kb_datablock(turtle_colors, COLORS_AT, sizeof(turtle_colors));
    eeconfig_read_kb_datablock(&layers_present, LAYERS_AT, sizeof(layers_present));
    layers_present |= (1UL << BASE) | (1UL << FN); // without these two the keyboard could not be used
#ifdef SPLIT_KEYBOARD
    transaction_register_rpc(TURTLE_SYNC_COLORS, receive_chunk);
#endif
    keyboard_post_init_user();
}

// The half with USB keeps sending the colors and the computer to the other one, 9 LEDs every 40 ms.
// That way they stay equal even if the TRRS cable is plugged in later.
void housekeeping_task_kb(void) {
    if (loading && timer_elapsed(loading_since) > 100) {
        loading = false;
        reset_keyboard();
    }
#ifdef SPLIT_KEYBOARD
    static uint16_t last_sent = 0;
    static uint8_t  next = 0;
    if (is_keyboard_master() && timer_elapsed(last_sent) > 40) {
        last_sent            = timer_read();
        turtle_chunk_t t = {.first = next, .mac = turtle_mac};
        for (uint8_t i = 0; i < TURTLE_PER_PACKET && next + i < RGB_MATRIX_LED_COUNT; i++) {
            memcpy(t.color[i], turtle_colors[next + i], 3);
        }
        if (transaction_rpc_send(TURTLE_SYNC_COLORS, sizeof(t), &t)) {
            next = next + TURTLE_PER_PACKET < RGB_MATRIX_LED_COUNT ? next + TURTLE_PER_PACKET : 0;
        }
    }
#endif
    housekeeping_task_user();
}
