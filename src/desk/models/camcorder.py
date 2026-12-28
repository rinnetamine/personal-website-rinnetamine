"""HDR-CX360VE with its fisheye. Lens towards +Y, screen side at -X, battery end at Y = 0, standing on Z = 0."""
from kit import *

FRONT = 108.0            # where the lens ring starts
AX, AZ = -2.5, 37.0      # lens axis
LID = (0.0, 87.0, 4.0, 57.5)   # closed lid: from the back end of the body to the hinge, and its height
PIVOT = (-26.8, 94.0, 35.0)    # the hinge the lid swings on, and the pin it turns on

along = lambda y=0: Matrix(((1, 0, 0, 0), (0, 0, 1, y), (0, 1, 0, 0), (0, 0, 0, 1)))  # XY outline to XZ, extruded along Y

# ---- body ----
SECTION = [(-21.5, 6), (-21.5, 57.6), (-20.2, 59.2), (-15, 62.6), (-9, 65), (-2.5, 66), (4, 65), (10.5, 62.2), (15.2, 57.8), (18.2, 52.2), (20.2, 45), (21.4, 36), (21.8, 26), (21.4, 14), (20, 6), (17, 2), (12, 0.6), (-17, 0.6), (-20.6, 2.4)]
def section(grow=0.0):
    c = smooth(SECTION[1:] + SECTION[:1], 5)
    # keep the screen side dead flat
    c = [(max(x, -21.5), z) for x, z in c]
    out = [c[0]]
    for q in c[1:]:
        if (Vector(q) - Vector(out[-1])).length > 0.45 and (Vector(q) - Vector(c[0])).length > 0.45:
            out.append(q)
    c = out
    m = Vector((0, 33))
    return [tuple(Vector(p) + (Vector(p) - m).normalized() * grow) for p in c]

shell = plate('shell', section(), 0, 103.2, 'plum', bevel=1.1, seg=3, matrix=along())
box = lambda x0, y0, z0, x1, y1, z1, r=0.6, m='black', b=0.2: plate('box', rrect(x0, y0, x1, y1, r), z0, z1, m, bevel=b)
side = lambda face, at, u0, v0, u1, v1, d0, d1, r=0.6, m='black', b=0.2, name='part': plate(name, rrect(u0, v0, u1, v1, r), d0, d1, m, bevel=b, matrix=on(face, at))
# left face runs u = -Y; helper takes Y and Z
left = lambda y0, z0, y1, z1, d0, d1, **k: side('left', (-21.5, 0, 0), -y1, z0, -y0, z1, d0, d1, **k)
right = lambda y0, z0, y1, z1, d0, d1, **k: side('right', (21.0, 0, 0), y0, z0, y1, z1, d0, d1, **k)

# seams, pockets and openings are really cut
ring = lambda y, w, d: cut(plate('groove', section(1), y, y + w, 'dark', bevel=0.01, matrix=along()), plate('core', section(-d), y - 1, y + w + 1, 'dark', bevel=0.01, matrix=along()))
top_only = lambda o, z: cut(o, box(-60, -20, -20, 60, 140, z, b=0.01))
cut(shell, top_only(ring(73.4, 0.7, 0.5), 52), top_only(ring(71.0, 0.7, 0.5), 52))
seam = plate('seam', rrect(15, 2, 30, 90, 0.2), 54.6, 55.1, 'dark', bevel=0.01)
cut(shell, seam)
cut(shell, plate('shoe-gap', rrect(-13.5, 75.1, 8.5, 101.6, 1.4), 63.2, 80, 'dark', bevel=0.01))
def arch(x0, x1, y0, y1, rise, n=16):
    """An outline with a bowed far end."""
    return [(x0, y0), (x1, y0)] + [(x1 + (x0 - x1) * i / n, y1 - rise + rise * math.sin(math.pi * i / n) ** 0.8) for i in range(n + 1)]
cut(shell, plate('panel-gap', arch(-11.85, 6.85, -5, 48.65, 3.6), 60.8, 80, 'dark', bevel=0.01))
cut(shell, side('back', (0, 0, 0), -11.8, 55.4, 6.8, 80, -1.2, 5, r=2, m='dark', b=0.01))
cut(shell, left(-5, 3.6, 87.4, 57.4, -1.4, 5, m='dark', b=0.01))                     # inner plate lies in here
cut(shell, left(85.6, 23.6, 102.6, 50.4, -5, 5, m='dark', r=1, b=0.01))              # room for the hinge arm to turn
cut(shell, right(-5, 28.6, 11.8, 42.8, -1.6, 5, m='dark', r=1.6, b=0.01))            # start/stop
cut(shell, right(19.4, 34.0, 31.4, 51.2, -7, 5, m='dark', r=0.8, b=0.01))
cut(shell, right(17.8, 32.2, 33, 53.0, -1.4, 5, m='dark', r=0.8, b=0.01))            # DC IN door
cut(shell, right(90.6, 33.4, 120, 53.6, -2.2, 5, m='dark', r=1.4, b=0.01))           # 17x plate
cut(shell, box(-20.4, -5, -5, 8.2, 92.4, 1.6, m='dark', b=0.01))                     # bottom plate
soften(shell, 0.18)

