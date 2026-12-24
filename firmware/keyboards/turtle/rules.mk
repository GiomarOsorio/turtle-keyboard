# VIA lets you change keys and lights live.
# Each half has its own file: SIDE=left or SIDE=right.
VIA_ENABLE = yes
WS2812_DRIVER_REQUIRED = yes
RGB_MATRIX_CUSTOM_KB = yes
# VIA erases the saved keys and macros when the build date changes. Without a date, a new firmware keeps them.
VERSION_H_FLAGS := --skip-all

ifeq ($(strip $(SIDE)),left)
    OPT_DEFS += -DTURTLE_IS_LEFT=1
else ifeq ($(strip $(SIDE)),right)
    OPT_DEFS += -DTURTLE_IS_LEFT=0
endif
