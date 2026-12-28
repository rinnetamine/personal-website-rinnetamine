"""PO-33 K.O! Its artwork is laid out at 4 units per mm, y down. The board rides on the two cells; Z = 0 is the desk."""
from kit import *

B0, B1 = 11.2, 12.8      # the board's two faces
X = lambda x: (x - 120) / 4
Y = lambda y: (246 - y) / 4
BX = lambda x: (120 - x) / 4   # the same, on artwork seen from behind
BOARD = 'M58 0H190C206 0 212 14 212 32C212 48 204 60 196 64C192 67 194 76 200 76H228Q240 76 240 88V480Q240 492 228 492H15Q3 492 3 480V215L10 206V184L3 176V163.6H18.4V133.4H3V88Q3 76 15 76H48C54 76 52 67 48 64C40 60 34 48 34 32C34 14 42 0 58 0ZM62 21H109A12 12 0 0 1 133 21H179A13 13 0 0 1 179 47H62A13 13 0 0 1 62 21ZM60 67H82A4 4 0 0 1 82 75H48ZM98 67H150A4 4 0 0 1 150 75H98A4 4 0 0 1 98 67ZM166 67H188L196 75H166A4 4 0 0 1 166 67Z'
COLS, ROWS = [37, 81, 124, 167, 210], [259, 307, 356, 404, 453]
to = lambda pts: [(X(x), Y(y)) for x, y in pts]

def pcb(name, outline, holes=(), parent=None):
    o = plate(name, outline, B0, B1, 'pcb-edge', holes, bevel=0.05, seg=1, parent=parent)
    me = o.data
    for m in ('pcb-front', 'pcb-back'):
        me.materials.append(mat(m))
    while me.uv_layers:   # the curve it was made from left one
        me.uv_layers.remove(me.uv_layers[0])
    uv = me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        p.material_index = 1 if p.normal.z > 0.9 else 2 if p.normal.z < -0.9 else 0
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co
            u, v = (c.x * 4 + 120) / 240, (c.y * 4 + 246) / 492
            uv.data[li].uv = (1 - u if p.material_index == 2 else u, v)
    o['uv'] = 1
    return o
loops = [to(l) for l in svg(BOARD)]
for x, y, r in ((146, 257, 0.55),):
    loops.append(circle(X(x), Y(y), r, 20))
board = pcb('board', loops[0], loops[1:])
hinge = empty('tab', (X(18.4), Y(148.5), B1))
tab = pcb('tab-part', to([(1.5, 134.4), (15.6, 134.4), (15.6, 138), (17.6, 139), (15.6, 140), (15.6, 144), (17.6, 145), (15.6, 146), (15.6, 151), (17.6, 152), (15.6, 153), (15.6, 157), (17.6, 158), (15.6, 159), (15.6, 162.6), (1.5, 162.6)]), parent=hinge)

fixed = []
P = lambda pts, z0, z1, m, b=0.12, seg=2, name='part', parent=None: plate(name, pts, z0, z1, m, bevel=b, seg=seg, parent=parent)
R = lambda x0, y0, x1, y1, r=0.2: rrect(min(X(x0), X(x1)), min(Y(y0), Y(y1)), max(X(x0), X(x1)), max(Y(y0), Y(y1)), r)

# ---- switches ----
def blob(at, r, h, seed, material='solder', down=False, rough=0.16):
    """A soldered joint: a fillet with a peak, never quite round."""
    import random
    rnd = random.Random(seed)
    b = bmesh.new()
    n, rows = 12, []
    wob = [rnd.uniform(1 - rough, 1 + rough) for _ in range(5)]
    for t, z in ((1, 0), (0.93, 0.10), (0.74, 0.32), (0.5, 0.62), (0.3, 0.86), (0.14, 0.97)):
        rows.append([b.verts.new((r * t * w * math.cos(a), r * t * w * math.sin(a), h * z)) for i in range(n) for a in (2 * math.pi * i / n,) for w in (1 + (sum(wob[k] * math.cos((k + 1) * a + k) for k in range(5)) * rough * 0.45),)])
    top = b.verts.new((0, 0, h))
    for p, q in zip(rows, rows[1:]):
        for i in range(n):
            b.faces.new((p[i], p[(i + 1) % n], q[(i + 1) % n], q[i]))
    for i in range(n):
        b.faces.new((rows[-1][i], rows[-1][(i + 1) % n], top))
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    me = bpy.data.meshes.new('blob')
    b.to_mesh(me)
    m = Matrix.Translation(at)
    if down:
        m = m @ Matrix.Rotation(math.pi, 4, 'X')
    return add('blob', me, material, m)

