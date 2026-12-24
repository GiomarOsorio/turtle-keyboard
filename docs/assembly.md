# Printing and assembly

[En español](assembly.es.md)

There are two editions: [256 mm bed and 180 mm bed](../3d/README.md), such as the A1 mini. Print one of each file in the folder
you choose, and 8 of `hinge.stl`.

## Parts of each half

Do not mirror anything in the slicer: each half has its own file.

256 mm edition:

| File | Size | What it is |
|---|---|---|
| `shell_top` | 212 x 225 mm | Key wells and palm rest, with 38 Plum Twist sockets |
| `shell_bottom` | 208 x 222 mm | Lower half, with USB-C and TRRS at the back and the RP2040 cradle |
| `base` | 159 x 208 mm | Frame that stays on the desk |
| `prop` | 43 x 80 mm | Leg that sets the angle |
| `hinge` | 4 per half, 8 in total | The same part for both sides |

180 mm edition:

| File | Size | What it is |
|---|---|---|
| `shell_top_keys` | 175 x 175 mm, 99 mm high | Key wells with all 38 sockets |
| `shell_top_palm` | 156 x 156 mm | Palm rest |
| `shell_bottom_keys` | 175 x 159 mm | Lower half under the keys, with USB-C, TRRS and the RP2040 cradle |
| `shell_bottom_palm` | 175 x 175 mm | Lower half under the palm |
| `base` | 162 x 175 mm | Frame that stays on the desk |
| `prop` | 53 x 80 mm | Leg that sets the angle |
| `hinge` | 4 per half, 8 in total | The same part for both sides |

## Printing

Print every part in the orientation of the file.

- Upper shells: PLA or PETG, 3 walls, 15 %. Tree supports under the keys and the rim. Clean the claws of each socket well.
- Lower shells: PLA or PETG, 3 walls, 15 %. The sides open outwards: check the preview. `shell_bottom` needs no supports;
  `shell_bottom_palm` needs some under the ledge of the joint.
- `base`: PETG, 5 walls, 80 %.
- `prop` and `hinge`: PETG, 6 walls, 100 %.

Only in the 180 mm edition:

- `shell_top_keys` comes tilted 20° because it does not fit flat. It needs a lot of support and time.
- There is about 2 mm of free bed on each side of the largest parts: a wide brim does not fit.

## Hardware (whole keyboard)

| | 256 mm | 180 mm |
|---|---|---|
| M3 x 8 countersunk screws | 30 | 46 |
| M3 heat-set inserts, 5 mm long | 30 | 46 |
| M3 x 25 socket head screws, the hinge pins | 8 | 8 |
| Rubber feet, 10 mm wide and about 3 mm high | 18 | 18 |
| Zip ties for the RP2040 boards | 4 | 4 |

In both editions, 7 of the M3 x 8 of each half join the lower and upper shells, and 8 hold the hinges. The 180 mm edition uses
8 more per half to join the pieces. The 9 rubber feet of each base go in its 9 round recesses. Do not leave any out: two of them
hold the bars where the prop rests.

## Order of assembly for the 180 mm edition

1. **Upper shell:** turn it upside down, rest `shell_top_palm` on the tongue of `shell_top_keys` and fit 4 M3 x 8 from below.
2. **Lower shell:** rest `shell_bottom_palm` on the tongue of `shell_bottom_keys` and fit 4 M3 x 8 from below.
3. **Electronics:** as in the 256 mm edition.
4. **Close** with 7 M3 x 8 per half. The two joints are not aligned, so the shells hold each other.
5. **Stand:** hinges, prop and base at the end.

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

1. Print [`test_one_key.stl`](../3d/test_one_key.stl) and try a Plum Twist board in it.
2. Print one base, one prop and 4 hinges, and check that they turn and fit.

## Checked on the computer

Both editions, except where it says otherwise:

- RP2040: 0.26 mm of clearance at its tightest point, the tip of the USB. That is little: check that it goes in before you screw.
- Sockets and boards to the lower shell: 2.6 mm or more for the wires.
- Key fully pressed to the shell: 1.1 to 1.2 mm. The OEM, DCS and Cherry profiles were not measured again with this shape.
- All 76 boards have room to go in (6.1 mm) and turn.
- No collisions between parts when folded and at 8, 14 and 20 degrees. The movement between positions was not checked.
- Base with 10 kg on one half, at 8, 14 and 20 degrees: estimated factors of 2.7 or more in the 256 mm edition and 3.3 or more in
  the 180 mm one (the target was 2). Prop: 2.1. Knocks, heat and screws are not included.
- Only in the 180 mm edition: with 10 kg on the rear inner corner the factor drops to 1.3 and the lower shell bends about 3.5 mm.
  Do not lean there.
- Tipping: with about 1 kg on the outer edge, the half can lift. Do not lean there.
- The mesh of `shell_top` has tiny folds: check it layer by layer in the slicer.

**NOT tested with real parts.** Have someone experienced review it.
