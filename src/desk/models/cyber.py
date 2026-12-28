"""Cyber-shot DSC-T70, lying on its screen at Z = 0. Drawn in quarter millimetres, as in prints.tsx."""
from kit import *

X, Y = lambda x: (x - 180) / 4, lambda y: (113 - y) / 4
R = lambda x0, y0, x1, y1, r: rrect(X(x0), Y(y1), X(x1), Y(y0), r)
T, H, STEP = 18.4, 28.2, 2.2   # body, half its height, how far the screen side stands out
ALONG = on('back')             # draws in X and Z, runs along Y

# silver body, rolled over at the right end
body = plate('body', fillet([(-45, STEP), (-45, 4.6), (-39.2, 4.6), (-39.2, T), (45, T), (45, STEP)], [0.8, 0.2, 0.2, 0.1, 8, 2.6], 14), -H, H, 'silver', bevel=0.8, seg=4, matrix=ALONG)
cut(body, plate('round', [(-50, -H), (45 - 2.6, -H)] + rrect(-60, -H, 45, H, 2.6, 8)[-9:] + rrect(-60, -H, 45, H, 2.6, 8)[:9] + [(-50, H)], -5, 30, 'silver', bevel=0.01), how='INTERSECT')
strip = plate('strip', fillet([(-39.5, 4.8), (-39.5, T - 0.1), (-45, T - 0.1), (-45, 4.8)], [0.1, 0.4, 5.2, 0.5], 12), -H + 0.1, H - 0.1, 'piano', bevel=0.7, seg=4, matrix=ALONG)
extra = [strip, plate('trim', rrect(-39.5, 4.7, -39.15, T + 0.05, 0.05), -H + 0.05, H - 0.05, 'chrome', bevel=0.05, matrix=ALONG)]

# screen side: a raised plateau with sloping edges
B = lambda x0, y0, x1, y1, r: rrect(X(360 - x1), Y(y1), X(360 - x0), Y(y0), r)
back = hull('plateau', [(B(8, 20, 303, 199, 1.2), 0), (B(3, 3, 313, 223, 1.8), STEP + 0.1)], 'silver', 0.45, 4, 12)
under = on('bottom')
cut(back, plate('glass', B(13, 25, 296, 191, 1.2), -2, 0.35, 'silver', bevel=0.01))
extra += [back, plate('black', B(13.5, 25.5, 295.5, 190.5, 1.1), 0.12, 0.8, 'gloss', bevel=0.12, seg=3)]
quad('screen-cyber', 'bottom', (0, 0, 0.06), ((21 - 180) / 4, Y(185), (288 - 180) / 4, Y(31)), 'screen')
quad('glass', 'bottom', (0, 0, 0.0), ((15 - 180) / 4, Y(189), (294 - 180) / 4, Y(27)), 'glass-screen')
rest = plate('rest', B(317, 36, 361, 134, 1.6), 0.7, STEP + 0.3, 'silver-bright', bevel=0.5, seg=4)
cut(rest, plate('slot', B(335, 107, 345, 127, 1.24), -1, 4, 'dark', bevel=0.01))
soften(rest, 0.2, 3, 50)
extra.append(rest)
for i in range(18):
    extra.append(lathe('dot', [(0, 0.42), (0.16, 0.36), (0.25, 0.2), (0.28, 0)], 'silver-bright', under @ Matrix.Translation(((336 + (i % 2) * 8 - 180) / 4, Y(46 + (i >> 1) * 6.4), -0.72)), 16))

lens_from = len(extra)
# under the cover: lens, flash, lamp, microphones
face = lambda o, d, m='dark': plate('cut', o, T - d, T + 4, m, bevel=0.01)
well = R(30, 5, 322, 129, 1.2)
cut(body, face(well, 0.5, 'satin'))
F = T - 0.5
lx, ly = 28.6, 20.6
cut(body, face(rrect(lx - 5.6, ly - 5.6, lx + 5.6, ly + 5.6, 2.2, 8), 3))
extra += [plate('window', rrect(lx - 5.5, ly - 5.5, lx + 5.5, ly + 5.5, 2.1, 8), F - 2.4, F + 0.12, 'gloss', holes=[circle(lx, ly, 3.9, 64)], bevel=0.3, seg=4),
          lathe('ring', [(-1.6, 3.95), (-0.35, 3.95), (-0.1, 3.8), (-0.35, 3.45), (-1.5, 2.9), (-1.6, 2.7)][::-1], 'lens-ring', Matrix.Translation((lx, ly, F)), 64),
          lathe('front', [(-2.2, 3.4), (-1.35, 2.95), (-0.95, 2.0), (-0.8, 0.9), (-0.78, 0)], 'glass-inner', Matrix.Translation((lx, ly, F)), 64)]