KEYS = [(COLS[i % 4], ROWS[1 + i // 4]) for i in range(16)] + [(COLS[0], ROWS[0]), (COLS[1], ROWS[0]), (COLS[2], ROWS[0]), (COLS[4], ROWS[1]), (COLS[4], ROWS[2]), (COLS[4], ROWS[3]), (COLS[4], ROWS[4])]
SX, SY = 1.6, 0.6   # the square sits a little right of its printed disc
base = P(rrect(-3.1, -3.1, 3.1, 3.1, 0.25), B1 + 0.12, B1 + 2.5, 'switch', 0.12)
lidp = P(rrect(-3.0, -3.0, 3.0, 3.0, 0.3), B1 + 2.3, B1 + 3.45, 'switch-top', 0.16, 3)
cut(lidp, lathe('well', [(B1 + 3.0, 0), (B1 + 3.0, 2.05), (B1 + 4, 2.1)], 'switch-top', None, 40))
soften(lidp, 0.07)
rivets = [lathe('rivet', [(B1 + 3.4, 0.36), (B1 + 3.52, 0.3), (B1 + 3.56, 0)], 'switch-top', Matrix.Translation((x, y, 0)), 14) for x in (-2.35, 2.35) for y in (-2.35, 2.35)]
legs = []
for x in (-2.15, 2.15):
    for s in (1, -1):
        legs.append(P(rrect(x - 0.45, min(s * 3.0, s * 4.1), x + 0.45, max(s * 3.0, s * 4.1), 0.08), B1 + 0.02, B1 + 0.32, 'solder', 0.06))
        legs.append(P(rrect(x - 0.45, min(s * 2.95, s * 3.3), x + 0.45, max(s * 2.95, s * 3.3), 0.08), B1 + 0.05, B1 + 1.3, 'solder', 0.06))
switch = join('switch', [base, lidp, *rivets, *legs])
plunger = lathe('plunger', [(1.4, 1.75), (4.2, 1.75), (4.62, 1.62), (4.78, 1.3), (4.7, 0.8), (4.66, 0)], 'plunger', None, 40)
led = P(rrect(-1.05, -0.5, 1.05, 0.5, 0.12), 0.02, 0.72, 'led', 0.12, 3, 'led')
feet = [P(rrect(x - 0.3, -0.58, x + 0.3, 0.58, 0.08), 0, 0.5, 'solder', 0.06) for x in (-1.25, 1.25)]
feet = join('feet', feet)
def copy(o, name, at, parent=None):
    c = o.copy()
    c.name, c.location = name, at
    bpy.context.collection.objects.link(c)
    return adopt(c, parent)
for o in (switch, plunger, led, feet):
    finish(o)
clones = []
for i, (x, y) in enumerate(KEYS):
    x, y = X(x) + SX * 0.3, Y(y) - SY * 0.3
    clones += [copy(switch, f'switch-{i}', (x, y, 0)), copy(feet, f'feet-{i}', (x - 0.1, y + 4.35, B1))]
    copy(plunger, f'key-{i}', (x, y, B1))
    copy(led, f'led-{i}', (x - 0.1, y + 4.35, B1))
for o in (switch, plunger, led, feet):
    bpy.data.objects.remove(o)

# ---- display: two sheets of glass on rows of pins ----
gx0, gy0, gx1, gy1 = 19, 124, 239, 233
back_glass = P(R(gx0 + 1, gy0 + 4, gx1 - 1, gy1 - 1, 0.3), B1 + 1.2, B1 + 2.3, 'lcd-body', 0.15)
seal = P(R(23, 133, 235, 224, 0.4), B1 + 2.25, B1 + 2.5, 'lcd-seal', 0.05)
fixed += [back_glass, seal]
rail = [P(R(gx0 + 2, y0, gx1 - 2, y1, 0.1), B1 + 0.02, B1 + 1.25, 'lcd-body', 0.1) for y0, y1 in ((125, 131), (226, 232))]
fixed += rail
for i in range(20):
    x = 51 + i * 8.2
    fixed.append(P(R(x - 0.9, 121.4, x + 0.9, 129.6, 0.05), B1 + 1.3, B1 + 1.62, 'nickel', 0.08))
    fixed.append(P(R(x - 0.9, 121.2, x + 0.9, 122.6, 0.05), B1 - 0.2, B1 + 1.6, 'nickel', 0.08))
    fixed.append(P(R(x - 2.1, 126.4, x + 2.1, 133, 0.12), B1 + 1.0, B1 + 2.72, 'nickel', 0.2))
    fixed.append(blob((X(x), Y(121.8), B1), 0.72, 0.62, i, 'solder-gold'))
    fixed.append(P(R(x + 7 - 2.1, 226, x + 7 + 2.1, 232.4, 0.12), B1 + 1.0, B1 + 2.72, 'nickel', 0.2))
    fixed.append(P(R(x + 7 - 0.9, 231, x + 7 + 0.9, 235.4, 0.05), B1 - 0.2, B1 + 1.5, 'nickel', 0.08))

def quad(name, x0, y0, x1, y1, z, material):
    b = bmesh.new()
    uv = b.loops.layers.uv.new('UVMap')
    f = b.faces.new([b.verts.new((X(x), Y(y), z)) for x, y in ((x0, y1), (x1, y1), (x1, y0), (x0, y0))])
    for loop, t in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop[uv].uv = t
    me = bpy.data.meshes.new(name)
    b.to_mesh(me)
    o = add(name, me, material)
    o['decal'] = 1
    return o
quad('lcd', 27, 137, 231, 220, B1 + 2.52, 'lcd')
quad('lcd-ink', 27, 137, 231, 220, B1 + 2.95, 'lcd-ink')
# the front sheet: dark all round, clear only over the picture, so that nothing see-through reaches past the board
fixed.append(plate('rim', R(gx0 + 1, gy0 + 9, gx1 - 1, gy1 - 8, 0.25), B1 + 2.45, B1 + 3.6, 'lcd-body', holes=[R(26, 136, 232, 221, 0.1)], bevel=0.12))
quad('glass', 26, 136, 232, 221, B1 + 3.3, 'glass-clear')

# ---- knobs ----
for k, x in enumerate((171, 214)):
    cx, cy = X(x), Y(259)
    can = P(rrect(cx - 5.05, cy - 5.05, cx + 5.05, cy + 5.05, 0.35), B1 + 0.9, B1 + 7.0, 'steel', 0.3, 3)
    cut(can, plate('dimple', circle(cx - 3.5, cy + 3.5, 0.55, 20), B1 + 6.4, B1 + 9, 'dark', bevel=0.01), lathe('neck', [(6.5, 0), (6.5, 2.5), (9, 2.6)], 'steel', Matrix.Translation((cx, cy, B1)), 40))
    soften(can, 0.1)
    foot = P(rrect(cx - 4.8, cy - 4.9, cx + 4.8, cy + 4.9, 0.3), B1 + 0.02, B1 + 1.0, 'switch', 0.1)
    collar = lathe('collar', [(6.4, 2.35), (7.1, 2.35), (7.3, 2.15), (7.3, 0)], 'steel', Matrix.Translation((cx, cy, B1)), 40)
    lugs = [P(rrect(cx + u - 0.6, min(cy + s * 5, cy + s * 5.6), cx + u + 0.6, max(cy + s * 5, cy + s * 5.6), 0.1), B1 + 0.02, B1 + 3.2, 'solder', 0.1) for u in (-2.6, 2.6) for s in (1, -1)]
    fixed += [can, foot, collar, *lugs]
    knob = empty(f'knob-{k}', (cx, cy, B1))
    teeth = []
    for i in range(72):
        a = 2 * math.pi * i / 72
        r = 2.02 if i % 2 else 1.78
        teeth.append((r * math.cos(a), r * math.sin(a)))
    shaft = plate('shaft', teeth, B1 + 7.0, B1 + 11.8, 'shaft', bevel=0.15, seg=1, matrix=Matrix.Translation((cx, cy, 0)), parent=knob)
    cap = lathe('cap', [(11.3, 2.2), (11.4, 2.75), (11.7, 2.98), (13.4, 2.98), (13.8, 2.86), (14.0, 2.5), (14.05, 0)], 'cap', Matrix.Translation((cx, cy, B1)), 64)
    cut(cap, plate('slot', rrect(cx - 2.0, cy - 0.5, cx + 2.0, cy + 0.5, 0.48), B1 + 13.45, B1 + 16, 'cap', bevel=0.01))
    soften(cap, 0.12)
    adopt(cap, knob)
    join(f'knob-part-{k}', [shaft, cap], knob)

# ---- microphone, and small parts between the pins ----
mic = P(R(211, 96.5, 222.5, 110.5, 0.25), B1 + 0.02, B1 + 1.25, 'mic', 0.12)
cut(mic, plate('hole', circle(X(217), Y(103), 0.32, 18), B1 + 0.8, B1 + 3, 'dark', bevel=0.01))
fixed += [mic, *[P(R(211.4, y, 222.1, y + 2.2, 0.1), B1 + 0.01, B1 + 0.42, 'solder', 0.08) for y in (94.8, 110)]]

# ---- behind ----
solder = []
for i in range(20):
    solder.append(blob((BX(50 + i * 7.1), Y(229), B0), 0.62, 0.95, 40 + i, 'solder', True, 0.1))
for k, (x, y) in enumerate(((17, 242), (52, 245), (87, 248))):
    solder.append(blob((BX(x), Y(y), B0), 1.75, 1.7, 70 + k, 'solder', True, 0.42))
    solder.append(P(rrect(BX(x) - 0.35, Y(y) - 0.9, BX(x) + 0.35, Y(y) + 0.9, 0.1), B0 - 2.2, B0, 'solder', 0.12))
for k, x in enumerate((25, 33, 41, 60, 68, 76)):
    solder.append(blob((BX(x), Y(271), B0), 0.85, 1.1, 80 + k, 'solder', True, 0.22))
fixed += solder

for side in (0, 1):   # 3.5 mm sockets, mouths outwards
    x0, x1 = (8, 64) if side == 0 else (176, 232)
    s = 1 if side == 0 else -1
    cxm = BX(x0 if side == 0 else x1)
    body = P(rrect(min(BX(x0), BX(x1)), Y(110), max(BX(x0), BX(x1)), Y(80), 0.4), B0 - 5.6, B0 - 0.05, 'jack', 0.3, 3)
    axis = Matrix.Translation((cxm, Y(95), B0 - 2.9)) @ Matrix.Rotation(math.radians(90 * s), 4, 'Y')
    barrel = lathe('barrel', [(-1, 2.9), (1.7, 2.9), (2.0, 2.6), (2.0, 1.85), (-9, 1.85), (-9, 0)], 'jack', axis, 48, close=False)
    cut(body, plate('bore', circle(0, 0, 1.85, 40), -9, 3, 'dark', bevel=0.01, matrix=axis))
    notch = P(rrect(BX((x0 + x1) / 2) - 2.4, Y(99), BX((x0 + x1) / 2) + 2.2, Y(91), 0.3), B0 - 9, B0 - 4.6, 'dark', 0.01)
    cut(body, notch)
    soften(body, 0.1)
    leaf = P(rrect(BX((x0 + x1) / 2) - 1.9, Y(96.6), BX((x0 + x1) / 2) + 1.6, Y(93.4), 0.1), B0 - 5.0, B0 - 4.75, 'nickel', 0.05)
    tabs = [P(rrect(BX(x) - 0.7, min(Y(a), Y(b)), BX(x) + 0.7, max(Y(a), Y(b)), 0.1), B0 - 0.35, B0 - 0.02, 'solder', 0.08) for x in (x0 + 8, x0 + 46) for a, b in ((76.5, 82), (108, 113.5))]
    grip = [P(rrect(BX(x) - 0.55, min(Y(a), Y(b)), BX(x) + 0.55, max(Y(a), Y(b)), 0.08), B0 - 3.2, B0 - 0.1, 'nickel', 0.06) for x in (x0 + 8, x0 + 46) for a, b in ((79, 80.4), (109.6, 111))]
    fixed += [body, barrel, leaf, *tabs, *grip]
    # the lead that is plugged in when the socket is used
    pj = empty(f'jack-{side}', (cxm, Y(95), B0 - 2.9))
    lead = [lathe('plug', [(-8, 0), (-7.6, 0.9), (-6.8, 1.6), (-6.2, 1.2), (-5.6, 1.72), (2, 1.72), (2.05, 2.8), (2.4, 3.1), (12, 3.1), (12.6, 2.8), (13, 1.7), (17, 1.35), (17, 0)], 'plug', axis, 48)]
    lead.append(tube('lead', [axis @ Vector(p) for p in ((0, 0, 16), (0, 0, 22), (0, 3, 29), (0, 10, 33), (0, 20, 34))], 1.1, 'plug', seg=16))
    join(f'lead-{side}', lead, pj)

# cells: true AAA, 10.5 by 44.5
cells = empty('cells', (0, Y(161.5), 5.4))
parts = []
CX0, CX1 = 47, 225
for k, y in enumerate((139, 184)):
    m = Matrix.Translation((BX(CX0), Y(y), 5.42)) @ Matrix.Rotation(math.radians(-90), 4, 'Y')
    m = m @ Matrix.Rotation(math.radians(0), 4, 'Z')
    # One closed solid: a raised contact on plus, a flat disc on minus. The printed sleeve is wrapped round it.
    parts.append(lathe('core', [(0, 0), (0, 1.55), (0.12, 1.82), (0.3, 1.9), (1.3, 1.95), (1.42, 2.1), (1.42, 5.0), (43.6, 5.0), (43.95, 4.4), (44.3, 4.2), (44.4, 3.9), (44.4, 0)], 'nickel', m, 64))
    skin = lathe('sleeve', [(1.6, 3.5), (1.15, 3.6), (1.0, 3.9), (1.0, 4.7), (1.2, 5.1), (1.6, 5.25), (43.4, 5.25), (43.9, 5.1), (44.1, 4.7), (44.05, 4.4), (43.8, 4.3)], 'cell', m, 96, close=False)
    me = skin.data
    inv = m.inverted()
    if sum(p.normal.dot(p.center - m @ Vector((0, 0, 22))) * p.area for p in me.polygons) < 0:
        me.flip_normals()   # an open skin does not know its outside
    uv = me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        a0 = None
        for li in p.loop_indices:
            q = inv @ me.vertices[me.loops[li].vertex_index].co
            a = math.atan2(q.y, q.x) / (2 * math.pi) % 1
            if a0 is not None and abs(a - a0) > 0.5: a += 1 if a < a0 else -1
            a0 = a if a0 is None else a0
            uv.data[li].uv = (q.z / 44.5, a)
    skin['uv'] = 1
    adopt(skin, cells)
    skin.name = f'sleeve-{k}'
join('cell-ends', parts, cells)
# holders
for y in (139, 184):
    fixed.append(P(rrect(BX(41), Y(y + 13), BX(27), Y(y - 13), 0.3), B0 - 8.4, B0 - 0.05, 'jack', 0.35, 3))
    fixed.append(P(rrect(BX(46.4), Y(y + 10), BX(41), Y(y - 10), 0.2), B0 - 7.8, B0 - 0.05, 'nickel', 0.12))
    fixed.append(blob((BX(34), Y(y), B0 - 8.4), 0.8, 0.5, y, 'solder', True))
    fixed.append(P(rrect(BX(230.6), Y(y + 12), BX(226), Y(y - 12), 0.2), B0 - 8.0, B0 - 0.05, 'nickel', 0.12))
    fixed.append(P(rrect(BX(176), Y(y + 22.5), BX(150), Y(y + 20.6), 0.1), B0 - 6.6, B0 - 0.05, 'nickel', 0.1))
    fixed.append(P(rrect(BX(176), Y(y - 20.6), BX(150), Y(y - 22.5), 0.1), B0 - 6.6, B0 - 0.05, 'nickel', 0.1))

# wire stand: a sprung bow with a loop at each foot, folded over the cells
PY, PZ = Y(208), 11.9
stand = empty('stand', (0, PY, PZ))
a = math.radians(25.4)
far = lambda t: (PY + 25.4 * t * math.cos(a), PZ - 25.4 * t * math.sin(a))
xl, xr = 29.0, -29.6
pts = [(xl - 3.2, PY, B1 + 0.5), (xl - 0.4, PY, B1 + 0.5), (xl + 0.6, PY, PZ), (xl + 0.5, *far(0.06))]
pts += [(xl, *far(t)) for t in (0.2, 0.5, 0.8, 0.93)] + [(xl - 0.5, *far(0.985)), (xl - 2.2, *far(1))]
pts += [(x, *far(1)) for x in (15, 0, -15)]
pts += [(xr + 2.2, *far(1)), (xr + 0.5, *far(0.985))] + [(xr, *far(t)) for t in (0.93, 0.8, 0.5, 0.2)]
pts += [(xr - 0.5, *far(0.06)), (xr - 0.6, PY, PZ), (xr + 0.4, PY, B1 + 0.5), (xr + 3.2, PY, B1 + 0.5)]
tube('stand-part', pts, 0.6, 'wire', stand, seg=12)

# ---- gather ----
hide = [o for o in bpy.data.objects if o.name.startswith(('glass', 'lcd', 'lead', 'stand'))]
fixed = join('fixed', fixed)
for o in list(bpy.data.objects):
    if not o.name.startswith(('switch-', 'feet-', 'key-', 'led-')):   # 23 copies that share one mesh
        finish(o)
if '--fast' not in sys.argv:
    # The cells sit apart meanwhile, or their holders' shade would stay on them when they are taken out.
    cells.location.z -= 300
    bake([o for o in bpy.data.objects if o not in hide], 'po33-ao.webp', 2048, 64, 12, hide=hide)
    cells.location.z += 300
    contact('po33')
export('po33')
