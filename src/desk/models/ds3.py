"""Nintendo 3DS in black, lying open at Z = 0 with its lid unfolded flat. Drawn in quarter millimetres, as in prints.tsx."""
from kit import *

X, Y = lambda x: (x - 268) / 4, lambda y: (415 - y) / 4
R = lambda x0, y0, x1, y1, r: rrect(X(x0), Y(y1), X(x1), Y(y0), r)
T, AXIS = 12.4, 35.5          # the face of the lower half, and the line the lid turns on
ACROSS = lambda x: Matrix.Translation((x, AXIS, T)) @ Matrix.Rotation(math.radians(90), 4, 'Y')
extra, keys = [], []

# ---- lower half ----
case = lambda d: rrect(-66.5 + d, -36.2 + d, 66.5 - d, 34.6 - d, 6.4 - d, 10)
body = stack('body', pillow(case, 0, T, 1.9, 0.9), 'ds-black')
cut(body, plate('barrel', circle(0, 0, 3.8, 64), -70, 70, 'ds-black', bevel=0.01, matrix=ACROSS(0)), plate('above', rrect(-70, AXIS - 0.4, 70, 50, 0.1), T - 3.8, 30, 'ds-black', bevel=0.01))
cut(body, cut(plate('seam', rrect(-80, -50, 80, 50, 1), 8.4, 8.6, 'dark', bevel=0.01), plate('core', case(0.3), 0, 20, 'dark', bevel=0.01)))
extra.append(plate('bar', circle(0, 0, 3.5, 72), -54, 54, 'silver-dark', bevel=0.3, seg=3, matrix=ACROSS(0)))

deep = lambda o, d, m='ds-black': plate('cut', o, T - d, T + 4, m, bevel=0.01)
at = lambda x, y, z=T: Matrix.Translation((X(x), Y(y), z))
cut(body, deep(R(129, 294, 411, 552, 1.2), 0.5))
extra.append(plate('panel', R(130, 295, 410, 551, 1.1), T - 0.55, T + 0.12, 'piano', bevel=0.15, seg=3, holes=[R(141, 303, 395, 497, 0.4), R(133, 515, 409, 549, 0.5)]))
extra.append(plate('touch', R(140, 302, 396, 498, 0.4), T - 0.6, T - 0.2, 'gloss', bevel=0.05))
quad('screen-3ds-low', 'top', (0, 0, T - 0.12), (X(146), Y(491), X(390), Y(307)), 'screen')
quad('glass', 'top', (0, 0, T - 0.05), (X(142), Y(496), X(394), Y(304)), 'glass-screen')
for name, x0, x1 in (('select', 134, 224), ('home', 225, 317), ('start', 318, 408)):
    keys.append(plate(f'k-{name}', R(x0, 516, x1, 548, 0.4), T - 0.6, T + 0.05, 'piano-key', bevel=0.18, seg=3))
# circle pad: its rim swells out of the case without a step, because a thin wall seen from above breaks into dots
cut(body, deep(circle(X(67), Y(364), 9.2, 80), 3.2, 'dark'))
extra += [lathe('dish', [(-3.3, 0), (-3.3, 9.1), (-0.3, 9.1), (-0.9, 8.4), (-2.4, 7.2), (-2.6, 0)], 'ds-ring', at(67, 364), 80),
          lathe('lip', [(-0.2, 9.15), (-0.2, 11.4), (-0.05, 11.0), (0.1, 10.4), (0.18, 9.9), (0.16, 9.5), (0.02, 9.2), (-0.2, 9.15)], 'ds-black', at(67, 364), 96, close=False),
          lathe('stem', [(-2.8, 0), (-2.8, 4.2), (0.4, 3.6), (0.4, 0)], 'stick', at(67, 364), 40)]
