"""The desk lamp. Origin under the middle of its foot."""
from kit import *

def at(x, y, z=0): return Matrix.Translation((x, y, z))
foot = lathe('foot', [(0, 0), (0, 28.6), (0.5, 29.6), (1.2, 30), (4.4, 30), (5.2, 29.7), (5.7, 29), (5.95, 28.2), (6.0, 27.4), (5.75, 27.1), (5.75, 26.7), (6.0, 26.4), (6.1, 0)], 'aluminium', None, 128)
well = plate('well', rrect(-10.6, -21.4, 10.6, 5.6, 2.6), 5.2, 9, 'dark', bevel=0.01)
cut(foot, well)
soften(foot, 0.18)
frame = plate('frame', rrect(-10.4, -21.2, 10.4, 5.4, 2.5), 4.2, 6.9, 'black', holes=[rrect(-8.4, -19.2, 8.4, 3.4, 1)], bevel=0.35, seg=3)
rocker = empty('rocker', (0, -7.9, 5.4))
r = plate('rocker-part', [(-19.0, 5.6), (-18.8, 9.2), (-18.2, 9.5), (-7.9, 7.1), (2.4, 9.5), (3.0, 9.2), (3.2, 5.6)], -8.2, 8.2, 'accent', bevel=0.5, seg=3, matrix=Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1))), parent=rocker)
pilot = lathe('pilot', [(5.9, 0.95), (6.35, 0.85), (6.6, 0.5), (6.68, 0)], 'pilot', at(15.4, -8.7), 24)

px, py = -11.3, 19.3
sx, sy = 74.7, -7.3
top = 74.0
post = lathe('post', [(5.9, 5.2), (7.6, 5.2), (8.2, 4.8), (8.4, 2.6), (top + 2, 2.6), (top + 2.4, 2.3), (top + 2.4, 0)], 'aluminium', at(px, py), 48)
d = Vector((sx - px, sy - py, 0)); L = d.length; d.normalize()
turn = Matrix.Rotation(math.atan2(d.y, d.x), 4, 'Z')
arm = lathe('arm', [(-9, 0), (-9, 2.0), (-8.6, 2.4), (L - 2.6, 2.4), (L - 2.2, 2.1), (L - 2.2, 0)], 'aluminium', at(px, py, top - 6) @ turn @ Matrix.Rotation(math.radians(90), 4, 'Y'), 48)
knuckle = lathe('knuckle', [(top - 11.5, 4.6), (top - 11, 5.1), (top - 1.4, 5.1), (top - 0.9, 4.6), (top - 0.9, 0)], 'black', at(px, py), 64)
knob = lathe('knob', [(4.8, 1.6), (6.6, 1.6), (6.7, 3.6), (7.0, 4.0), (10.2, 4.0), (10.6, 3.6), (10.6, 0)], 'black', at(px, py, top - 6) @ turn @ Matrix.Rotation(math.radians(-90), 4, 'X'), 40)
# shade, a spun bell with a rolled lip, enamelled outside and white inside
s = at(sx, sy)
out = [(56.2, 28.2), (56.0, 28.7), (56.3, 29.1), (56.9, 29.0), (58.6, 28.3), (62, 26.9), (66, 24.8), (70, 21.8), (73.4, 18.2), (75.6, 14.8), (76.8, 11.6), (77.2, 9.4), (77.6, 8.6), (84.6, 8.4), (85.4, 8.0), (85.8, 7.2), (85.8, 0)]
inside = [(75.5, 0), (75, 13), (73, 17.4), (70, 20.8), (66, 23.9), (62, 26.0), (58.2, 27.6)]
shade = lathe('shade', out[::-1] + inside[::-1], 'enamel', s, 128, close=False)
for i in range(12):
    a = math.radians(30 * i)
    cut(shade, plate('slot', rrect(-0.75, 11.6, 0.75, 16.2, 0.7), 60, 90, 'dark', bevel=0.01, matrix=s @ Matrix.Rotation(a, 4, 'Z')))
soften(shade, 0.12, 1)
shade.data.materials.append(mat('white'))
for p in shade.data.polygons:
    c = s.inverted() @ p.center
    if c.z < 76 and p.normal.dot(Vector((c.x, c.y, 0)).normalized()) < 0.05 and p.normal.z < 0.05:
        p.material_index = len(shade.data.materials) - 1
cap = lathe('cap', [(85.6, 3.2), (86.8, 3.2), (87.2, 2.8), (87.2, 0)], 'aluminium', s, 40)
bulb = lathe('bulb', [(58, 0), (58.6, 4), (60.4, 7.4), (63.4, 9.2), (66.6, 8.6), (70, 6), (74, 4.4)], 'bulb', s, 48, close=False)
body = join('lamp', [foot, frame, post, knuckle])
head = join('head', [arm, knob, shade, cap])   # apart, because the light comes from here and throws no shadow of it
for o in list(bpy.data.objects):
    finish(o)
if '--fast' not in sys.argv:
    bake([body, head, bpy.data.objects['rocker-part']], 'lamp-ao.webp', 1024, 64, 30, hide=[bulb])
    contact('lamp')
export('lamp')
