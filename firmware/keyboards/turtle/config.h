#pragma once

// Doble toque al botón RESET de la YD-RP2040: entra al modo de carga.
#define RP2040_BOOTLOADER_DOUBLE_TAP_RESET
#define RP2040_BOOTLOADER_DOUBLE_TAP_RESET_TIMEOUT 500U

// Con un switch USB: si el switch deja el teclado encendido, reinicia la mitad
// conectada al cambiar de computadora para volver a detectar el sistema.
#define OS_DETECTION_KEYBOARD_RESET

// Los toques de Shift, Ctrl y Fn de los pulgares se olvidan a los 3 segundos.
#define ONESHOT_TIMEOUT 3000

// LED por mitad.
#define WS2812_LED_COUNT 38

// Tope de luz de cada mitad: suma de rojo + verde + azul de sus 38 LED.
// Toda la corriente pasa por un diodo de unos 200 mA. Con unos 16 mA por canal a
// 255, 400 son unos 25 mA por mitad. No lo subas sin medir el consumo.
#define TURTLE_LUZ_MAXIMA 400

// Un color guardado por tecla (76 LED x 3 bytes), que se copia a la otra mitad.
#define EECONFIG_KB_DATA_SIZE 228
#define SPLIT_TRANSACTION_IDS_KB TURTLE_COPIAR_COLORES
