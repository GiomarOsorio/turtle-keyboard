// "Per-key colors" mode: each key with the color chosen in Turtle Config.
RGB_MATRIX_EFFECT(TURTLE_COLORS)

#ifdef RGB_MATRIX_CUSTOM_EFFECT_IMPLS

extern uint8_t turtle_colors[RGB_MATRIX_LED_COUNT][3];

static bool TURTLE_COLORS(effect_params_t *params) {
    RGB_MATRIX_USE_LIMITS(led_min, led_max);
    const uint16_t v = rgb_matrix_config.hsv.v;
    for (uint8_t i = led_min; i < led_max; i++) {
        RGB_MATRIX_TEST_LED_FLAGS();
        rgb_matrix_set_color(i, turtle_colors[i][0] * v / 255, turtle_colors[i][1] * v / 255, turtle_colors[i][2] * v / 255);
    }
    return rgb_matrix_check_finished_leds(led_max);
}

#endif
