"""Switch Lite, coral. Lying on its back at Z = 0, screen up. Drawn in quarter millimetres, as in prints.tsx."""
from kit import *

X, Y = lambda x: (x - 416) / 4, lambda y: (182 - y) / 4
R = lambda x0, y0, x1, y1, r: rrect(X(x0), Y(y1), X(x1), Y(y0), r)
T, W, H = 13.9, 104.0, 45.5

def outline(d, grow=0.0, n=14):
    """The body, `d` smaller all round. Corners are a little squarer than a circle."""
    w, h, r = W - d + grow, H - d + grow, 22.5 - d + grow
    pts = []
    for cx, cy, a in ((w - r, h - r, 0), (r - w, h - r, 90), (r - w, r - h, 180), (w - r, r - h, 270)):
        for i in range(n + 1):
            t = math.radians(a + 90 * i / n)
            c, s = math.cos(t), math.sin(t)
            pts.append((cx + r * math.copysign(abs(c) ** 0.93, c), cy + r * math.copysign(abs(s) ** 0.93, s)))
    return pts
body = stack('body', pillow(outline, 0, T, 4.2, 1.7), 'coral')
extra = []
keys = []   # what moves by itself
deep = lambda o, d, m='coral', b=0.01: plate('cut', o, T - d, T + 4, m, bevel=b)

# front: one clear panel over the screen and its coral frame
cut(body, deep(R(119.4, 19.4, 694.6, 352.6, 3.1), 0.9, 'coral'))
extra.append(plate('panel', R(120, 20, 694, 352, 3.0), T - 0.95, T + 0.06, 'coral-gloss', bevel=0.12, seg=3))
quad('black', 'top', (0, 0, T + 0.1), (X(160), Y(322), X(660), Y(42)), 'screen-black')
quad('screen-switch', 'top', (0, 0, T + 0.16), (X(170), Y(316), X(646), Y(48)), 'screen')
quad('glass', 'top', (0, 0, T + 0.22), (X(123), Y(349), X(691), Y(23)), 'glass-screen')

# keys, each in a hole of its own
at = lambda x, y, z=T: Matrix.Translation((X(x), Y(y), z))
def key(x, y, r, h, name):
    cut(body, deep(circle(X(x), Y(y), r + 0.28, 64), 2.6))
    keys.append(lathe(name, [(-2.6, 0), (-2.6, r), (h - 0.55, r), (h - 0.2, r - 0.12), (h - 0.03, r - 0.42), (h + 0.02, r - 0.9), (h + 0.1, 0)], 'cream', at(x, y), 64))
for name, x, y in (('x', 752, 78), ('y', 719, 108), ('a', 784, 108), ('b', 752, 140)):
    key(x, y, 4.0, 1.75, f'k-{name}')
arm, half = 20.6 / 2, 6.5 / 2
cross = lambda g: [(half + g, half + g), (half + g, arm + g), (-half - g, arm + g), (-half - g, half + g), (-arm - g, half + g), (-arm - g, -half - g), (-half - g, -half - g), (-half - g, -arm - g), (half + g, -arm - g), (half + g, -half - g), (arm + g, -half - g), (arm + g, half + g)]
soft = lambda g: [(X(62) + x, Y(218) + y) for x, y in fillet(cross(g), [0.3, 0.9, 0.9] * 4, 4)]
cut(body, deep(soft(0.28), 2.6))
pad = plate('pad', soft(0), T - 2.5, T + 1.9, 'cream', bevel=0.35, seg=4)
tri = [(0, 1.35), (1.35, -0.8), (-1.35, -0.8)]
for i in range(4):
    cut(pad, plate('mark', tri, 1.68, 3, 'cream', bevel=0.01, matrix=at(62, 218) @ Matrix.Rotation(math.radians(90 * i), 4, 'Z') @ Matrix.Translation((0, 7.6, 0))))
