// SPDX-License-Identifier: GPL-2.0-or-later
// Layers live in 32 fixed places. A higher place wins, so Fn is the last one: it always works.
// The keyboard brings six. FIRST_FREE to LAST_FREE are for the ones made in Turtle Config.
#pragma once
#include <stdbool.h>
#include <stdint.h>

enum turtle_layers { BASE, QWERTY, MAPLE, UNIVERSAL, FIRST_FREE, LAST_FREE = 29, NUM, FN };
#define FACTORY_LAYERS ((1UL << BASE) | (1UL << QWERTY) | (1UL << MAPLE) | (1UL << UNIVERSAL) | (1UL << NUM) | (1UL << FN))
#define LAYER_NAME_LENGTH 20

extern bool turtle_mac; // the computer is a Mac; both halves know it
