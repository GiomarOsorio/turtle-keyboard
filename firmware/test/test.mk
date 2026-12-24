KEY_OVERRIDE_ENABLE = yes
EXTRAKEY_ENABLE = yes
MOUSEKEY_ENABLE = yes
CAPS_WORD_ENABLE = yes
OS_DETECTION_ENABLE = yes
RGB_MATRIX_ENABLE = yes
RGB_MATRIX_DRIVER = custom
SRC += tests/turtle/leds.c
VPATH += drivers/led
RGB_MATRIX_CUSTOM_KB = yes
DYNAMIC_KEYMAP_ENABLE = yes
VPATH += keyboards/turtle

# Coverage
CFLAGS += --coverage
LDFLAGS += --coverage
