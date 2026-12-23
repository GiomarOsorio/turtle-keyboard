# VIA permite cambiar teclas y luz en vivo.
# Cada mitad lleva su propio archivo: LADO=izquierda o LADO=derecha.
VIA_ENABLE = yes
WS2812_DRIVER_REQUIRED = yes
RGB_MATRIX_CUSTOM_KB = yes

ifeq ($(strip $(LADO)),izquierda)
    OPT_DEFS += -DTURTLE_ES_IZQUIERDA=1
else ifeq ($(strip $(LADO)),derecha)
    OPT_DEFS += -DTURTLE_ES_IZQUIERDA=0
endif