keys.append(lathe('k-circle', [(0.2, 0), (0.2, 6.4), (0.45, 7.0), (0.95, 7.2), (1.4, 7.05), (1.65, 6.6), (1.62, 6.0), (1.35, 5.0), (1.2, 3), (1.15, 0)], 'pad-grey', at(67, 364), 80))
# direction pad
arm, half = 8.6, 2.75
cross = lambda g: [(X(67) + x, Y(472) + y) for x, y in fillet([(half + g, half + g), (half + g, arm + g), (-half - g, arm + g), (-half - g, half + g), (-arm - g, half + g), (-arm - g, -half - g), (-half - g, -half - g), (-half - g, -arm - g), (half + g, -arm - g), (half + g, -half - g), (arm + g, -half - g), (arm + g, half + g)], [0.25, 0.8, 0.8] * 4, 4)]
cut(body, deep(cross(0.28), 2.6, 'dark'))
pad = plate('dpad', cross(0), T - 2.4, T + 1.5, 'piano-key', bevel=0.75, seg=5)
for a in range(4):
    cut(pad, plate('mark', rrect(-0.24, 3.9, 0.24, 7.0, 0.1), 1.36, 3, 'pad-grey', bevel=0.01, matrix=at(67, 472) @ Matrix.Rotation(math.radians(90 * a), 4, 'Z')))
rock = empty('k-dpad', (X(67), Y(472), T))
adopt(pad, rock)
for name, x, y in (('x', 466, 339), ('y', 436, 371), ('a', 498, 371), ('b', 470, 402)):
    cut(body, deep(circle(X(x), Y(y), 3.95, 48), 2.6, 'dark'))
    keys.append(lathe(f'k-{name}', [(-2.5, 0), (-2.5, 3.65), (0.55, 3.65), (0.95, 3.52), (1.24, 3.2), (1.44, 2.7), (1.56, 1.9), (1.62, 0)], 'piano-key', at(x, y), 56))
cut(body, deep(R(430.4, 505.4, 450.6, 525.6, 1.1), 2, 'dark'))
keys += [plate('k-power', R(431.4, 506.4, 449.6, 524.6, 0.9), T - 1.8, T + 0.35, 'piano-key', bevel=0.25, seg=3)]

# ---- silver spine: card slot, stylus, infrared window, charger socket ----
spine = plate('spine', rrect(28.9, 0.02, 35.9, 8.5, 0.9, 5), -50, 50, 'silver', bevel=0.12, matrix=Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))))
cut(body, plate('bed', rrect(28.75, -5, 40, 8.65, 0.1), -50.15, 50.15, 'dark', bevel=0.01, matrix=Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))))
rear = on('front', (0, 35.9, 0))     # draws with -X to the right
S = lambda x0, z0, x1, z1, r: rrect(-x1, z0, -x0, z1, r)
sink = lambda o, d, mm=rear, m='dark': plate('sink', o, -d, 4, m, bevel=0.01, matrix=mm)
cut(spine, sink(S(-17.5, 1.7, 15.5, 6.1, 0.3), 6.2), sink(S(-42, 2.4, -34, 6.0, 0.3), 0.6), sink(circle(25.5, 4.1, 2.75, 40), 6.4), sink(S(28.6, 2.2, 37.4, 6.2, 0.5), 1.2), sink(S(30.6, 2.7, 35.4, 5.7, 0.4), 6))
wave = [(-19.5, 40), (-19.5, 33.4), (-15, 32.9), (-10, 31.3), (0, 30.3), (8, 31.2), (12.5, 32.9), (17.5, 33.4), (17.5, 40)]
cut(spine, plate('scoop', fillet(wave, [0.1, 1, 4, 8, 20, 8, 4, 1, 0.1], 6), -2, 1.72, 'silver', bevel=0.01), plate('scoop', fillet([(-22.4, 40), (-22.4, 32.6), (-28.6, 32.6), (-28.6, 40)], [0.1, 2.8, 2.8, 0.1], 8), -2, 2.4, 'silver', bevel=0.01))
extra.append(soften(spine, 0.15, 2, 45))
# What can be pulled out is as long as the real thing, and lies inside the case until then.
game = plate('game', S(-17, 2.0, 15, 5.8, 0.3), -33, -2.4, 'pad-grey', bevel=0.2, matrix=rear)
cut(game, plate('dent', S(-14, 5.45, 12, 9, 0.3), -30, -9, 'pad-grey', bevel=0.01, matrix=rear))
game = join('game', [game, plate('label', S(-13.6, 5.3, 11.6, 5.55, 0.2), -29.6, -9.4, 'orange', bevel=0.05, matrix=rear)])
stylus = lathe('stylus', [(-58, 0), (-57.6, 0.5), (-54, 0.95), (-53, 1.5), (-52, 1.9), (-9, 1.9), (-8.4, 2.4), (-0.7, 2.4), (-0.35, 2.15), (-0.2, 1.4), (-0.15, 0)], 'piano-key', rear @ Matrix.Translation((25.5, 4.1, 0)), 40)
extra += [plate('ir', S(-41.8, 2.6, -34.2, 5.8, 0.2), -0.6, -0.12, 'gloss', bevel=0.08, matrix=rear),
          plate('plug', S(31.6, 3.7, 34.4, 4.7, 0.1), -5.5, -1.4, 'black', bevel=0.05, matrix=rear)]