# the cover follows the roof: a slice of the same section, trimmed to its outline
def roof_piece(outline, y0, y1, name, material, sink=0.05):
    piece = plate(name, section(-sink), y0 - 2, y1 + 2, material, bevel=0.01, matrix=along())
    keep = plate('keep', outline, 60, 80, material, bevel=0.01)
    return cut(piece, keep, how='INTERSECT')
cover = roof_piece(rrect(-13.2, 75.4, 8.2, 101.3, 1.2), 75, 101, 'cover', 'plum')
cut(cover, plate('notch', [(-6.2, 103), (-7.4, 99.6), (2.4, 99.6), (1.2, 103)], 62, 80, 'plum', bevel=0.01))
soften(cover, 0.3, 3)
notch = roof_piece([(-6.0, 101.2), (-7.0, 99.8), (2.0, 99.8), (1.0, 101.2)], 97, 102, 'notch', 'black', 0.9)
# accessory shoe mark, raised a little: a slanted hook with a dot
mm = lambda pts: [(-1 + (x - 285) / 78, 84.8 - (y - 985) / 78) for x, y in pts]
mark = [mm([(205, 930), (500, 915), (500, 1195), (265, 1210), (290, 1130), (350, 1105), (360, 1020), (340, 975), (300, 985), (195, 1215), (75, 1200)]), mm(circle(440, 838, 58, 24))]
for shape in mark:
    big = [tuple(Vector(p) + (Vector(p) - sum((Vector(q) for q in shape), Vector((0, 0))) / len(shape)).normalized() * 0.16) for p in shape]
    cut(cover, cut(plate('moat', big, 60, 80, 'dark', bevel=0.01), plate('core', shape, 59, 81, 'plum', bevel=0.01), plate('under', section(-0.3), 70, 105, 'plum', bevel=0.01, matrix=along())))
# polished band across the roof between the two seams
chrome_seam = top_only(plate('seam-band', section(0.03), 71.75, 73.35, 'chrome', bevel=0.12, matrix=along()), 52.1)

# one satin plate, inset in the roof, that carries everything behind the lens end
C = -2.5
plate_o = arch(-11.6, 6.6, -4, 48.4, 3.6)
panel = roof_piece(plate_o, 0.2, 48, 'panel', 'gunmetal', 0.1)
cut(panel, box(-40, -20, 0, 40, 0.15, 90, m='gunmetal', b=0.01))
def lens(name, y, z, half, wide, high, bow):
    """A polished bump, pointed at both ends and bent like a smile."""
    o = lathe(name, [(math.sin(math.radians(a)), math.cos(math.radians(a))) for a in range(-90, 91, 6)], 'chrome', None, 64)
    for v in o.data.vertices:
        x, w, h = v.co
        thin = 1 - x * x
        v.co = (C + x * half, y + w * wide * math.sqrt(max(0, thin)) + bow * thin, z - 0.9 * (x * half / 9) ** 2 + h * high)
    return o
slot_o = [(C - 7.2, 20.0), (C + 7.2, 20.0)] + [(C + 7.2 - 14.4 * i / 14, 30.6 + 1.7 * math.sin(math.pi * i / 14)) for i in range(15)]
grown = [(C + (x - C) * 1.09, 26 + (y - 26) * 1.11) for x, y in slot_o]
cut(panel, plate('slot', grown, 62.0, 80, 'dark', bevel=0.01))
slot_rim = cut(roof_piece(grown, 17, 35, 'slot-rim', 'chrome-dark', 0.02), plate('open', slot_o, 58, 82, 'chrome-dark', bevel=0.01))
soften(slot_rim, 0.22, 3)
crest = lens('crest', 33.5, 65.7, 6.9, 1.35, 0.6, 2.3)
lip = lens('lip', 19.3, 65.7, 5.6, 1.0, 0.6, -0.7)
# recesses round the two buttons; the second one runs out over the back edge
cut(panel, plate('photo-hole', rrect(C - 5.6, 11.2, C + 5.6, 16.4, 2.6), 63.2, 80, 'dark', bevel=0.01))
cut(panel, plate('mode-step', rrect(C - 5.9, -6, C + 5.9, 8.5, 0.9), 65.0, 80, 'gunmetal', bevel=0.01))
cut(panel, plate('mode-hole', rrect(C - 5.1, 4.3, C + 5.1, 7.9, 1.0), 62.6, 80, 'dark', bevel=0.01))
soften(panel, 0.28, 3)
# the shallow dish is a piece of its own, so that its rim stays crisp
DISH = Matrix.Translation((C, 41.4, 0)) @ Matrix.Diagonal((1, 0.72, 1, 1))
cut(panel, plate('dish-hole', [tuple((DISH @ Vector((x, y, 0))).xy) for x, y in circle(0, 0, 6.6, 96)], 63.6, 80, 'gunmetal', bevel=0.01))
dish = lathe('dish', [(1.25 * (r / 6.68) ** 2, r) for r in (0, 1, 2, 3, 4, 5, 5.8, 6.3, 6.68)], 'gunmetal', None, 96, close=False)
for v in dish.data.vertices:
    x, y, h = v.co
    v.co = (C + x, 41.4 + 0.72 * y, 65.86 - 1.25 + h - 0.9 * (x / 9) ** 2)
if sum(p.normal.z for p in dish.data.polygons) < 0:
    dish.data.flip_normals()
