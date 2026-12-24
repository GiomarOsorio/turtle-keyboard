// SPDX-License-Identifier: GPL-2.0-or-later
// Fake LED driver: remembers what the keyboard would light up.
#include "quantum.h"
#include "rgb_matrix.h"
led_config_t g_led_config = {
    {{33, 32, 23, 22, 13, 12, 0},
     {34, 31, 24, 21, 14, 11, 1},
     {35, 30, 25, 20, 15, 10, 2},
     {36, 29, 26, 19, 16, 9, NO_LED},
     {37, 28, 27, 18, 17, NO_LED, NO_LED},
     {NO_LED, 8, 6, 7, 5, 3, 4},
     {71, 70, 61, 60, 51, 50, 38},
     {72, 69, 62, 59, 52, 49, 39},
     {73, 68, 63, 58, 53, 48, 40},
     {74, 67, 64, 57, 54, 47, NO_LED},
     {75, 66, 65, 56, 55, NO_LED, NO_LED},
     {NO_LED, 46, 44, 45, 43, 41, 42}},
    {{79, 2},   {80, 12},  {80, 23},  {83, 42},  {94, 46},  {90, 55},  {86, 64},  {77, 56},  {66, 52},  {67, 33},  {67, 22},  {67, 12},  {66, 1},
     {54, 1},   {54, 11},  {54, 22},  {54, 32},  {54, 43},  {41, 42},  {41, 32},  {41, 21},  {41, 10},  {41, 0},   {28, 0},   {28, 10},  {27, 21},
     {27, 32},  {28, 42},  {15, 45},  {14, 35},  {14, 24},  {15, 14},  {15, 3},   {1, 1},    {0, 12},   {0, 22},   {0, 33},   {1, 43},   {145, 2},
     {144, 12}, {144, 23}, {141, 42}, {130, 46}, {134, 55}, {138, 64}, {147, 56}, {158, 52}, {157, 33}, {157, 22}, {157, 12}, {158, 1},  {170, 1},
     {170, 11}, {170, 22}, {170, 32}, {170, 43}, {183, 42}, {183, 32}, {183, 21}, {183, 10}, {183, 0},  {196, 0},  {196, 10}, {197, 21}, {197, 32},
     {196, 42}, {209, 45}, {210, 35}, {210, 24}, {209, 14}, {209, 3},  {223, 1},  {224, 12}, {224, 22}, {224, 33}, {223, 43}},
    {4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4,
     4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4}};
uint8_t out[38][3], shown[38][3];
int frames;
void ws2812_init(void) {}
void ws2812_set_color(int i, uint8_t r, uint8_t g, uint8_t b) {
    out[i][0] = r;
    out[i][1] = g;
    out[i][2] = b;
}
void ws2812_set_color_all(uint8_t r, uint8_t g, uint8_t b) {
    for (int i = 0; i < 38; i++) ws2812_set_color(i, r, g, b);
}
void ws2812_flush(void) {
    memcpy(shown, out, sizeof out);
    frames++;
}
// Fake USB: counts the answers that the keyboard sends by itself.
int refusals;
void raw_hid_send(uint8_t *data, uint8_t length) {
    refusals++;
}
// Counts how many times the keyboard went into loading mode.
int loadings;
bool shutdown_kb(bool jump_to_bootloader) {
    loadings += jump_to_bootloader;
    return true;
}
#define TURTLE_IS_LEFT 1
#include "keyboards/turtle/turtle.c"
