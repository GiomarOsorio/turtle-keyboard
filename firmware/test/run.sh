#!/bin/bash
# Runs the firmware tests in the QMK simulator.   firmware/test/run.sh path/to/qmk_firmware
set -euo pipefail
here=$(cd "$(dirname "$0")" && pwd)
cd "${1:?path to qmk_firmware}"

rm -rf keyboards/turtle tests/turtle .build/test_obj/turtle
cp -r "$here/../keyboards/turtle" keyboards/
mkdir tests/turtle
cp "$here"/{test_turtle.cpp,leds.c,config.h,turtle.h,test.mk,letters_expected.txt} tests/turtle/
cp "$here/keymap.c" tests/test_common/keymap.c
# The stock tests use a 4 x 10 matrix and 32 bytes of memory; this keyboard needs 12 x 7 and more memory.
printf '#pragma once\n\n#ifndef MATRIX_ROWS\n#    define MATRIX_ROWS 4\n#    define MATRIX_COLS 10\n#endif\n' > tests/test_common/test_common.h
sed -i 's/TOTAL_EEPROM_BYTE_COUNT 32$/TOTAL_EEPROM_BYTE_COUNT 4096/' platforms/eeprom.h

make test:turtle QMK_BIN=true

# Every line of the keyboard code must run. The code that talks to the other half is left out: the simulator has only one.
objects=.build/test_obj/turtle
rm -f ./*.gcov
for file in tests/turtle/leds quantum/keymap_introspection quantum/rgb_matrix/rgb_matrix; do
    gcov -o "$objects/$(dirname $file)" "$objects/$file.gcda" 2>/dev/null | grep -A1 "File 'keyboards/turtle" || true
done
missing=0
for file in turtle.c keymap.c rgb_matrix_kb.inc; do
    if grep -H '#####' "$file.gcov"; then missing=1; fi
done
if [ $missing = 1 ]; then
    echo 'Some lines of the firmware are not covered by the tests' >&2
    exit 1
fi
echo 'Firmware coverage: 100% of the lines'