cut(pad, lathe('dimple', [(1.9 - 0.35, 0), (1.9 - 0.25, 1.4), (1.9 + 0.05, 2.6), (3, 2.7), (3, 0)], 'cream', at(62, 218), 48))
soften(pad, 0.1)
rock = empty('k-pad', (X(62), Y(218), T))
adopt(pad, rock)
for name, o in (('minus', R(94, 40, 118, 47, 0.35)), ('plus', [(X(x), Y(y)) for x, y in ((708, 33), (716, 33), (716, 41), (724, 41), (724, 49), (716, 49), (716, 57), (708, 57), (708, 49), (700, 49), (700, 41), (708, 41))])):
    cut(body, deep([tuple(Vector(p) + (Vector(p) - Vector((X(106), Y(43.5)) if o[0][0] < 0 else (X(712), Y(45)))).normalized() * 0.16) for p in o], 1.5))
    keys.append(plate(f'k-{name}', o, T - 1.4, T + 0.75, 'cream', bevel=0.25, seg=3))
cut(body, deep(R(81, 288, 108, 315, 1.0), 2))
grab = plate('grab', R(82, 289, 107, 314, 0.8), T - 2, T + 0.9, 'cream', bevel=0.3, seg=3)
cut(grab, plate('ring', circle(X(94.5), Y(301.5), 1.95, 40), T + 0.72, T + 3, 'cream', bevel=0.01), )
keys.append(join('k-capture', [grab, lathe('dot', [(0.5, 1.6), (0.85, 1.55), (0.95, 1.2), (0.98, 0)], 'cream', at(94.5, 301.5), 40)]))
cut(body, deep(circle(X(714), Y(312), 4.45, 64), 2.6))
extra += [lathe('home-ring', [(-2.5, 3.65), (0.1, 3.65), (0.3, 3.8), (0.3, 4.1), (0.1, 4.25), (-2.5, 4.25)], 'home-ring', at(714, 312), 64, close=False)]
keys.append(lathe('k-home', [(-2.5, 0), (-2.5, 3.55), (0.75, 3.55), (0.98, 3.4), (1.05, 3.0), (1.08, 0)], 'cream', at(714, 312), 64))

# sticks: a dark bowl, and a neck with a dished cap that leans
sticks = []
for name, x, y in (('left', 66, 107), ('right', 757, 229)):
    cut(body, deep(circle(X(x), Y(y), 8.35, 96), 7))
    extra.append(lathe('bowl', [(0.15, 8.2), (0.15, 8.6), (-0.3, 8.75), (-0.6, 8.6), (-0.6, 8.3), (-6.6, 8.3), (-6.6, 0), (-5.6, 0), (-5.4, 4), (-4.4, 6.2), (-2.6, 7.4), (-0.4, 7.9), (0.1, 8.05)][::-1], 'stick', at(x, y), 96, close=False))
    neck = lathe('neck', [(-6, 5.6), (-3.6, 5.0), (-1.2, 4.0), (0.4, 3.5), (2.6, 3.5), (3.4, 4.2), (3.4, 0)], 'stick', at(x - 3, y - 1.5), 64)
    cap = lathe('cap', [(3.2, 0), (3.2, 4.4), (3.3, 6.6), (3.75, 7.5), (4.5, 7.85), (5.2, 7.85), (5.65, 7.7), (5.95, 7.25), (6.0, 6.75), (5.8, 6.3), (5.42, 6.0), (5.15, 5.2), (5.0, 3.5), (4.95, 0)], 'cream', at(x - 3, y - 1.5), 96)
    for a in range(0, 360, 90):
        cut(cap, plate('tick', rrect(-0.16, 6.35, 0.16, 7.6, 0.1), 5.72, 8, 'cream', bevel=0.01, matrix=at(x - 3, y - 1.5) @ Matrix.Rotation(math.radians(a), 4, 'Z')))
    lean = empty(f'stick-{name}', (X(x - 3), Y(y - 1.5), T - 4))
    adopt(join('cap', [cap, neck]), lean)
    sticks.append(cap)

