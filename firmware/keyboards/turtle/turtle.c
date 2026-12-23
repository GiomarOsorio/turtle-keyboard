// SPDX-License-Identifier: GPL-2.0-or-later
#include "quantum.h"
#include "ws2812.h"
#include "via.h"
#ifdef SPLIT_KEYBOARD
#    include "transactions.h"
#endif

#ifndef TURTLE_ES_IZQUIERDA
#    error "Compila con -e LADO=izquierda o -e LADO=derecha"
#endif

// El lado queda grabado en el archivo de cada mitad.
bool is_keyboard_left_impl(void) {
    return TURTLE_ES_IZQUIERDA;
}

// ---- Luz con tope de corriente ----
// Antes de cada cuadro suma toda la luz de esta mitad. Si pasa del tope, baja todos
// los LED por igual. Con pocos LED prendidos (lluvia) cada uno puede brillar más.
static uint8_t luz[WS2812_LED_COUNT][3];

static void luz_poner(int i, uint8_t r, uint8_t g, uint8_t b) {
    if (i < 0 || i >= WS2812_LED_COUNT) return;
    luz[i][0] = r;
    luz[i][1] = g;
    luz[i][2] = b;
}

static void luz_todos(uint8_t r, uint8_t g, uint8_t b) {
    for (int i = 0; i < WS2812_LED_COUNT; i++) luz_poner(i, r, g, b);
}

static void luz_enviar(void) {
    uint32_t suma = 0;
    for (int i = 0; i < WS2812_LED_COUNT; i++) suma += luz[i][0] + luz[i][1] + luz[i][2];
    const uint32_t den = suma > TURTLE_LUZ_MAXIMA ? suma : TURTLE_LUZ_MAXIMA;
    for (int i = 0; i < WS2812_LED_COUNT; i++) {
        ws2812_set_color(i, luz[i][0] * TURTLE_LUZ_MAXIMA / den, luz[i][1] * TURTLE_LUZ_MAXIMA / den, luz[i][2] * TURTLE_LUZ_MAXIMA / den);
    }
    ws2812_flush();
}

const rgb_matrix_driver_t rgb_matrix_driver = {
    .init          = ws2812_init,
    .flush         = luz_enviar,
    .set_color     = luz_poner,
    .set_color_all = luz_todos,
};

// ---- Un color por tecla ----
// Turtle Config los cambia por el canal 0 de VIA:
//   valor 1: [primer LED, cuántos (máximo 9), rojo, verde, azul, rojo, ...]
//   valor 2: solo lectura: [versión de este protocolo, 1 si es una Mac, LED totales]
#define TURTLE_PROTOCOLO 2
#define TURTLE_POR_PAQUETE 9

uint8_t turtle_colores[RGB_MATRIX_LED_COUNT][3];

typedef struct {
    uint8_t primero;
    uint8_t color[TURTLE_POR_PAQUETE][3];
} turtle_tramo_t;

void via_custom_value_command_kb(uint8_t *data, uint8_t length) {
    // data = [comando, canal, valor, ...]
    uint8_t *dato = &data[3];

    if (data[1] == id_custom_channel && data[0] == id_custom_save) {
        eeconfig_update_kb_datablock(turtle_colores, 0, sizeof(turtle_colores));
        return;
    }
    if (data[1] == id_custom_channel && data[2] == 1 && length >= 5 + 3 * TURTLE_POR_PAQUETE && dato[1] <= TURTLE_POR_PAQUETE && dato[0] + dato[1] <= RGB_MATRIX_LED_COUNT) {
        if (data[0] == id_custom_set_value) {
            memcpy(turtle_colores[dato[0]], &dato[2], 3 * dato[1]);
            return;
        }
        if (data[0] == id_custom_get_value) {
            memcpy(&dato[2], turtle_colores[dato[0]], 3 * dato[1]);
            return;
        }
    }
    if (data[1] == id_custom_channel && data[2] == 2 && data[0] == id_custom_get_value) {
        dato[0] = TURTLE_PROTOCOLO;
        dato[1] = layer_state_is(6); // CAPA_MAC del keymap
        dato[2] = RGB_MATRIX_LED_COUNT;
        return;
    }
    data[0] = id_unhandled;
}

#ifdef SPLIT_KEYBOARD
static void recibir_tramo(uint8_t largo, const void *datos, uint8_t largo_respuesta, void *respuesta) {
    const turtle_tramo_t *t = datos;
    for (uint8_t i = 0; i < TURTLE_POR_PAQUETE && t->primero + i < RGB_MATRIX_LED_COUNT; i++) {
        memcpy(turtle_colores[t->primero + i], t->color[i], 3);
    }
}
#endif

// La primera vez, todas las teclas en verde tortuga.
void nvm_eeconfig_init_kb_datablock(void);
void eeconfig_init_kb_datablock(void) {
    nvm_eeconfig_init_kb_datablock();
    for (uint8_t i = 0; i < RGB_MATRIX_LED_COUNT; i++) {
        turtle_colores[i][0] = 0x18;
        turtle_colores[i][1] = 0xC0;
        turtle_colores[i][2] = 0x58;
    }
    eeconfig_update_kb_datablock(turtle_colores, 0, sizeof(turtle_colores));
}

void keyboard_post_init_kb(void) {
    eeconfig_read_kb_datablock(turtle_colores, 0, sizeof(turtle_colores));
#ifdef SPLIT_KEYBOARD
    transaction_register_rpc(TURTLE_COPIAR_COLORES, recibir_tramo);
#endif
    keyboard_post_init_user();
}

// La mitad con USB le repasa los colores a la otra todo el tiempo, de a 9 LED cada
// 40 ms. Así quedan iguales aunque el cable TRRS se conecte después.
void housekeeping_task_kb(void) {
#ifdef SPLIT_KEYBOARD
    static uint16_t antes = 0;
    static uint8_t  sigue = 0;
    if (is_keyboard_master() && timer_elapsed(antes) > 40) {
        antes            = timer_read();
        turtle_tramo_t t = {.primero = sigue};
        for (uint8_t i = 0; i < TURTLE_POR_PAQUETE && sigue + i < RGB_MATRIX_LED_COUNT; i++) {
            memcpy(t.color[i], turtle_colores[sigue + i], 3);
        }
        if (transaction_rpc_send(TURTLE_COPIAR_COLORES, sizeof(t), &t)) {
            sigue = sigue + TURTLE_POR_PAQUETE < RGB_MATRIX_LED_COUNT ? sigue + TURTLE_POR_PAQUETE : 0;
        }
    }
#endif
    housekeeping_task_user();
}
