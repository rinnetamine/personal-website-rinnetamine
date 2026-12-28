"""Flipper Zero, white. Nose at -X, pins at +Y, lying on its back at Z = 0. Drawn in quarter millimetres, as in prints.tsx."""
from kit import *

X, Y = lambda x: (x - 200.5) / 4, lambda y: (80 - y) / 4
P = lambda pts: [(X(x), Y(y)) for x, y in pts]
R = lambda x0, y0, x1, y1, r: rrect(X(x0), Y(y1), X(x1), Y(y0), r)
TOP = 25.6

mid = fillet(P([(0, 88), (58, 0), (345, 0), (401, 66), (398, 160), (47, 160)]), [2, 4, 4, 3, 4.5, 3.5])
high = fillet(P([(38, 86), (88, 3), (341, 3), (390, 60), (387, 118), (55, 118)]), [2, 3, 3, 3, 3.5, 3])
low = fillet(P([(30, 88), (72, 22), (335, 22), (384, 74), (382, 148), (60, 148)]), [2, 3, 3, 3, 3, 3])
rings = [(low, 0), (mid, 6.0), (mid, 19.8), (high, TOP)]
body = hull('body', rings, 'shell-white', bevel=0.7, seg=4)
skin = lambda grow: [([tuple(Vector(p) * (1 + grow / 30)) for p in o], z + (grow if z == TOP else -grow if z == 0 else 0)) for o, z in rings]
extra = []

# the seam between the halves
cut(body, cut(plate('groove', [tuple(Vector(p) * 1.05) for p in mid], 11.0, 11.22, 'seam', bevel=0.001), hull('core', skin(-0.35), 'seam', bevel=0)))

# window, and the display that lies behind it
cut(body, plate('well', R(94, 14, 248, 98, 2.1), TOP - 1.5, TOP + 2, 'shell-white', bevel=0.01))
extra.append(plate('window', R(94.6, 14.6, 247.4, 97.4, 2.0), TOP - 1.7, TOP - 0.16, 'flipper-glass', bevel=0.2, seg=3))
quad('screen-flipper', 'top', (0, 0, TOP - 0.13), (X(106), Y(89), X(236), Y(24)), 'screen')
quad('glass', 'top', (0, 0, TOP - 0.1), (X(97), Y(95), X(245), Y(17)), 'glass-screen')
cut(body, plate('led', circle(X(260), Y(98), 0.62, 24), TOP - 1.2, TOP + 1, 'dark', bevel=0.01))
extra.append(lathe('led', [(TOP - 1.2, 0.6), (TOP - 0.35, 0.6), (TOP - 0.15, 0.4), (TOP - 0.1, 0)], 'led-lens', Matrix.Translation((X(260), Y(98), 0)), 24))

# direction pad: a ring that falls gently to its rim, and a round key in its middle
at = lambda x, y: Matrix.Translation((X(x), Y(y), TOP))
for x, y, r in ((298, 56, 11.15), (360, 83, 4.0)):
    cut(body, plate('pocket', circle(X(x), Y(y), r, 96), TOP - 3, TOP + 2, 'shell-white', bevel=0.01))
pad = lathe('pad', [(-2.6, 0), (-2.6, 10.8), (0.7, 10.8), (1.15, 10.62), (1.42, 10.2), (1.52, 9.5), (1.5, 7.5), (1.3, 5), (1.12, 4.1), (0.9, 3.86), (-1.5, 3.85), (-1.5, 0)], 'orange', at(298, 56), 128)
ok = lathe('ok', [(-1.4, 0), (-1.4, 3.6), (1.25, 3.6), (1.7, 3.42), (1.95, 3.0), (2.08, 2), (2.12, 0)], 'orange', at(298, 56), 64)
back = lathe('back', [(-2.6, 0), (-2.6, 3.62), (0.75, 3.62), (1.2, 3.45), (1.45, 3.05), (1.5, 2), (1.46, 0)], 'orange', at(360, 83), 64)
marks = []
tri = lambda r: [(0, r), (r * 0.9, -r * 0.62), (-r * 0.9, -r * 0.62)]
for i in range(4):
    m = at(298, 56) @ Matrix.Rotation(math.radians(90 * i), 4, 'Z') @ Matrix.Translation((0, 7.7, 1.2))
    marks.append(plate('mark', tri(1.75), 0, 0.42, 'orange', holes=[tri(1.05)[::-1]], bevel=0.06, matrix=m))
arrow = tube('mark', [(X(354), Y(88), TOP + 1.5), (X(362), Y(88), TOP + 1.5), (X(366), Y(86.5), TOP + 1.5), (X(366), Y(80.5), TOP + 1.5), (X(362), Y(79), TOP + 1.5), (X(354), Y(79), TOP + 1.5)], 0.16, 'orange', seg=8)
tip = plate('mark', [(X(352), Y(79)), (X(356), Y(76)), (X(356), Y(82))], TOP + 1.4, TOP + 1.64, 'orange', bevel=0.04)

