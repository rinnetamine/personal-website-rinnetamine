"""PSP-3006 in its normal black shell, lying on its back at Z = 0. Drawn in quarter millimetres, as in prints.tsx."""
from kit import *

X, Y = lambda x: (x - 339) / 4, lambda y: (143 - y) / 4
R = lambda x0, y0, x1, y1, r: rrect(X(x0), Y(y1), X(x1), Y(y0), r)
T, LOW, HIGH = 18.5, 6.1, 12.4   # thickness, and where the silver band runs
OUT_ = [(X(x), Y(y)) for x, y in svg('M104 5H574Q584 5 588 14L592 20Q632 22 654 58Q678 98 678 144Q678 190 654 232Q636 262 600 267Q590 270 586 278Q582 286 572 286H106Q96 286 92 278Q88 270 78 267Q42 262 24 232Q0 190 0 144Q0 98 24 58Q46 22 86 20L90 14Q94 5 104 5Z', 14)[0]]
inner = [(x * 0.9965, y * 0.992) for x, y in OUT_]
ALONG = on('back')

# Both halves bend towards the band at the grips.
FLAT, END = 66, 84.8
def drop(x, by):
    t = max(0, min(1, (abs(x) - FLAT) / (END - FLAT)))
    return by * (1 - math.sqrt(1 - t * t * 0.96))
xs = [-86] + [-END + i * (END - FLAT) / 56 for i in range(57)]
xs += [-x for x in xs[::-1]]
top_z, low_z = lambda x: T - drop(x, 4.4), lambda x: drop(x, 4.4)
front = cut(plate('front', OUT_, HIGH, T + 1, 'piano', bevel=0.01), plate('bend', [(x, top_z(x)) for x in xs] + [(86, 0), (-86, 0)], -50, 50, 'piano', bevel=0.01, matrix=ALONG), how='INTERSECT')
rear = cut(plate('rear', OUT_, -1, LOW, 'piano', bevel=0.01), plate('bend', [(x, low_z(x)) for x in xs] + [(86, 20), (-86, 20)], -50, 50, 'piano', bevel=0.01, matrix=ALONG), how='INTERSECT')
soften(front, 1.5, 5, 30)
soften(rear, 1.7, 5, 30)
band = plate('band', inner, LOW - 0.3, HIGH + 0.3, 'silver', bevel=0.02)
extra, keys = [], []   # keys move, so each stays a part of its own

# ---- front ----
deep = lambda o, d, m='piano', x=0: plate('cut', o, top_z(x) - d, T + 4, m, bevel=0.01)
line = lambda a, b, d=0.25: cut(deep(a, d), plate('core', b, 0, T + 9, 'piano', bevel=0.01))
cut(front, line(R(136, 7, 544, 243, 0.9), R(136.8, 7.8, 543.2, 242.2, 0.8)))
quad('black', 'top', (0, 0, T + 0.04), (X(146), Y(239), X(535), Y(13)), 'screen-black')
quad('screen-psp', 'top', (0, 0, T + 0.1), (X(150), Y(234), X(531), Y(18)), 'screen')
quad('glass', 'top', (0, 0, T + 0.16), (X(138), Y(241), X(542), Y(9)), 'glass-screen')

at = lambda x, y, z=None: Matrix.Translation((X(x), Y(y), top_z(X(x)) if z is None else z))
key = lambda g: fillet([(-3.05 - g, 6.55 + g), (3.05 + g, 6.55 + g), (3.05 + g, 1.0), (0, -2.05 - g), (-3.05 - g, 1.0)], [1.1, 1.1, 0.9, 0.7, 0.9], 5)
for a in range(4):
    m = at(70, 122) @ Matrix.Rotation(math.radians(90 * a), 4, 'Z') @ Matrix.Translation((0, 4.7, 0))
    cut(front, plate('hole', key(0.28), -3, 5, 'dark', bevel=0.01, matrix=m))
    k = plate(f"k-{('up', 'left', 'down', 'right')[a]}", key(0), -3, 1.75, 'piano-key', bevel=0.62, seg=5, matrix=m)
    cut(k, lathe('dish', [(1.45, 0), (1.55, 1.6), (1.8, 2.35), (4, 2.4), (4, 0)], 'piano-key', m @ Matrix.Translation((0, 2.4, 0)), 40))
    keys.append(soften(k, 0.12, 2, 40))
