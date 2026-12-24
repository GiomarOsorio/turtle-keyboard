#!/usr/bin/env python3
"""Checks every STL: closed mesh, no degenerate size, positive volume, resting on the bed, and it fits the printer."""
import struct, sys
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent / '3d'
EDITIONS = {  # folder: (bed in mm, parts with a left and a right half)
    '256mm': (256, ['shell_top', 'shell_bottom', 'base', 'prop']),
    '180mm': (180, ['shell_top_keys', 'shell_top_palm', 'shell_bottom_keys', 'shell_bottom_palm', 'base', 'prop']),
}


def read(path):
    data = path.read_bytes()
    count = struct.unpack('<I', data[80:84])[0]
    if len(data) != 84 + 50 * count:
        raise ValueError('is not a binary STL or is cut short')
    return [[v[3:6], v[6:9], v[9:12]] for v in struct.iter_unpack('<12fH', data[84:])]


def check(path, bed):
    triangles = read(path)
    points = [p for t in triangles for p in t]
    low = [min(p[i] for p in points) for i in range(3)]
    size = [max(p[i] for p in points) - low[i] for i in range(3)]
    key = lambda p: tuple(round(c, 4) for c in p)
    edges, volume = Counter(), 0
    for t in triangles:
        a, b, c = t
        volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6
        k = [key(p) for p in t]
        if len(set(k)) < 3:
            continue
        for i in range(3):
            edges[(k[i], k[(i + 1) % 3])] += 1
    problems = []
    open_edges = sum(1 for (a, b), n in edges.items() if edges[(b, a)] != n)
    if open_edges:
        problems.append(f'{open_edges} open edges')
    if volume <= 0:
        problems.append('negative volume: the faces point inwards')
    if abs(low[2]) > 0.05:
        problems.append(f'does not rest on the bed (z starts at {low[2]:.2f})')
    if size[0] > bed or size[1] > bed or size[2] > bed:
        problems.append(f'does not fit a {bed} mm bed')
    print(f'{"FAIL" if problems else "ok  "} {path.relative_to(ROOT)}  {size[0]:.1f} x {size[1]:.1f} x {size[2]:.1f} mm  {volume / 1000:.1f} cm3  {"; ".join(problems)}')
    return size, volume, not problems


def main():
    good, seen = True, {}
    for path in sorted(ROOT.rglob('*.stl')):
        try:
            size, volume, ok = check(path, EDITIONS.get(path.parent.name, (180,))[0])
        except ValueError as error:
            print(f'FAIL {path.name} {error}')
            good = False
            continue
        seen[path.parent.name, path.stem] = (size, volume)
        good &= ok
    for folder, (_, parts) in EDITIONS.items():
        if (folder, 'hinge') not in seen:
            print(f'FAIL {folder}: hinge.stl is missing')
            good = False
        for name in parts:  # both halves are mirror images
            left, right = seen.get((folder, name + '_left')), seen.get((folder, name + '_right'))
            if not left or not right or abs(left[1] - right[1]) > 1 + right[1] * 0.001 or any(abs(a - b) > 0.1 for a, b in zip(left[0], right[0])):
                print(f'FAIL {folder}/{name}: the left and right halves do not match')
                good = False
    return 0 if good else 1


if __name__ == '__main__':
    sys.exit(main())
