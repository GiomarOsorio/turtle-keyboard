// SPDX-License-Identifier: GPL-2.0-or-later
#include "quantum.h"
#include "ws2812.h"
#include "via.h"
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

// ---- One color per key ----
// Turtle Config changes them through VIA channel 0:
//   value 1: [first LED, how many (9 at most), red, green, blue, red, ...]
//   value 2: read only: [version of this protocol, 1 on a Mac, total LEDs]
#define TURTLE_PROTOCOL 2
#define TURTLE_PER_PACKET 9

uint8_t turtle_colors[RGB_MATRIX_LED_COUNT][3];

typedef struct {
    uint8_t first;
    uint8_t color[TURTLE_PER_PACKET][3];
} turtle_chunk_t;

void via_custom_value_command_kb(uint8_t *data, uint8_t length) {
    // data = [command, channel, value, ...]
    uint8_t *value = &data[3];

    if (data[1] == id_custom_channel && data[0] == id_custom_save) {
        eeconfig_update_kb_datablock(turtle_colors, 0, sizeof(turtle_colors));
        return;
    }
    if (data[1] == id_custom_channel && data[2] == 1 && length >= 5 + 3 * TURTLE_PER_PACKET && value[1] <= TURTLE_PER_PACKET && value[0] + value[1] <= RGB_MATRIX_LED_COUNT) {
        if (data[0] == id_custom_set_value) {
            memcpy(turtle_colors[value[0]], &value[2], 3 * value[1]);
            return;
        }
        if (data[0] == id_custom_get_value) {
            memcpy(&value[2], turtle_colors[value[0]], 3 * value[1]);
            return;
        }
    }
    if (data[1] == id_custom_channel && data[2] == 2 && data[0] == id_custom_get_value) {
        value[0] = TURTLE_PROTOCOL;
        value[1] = layer_state_is(6); // MAC_LAYER in the keymap
        value[2] = RGB_MATRIX_LED_COUNT;
        return;
    }
    data[0] = id_unhandled;
}

#ifdef SPLIT_KEYBOARD
static void receive_chunk(uint8_t len, const void *data, uint8_t reply_len, void *reply) {
    const turtle_chunk_t *t = data;
    for (uint8_t i = 0; i < TURTLE_PER_PACKET && t->first + i < RGB_MATRIX_LED_COUNT; i++) {
        memcpy(turtle_colors[t->first + i], t->color[i], 3);
    }
}
#endif

// The first time, every key in turtle green.
void nvm_eeconfig_init_kb_datablock(void);
void eeconfig_init_kb_datablock(void) {
    nvm_eeconfig_init_kb_datablock();
    for (uint8_t i = 0; i < RGB_MATRIX_LED_COUNT; i++) {
        turtle_colors[i][0] = 0x18;
        turtle_colors[i][1] = 0xC0;
        turtle_colors[i][2] = 0x58;
    }
    eeconfig_update_kb_datablock(turtle_colors, 0, sizeof(turtle_colors));
}

void keyboard_post_init_kb(void) {
    eeconfig_read_kb_datablock(turtle_colors, 0, sizeof(turtle_colors));
#ifdef SPLIT_KEYBOARD
    transaction_register_rpc(TURTLE_SYNC_COLORS, receive_chunk);
#endif
    keyboard_post_init_user();
}

// The half with USB keeps sending the colors to the other one, 9 LEDs every 40 ms.
// That way they stay equal even if the TRRS cable is plugged in later.
void housekeeping_task_kb(void) {
#ifdef SPLIT_KEYBOARD
    static uint16_t last_sent = 0;
    static uint8_t  next = 0;
    if (is_keyboard_master() && timer_elapsed(last_sent) > 40) {
        last_sent            = timer_read();
        turtle_chunk_t t = {.first = next};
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