for name, x, y in (('triangle', 608, 80), ('square', 571, 119), ('circle', 651, 119), ('cross', 615, 158)):
    cut(front, plate('hole', circle(0, 0, 4.85, 56), -3, 5, 'dark', bevel=0.01, matrix=at(x, y)))
    keys.append(lathe(f'k-{name}', [(-3, 0), (-3, 4.6), (1.1, 4.6), (1.5, 4.46), (1.8, 4.1), (1.98, 3.5), (2.04, 2.6), (2.06, 1.4), (2.06, 0)], 'piano-key', at(x, y), 64))
cut(front, plate('hole', circle(0, 0, 7.6, 72), -3.4, 5, 'dark', bevel=0.01, matrix=at(74, 216)))
extra += [lathe('rim', [(-0.5, 7.7), (0.12, 7.7), (0.28, 7.5), (0.2, 7.2), (-1.5, 6.9), (-1.5, 7.7)], 'piano-key', at(74, 216), 72, close=False),
          lathe('stem', [(-3.3, 0), (-3.3, 7), (-2.6, 7), (-2.2, 3.5), (1.4, 3.2), (1.4, 0)], 'stick', at(74, 216), 48)]
nub = lathe('k-nub', [(0.9, 0), (0.9, 5.4), (1.15, 5.95), (1.6, 6.1), (2.2, 5.95), (2.6, 5.4), (2.72, 4.6), (2.55, 3), (2.45, 0)], 'rubber', at(74, 216), 72)
keys.append(nub)
pills = [('home', 148, 38), ('quieter', 204, 26), ('louder', 252, 26), ('display', 428, 26), ('note', 460, 26), ('select', 504, 42), ('start', 550, 38)]
cut(front, plate('bar', R(122, 246.5, 572, 265.5, 2.35), T - 0.35, T + 3, 'piano', bevel=0.01))
for name, x, w in pills:
    cut(front, plate('hole', R(x - w / 2 - 0.8, 247.4, x + w / 2 + 0.8, 264.6, 2.1), T - 2, T + 3, 'dark', bevel=0.01))
    keys.append(plate(f'k-{name}', R(x - w / 2, 248.2, x + w / 2, 263.8, 1.9), T - 2, T + 0.42, 'piano-key', bevel=0.5, seg=5))
cut(front, plate('mic', R(284, 256, 293, 258, 0.2), T - 1.5, T + 2, 'dark', bevel=0.01))
for (x, y), m in (((663, 191), 'jack-green'), ((653, 223), 'amber')):
    extra.append(lathe('led', [(-0.5, 0.5), (0.1, 0.48), (0.2, 0.3), (0.22, 0)], m, at(x, y), 20))

# ---- top edge ----
top = on('front', (0, 34.4, 0))
u = lambda x: -X(x)
sink = lambda o, d, mm, m='dark': plate('sink', o, -d, 5, m, bevel=0.01, matrix=mm)
box = lambda x0, z0, x1, z1, r: rrect(u(x1), z0, u(x0), z1, r)
M = 9.3
for x in (126, 232, 412, 550):
    cut(band, sink(rrect(u(x) - 0.09, 0, u(x) + 0.09, 20, 0.04), 0.35, top, 'seam-dark'))