cut(body, face(rrect(3.8, 17.9, 18.4, 23.5, 0.8), 2.4))
flash = plate('flash', rrect(3.95, 18.05, 18.25, 23.35, 0.7), F - 2, F + 0.02, 'flash', bevel=0.2, seg=3)
cut(flash, *[plate('rib', rrect(x, 18.6, x + 0.28, 22.8, 0.1), F - 0.16, F + 2, 'flash', bevel=0.01) for x in [4.7 + i * 0.68 for i in range(19)]])
extra.append(flash)
cut(body, face(circle(-1.2, 20.6, 1.5, 32), 2))
extra.append(lathe('lamp', [(-1.6, 0), (-1.6, 1.4), (-0.1, 1.4), (0.12, 1.1), (0.22, 0)], 'amber', Matrix.Translation((-1.2, 20.6, F)), 32))
cut(body, *[face(circle(-32 + i * 1.5, 23.4, 0.42, 16), 2) for i in range(4)])

# These parts are left out while the cover is shut: their steep walls would show through it as specks.
lens = extra[lens_from:]
del extra[lens_from:]

# top edge, read from behind the camera
u = lambda x: (x - 180) / 4
top = on('front', (0, H, 0))
sink = lambda o, d, mm, m='dark': plate('sink', o, -d, 3, m, bevel=0.01, matrix=mm)
MID = 9.6
cut(body, sink(circle(u(150), MID, 1.85, 40), 2, top), sink(rrect(u(177), MID - 1.6, u(201), MID + 1.6, 1.6, 8), 2, top), sink(rrect(u(222), MID - 2.75, u(272), MID + 2.75, 2.7, 10), 2, top), sink(rrect(u(280), MID - 2.9, u(322), MID + 2.9, 1.3), 3, top))
power = lathe('k-power', [(-2, 0), (-2, 1.7), (0.1, 1.7), (0.3, 1.5), (0.2, 0.7), (0.1, 0)], 'silver-bright', top @ Matrix.Translation((u(150), MID, 0)), 40)
pilot = lathe('pilot', [(0.05, 0.45), (0.2, 0.4), (0.26, 0)], 'jack-green', top @ Matrix.Translation((u(150), MID, 0)), 20)
play = plate('k-play', rrect(u(177.8), MID - 1.42, u(200.2), MID + 1.42, 1.4, 8), -1.8, 0.3, 'silver-bright', bevel=0.25, seg=3, matrix=top)
shutter = plate('k-shutter', rrect(u(222.8), MID - 2.55, u(271.2), MID + 2.55, 2.5, 10), -1.8, 0.85, 'silver-bright', bevel=0.45, seg=4, matrix=top)
zoom = plate('k-zoom', rrect(u(281), MID - 2.65, u(321), MID + 2.65, 1.1), -2.6, 1.5, 'silver-bright', bevel=0.5, seg=4, matrix=top)
cut(zoom, *[plate('groove', rrect(u(286 + i * 4.8) - 0.25, MID - 4, u(286 + i * 4.8) + 0.25, MID + 4, 0.1), 1.05, 3, 'silver-bright', bevel=0.01, matrix=top) for i in range(7)])
keys = [power, play, shutter, zoom]
adopt(pilot, power)
cut(body, *[sink(rrect(-60, z - 0.09, 60, z + 0.09, 0.05), 0.3, top, 'seam-dark') for z in (4.7, 14.6)])

# bottom edge: door, tripod socket, contacts, loudspeaker
low = on('back', (0, -H, 0))
v = lambda x: (x - 180) / 4
cut(body, sink(rrect(-60, 13.62, 60, 13.8, 0.05), 0.3, low, 'seam-dark'))
door = lambda g: rrect(v(34) - g, 3.4 - g, v(168) + g, 13.0 + g, 0.7)
cut(body, sink(door(0.15), 1.4, low), sink(rrect(v(38), 4.0, v(164), 12.4, 0.6), 24, low))
# behind it: the battery with its contacts, and the Memory Stick Duo in its slot
inside = [plate('cell', rrect(v(40), 4.3, v(136), 9.4, 0.7), -23, -2.4, 'cell-grey', bevel=0.3, matrix=low), plate('stick', rrect(v(42), 10.5, v(120), 12.0, 0.2), -22, -2.9, 'stick-duo', bevel=0.15, matrix=low),
          *[plate('pole', rrect(v(48 + i * 9), 5.6, v(53 + i * 9), 8.2, 0.2), -2.5, -2.3, 'solder-gold', bevel=0.05, matrix=low) for i in range(4)], plate('catch', rrect(v(142), 5.4, v(148), 11, 0.4), -6, -2.2, 'amber', bevel=0.2, matrix=low)]