extra += [plate('pin', rrect(-33 + i * 0.8 - 0.2, 4.7, -33 + i * 0.8 + 0.2, 4.95, 0.02), -5.5, -1.6, 'solder-gold', bevel=0.02, matrix=rear) for i in range(-1, 2)]
# shoulder keys behind the corners
for side in (1, -1):
    zone = lambda g: plate('zone', [(51 - g, 28.4 - g), (90, 28.4 - g), (90, 60), (51 - g, 60)], 2.6 - g, 8.25 + g / 9, 'piano-key', bevel=0.01)
    k = cut(stack('shoulder', pillow(lambda d: case(d - 0.12), 0, T, 1.9, 0.9), 'piano-key'), zone(0), how='INTERSECT')
    gap = cut(zone(0.22), plate('keep', case(1.8), -1, 30, 'dark', bevel=0.01))
    cut(body, gap if side > 0 else mirror(gap))
    cut(k, plate('in', case(1.75), -1, 30, 'dark', bevel=0.01))
    k = soften(k if side > 0 else mirror(k), 0.35, 3, 45)
    k.name = 'k-r' if side > 0 else 'k-l'
    keys.append(k)

# ---- underside ----
under = on('bottom')
B = lambda x0, y0, x1, y1, r: rrect(X(x0), Y(y1), X(x1), Y(y0), r)
cut(body, cut(sink(B(18, 304, 518, 548, 2), 0.3, under, 'ds-black'), sink(B(19.4, 305.4, 516.6, 546.6, 1.7), 3, under, 'ds-black')))
cut(body, sink(B(194, 502, 352, 531, 0.4), 0.35, under, 'ds-black'))
for x, y in ((211, 517), (333, 517)):
    extra.append(lathe('foot', [(-0.6, 0), (-0.6, 1.55), (-0.1, 1.55), (0, 1.3), (0.02, 0)], 'pad-grey', on('bottom', (-X(x), Y(y), 0)), 32))
for x, y in ((50, 312), (122, 312), (402, 312), (478, 312)):
    cut(body, sink(circle(X(x), Y(y), 1.5, 28), 0.9, under))
    extra.append(screw('bottom', (-X(x), Y(y), 0.65), 1.35))

# ---- edges ----
low = on('back', (0, -36.2, 0))
cut(body, sink(circle(0, 5.0, 2.95, 48), 9, low))
extra += [lathe('phones', [(-8, 1.75), (-0.5, 1.75), (-0.1, 2.0), (0.05, 2.35), (0.05, 2.75), (-0.2, 2.95), (-8, 2.95)], 'jack', low @ Matrix.Translation((0, 5.0, 0)), 48, close=False), plate('phones-end', circle(0, 5.0, 2.9), -8.6, -7.6, 'dark', bevel=0.01, matrix=low)]
for x, m in ((478, 'amber'), (446, 'led-blue')):
    cut(body, sink(rrect(X(x) - 2.1, 5.2, X(x) + 2.1, 6.5, 0.6), 1, low))
    extra.append(plate('led', rrect(X(x) - 2.0, 5.3, X(x) + 2.0, 6.4, 0.5), -0.9, 0.02, m, bevel=0.12, seg=2, matrix=low))