cut(band, sink(box(343, 7.6, 377, 11.6, 0.7), 7, top), sink(box(333, 7.7, 339, 11.0, 0.4), 3, top), sink(box(381, 7.7, 387, 11.0, 0.4), 3, top), *[sink(circle(u(x), M, 1.85, 32), 6, top) for x in (277, 445)], sink(box(178, 6.9, 224, 11.9, 0.7), 0.9, top, 'silver'))
extra += [plate('usb', box(343, 7.6, 377, 11.6, 0.7), -6, -0.05, 'nickel', holes=[box(344.4, 7.95, 375.6, 11.25, 0.45)], bevel=0.05, matrix=top), plate('usb-tongue', box(349, 9.2, 371, 10.2, 0.1), -6, -1, 'black', bevel=0.05, matrix=top), plate('usb-end', box(343, 7.6, 377, 11.6, 0.7), -7, -5.8, 'dark', bevel=0.01, matrix=top)]
slide = plate('k-wlan', box(184, 7.3, 219, 11.5, 0.6), -0.8, 0.45, 'silver-bright', bevel=0.2, seg=3, matrix=top)
studs = [lathe('stud', [(0.3, 0.42), (0.6, 0.38), (0.72, 0.2), (0.74, 0)], 'silver-bright', top @ Matrix.Translation((u(188 + i * 5.4), 8.2, 0)), 16) for i in range(6)]
keys.append(join('k-wlan', [slide, *studs]))
for x in (304, 416):
    cut(band, sink(circle(u(x), 11.0, 1.45, 24), 0.8, top))
    extra.append(screw('front', (X(x), 34.0, 11.0), 1.25, 'nickel'))
# shoulder keys: smoky plastic that wraps the corners between both halves
for side in (1, -1):
    shoulder = plate('k-r' if side > 0 else 'k-l', [(x * 1.004, y * 1.012) for x, y in OUT_], LOW - 0.25, HIGH + 0.25, 'smoke', bevel=0.4, seg=3)
    keep = lambda g: [(X(122) + g, 20), (X(122) + g, 40), (-90, 40), (-90, 24.6 - g), (-74, 24.6 - g), (-60, 20)]
    zone, gap = plate('zone', keep(0), 0, 20, 'smoke', bevel=0.01), plate('gap', keep(0.18), LOW - 0.5, HIGH + 0.5, 'dark', bevel=0.01)
    if side < 0:
        mirror(zone), mirror(gap)
    keys.append(soften(cut(shoulder, zone, how='INTERSECT'), 0.2, 2, 45))
    cut(band, gap)

# ---- lower edge ----
low = on('back', (0, -35.7, 0))
cut(rear, sink(circle(X(110), 3.6, 1.85, 36), 9, low), sink(rrect(X(122), 2.2, X(154), 4.9, 0.4), 4, low))
extra += [lathe('jack', [(-8, 1.7), (-0.6, 1.7), (-0.4, 1.95), (-8, 1.95)], 'jack', low @ Matrix.Translation((X(110), 3.6, 0)), 36, close=False), plate('remote', rrect(X(126), 3.2, X(150), 3.9, 0.1), -4, -1, 'black', bevel=0.05, matrix=low)]
dc = low @ Matrix.Translation((X(604), 13.6, -5.0))
cut(front, plate('dc', circle(0, 0, 2.9, 40), -9, 9, 'dark', bevel=0.01, matrix=dc))
extra += [lathe('dc-ring', [(-8, 2.0), (-0.9, 2.0), (-0.7, 2.2), (-0.7, 2.6), (-0.9, 2.85), (-8, 2.85)], 'amber', dc, 40, close=False), plate('dc-end', circle(0, 0, 2.9), -8.4, -7.5, 'dark', bevel=0.01, matrix=dc), lathe('dc-pin', [(-8, 0.75), (-1.6, 0.75), (-1.35, 0.55), (-1.3, 0)], 'nickel', dc, 24)]
cut(band, sink(rrect(X(350) - 0.09, 0, X(350) + 0.09, 20, 0.04), 0.35, low, 'seam-dark'), sink(circle(X(352), 7.6, 0.6, 20), 2, low))
# strap hole in the lower left corner
cut(band, plate('strap', fillet([(-80, -27.5), (-73, -32.2), (-66, -33.0), (-60.5, -36), (-66, -40), (-90, -34)], 0.8), LOW + 1.2, HIGH - 1.4, 'dark', bevel=0.01))