def spline(pts, n):
    """An open curve through points, cut into n equal steps."""
    p = [Vector(q) for q in (pts[0], *pts, pts[-1])]
    fine = [0.5 * (2 * p[i] + (p[i + 1] - p[i - 1]) * t + (2 * p[i - 1] - 5 * p[i] + 4 * p[i + 1] - p[i + 2]) * t * t + (3 * p[i] - p[i - 1] - 3 * p[i + 1] + p[i + 2]) * t ** 3) for i in range(1, len(p) - 2) for t in (k / 24 for k in range(24))] + [p[-1]]
    run = [0]
    for i in range(1, len(fine)):
        run.append(run[-1] + (fine[i] - fine[i - 1]).length)
    out, k = [], 0
    for i in range(n + 1):
        want = run[-1] * i / n
        while k < len(run) - 2 and run[k + 1] < want:
            k += 1
        out.append(fine[k].lerp(fine[k + 1], (want - run[k]) / max(1e-6, run[k + 1] - run[k])))
    return out

def loft(name, rings, material):
    """Closed cross-sections with equal numbers of points, skinned one to the next and capped."""
    b = bmesh.new()
    v = [[b.verts.new(p) for p in r] for r in rings]
    for r, q in zip(v, v[1:]):
        for i in range(len(r)):
            b.faces.new((r[i], r[i - 1], q[i - 1], q[i]))
    b.faces.new(v[0])
    b.faces.new(v[-1][::-1])
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    m = bpy.data.meshes.new(name)
    b.to_mesh(m)
    return add(name, m, material)

def grip(side, n=72):
    """ZL or ZR: a crest that follows an S from the side to the upper edge, a foot under it, and the case rising to meet it."""
    inner = spline([(2.0, 19.4), (3.9, 15.8), (6.8, 13.0), (10.5, 11.3), (14.5, 10.7), (19, 10.5), (23.5, 9.8), (26.8, 8.0), (28.6, 5.4), (29.2, 2.6)], n)
    rim = [Vector((x + W, H - y)) for x, y in outline(0.1) if x < 22.4 - W and y > H - 18.8]
    outer = spline([(0.4, 18.9), *rim[::-1], (28.4, 0.1)], n)
    tall = spline([(0, 1.4), (0.1, 3.4), (0.24, 5.1), (0.45, 5.6), (0.8, 5.6), (0.93, 5.0), (1, 3.2)], n)
    place = lambda p, z: (side * (p.x - W), H - p.y, z)
    crest = [(0, 0), (0, .24), (.02, .38), (.06, .45), (.13, .47), (.165, .43), (.175, .22), (.2, .22), (.205, .78), (.22, .91), (.25, .98), (.29, 1), (.33, .985), (.37, .92), (.43, .78), (.52, .62), (.64, .46), (.78, .31), (.9, .18), (.97, .08), (1, 0)]
    trigger, ramps = [], []
    for i in range(n + 1):
        a, b, h = inner[i], outer[i], tall[i].y
        trigger.append([place(a, 5)] + [place(a.lerp(b, f), 4.3 - (h + 4.3) * z) for f, z in crest] + [place(b, 6)])
        out = (a - b).normalized()
        reach = 3 + 5.5 * math.sin(math.pi * min(1, i / n * 1.05)) ** 0.7
        ramps.append([place(a - out * 0.6, 5)] + [place(a - out * 0.6 + out * (reach + 0.6) * t, 0.03 - (h * 0.5) * (1 - t) ** 2.3) for t in (j / 14 for j in range(15))] + [place(a + out * reach, 1.2)])
    pocket = [place(p, 0)[:2] for p in [*inner, outer[-1] + Vector((0, -3)), *[p + (p - q).normalized() * 2 for p, q in zip(outer, inner)][::-1]]]
    cut(body, plate('pocket', pocket, -3, 4.5, 'coral', bevel=0.01))
    return loft('k-zl' if side == 1 else 'k-zr', trigger, 'cream'), loft('ramp', ramps, 'coral')