panel_floor = plate('floor', rrect(-11.5, 0.6, 6.5, 44, 2), 60.8, 62.3, 'black', bevel=0.05)
gates = [plate('gate', rrect(C + a, 20.4, C + b, 30.8, 0.4), 62.2, 63.6, 'smoke', bevel=0.25) for a, b in ((-6.7, -4.9), (4.9, 6.7))]
# zoom slider: a ribbed square cap that slides across, ribs from front to back
cross = Matrix(((1, 0, 0, C), (0, 0, 1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
half = 4.05
prof = [(-half, 62.4), (-half, 66.7), (-half + 0.35, 67.2)]
for k in range(6):
    x = -2.95 + k * 1.1
    prof += [(x, 67.45), (x + 0.08, 66.95), (x + 0.32, 66.95), (x + 0.4, 67.45)]
prof += [(half - 0.35, 67.2), (half, 66.7), (half, 62.4)]
lever = plate('k-zoom', prof[::-1], 20.9, 30.5, 'satin', bevel=0.4, seg=3, matrix=cross)
photo = plate('k-photo', rrect(C - 4.9, 11.9, C + 4.9, 15.7, 1.9), 62.8, 66.9, 'gunmetal-shine', bevel=0.75, seg=5)
mode = plate('k-mode', rrect(C - 4.75, 4.65, C + 4.75, 7.55, 0.8), 62.8, 65.95, 'gunmetal-shine', bevel=0.4, seg=4)

# ---- front ring, rubber grip and lens ----
bezel = plate('bezel', section(0.25), 103.7, FRONT, 'chrome-dark', bevel=0.9, seg=4, matrix=along())
gap = plate('gap', section(-0.6), 102.6, 104.4, 'dark', bevel=0.05, matrix=along())
face = plate('face', section(-1.6), FRONT - 1, FRONT + 0.25, 'black', bevel=0.2, matrix=along())
rubber = plate('rubber', section(0.55), 99.4, 107.4, 'rubber', bevel=0.5, seg=3, matrix=along())
cut(rubber, plate('keep', [(-40, -10), (6, -10), (6, 3), (-19, 10), (-19, 29), (-40, 29)], 90, 120, 'rubber', bevel=0.01, matrix=along()), how='INTERSECT')
soften(rubber, 0.35, 3)
gtile = left(98.9, 40.6, 104.9, 45.8, -0.4, 0.55, m='gloss', r=0.7, b=0.2)

lens_m = Matrix.Translation((AX, FRONT, AZ)) @ Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))
G = lambda z, r, d=0.35, w=0.5: [(z - w / 2, r), (z - w / 2 + 0.12, r - d), (z + w / 2 - 0.12, r - d), (z + w / 2, r)]
def ridges(z0, z1, r, n, d=0.25):
    out = []
    for i in range(n):
        a, s = z0 + (z1 - z0) * i / n, (z1 - z0) / n
        out += [(a, r - d), (a + s * 0.25, r), (a + s * 0.7, r), (a + s * 0.95, r - d)]
    return out
neck = lathe('neck', [(-2, 17), (-1, 19.4), (0, 19.6), *G(1.6, 19.8), (2.1, 20.0), *ridges(2.4, 5.0, 20.2, 9), (5.2, 20.0), *G(5.7, 20.2, 0.5), (6.1, 20.4), (8.8, 20.4), *G(9.2, 20.4, 0.5)], 'lens-black', lens_m, 128)
filt = lathe('filter', [(9.4, 19), (9.5, 20.3), (9.8, 20.6), (14.2, 20.6), (14.5, 20.3), (14.6, 19)], 'lens-black', lens_m, 128)
bell = lathe('bell', [(14.6, 19.6), (14.9, 20.4), (16, 20.8), (17.6, 21.8), (19, 23.4), (20.3, 25.8), (21.3, 28.8), (22, 31.6), (22.5, 33.2), (23.0, 34.2), (23.5, 34.7), (24.0, 34.9), *G(25.2, 35, 0.4, 0.45), *G(26.8, 35, 0.4, 0.45), (28.8, 35), (29.4, 34.7), (29.7, 34.1), (29.7, 32.4), (29.2, 31.9), (28.4, 31.7), (28.2, 31.3), (24, 26), (12, 14), (10, 0)], 'lens-black', lens_m, 160)
trim = lathe('trim', [(28.3, 31.75), (28.75, 31.9), (28.9, 31.6), (28.6, 31.2), (28.2, 31.2)], 'lens-ring', lens_m, 160, close=False)
dome = lathe('dome', [(28.3 + 5.4 * (1 - (r / 31.4) ** 2), r) for r in (0, 3, 6, 9, 12, 15, 18, 21, 24, 26.5, 28.5, 30, 31.4)], 'glass-lens', lens_m, 128, close=False)
inner = lathe('inner', [(14 + 5 * (1 - (r / 15) ** 2), r) for r in (0, 2, 4, 6, 8, 10, 12, 13.6, 15)], 'glass-inner', lens_m, 96, close=False)
iris = lathe('iris', [(12.4, 0), (12.4, 3.2), (13.8, 13.8), (13.9, 15), (14.6, 15.6), (20, 21), (20.4, 21.8), (25, 27)], 'lens-inside', lens_m, 96, close=False)

# ---- screen side: what the lid hides ----
wall = left(0.4, 4.0, 85.2, 57.0, -1.3, -0.25, m='black', r=0.8, b=0.15)
disc = lambda y, z, r, d0, d1, m='dark', n=48: plate('disc', circle(-y, z, r, n), d0, d1, m, bevel=0.01, matrix=on('left', (-21.5, 0, 0)))
for r in (20.8, 19.2):
    arc = disc(86, 33, r, -0.75, 1, n=96)
    cut(arc, disc(86, 33, r - 0.45, -2, 2, n=96), left(85, 0, 120, 70, -3, 3, m='dark'))
    cut(wall, arc)
cut(wall, left(42.4, 34.2, 63.2, 53.2, -0.55, 1, m='black', b=0.01, r=0.3))           # power panel lies a step lower
cut(wall, left(12.6, 9.2, 40.8, 50.6, -1.05, 1, m='black', b=0.01, r=0.8))           # port bay
well = []
keys = []
for name, y, z, r in (('k-power', 57.2, 46, 1.9), ('k-light', 49.2, 37.2, 1.9)):
    cut(wall, disc(y, z, r + 0.25, -1.2, 1))
    keys.append(plate(name, circle(-y, z, r), -1.4, -0.3, 'black', bevel=0.25, seg=3, matrix=on('left', (-21.5, 0, 0))))
cut(wall, left(45.0, 44.2, 50.8, 47.2, -1.2, 1, m='dark', r=1.4, b=0.01))
keys.append(left(45.25, 44.45, 50.55, 46.95, -1.4, -0.3, r=1.2, b=0.25, name='k-play'))
ports = []
for z, m in ((44, 'jack-green'), (34, 'jack-red')):
    cut(wall, disc(30.6, z, 3.0, -9, 5))
    ports.append(lathe('jack', [(-6, 1.75), (-0.5, 1.75), (-0.15, 1.95), (-0.15, 2.7), (-0.5, 2.95), (-6, 2.95)], m, on('left', (-21.8, 30.6, z)), 48, close=False))
    ports.append(plate('jack-hole', circle(-30.6, z, 2.9), -7.4, -6.6, 'dark', bevel=0.01, matrix=on('left', (-21.5, 0, 0))))
def port(y, z, w, h, clip, tongue):
    o = [(-w / 2, -h / 2 + clip), (-w / 2, h / 2), (w / 2, h / 2), (w / 2, -h / 2 + clip), (w / 2 - clip, -h / 2), (-w / 2 + clip, -h / 2)]
    m = on('left', (-21.5, y, z)) @ Matrix.Rotation(math.radians(90), 4, 'Z')
    big = [(x * (1 + 0.9 / w), v * (1 + 0.9 / h)) for x, v in o]
    cut(wall, plate('hole', big, -9, 5, 'dark', bevel=0.01, matrix=m))
    ports.append(plate('shield', big, -7, -0.75, 'nickel', holes=[o], bevel=0.08, matrix=m))
    ports.append(plate('floor', big, -7.4, -6.9, 'dark', bevel=0.01, matrix=m))
    ports.append(plate('tongue', rrect(-w / 2 + 0.7, -tongue / 2, w / 2 - 0.7, tongue / 2, 0.1), -6.9, -1.8, 'black', bevel=0.08, matrix=m))
port(30.4, 23.4, 9.0, 3.6, 0.9, 0.8)     # HDMI mini
port(30.4, 13.8, 6.2, 3.2, 0.7, 0.9)     # USB
for y, z, r in ((11.0, 43.6, 0.65), (35.4, 34, 0.45)):
    cut(wall, disc(y, z, r, -3, 1, n=20))
cut(wall, disc(7.8, 28.4, 2.5, -0.5, 1))
well.append(plate('blank', circle(-7.8, 28.4, 2.3), -1.0, -0.32, 'black', bevel=0.15, matrix=on('left', (-21.5, 0, 0))))
screws = []
for y, z in ((6.4, 38), (7.6, 14.6), (84.0, 54.2)):
    r = 1.7 if z < 50 else 1.2
    cut(wall, disc(y, z, r + 0.35, -1.1, 1))
    screws.append(screw('left', (-21.5, y, z), r, sunk=0.5))
soften(wall, 0.12)

# ---- hinge ----
hinge = []
for z0, z1 in ((50.9, 57.3), (4.4, 23.1)):
    h = plate('hinge', [(-21.0, 87.7), (-28.6, 87.7), (-30.4, 88.8), (-31.0, 90.6), (-31.0, 98.6), (-29.6, 101.2), (-26, 102.6), (-21.0, 103)], z0, z1, 'plum', bevel=0.7, seg=3)
    hinge.append(h)
arm = empty('arm', PIVOT)
bracket = plate('bracket', rrect(-31.2, 87.9, -22.4, 99.0, 3.2, 8), 23.6, 50.4, 'plum', bevel=0.7, seg=3, parent=arm)
pinhole = lathe('pin', [(-1, 0), (-1, 2.6), (8, 2.6), (8, 0)], 'nickel', Matrix.Translation((PIVOT[0], 88.2, PIVOT[2])) @ Matrix.Rotation(math.radians(90), 4, 'X'), 32, parent=arm)

# ---- lid ----
turn = empty('turn', (PIVOT[0], 87, PIVOT[2]), arm)
y0, y1, z0, z1 = LID
zm = (z0 + z1) / 2
# outer skin is gently domed, thinner towards its top and bottom edge
lid_sec = [(-22.6, z0 + 0.4), (-22.6, z1 - 0.4), (-24.4, z1), (-27.6, z1 - 0.5), (-29.4, z1 - 3), (-30.6, z1 - 9), (-31.5, z1 - 20), (-31.7, zm - 4), (-31.4, z0 + 12), (-30.9, z0 + 7.2), (-29.8, z0 + 3.4), (-27.4, z0 + 0.6), (-24.4, z0)]
def bow(pts, n=6):
    out = []
    for i in range(len(pts) - 1):
        p0, p1, p2, p3 = (Vector(pts[min(max(i + k, 0), len(pts) - 1)]) for k in (-1, 0, 1, 2))
        out += [tuple(0.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)) for t in (j / n for j in range(n))]
    return out + [pts[-1]]