# ---- ends: Memory Stick door on the left, power slider on the right ----
wall = lambda: plate('wall', [(x * 0.981, y * 0.955) for x, y in inner], -5, 30, 'dark', bevel=0.01)
flap = band.copy()
flap.data = band.data.copy()
bpy.context.collection.objects.link(flap)
flap.name = 'flap'
cut(flap, plate('zone', rrect(-95, -3.67, -60, 22.4, 0.01), 0, 20, 'silver', bevel=0.01), how='INTERSECT')
cut(flap, wall())
cut(band, cut(plate('zone', rrect(-95, -3.75, -60, 22.55, 0.01), 0, 20, 'black', bevel=0.01), wall()), plate('slot', rrect(-95, -1.4, -64, 19.4, 0.01), 8.2, 10.4, 'dark', bevel=0.01))
stick = plate('stick', rrect(-79.2, -1, -66, 19, 0.8), 8.5, 10.1, 'stick-duo', bevel=0.15)
soften(flap, 0.12, 2, 45)
cut(band, plate('seam', rrect(-90, -3.85, -84.2, -3.67, 0.03), 0, 20, 'seam-dark', bevel=0.01))
end = Matrix.Translation((X(669.5), Y(200), 0)) @ Matrix.Rotation(math.radians(-17), 4, 'Z') @ on('right')
cut(band, plate('well', rrect(-7.4, 6.9, 7.4, 11.6, 1.3), -1.2, 5, 'silver', bevel=0.01, matrix=end))
knob = plate('k-power', rrect(-4.6, 7.3, 4.6, 11.2, 0.9), -1.15, 0.75, 'silver-bright', bevel=0.4, seg=4, matrix=end)
cut(knob, *[plate('mark', o, 0.55, 3, 'dark', bevel=0.01, matrix=end) for o in ([(3.0, 9.25), (1.2, 10.1), (1.2, 8.4)], circle(-0.4, 9.25, 0.34, 16), circle(-1.8, 9.25, 0.34, 16))])
keys.append(knob)