# pins on the far edge, seen with X running the other way
edge = on('front', (0, Y(0), 0))
def strip(n, x0, z=12.9):
    """`n` square sockets; x0 is the first one, counted along the front."""
    w = n * 2.54
    cut(body, plate('strip', rrect(-x0 - w + 1.27 - 0.35, z - 1.6, -x0 + 1.27 + 0.35, z + 1.6, 0.4), -0.35, 3, 'shell-white', bevel=0.01, matrix=edge))
    for i in range(n):
        u = -x0 - i * 2.54
        cut(body, plate('pin', rrect(u - 0.52, z - 0.52, u + 0.52, z + 0.52, 0.22, 3), -4, 1, 'dark', bevel=0.01, matrix=edge))
        if i:
            cut(body, plate('rib', rrect(u + 1.24, z - 1.6, u + 1.3, z + 1.6, 0.02), -0.5, 1, 'seam', bevel=0.001, matrix=edge))
strip(8, X(98))
strip(10, X(222))

# near edge: card slot
near = on('back', (0, Y(160), 0))
cut(body, plate('slot', rrect(X(281), 13.6, X(335), 16.9, 1.3), -0.7, 2, 'shell-white', bevel=0.01, matrix=near))
cut(body, plate('slot', rrect(X(284), 14.3, X(332), 16.2, 0.3), -5, 2, 'dark', bevel=0.01, matrix=near))
card = plate('card', rrect(X(284.6), 14.45, X(331.4), 15.55, 0.15), -5, -0.75, 'black', bevel=0.12, matrix=near)

# tail: USB-C, and the hole for a lanyard through the corner
tail = on('right', (X(399.6), 0, 0))
extra += usb_c(body, tail @ Matrix.Translation((Y(98), 14.8, 0)))
cut(body, plate('lanyard', rrect(X(377), 11.7, X(389), 14.9, 0.9), -4.2, 3, 'shell-white', bevel=0.01, matrix=near))
cut(body, plate('lanyard', rrect(Y(153), 11.7, Y(141), 14.9, 0.9), -5.2, 3, 'shell-white', bevel=0.01, matrix=tail))
extra.append(plate('peg', circle(X(386), Y(147), 1.25, 24), 11, 15.6, 'orange', bevel=0.05))

# nose: the infrared window follows the corner
ir = hull('ir', skin(0.14), 'gloss', bevel=0.7)
extra.append(cut(ir, plate('keep', rrect(-5.0, 5.6, 6.2, 16.6, 2.0), -14, 4, 'gloss', bevel=0.01, matrix=on('left', (X(0), 0, 0))), how='INTERSECT'))

# back: finger dish, the pad with three contacts, four screw holes
under = on('bottom', (0, 0, 0))
dish = lathe('dish', [(-4, 0), (-4, 7.4), (-1.5, 7.6), (-1.1, 7.8), (3, 7.9), (3, 0)], 'shell-white', under @ Matrix.Translation((-X(70), Y(88), 0)), 96)
cut(body, dish)
bump = plate('bump', fillet(P([(8, 80), (8, 96), (46, 112), (52, 104), (52, 72), (46, 64)]), 1.6), 0.15, 8, 'shell-white', bevel=1.3, seg=5)
cut(bump, hull('keep', skin(0.25), 'shell-white', bevel=0.7), how='INTERSECT')
extra.append(bump)
for x, z in ((61, 1.5), (40, 0.15), (18, 2.4)):
    extra.append(lathe('contact', [(-1.5, 0.75), (0.1, 0.72), (0.45, 0.5), (0.55, 0)], 'nickel', under @ Matrix.Translation((-X(x), Y(88), -z)), 24))
for x, y in ((64, 24), (51, 138), (360, 64), (359, 141)):
    cut(body, plate('screw-hole', circle(-X(x), Y(y), 1.55, 32), -9, 2, 'shell-white', bevel=0.01, matrix=under))
    extra.append(screw('bottom', (X(x), Y(y), 6.6), 1.45))
soften(body, 0.16, 2, 45)

decal('print-name', 'top', (X(136), Y(156), X(327), Y(118)), sheet(-68, 36, 200, 44), [body], step=0.7, material='print-fl-name')
decal('print-back', 'bottom', (-X(310), Y(86), -X(100), Y(26)), sheet(-116, -56, 220, 64), [body, bump], step=1, material='print-fl-back')
decal('print-dish', 'bottom', (-X(92), Y(90), -X(54), Y(74.5)), sheet(108, -6, 44, 20), [body], step=1, material='print-fl-dish')
decal('print-pins', 'front', (-X(330), 6.8, -X(76), 19.4), sheet(-132, -80, 260, 56), [body], step=1, material='print-fl-pins')
decal('print-card', 'back', (X(262), 12, X(278), 17.8), sheet(60, -72, 20, 26), [body], step=1, material='print-fl-card')

# the ring rocks on its middle, so it hangs on a pivot
rock = empty('k-pad', (X(298), Y(56), TOP))
pad = join('pad', [pad, *marks], rock)
ok.name, back = 'k-ok', join('k-back', [back, arrow, tip])
solid = join('flipper', [body, *extra])
build('flipper', [solid, pad, ok, back, card], 1024, 64, 12)