cut(body, sink(rrect(X(60), 3.6, X(86), 6.9, 0.5), 1.4, low, 'ds-black'))
left, right = on('left', (-66.5, 0, 0)), on('right', (66.5, 0, 0))
# `left` draws with +X towards you. The card lies behind a flap.
cut(body, sink(rrect(-24.4, 2.4, -0.6, 7.6, 0.9), 1.2, left), sink(rrect(-24, 3.4, -1.0, 6.6, 0.3), 34, left))
flap = plate('flap', rrect(-24.15, 2.65, -0.85, 7.35, 0.7), -1.1, 0, 'ds-black', bevel=0.12, seg=2, matrix=left)
swing = empty('sd-door', (-66.2, 12.5, 2.7))
adopt(flap, swing)
sd = plate('sd', fillet([(-23.6, 1.2), (-1.4, 1.2), (-1.4, 29), (-5, 33), (-23.6, 33)], [0.8, 0.8, 0.5, 0.5, 0.8], 4), 3.9, 6.0, 'stick-duo', bevel=0.15, matrix=Matrix(((0, 1, 0, -66.5), (-1, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1))))
sd = join('sd', [sd, plate('label', rrect(-22, 5, -3, 24, 0.5), 5.9, 6.06, 'shell-white', bevel=0.02, matrix=Matrix(((0, 1, 0, -66.5), (-1, 0, 0, 0), (0, 0, 1, 0), (0, 0, 0, 1))))])
for name, mm, y0, y1, k0, k1 in (('volume', left, 3.6, 20.4, 7.4, 12.6), ('wifi', right, -12.4, -1.2, -6.4, -1.9)):
    cut(body, sink(rrect(y0, 4.3, y1, 7.5, 1.55), 1.0, mm))
    knob = plate(f'k-{name}', rrect(k0, 4.55, k1, 7.25, 1.2), -0.9, 0.55, 'piano-key', bevel=0.35, seg=3, matrix=mm)
    cut(knob, *[plate('rib', rrect(k0 + (k1 - k0) * f - 0.2, 4.9, k0 + (k1 - k0) * f + 0.2, 6.9, 0.1), 0.3, 2, 'piano-key', bevel=0.01, matrix=mm) for f in (0.35, 0.5, 0.65)])
    keys.append(knob)
cut(body, sink(circle(-16.8, 5.9, 0.8, 20), 1, right))
extra.append(lathe('led', [(-0.9, 0), (-0.9, 0.72), (-0.05, 0.7), (0.08, 0.4), (0.1, 0)], 'led-wifi', right @ Matrix.Translation((-16.8, 5.9, 0)), 20))
soften(body, 0.12, 2, 45)

# ---- lid ----
LY = lambda y: AXIS + 3.9 + (264 - y) / 4
L = lambda x0, y0, x1, y1, r: rrect(X(x0), LY(y1), X(x1), LY(y0), r)
Z0 = T - 8.3
def shell(d):
    w, y0, y1, r = 66.5 - d, AXIS + 3.9 + d, LY(0) - d, 7 - d
    a = [math.radians(90 * i / 10) for i in range(11)]
    return [(w - r + r * math.cos(t), y1 - r + r * math.sin(t)) for t in a] + [(-w + r - r * math.sin(t), y1 - r + r * math.cos(t)) for t in a] + [(-w, y0), (w, y0)]
lid = stack('lid', pillow(shell, Z0, T - 0.05, 2.2, 0.8), 'ds-black')
cut(lid, plate('face', L(10, 9, 526, 257, 5), T - 0.4, T + 3, 'ds-black', bevel=0.01))
F = T - 0.12
top = [plate('inner', L(10.6, 9.6, 525.4, 256.4, 4.9), T - 0.5, F, 'piano', bevel=0.12, seg=3)]
quad_parent = empty('lid-pivot', (0, AXIS, T))
quad('black', 'top', (0, 0, F + 0.04), (X(108), LY(239), X(424), LY(46)), 'screen-black', quad_parent)
quad('screen-3ds-top', 'top', (0, 0, F + 0.1), (X(114), LY(234), X(418), LY(51)), 'screen', quad_parent)
quad('glass', 'top', (0, 0, F + 0.16), (X(108), LY(239), X(424), LY(46)), 'glass-screen', quad_parent)
hole = lambda x, y, r, d: plate('hole', circle(X(x), LY(y), r, 24), F - d, T + 3, 'dark', bevel=0.01)
cut(top[0], *[hole(x + a, 132 + b, 0.55, 0.3) for x in (51, 476) for a, b in ((0, 0), (-13, 0), (13, 0), (0, -13), (0, 13))], hole(258, 27, 2.3, 0.3))
eye = lambda x, y, z=F: Matrix.Translation((X(x), LY(y), z))
top += [lathe('eye-ring', [(-0.3, 1.5), (0.06, 1.5), (0.1, 1.7), (0.1, 2.05), (0.02, 2.2), (-0.3, 2.2)][::-1], 'chrome-dark', eye(258, 27), 40, close=False), lathe('eye', [(-0.35, 0), (-0.35, 1.6), (-0.1, 1.5), (-0.02, 0.8), (0, 0)], 'glass-inner', eye(258, 27), 32)]
# knuckles that hold the lid to the hinge
for s in (1, -1):
    top.append(plate('knuckle', circle(0, 0, 3.6, 64), 54.3 if s > 0 else -66.2, 66.2 if s > 0 else -54.3, 'ds-black', bevel=0.6, seg=4, matrix=ACROSS(0)))
    top.append(plate('web', rrect(54.3 if s > 0 else -66.0, AXIS, 66.0 if s > 0 else -54.3, AXIS + 5, 0.1), T - 3.5, T - 0.4, 'ds-black', bevel=0.02))