# ---- back: battery cover, disc door, disc ----
cut(rear, plate('groove', rrect(34.55, -50, 34.9, 50, 0.05), -5, 0.55, 'dark', bevel=0.01), plate('groove', rrect(-38.0, -50, -37.75, 50, 0.05), -5, 0.55, 'dark', bevel=0.01))
door = rear.copy()
door.data = rear.data.copy()
bpy.context.collection.objects.link(door)
door.name = 'door'
cut(door, plate('zone', rrect(-37.7, -50, 34.5, 50, 0.3), -5, 1.9, 'piano', bevel=0.01), how='INTERSECT')
cut(rear, plate('zone', rrect(-37.9, -50, 34.7, 50, 0.3), -5, 2.0, 'black', bevel=0.01), plate('well', rrect(1.75 - 33, -31.6, 1.75 + 33, 31.6, 3), -5, 5.6, 'black', bevel=0.01))
soften(door, 0.14, 2, 45)
under = on('bottom', (1.75, 0, 0))
ring = lambda r0, r1, h, m: lathe('ring', [(-0.4, r0), (h - 0.1, r0), (h, r0 + 0.12), (h, r1 - 0.12), (h - 0.1, r1), (-0.4, r1)][::-1], m, under, 128, close=False)
hinge = empty('door-pivot', (0, -34.6, 1.0))
door = join('door-solid', [door, ring(24.0, 26.4, 0.16, 'chrome')])
adopt(door, hinge)
decal('print-door', 'bottom', (-36, -34, 36, 34), sheet(-144, -136, 288, 272), [door], hinge, step=2, lift=0.03, material='print-psp-door')
disc = empty('disc', (1.75, 0, 3.0))
face = on('bottom', (1.75, 0, 3.0))
caddy = plate('caddy', rrect(1.75 - 32.4, -31.2, 1.75 + 32.4, 31.2, 6), 2.3, 5.5, 'caddy', holes=[circle(1.75, 0, 29.4, 96)], bevel=0.35, seg=3)
extra += [caddy, plate('caddy-floor', circle(1.75, 0, 29.6, 96), 4.4, 5.2, 'black', bevel=0.01)]
plateau = lathe('disc-solid', [(-0.5, 0), (-0.5, 29.0), (0, 29.0), (0, 0)], 'silver-bright', face, 128)
hub = lathe('hub', [(-0.1, 6.2), (0.35, 6.2), (0.5, 6.0), (0.5, 2.2), (0.2, 2.0), (0.2, 0)], 'chrome', face, 64)
label = quad('print-disc', 'bottom', (0, 0, 2.96), (-30.75, -29, 27.25, 29), 'print-psp-disc')
spun = join('disc-body', [plateau, hub])
adopt(spun, disc), adopt(label, disc)
held = []
for x, y in ((640, 40), (650, 222), (42, 176)):
    bx, z = (x - 339) / 4, low_z((x - 339) / 4)
    cut(rear, lathe('hole', [(-2, 1.35), (6, 1.35)], 'dark', on('bottom', (-bx, Y(y), z)), 28))
    (held if -bx > 35 else extra).append(screw('bottom', (-bx, Y(y), z + 0.45), 1.25))
# battery cover, and the battery under it
skin = plate('skin', [(x, low_z(x) + 1.5) for x in xs] + [(86, -20), (-86, -20)], -50, 50, 'black', bevel=0.01, matrix=ALONG)
cut(skin, plate('zone', rrect(34.95, -60, 95, 60, 0.01), -30, 30, 'black', bevel=0.01), how='INTERSECT')
cover, keep = rear.copy(), skin.copy()
cover.data, keep.data = rear.data.copy(), skin.data.copy()
for o in (cover, keep):
    bpy.context.collection.objects.link(o)
cover.name = 'cover'
cut(cover, keep, how='INTERSECT')
cut(rear, skin, plate('well', rrect(38, -27, 72, 27, 2), -5, 5.6, 'black', bevel=0.01))
battery = plate('battery', rrect(38.6, -26.4, 71.4, 26.4, 2), 1.9, 5.4, 'cell-grey', bevel=0.4)
soften(cover, 0.12, 2, 45)
cover = join('cover', [cover, *held])

decal('print-front', 'top', (X(20), Y(268), X(676), Y(30)), sheet(-319, -113, 656, 238), [front, *extra, *keys], step=0.8, material='print-psp-front')
decal('print-back', 'bottom', (38.5, -33.6, 80, 34), sheet(-336, -136, 656, 272), [rear], step=1.6, material='print-psp-back')
decal('print-top', 'front', (u(620), LOW, u(60), HIGH), sheet(-284, -50, 568, 26), [band, *extra, *keys], step=1, material='print-psp-top')
decal('print-bottom', 'back', (X(90), LOW + 0.2, X(600), HIGH - 0.2), sheet(-250, -50, 520, 26), [band], step=1, material='print-psp-bottom')
swing = empty('stick-door', (-78.6, 22.4, 9.3))
adopt(flap, swing)
decal('print-left', 'left', (-20, LOW + 0.2, 3, HIGH - 0.2), sheet(-80, -50, 92, 26), [flap], swing, step=1, material='print-psp-left')

solid = join('psp', [front, rear, band, *extra])
build('psp', [solid, door, spun, *keys, flap, stick, cover, battery], 2048, 48, 14, apart=[(hinge, (0, 0, -60)), (swing, (-40, 0, 0)), (cover, (60, 0, -60))])