lid_sec = lid_sec[:2] + bow(lid_sec[2:])
skin = plate('skin', lid_sec, y0, y1, 'plum', bevel=0.9, seg=4, matrix=along(), parent=turn)
tray_o = rrect(-(y1 - 0.5), z0 + 0.6, -(y0 + 0.6), z1 - 0.6, 2.6)
inside = on('right', (-22.8, 0, 0))
flip = lambda y0, z0, y1, z1, r: rrect(y0, z0, y1, z1, r)
tray = plate('tray', flip(0.7, z0 + 0.6, y1 - 0.5, z1 - 0.6, 2.4), -0.6, 0.95, 'black', bevel=0.4, seg=3, matrix=inside, parent=turn)
DISPLAY = (12.4, 13.6, 78.8, 51.0)    # 66.4 x 37.4, a 3 inch 16:9 panel
gl = (8.6, 9.6, 82.6, 54.6)
cut(tray, plate('well', flip(*gl, 1.2), 0.45, 3, 'black', bevel=0.01, matrix=inside))
for i in range(11):
    for j in range(2):
        cut_y, cut_z = 14 + i * 1.7, 5.9 + j * 1.6
        cut(tray, plate('dot', circle(cut_y, cut_z, 0.45, 10), 0.2, 3, 'dark', bevel=0.01, matrix=inside))
