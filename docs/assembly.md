# Printing and assembly

[En español](assembly.es.md)

Print one of each file in `3d/`, and 8 of `hinge.stl`.

## Parts of each half

Do not mirror anything in the slicer: each half has its own file.

| File | Size | What it is |
|---|---|---|
| `shell_top` | 212 x 225 mm | Key wells and palm rest, with 38 Plum Twist sockets |
| `shell_bottom` | 208 x 222 mm | Lower half, with USB-C and TRRS at the back and the RP2040 cradle |
| `base` | 159 x 208 mm | Frame that stays on the desk |
| `prop` | 43 x 80 mm | Leg that sets the angle |
| `hinge` | 4 per half, 8 in total | The same part for both sides |

## Printing (256 x 256 mm bed)

- Print every part in the orientation of the file.
- `shell_top`: PLA or PETG, 3 walls, 15 %. Tree supports under the keys and the rim. Clean the claws of each socket well.
- `shell_bottom`: PLA or PETG, 3 walls, 15 %, no supports. The sides open outwards: check the preview.
- `base`: PETG, 5 walls, 80 %.
- `prop` and `hinge`: PETG, 6 walls, 100 %.

## Hardware (whole keyboard)

- 14 M3 x 8 countersunk screws: lower shell to upper shell, 7 per half.
- 16 M3 x 8 countersunk screws: hinges to the lower shell, 8 per half.
- 8 M3 x 25 socket head screws: hinge pins.
- 30 M3 heat-set inserts, 5 mm long.
- 14 rubber feet, 10 mm wide and about 3 mm high, 7 per base.
- 4 zip ties for the RP2040 boards.

## Stand

Positions: folded, 8, 14 and 20 degrees. Start at 8; 14 is the studied value (see [ergonomics](ergonomics.md)).

Lift the half from the thumb side, open the prop and place it in the pair of slots for the angle you want. The M3 x 25 pins
thread into the plastic: tighten them only until the hinge turns without play.

## Wiring and light

Follow [wiring-diagram.pdf](wiring-diagram.pdf). All the current goes through a diode of the YD-RP2040 rated around 200 mA.
The firmware limits the light by itself, but check with a USB meter that the whole keyboard stays under 200 mA.

**Never plug or unplug the TRRS cable while USB is connected.**

The firmware is in the `firmware` folder and has to be built. See its [guide](../firmware/README.md).

## Cables

USB-C and TRRS come out together at the back, near the inner corner. USB-C is the one closest to the corner.

- USB-C plug: 13 x 8 mm at most.
- TRRS plug: 8 mm at most.
- The RP2040 goes with USB-C towards the back. Put the connector into the opening first, then lower the board into its cradle.

## Keycaps

You need 72 of 1u and 4 of 2u.

- With Programmer Dvorak, the letters of a QWERTY set do not match. In OEM profile each row has another height, so they cannot be
  moved around well. In a uniform profile such as DSA they can.
- The profiles checked on the previous shape were OEM, DCS, Cherry and DSA.
- For the letters to light up, the caps must be translucent.
- Do NOT use 1.25u caps on the outer column: they hit the shell.
- The 2u switches are turned 90 degrees: check that the cross of those caps fits.

## Before you print everything

1. Print `test_one_key.stl` and try a Plum Twist board in it.
2. Print one base, one prop and 4 hinges, and check that they turn and fit.

## Checked on the computer

- RP2040: 0.26 mm of clearance at its tightest point, the tip of the USB. That is little: check that it goes in before you screw.
- Sockets and boards to the lower shell: 2.6 mm or more for the wires.
- Key fully pressed to the shell: 1.2 mm. The OEM, DCS and Cherry profiles were not measured again with this shape.
- All 76 boards have room to go in (6.1 mm) and turn.
- No collisions between parts when folded and at 8, 14 and 20 degrees. The movement between positions was not checked.
- Base and prop with 10 kg on the palm rest: estimated factors of 2.1 to 2.3 at 8 and 14 degrees (the target was 2). Not
  calculated at 20 degrees. Knocks, heat and screws are not included.
- Tipping: with about 1 kg on the outer edge, the half can lift. Do not lean there.
- The mesh of `shell_top` has tiny folds: check it layer by layer in the slicer.

**NOT tested with real parts.** Have someone experienced review it.