# depth slider in the right edge
side = on('right', (66.5, 0, 0))
cut(lid, sink(rrect(LY(202), T - 4.6, LY(152), T - 1.6, 1.4), 1.3, side))
depth = adopt(plate('k-depth', rrect(LY(174), T - 4.3, LY(158), T - 1.9, 1.1), -1.2, 0.6, 'silver-dark', bevel=0.3, seg=3, matrix=side), quad_parent)
# outside: a polished sheet, two cameras
back = on('bottom', (0, 0, Z0))
O = lambda x0, y0, x1, y1, r: rrect(X(x0), LY(y1), X(x1), LY(y0), r)
cut(lid, sink(O(19, 13, 517, 251, 2.6), 0.35, back))
top.append(plate('sheet', O(19.8, 13.8, 516.2, 250.2, 2.4), -0.4, 0.06, 'ds-lid', bevel=0.14, seg=3, matrix=back))
drop_ = [(X(198) + 3.9 * math.cos(math.radians(a)), LY(26) + 3.9 * math.sin(math.radians(a))) for a in range(-105, 106, 10)] + [(X(156) + 1.9 * math.cos(math.radians(a)), LY(26) + 1.9 * math.sin(math.radians(a))) for a in range(100, 261, 16)]
top.append(plate('cam', drop_, -0.3, 0.42, 'piano-key', bevel=0.2, seg=3, matrix=back))
for x in (198, 328):
    m = back @ Matrix.Translation((X(x), LY(26), 0))
    if x == 328:
        top.append(plate('cam', circle(0, 0, 3.9, 56), -0.3, 0.42, 'piano-key', bevel=0.2, seg=3, matrix=m))
    top += [lathe('cam-ring', [(0.3, 2.15), (0.62, 2.2), (0.68, 2.4), (0.62, 2.75), (0.3, 2.85)][::-1], 'chrome-dark', m, 48, close=False), lathe('cam-glass', [(0.3, 0), (0.3, 2.3), (0.46, 2.2), (0.52, 1.2), (0.54, 0)], 'glass-inner', m, 40)]
lid = join('lid', [soften(lid, 0.12, 2, 45), *top])
adopt(lid, quad_parent)
decal('print-lid-face', 'top', (X(470), LY(200), X(524), LY(158)), sheet(202, -263.6, 54, 42), [lid], quad_parent, step=3, lift=0.02, material='print-ds-lid')

decal('print-face', 'top', (X(140), Y(548), X(520), Y(320)), sheet(-128, -95, 380, 228), [body, pad, *extra, *keys], step=1.2, material='print-ds-face')
decal('print-back', 'bottom', (X(110), Y(495), X(430), Y(318)), sheet(-158, -97, 320, 177), [body], step=4, material='print-ds-back')
decal('print-edge', 'back', (X(290), 1.4, X(490), 8), sheet(22, -32, 200, 26.4), [body], step=2, material='print-ds-edge')
decal('print-left', 'left', (0, 2.2, 24, 8), sheet(-96, -32, 192, 23.2), [body], step=1.5, material='print-ds-left')
decal('print-flap', 'left', (-23.9, 2.9, -1.1, 7.1), sheet(-96, -32, 192, 23.2), [flap], swing, step=1.5, material='print-ds-left')
decal('print-right', 'right', (-24, 2.2, 8, 8), sheet(-96, -32, 128, 23.2), [body], step=1.5, material='print-ds-right')

solid = join('ds3', [body, *extra])
build('ds3', [solid, lid, pad, flap, sd, game, stylus, depth, *keys], 2048, 48, 14, apart=[(swing, (-60, 0, 0)), (sd, (-120, 0, 0)), (game, (0, 90, -40)), (stylus, (0, 160, -40))])