soften(tray, 0.12)
border = plate('border', flip(gl[0] + 0.1, gl[1] + 0.1, gl[2] - 0.1, gl[3] - 0.1, 1.1), 0.0, 0.62, 'screen-black', bevel=0.08, matrix=inside, parent=turn)

quad('display', 'right', (-22.8 + 0.66, 0, 0), DISPLAY, 'display', turn)
quad('display-glass', 'right', (-22.8 + 0.72, 0, 0), (gl[0] + 0.3, gl[1] + 0.3, gl[2] - 0.3, gl[3] - 0.3), 'glass-screen', turn)

# ---- strap side ----
stop_b = plate('k-start', rrect(0.6, 29.6, 10.4, 41.8, 1.6), -2.0, 1.1, 'bronze', bevel=0.7, seg=4, matrix=on('right', (20.6, 0, 0)))
stop_w = plate('start-well', rrect(0.2, 28.9, 11.5, 42.5, 1.6), -3, -0.9, 'black', bevel=0.05, matrix=on('right', (21.0, 0, 0)))
def side_piece(outline, name, material, sink):
    piece = plate(name, section(-sink), -1, FRONT, material, bevel=0.01, matrix=along())
    return cut(piece, plate('keep', outline, -6, 10, material, bevel=0.01, matrix=on('right', (18, 0, 0))), how='INTERSECT')
door = side_piece(rrect(18.2, 32.6, 32.6, 52.6, 0.7), 'port-door', 'plum-dark', 0.15)
cut(door, plate('grip', rrect(30.0, 34, 32.0, 51.4, 0.4), -1, 10, 'black', bevel=0.01, matrix=on('right', (20.2, 0, 0))))
soften(door, 0.25, 3)
zoomplate = side_piece(rrect(91.0, 33.8, 103.0, 53.2, 1.2), 'zoom', 'gloss', 0.0)
soften(zoomplate, 0.35, 3)