# shoulder keys. L and R wrap the corners, ZL and ZR stand up from the back.
for side in (1, -1):
    ring = lambda grow, inner, z0, z1, g, b: cut(plate('ring', outline(0, grow), z0, z1, 'cream', bevel=b, seg=4), plate('in', outline(inner), z0 - 1, z1 + 1, 'cream', bevel=0.01), plate('out', [(-130, -60), (130, -60), (130, 60), (X(108) + g, 60), (X(108) + g, 38), (-93, 38), (-93, 30.2 - g), (-130, 30.2 - g)], z0 - 1, z1 + 1, 'cream', bevel=0.01))
    gap = ring(3, 2.4, 5.45, 11.15, 0.2, 0.01)
    cut(body, gap if side == 1 else mirror(gap))
    l = ring(0.75, 2.2, 5.7, 10.9, 0, 0.8)
    l = soften(l if side == 1 else mirror(l), 0.25, 3)
    l.name = 'k-l' if side == 1 else 'k-r'
    z, ramp = grip(side)
    keys += [l, z]
    extra.append(ramp)

# top edge
edge = on('front', (0, H, 0))
E = lambda x0, z0, x1, z1, r: rrect(-X(x1), z0, -X(x0), z1, r)
slot = lambda o, d, m='dark', b=0.01, mm=edge, **k: plate('slot', o, -d, 2, m, bevel=b, matrix=mm, **k)
for x in (127, 716):
    cut(body, slot(circle(-X(x), 7.2, 0.95, 24), 3))
    extra.append(screw('front', (X(x), H - 0.9, 7.2), 0.85))
cut(body, slot(circle(-X(158), 7.2, 2.55, 40), 1.6), slot(E(183, 4.8, 249, 9.6, 2.4), 1.6))
keys.append(plate('k-power', circle(-X(158), 7.2, 2.3, 40), -1.6, 0.35, 'coral', bevel=0.3, seg=4, matrix=edge))
volume = plate('k-volume', E(184, 5.05, 248, 9.35, 2.15), -1.6, 0.4, 'coral', bevel=0.35, seg=4, matrix=edge)
cut(volume, *[plate('line', rrect(-X(x) - 0.12, 4, -X(x) + 0.12, 10, 0.05), 0.15, 2, 'coral', bevel=0.01, matrix=edge) for x in (206, 226)])
keys.append(volume)
for i in range(9):
    cut(body, slot(E(371 + i * 18.2, 3.6, 379 + i * 18.2, 9.4, 0.95), 5))
cut(body, slot(circle(-X(572), 7.0, 3.1, 48), 8))
extra += [lathe('jack', [(-8, 1.75), (-0.5, 1.75), (-0.1, 2.0), (0.06, 2.3), (0.06, 2.8), (-0.2, 3.1), (-8, 3.1)], 'jack', edge @ Matrix.Translation((-X(572), 7.0, 0)), 48, close=False), plate('jack-end', circle(-X(572), 7.0, 3), -8.4, -7.6, 'dark', bevel=0.01, matrix=edge)]
def door(name, outer, inner, hole, mm, pivot):
    """A piece of the case that swings out, with a slot behind it."""
    flap = cut(stack(f'{name}-flap', pillow(outline, 0, T, 4.2, 1.7), 'coral'), slot(inner, 1.0, 'coral', mm=mm), how='INTERSECT')
    cut(body, slot(outer, 1.15, 'coral', mm=mm), slot(hole, 40, mm=mm))
    return adopt(soften(flap, 0.1, 2, 45), empty(f'{name}-door', pivot))
card_flap = door('game', E(606, 2.4, 710, 9.8, 1.6), E(607, 2.6, 709, 9.6, 1.4), E(615, 4.3, 701, 7.9, 0.4), edge, (X(658), H - 0.4, 2.6))
game = plate('game', E(616, 4.5, 700, 7.7, 0.6), -32.5, -1.6, 'pad-grey', bevel=0.25, matrix=edge)
game = join('game', [game, plate('label', E(620, 7.5, 696, 7.82, 0.2), -27, -5, 'orange', bevel=0.05, matrix=edge)])