hatch = empty('door', (0, -H + 0.2, 3.3))
panel = plate('door-panel', door(0), -1.4, 0.02, 'silver', bevel=0.15, matrix=low)
cut(panel, sink(rrect(v(141), 3.0, v(142.2), 14, 0.02), 0.5, low), sink(rrect(v(146), 4.6, v(163), 11.8, 0.6), 0.35, low, 'silver'))
soften(panel, 0.1, 2, 50)
lid = join('door-lid', [panel, plate('latch', rrect(v(149), 5.4, v(160), 11.0, 0.4), -0.5, 0.0, 'silver-bright', bevel=0.12, matrix=low)], hatch)
cut(body, sink(rrect(v(172), 3.0, v(207), 13.2, 3.4, 10), 0.7, low, 'satin'), sink(circle(v(190), 8.2, 3.15, 48), 9, low))
thread = [(-9, 3.4), (-9, 2.7)] + [(-8.4 + i * 0.32, 2.55 if i % 2 else 2.95) for i in range(25)] + [(-0.75, 3.0), (-0.55, 3.1), (-0.55, 3.5)]
extra += [lathe('socket', thread, 'chrome-dark', low @ Matrix.Translation((v(190), 8.2, 0)), 48, close=False), plate('end', circle(v(190), 8.2, 3.2), -9.4, -8.6, 'dark', bevel=0.01, matrix=low)]
cut(body, sink(rrect(v(232), 9.1, v(288), 12.9, 0.4), 2.6, low, 'black'))
extra += [plate('contact', rrect(v(238 + i * 3.7) - 0.24, 9.5, v(238 + i * 3.7) + 0.24, 11.0, 0.05), -2.7, -1.5, 'solder-gold', bevel=0.05, matrix=low) for i in range(13)]
cut(body, *[sink(circle(v(296 + i * 6), 5.8, 0.42, 16), 2, low) for i in range(5)])
soften(body, 0.12, 2, 45)

# the cover: one brushed sheet, bent round the end. It slides down.
bend = lambda r: [(37 + r * math.cos(math.radians(a)), T - 8 + r * math.sin(math.radians(a))) for a in range(90, 53, -3)]
cover = plate('cover', [(-38.4, T + 0.12)] + [(-38.4, T + 2.0)] + bend(10.0) + bend(8.12)[::-1], -40, 40, 'cover', bevel=0.01, matrix=ALONG)
cut(cover, plate('shape', fillet([(X(26.5), Y(126)), (X(26.5), Y(3)), (X(352), Y(3)), (X(345), Y(133))], [0.3, 0.3, 1.6, 1.8], 8), 0, 40, 'cover', bevel=0.01), how='INTERSECT')
soften(cover, 0.28, 3, 40)
pivot = empty('slide')
adopt(cover, pivot)
decal('print-cover', 'top', (X(222), Y(82), X(326), Y(58)), sheet(42, -55, 104, 24), [cover], pivot, step=3, material='print-cy-cover')
decal('print-front', 'top', (X(40), Y(212), X(190), Y(180)), sheet(-140, 67, 150, 32), [body], step=2, material='print-cy-front')
decal('print-lens', 'top', (-36, 18, -4, 22), sheet(-144, -88, 128, 16), [body], step=3, material='print-cy-lens')
decal('print-back', 'bottom', (u(28), Y(19), u(300), Y(5)), sheet(-152, -108, 272, 14), [body, back], step=1, material='print-cy-back')
decal('print-top', 'front', (u(130), 5, u(326), 14.3), sheet(-50, -57, 196, 37), [body, *extra, *keys], step=1.2, material='print-cy-top')
decal('print-bottom', 'back', (v(36), 3.6, v(292), 13.2), sheet(-144, -52, 256, 38), [body, *extra, lid], step=1.2, material='print-cy-bottom')

solid, lens = join('cyber', [body, *extra]), join('lens', lens)
stick = inside.pop(1)
fill = join('fill', inside)
build('cyber', [solid, lens, *keys, lid, fill, stick], 2048, 48, 14, apart=[(pivot, (0, 0, 60)), (hatch, (0, -60, 0))])