# hand strap: webbing loop, then a padded felt sleeve that stands off the body
def ribbon(name, path, width, thick, material, puff=0.0, n=40, ring=20, lump=0.0):
    """A soft band along a path of (y, x-out, z-centre, half-height scale)."""
    import random
    random.seed(4)
    b = bmesh.new()
    ps = [Vector((p[1], p[0], p[2])) for p in path]
    fine = []
    for i in range(len(ps) - 1):
        q0, q1, q2, q3 = ps[max(0, i - 1)], ps[i], ps[i + 1], ps[min(len(ps) - 1, i + 2)]
        for j in range(n // (len(ps) - 1)):
            t = j / (n // (len(ps) - 1))
            fine.append(0.5 * ((2 * q1) + (q2 - q0) * t + (2 * q0 - 5 * q1 + 4 * q2 - q3) * t * t + (3 * q1 - q0 - 3 * q2 + q3) * t ** 3))
    fine.append(ps[-1])
    rows = []
    for i, c in enumerate(fine):
        d = (fine[min(i + 1, len(fine) - 1)] - fine[max(i - 1, 0)]).normalized()
        up = Vector((0, 0, 1))
        up = (up - d * up.dot(d)).normalized()
        out = d.cross(up).normalized()
        s = i / (len(fine) - 1)
        end = min(1, min(s, 1 - s) / 0.07) if puff else 1
        end = math.sqrt(max(0.05, 1 - (1 - end) ** 2))
        row = []
        for k in range(ring):
            a = 2 * math.pi * k / ring
            e = 0.35 if puff else 0.18
            cx, sy = math.copysign(abs(math.cos(a)) ** e, math.cos(a)), math.copysign(abs(math.sin(a)) ** (0.8 if puff else e), math.sin(a))
            j = random.uniform(-lump, lump)
            row.append(b.verts.new(c + up * cx * width / 2 * (0.86 + 0.14 * end if puff else 1) + out * sy * (thick / 2 * end + j)))
        rows.append(row)
    for r0, r1 in zip(rows, rows[1:]):
        for k in range(ring):
            b.faces.new((r0[k], r0[(k + 1) % ring], r1[(k + 1) % ring], r1[k]))
    b.faces.new(rows[0]); b.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    me = bpy.data.meshes.new(name)
    b.to_mesh(me)
    o = add(name, me, material)
    if puff:
        m = o.modifiers.new('s', 'SUBSURF'); m.levels = m.render_levels = 1
        apply(o)
    return o
web = ribbon('web', [(6, 21.2, 25, 0), (12, 22.6, 25.4, 0), (24, 27.5, 26.6, 0), (40, 34, 28, 0), (70, 37, 25.5, 0), (90, 32, 21, 0), (99, 24.6, 18.5, 0), (103, 21.4, 18, 0)], 12.5, 1.1, 'webbing', n=56, ring=12)
pad = ribbon('pad', [(40, 34.6, 28.6, 0), (47, 37.0, 28.6, 0), (62, 39.0, 27.2, 0), (78, 37.2, 24.4, 0), (90, 32.6, 21.2, 0), (98, 26.6, 19.2, 0)], 21.5, 6.4, 'felt', puff=1, n=60, ring=28, lump=0.26)
# a dark binding is sewn round the felt
rim = [(40, 34.9, 28.6), (47, 37.0, 28.6), (62, 39.0, 27.2), (78, 37.2, 24.4), (90, 32.6, 21.2), (97.6, 26.9, 19.3)]
edge = [(x, y, z + 10.7) for y, x, z in rim] + [(x - 0.3, y + 0.6, z - 10.7) for y, x, z in rim[::-1]]
binding = tube('binding', edge, 1.15, 'webbing', seg=10, cyclic=True)
anchor = [side('right', (20.4, 0, 0), 100.4, 12.4, 105.2, 24.4, -1, 2.2, r=1.2, b=0.6), side('right', (20.6, 0, 0), 3.6, 18.2, 8.2, 31.4, -1, 1.8, r=1.2, b=0.6)]
# the built-in USB lead tucked in the strap
plug = plate('usb-plug', rrect(35.4, 24.4, 45.0, 34.0, 1.1), -2.6, 2.6, 'black', bevel=0.8, seg=3, matrix=on('right', (35.6, 0, 0)) @ Matrix.Rotation(math.radians(0), 4, 'Z'))
tipn = plate('usb-tip', rrect(44.5, 25.4, 49, 33.0, 0.2), -1.7, 1.7, 'nickel', bevel=0.15, matrix=on('right', (35.6, 0, 0)))
boot = []
for i in range(5):
    boot.append(lathe('boot', [(0, 1.6), (0.15, 1.9), (0.9, 1.9), (1.05, 1.6)], 'black', Matrix.Translation((35.2 - i * 0.6, 35.2 - i * 1.25, 29.4 - i * 0.05)) @ Matrix.Rotation(math.radians(90), 4, 'X') @ Matrix.Rotation(math.radians(-22), 4, 'Y'), 24))
lead = tube('lead', [(35.4, 36, 29.4), (33, 31, 29.2), (29.5, 23, 28), (26.5, 14, 25), (24.6, 7, 20), (23.4, 4.6, 15), (21.6, 4.2, 12.5)], 1.15, 'black', seg=16)
lead_root = side('right', (20.4, 0, 0), 2.0, 9.4, 6.6, 15.4, -1, 1.9, r=1.4, b=0.6)

# ---- back: mode window, charge light, battery ----
within = lambda sink, m: plate('keep', [(x, z) for x, z in section(-sink)], -5, 5, m, bevel=0.01, matrix=on('back', (0, 0, 0)))
fold = cut(plate('fold', rrect(-11.6, 60.9, 6.6, 67, 0.1), -0.9, 0.12, 'gunmetal', bevel=0.02, matrix=on('back', (0, 0, 0))), within(0.1, 'gunmetal'), how='INTERSECT')
soften(fold, 0.3, 3)
fold_edge = cut(plate('fold-edge', rrect(-11.6, 60.55, 6.6, 60.95, 0.1), -0.9, 0.2, 'chrome-dark', bevel=0.08, matrix=on('back', (0, 0, 0))))
window = plate('window', rrect(-11.5, 55.7, 6.5, 60.5, 1.4), -0.9, 0.0, 'gloss', bevel=0.1, matrix=on('back', (0, 0, 0)))
charge = plate('charge', rrect(7.6, 57.2, 10.4, 58.6, 0.3), -0.5, 0.3, 'charge', bevel=0.1, matrix=on('back', (0, 0, 0)))
bat = plate('battery', rrect(-20.6, 1.2, 13.4, 51.4, 2.6, 8), 0.3, 11.4, 'battery', bevel=1.5, seg=5, matrix=on('back', (0, 0, 0)))
cut(bat, plate('label-well', rrect(-7.6, 8.6, 0.0, 43.4, 1.2), 11.05, 20, 'battery', bevel=0.01, matrix=on('back', (0, 0, 0))))
cut(bat, plate('nick', circle(-3.8, 43.4, 0.9, 20), 11.05, 20, 'battery', bevel=0.01, matrix=on('back', (0, 0, 0))))
soften(bat, 0.18)
bat_gap = plate('battery-gap', rrect(-20.2, 1.6, 13.0, 51.0, 2.2), -0.2, 0.8, 'dark', bevel=0.05, matrix=on('back', (0, 0, 0)))

# ---- bottom ----
under = lambda x0, y0, x1, y1, d0, d1, **k: side('bottom', (0, 0, 0), -x1, y0, -x0, y1, d0, d1, **k)
plate_b = under(-20.2, 0.6, 8.0, 92.2, -1.6, -0.35, m='black', r=0.8, b=0.15)
hole = lambda x, y, r, d=-5, n=48: plate('hole', circle(-x, y, r, n), d, 5, 'dark', bevel=0.01, matrix=on('bottom', (0, 0, 0)))
cut(plate_b, hole(-6, 51.5, 3.0), hole(-5.5, 37, 4.6), under(-12.8, 6.4, 12, 23.4, -0.85, 3, m='black', r=0.8, b=0.01))
cut(shell, hole(-6, 51.5, 3.0, -8), hole(-5.5, 37, 4.6, -9))
bush = lathe('bush', [(-7, 3.05), *[(-6.6 + i * 0.35 + (0.175 if k else 0), 3.05 + 0.18 * k) for i in range(17) for k in (0, 1)], (-0.55, 3.2), (-0.3, 3.5), (-0.3, 4.3), (-0.55, 4.55), (-7, 4.55)], 'nickel', on('bottom', (-5.5, 37, 0)), 64, close=False)
door_b = under(-12.5, 6.7, 8.0, 23.1, -1.2, -0.3, m='black', r=1.2, b=0.25)
latch = under(-19.2, 6.2, -14.4, 11.6, -1.0, 0.05, m='black', r=0.5, b=0.3)
for x, y in ((-17, 89.8), (-14.6, 35), (1.6, 37.4), (-3.4, 26), (10.6, 35), (15, 89)):
    if x < 8:
        cut(plate_b, hole(x, y, 2.0, -1.0, 32))
        screws.append(screw('bottom', (x, y, 0.35), 1.6, sunk=0.45))
    else:
        cut(shell, hole(x, y, 2.0, -1.4, 32))
        screws.append(screw('bottom', (x, y, 0.6), 1.6, sunk=0.4))
soften(plate_b, 0.12)
tongue = under(-13.6, 92.8, -3.0, 100.6, -1.2, 0.25, m='rubber', r=1.4, b=0.4)

# ---- behind the covers ----
on_side = lambda y, z: on('right', (19.0, y, z))
jacks = [lathe('dc', [(-6, 1.3), (-0.4, 1.3), (-0.1, 1.6), (-0.1, 2.6), (-0.4, 2.9), (-6, 2.9)], 'jack-amber', on_side(25.4, 46.4), 40, close=False), lathe('dc-pin', [(-6, 0), (-6, 0.45), (-1, 0.45), (-0.8, 0)], 'nickel', on_side(25.4, 46.4), 16),
         plate('av', rrect(-4.4, -2.1, 4.4, 2.1, 0.8), -5, -0.3, 'nickel', holes=[rrect(-3.9, -1.6, 3.9, 1.6, 0.5)], bevel=0.1, matrix=on_side(25.4, 38.4)), plate('av-tongue', rrect(-2.8, -0.4, 2.8, 0.4, 0.1), -5, -1.2, 'black', bevel=0.05, matrix=on_side(25.4, 38.4))]
shoe = [box(-11.6, 77.0, 62.4, 6.6, 100.0, 63.4, r=0.6, m='nickel', b=0.1), box(-11.6, 77.0, 63.3, -9.0, 100, 64.4, r=0.4, m='nickel', b=0.1), box(4.0, 77.0, 63.3, 6.6, 100, 64.4, r=0.4, m='nickel', b=0.1), *[box(x, 90, 63.3, x + 1, 97, 63.7, r=0.2, m='solder-gold', b=0.05) for x in (-6, -3.5, -1)]]
poles = [plate('poles', rrect(-14, 16, -8, 36, 0.6), 0.7, 1.4, 'black', bevel=0.1, matrix=on('back', (0, 0, 0))), *[plate('pole', rrect(-13, 18 + i * 5.6, -9, 20.4 + i * 5.6, 0.2), 1.2, 1.7, 'solder-gold', bevel=0.05, matrix=on('back', (0, 0, 0))) for i in range(3)]]
cut(plate_b, under(-11, 8.4, 6.6, 21.6, -5, 3, m='dark', r=0.6, b=0.01))
cut(shell, under(-11, 8.4, 6.6, 21.6, -6, 3, m='dark', r=0.6, b=0.01))
card = under(-9.4, 11.6, 5.0, 18.0, -4.4, -2.4, m='stick-duo', r=0.3, b=0.15, name='card')
pivots = {'door': (20.6, 33.0, 42.6), 'hatch': (-2.2, 23.1, 0.4), 'shoe': (0, 0, 0), 'cell': (0, 0, 0), 'usb': (0, 0, 0)}
pivots = {k: empty(k, at) for k, at in pivots.items()}

# ---- printing ----
body = [shell, cover, panel, wall]
decal('print-top', 'top', (-21.3, 49, 14, 102), (-24, 0, 24, 108), [shell, cover, chrome_seam], step=0.5, lift=0.07)
decal('print-top2', 'top', (-11.3, 0.9, 6.3, 19.4), (-24, 0, 24, 108), [panel, photo, mode], material='print-top', step=0.4)
decal('print-left', 'left', (-104.8, 40.6, -98.9, 45.8), (-108, 0, 0, 60), [gtile], material='print-left', step=1)
decal('print-wall', 'left', (-84.6, 4.4, -0.8, 56.6), (-108, 0, 0, 60), [wall], material='print-left', step=0.6)
decal('print-door', 'right', (18.6, 33, 29.6, 52), (0, 0, 108, 60), [door], material='print-right', step=1, parent=pivots['door'])
decal('print-side', 'right', (0.6, 36, 17, 54), (0, 0, 108, 60), [shell], material='print-right', step=1)
decal('print-side2', 'right', (60, 34, 90, 50), (0, 0, 108, 60), [shell], material='print-right', step=1)
decal('print-zoom', 'right', (91.6, 34.4, 102.6, 52.6), (0, 0, 108, 60), [zoomplate], material='print-right', step=1)
decal('print-window', 'back', (-11.2, 55.9, 6.3, 60.2), (-24, 0, 24, 66), [window], material='print-back', step=2)
decal('print-charge', 'back', (5.5, 51.8, 17.2, 56.8), (-24, 0, 24, 66), [shell], material='print-back', step=2)
decal('print-battery', 'back', (-18.5, 6, 3, 46), (-24, 0, 24, 66), [bat], material='print-back', step=0.3, parent=pivots['cell'])
decal('print-bottom', 'bottom', (-7.8, 0.8, 20, 92), (-24, 0, 24, 108), [plate_b, door_b, latch], material='print-bottom', step=0.6)
decal('print-lid', 'left', (-(y1 - 2), z0 + 5.5, -(y0 + 2), z1 - 3.2), (-87, 4, 0, 57.5), [skin], parent=turn, step=1)
# lettering that runs round the filter
def band(name, z0, z1, r, a0, a1, material, n=64):
    b = bmesh.new(); uv = b.loops.layers.uv.new('UVMap'); rows = []
    for i in range(n + 1):
        a = math.radians(a0 + (a1 - a0) * i / n)
        rows.append([(b.verts.new((r * math.cos(a), r * math.sin(a), z)), (i / n, k)) for k, z in enumerate((z0, z1))])
    for p, q in zip(rows, rows[1:]):
        c = [p[0], q[0], q[1], p[1]]
        f = b.faces.new([v for v, _ in c]); f.smooth = True
        for loop, (_, t) in zip(f.loops, c): loop[uv].uv = t
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    me = bpy.data.meshes.new(name); b.to_mesh(me)
    if sum((p.normal.dot(p.center * Vector((1, 1, 0))) for p in me.polygons)) < 0: me.flip_normals()
    o = add(name, me, material, lens_m); o['decal'] = 1
    return o
band('print-ring', 10.2, 13.8, 20.64, 120, 300, 'print-ring')

print('LID back end', min((skin.matrix_world @ v.co).y for v in skin.data.vertices), 'BODY back end', min(v.co.y for v in shell.data.vertices), 'lid length', max(v.co.y for v in skin.data.vertices) - min(v.co.y for v in skin.data.vertices))

# ---- gather ----
door, door_b = join('door-lid', [door], pivots['door']), join('hatch-lid', [door_b], pivots['hatch'])
cover, bat, wire = join('shoe-lid', [cover, notch], pivots['shoe']), join('battery', [bat], pivots['cell']), join('usb-lead', [plug, tipn, *boot], pivots['usb'])
loose = [lever, photo, mode, stop_b, *keys, door, door_b, cover, bat, wire, card, charge]
fixed = join('body', [shell, chrome_seam, panel, panel_floor, *gates, slot_rim, dish, crest, lip, fold, fold_edge, bezel, gap, face, rubber, gtile, neck, filt, bell, trim, iris, wall, *well, *ports, *screws, *hinge, stop_w, zoomplate, web, pad, binding, *anchor, lead, lead_root, window, bat_gap, plate_b, bush, latch, tongue, *jacks, *shoe, *poles])
hand = join('arm-part', [bracket, pinhole])
lid = join('lid', [skin, tray, border])
for o in list(bpy.data.objects):
    finish(o)
if '--fast' not in sys.argv:
    # The screen sits apart meanwhile, or the ports behind it would stay black when it opens.
    root = hand.parent
    root.location.x -= 300
    for name in ('door', 'hatch', 'shoe', 'cell'):   # and so do the covers
        pivots[name].location.y -= 400
    bake([fixed, hand, lid, *loose], 'camcorder-ao.webp', 2048, 64, 22, hide=[o for o in bpy.data.objects if o.name.startswith(('dome', 'inner', 'print', 'display'))])
    root.location.x += 300
    for name in ('door', 'hatch', 'shoe', 'cell'):
        pivots[name].location.y += 400
    bpy.context.view_layer.update()
    contact('camcorder')
export('camcorder')