# lower edge
low = on('back', (0, -H, 0))
F = lambda x0, z0, x1, z1, r: rrect(X(x0), z0, X(x1), z1, r)
sd_flap = door('sd', F(692, 2.2, 772, 9.2, 1.4), F(693, 2.4, 771, 9.0, 1.2), F(708, 5.0, 756, 6.6, 0.2), low, (X(732), -H + 0.4, 2.4))
sd = plate('sd', F(710, 5.3, 754, 6.3, 0.2), -15.5, -1.4, 'black', bevel=0.12, matrix=low)
sd = join('sd', [sd, plate('label', F(714, 6.2, 750, 6.36, 0.1), -13, -5, 'shell-white', bevel=0.02, matrix=low)])
for x in (355, 472):
    cut(body, slot(circle(X(x), 6.8, 1.25, 28), 3, mm=low))
    extra.append(screw('back', (X(x), -H + 0.9, 6.8), 1.1))
extra += usb_c(body, low @ Matrix.Translation((X(413), 6.8, 0)))
for x0, x1 in ((56, 144), (684, 776)):
    cut(body, slot(F(x0, 10.6, x1, 11.7, 0.5), 3, mm=low))

# back
under = on('bottom', (0, 0, 0))
B = lambda x0, y0, x1, y1, r: rrect(X(x0), Y(y1), X(x1), Y(y0), r)
hole = lambda o, d, m='dark': plate('hole', o, -d, 6, m, bevel=0.01, matrix=under)
for x0, x1 in ((229, 368), (430, 570)):
    cut(body, hole(B(x0, 321, x1, 329, 1.0), 4))
cut(body, hole(B(383, 323, 415, 372, 1.0), 0.9, 'coral'), cut(hole(B(152, -30, 248, 22, 1.6), 0.4, 'coral'), hole(B(153, -40, 247, 21, 1.4), 2, 'coral')), cut(hole(B(74, 339, 140, 400, 1.4), 0.4, 'coral'), hole(B(75, 340, 139, 410, 1.2), 2, 'coral')))
for x, y in ((30, 84), (802, 84), (22, 288), (810, 288)):
    cut(body, hole(circle(X(x), Y(y), 1.35, 28), 2.6))
    extra.append(screw('bottom', (-X(x), Y(y), 1.1), 1.2))
soften(body, 0.14, 2, 45)

decal('print-front', 'top', (X(20), Y(332), X(812), Y(54)), sheet(-396, -128, 792, 278), [body, *extra, *keys], step=2, material='print-sw-front')
decal('print-back', 'bottom', (X(180), Y(316), X(640), Y(76)), sheet(-236, -106, 460, 240), [body], step=3, material='print-sw-back')
for name, x0, x1, y0, y1, onto, hung in (('top', 800, 712, -5.4, 11, [body, *extra, *keys], None), ('top', 604, 30, -5.4, 11, [body, *extra, *keys], None), ('game', 708, 608, 2.8, 9.4, [card_flap], card_flap.parent)):
    decal(f'print-{name}', 'front', (-X(x0), y0, -X(x1), y1), sheet(-384, -46, 770, 70), onto, hung, step=1.2, material='print-sw-top')
decal('print-flap', 'bottom', (X(98), Y(360), X(116), Y(341)), sheet(-318, 159, 18, 19), [body], step=1, material='print-sw-flap')

solid = join('switch', [body, *extra])
build('switch', [solid, pad, card_flap, game, sd_flap, sd, *sticks, *keys], 2048, 48, 14, apart=[(card_flap.parent, (0, 60, 0)), (game, (0, 120, 0)), (sd_flap.parent, (0, -60, 0)), (sd, (0, -100, 0))])
