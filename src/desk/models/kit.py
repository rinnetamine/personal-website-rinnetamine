"""Shared modelling tools for the desk's devices. Millimetres, X right, Y up the desk, Z towards the eye.
Run with Blender's own Python: `python camcorder.py` with `bpy` installed. Needed only to rebuild the models."""
import math, os, re, sys
import bpy, bmesh
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../public/desk')
bpy.ops.wm.read_factory_settings(use_empty=True)
MATS = {}


def mat(name):
    if name not in MATS:
        MATS[name] = bpy.data.materials.new(name)
        MATS[name].use_nodes = True
    return MATS[name]


def adopt(o, parent):
    """Hangs a part on a pivot without moving it."""
    if parent:
        bpy.context.view_layer.update()
        o.parent = parent
        o.matrix_parent_inverse = parent.matrix_world.inverted()
    return o


def add(name, mesh, material, matrix=None, parent=None):
    o = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(o)
    if material:
        mesh.materials.clear()
        mesh.materials.append(mat(material))
    if matrix is not None:
        mesh.transform(matrix)
        if matrix.determinant() < 0:
            mesh.flip_normals()
    return adopt(o, parent)


def empty(name, at=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None)
    o.location = at
    bpy.context.collection.objects.link(o)
    return adopt(o, parent)


# ---- outlines ----

def rrect(x0, y0, x1, y1, r, n=6):
    r = min(r, abs(x1 - x0) / 2 - 1e-4, abs(y1 - y0) / 2 - 1e-4)
    if r <= 0.13:   # too small to see: a plain corner, the bevel still rounds its rim
        return [(x1, y1), (x0, y1), (x0, y0), (x1, y0)]
    pts = []
    for cx, cy, a in ((x1 - r, y1 - r, 0), (x0 + r, y1 - r, 90), (x0 + r, y0 + r, 180), (x1 - r, y0 + r, 270)):
        pts += [(cx + r * math.cos(math.radians(a + 90 * i / n)), cy + r * math.sin(math.radians(a + 90 * i / n))) for i in range(n + 1)]
    return pts


def circle(cx, cy, r, n=48):
    return [(cx + r * math.cos(2 * math.pi * i / n), cy + r * math.sin(2 * math.pi * i / n)) for i in range(n)]


def smooth(pts, n=6):
    """Closed curve through points."""
    out = []
    for i in range(len(pts)):
        p0, p1, p2, p3 = (Vector(pts[(i + k) % len(pts)]) for k in (-1, 0, 1, 2))
        for j in range(n):
            t = j / n
            out.append(tuple(0.5 * ((2 * p1) + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3)))
    return out


def svg(d, n=8):
    """Outlines from an SVG path (M H V L C Q A Z, absolute)."""
    tok = re.findall(r'[A-Za-z]|-?\d*\.?\d+', d)
    loops, cur, p, i, cmd = [], [], (0, 0), 0, ''
    def num():
        nonlocal i
        i += 1
        return float(tok[i - 1])
    while i < len(tok):
        if tok[i].isalpha():
            cmd = tok[i]
            i += 1
        if cmd == 'Z':
            loops.append(cur)
            cur = []
            continue
        if cmd == 'M':
            p = (num(), num()); cur = [p]; cmd = 'L'
        elif cmd == 'L':
            p = (num(), num()); cur.append(p)
        elif cmd == 'H':
            p = (num(), p[1]); cur.append(p)
        elif cmd == 'V':
            p = (p[0], num()); cur.append(p)
        elif cmd in 'CQ':
            c = [p] + [(num(), num()) for _ in range(3 if cmd == 'C' else 2)]
            for k in range(1, n + 1):
                q, t = [Vector(v) for v in c], k / n
                while len(q) > 1:
                    q = [a.lerp(b, t) for a, b in zip(q, q[1:])]
                cur.append(tuple(q[0]))
            p = c[-1]
        elif cmd == 'A':
            r, _, _, large, sweep = num(), num(), num(), num(), num()
            e = (num(), num())
            a, b = Vector(p), Vector(e)
            half = (b - a) / 2
            r = max(r, half.length)
            off = math.sqrt(max(0, r * r - half.length_squared))
            side = Vector((-half.y, half.x)).normalized() * off * (1 if large != sweep else -1) * -1
            c = a + half + side
            a0, a1 = math.atan2(a.y - c.y, a.x - c.x), math.atan2(b.y - c.y, b.x - c.x)
            if sweep and a1 < a0: a1 += 2 * math.pi
            if not sweep and a1 > a0: a1 -= 2 * math.pi
            for k in range(1, 2 * n + 1):
                t = a0 + (a1 - a0) * k / (2 * n)
                cur.append((c.x + r * math.cos(t), c.y + r * math.sin(t)))
            p = e
    return [[q for k, q in enumerate(l) if (Vector(q) - Vector(l[k - 1])).length > 1e-4] for l in loops]


# ---- solids ----

def plate(name, outline, z0, z1, material, holes=(), bevel=0.3, seg=2, matrix=None, parent=None):
    """An outline given thickness, with rounded rims. Bevels stay inside the outline."""
    if not holes:
        return prism(name, outline, z0, z1, material, bevel, seg + 1, matrix, parent)
    c = bpy.data.curves.new(name, 'CURVE')
    c.dimensions, c.fill_mode = '2D', 'BOTH'
    bevel = min(bevel, (z1 - z0) / 2 - 1e-3)
    c.extrude, c.bevel_depth, c.bevel_resolution, c.offset = (z1 - z0) / 2 - bevel, bevel, seg, -bevel
    for loop in (outline, *holes):
        s = c.splines.new('POLY')
        s.points.add(len(loop) - 1)
        for pt, (x, y) in zip(s.points, loop):
            pt.co = (x, y, 0, 1)
        s.use_cyclic_u = True
    o = bpy.data.objects.new(name, c)
    bpy.context.collection.objects.link(o)
    mesh = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    b = bmesh.new()
    b.from_mesh(mesh)
    bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-4)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    b.to_mesh(mesh)
    m = Matrix.Translation((0, 0, (z0 + z1) / 2))
    return add(name, mesh, material, (matrix @ m) if matrix else m, parent)


def prism(name, outline, z0, z1, material, bevel, seg, matrix, parent):
    pts = [q for k, q in enumerate(outline) if (Vector(q) - Vector(outline[k - 1])).length > 2e-3]
    if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(pts, pts[1:] + pts[:1])) < 0:
        pts.reverse()
    b = bmesh.new()
    bevel = min(bevel, (z1 - z0) / 2 - 1e-3)
    if bevel > 0.02:
        # Rounded rims drawn ring by ring, wherever the outline is wide enough to be drawn smaller.
        n = len(pts)
        dirs = [(Vector(pts[(i + 1) % n]) - Vector(pts[i])).normalized() for i in range(n)]
        move = []
        for i in range(n):
            a, c = dirs[i - 1], dirs[i]
            m = Vector((-(a.y + c.y), a.x + c.x)).normalized()
            move.append(m / max(0.3, m.dot(Vector((-c.y, c.x)))))
        shrunk = [Vector(q) + m * bevel for q, m in zip(pts, move)]
        if all((shrunk[(i + 1) % n] - shrunk[i]).dot(dirs[i]) > 0 for i in range(n)):
            rows = []
            for k in range(2 * seg + 2):
                t = math.radians(90 * (k if k <= seg else 2 * seg + 1 - k) / seg)
                by, up = bevel * (1 - math.sin(t)), bevel * (1 - math.cos(t))
                rows.append([b.verts.new((*(Vector(q) + m * by), z0 + up if k <= seg else z1 - up)) for q, m in zip(pts, move)])
            for r0, r1 in zip(rows, rows[1:]):
                for i in range(n):
                    b.faces.new((r0[i], r0[(i + 1) % n], r1[(i + 1) % n], r1[i]))
            b.faces.new(rows[0][::-1]); b.faces.new(rows[-1])
            mesh = bpy.data.meshes.new(name)
            b.to_mesh(mesh)
            return add(name, mesh, material, matrix, parent)
    low, high = ([b.verts.new((x, y, z)) for x, y in pts] for z in (z0, z1))
    caps = [b.faces.new(low[::-1]), b.faces.new(high)]
    for i in range(len(pts)):
        j = (i + 1) % len(pts)
        b.faces.new((low[i], low[j], high[j], high[i]))
    if bevel > 0.02:
        rim = list({e for f in caps for e in f.edges})
        bmesh.ops.bevel(b, geom=rim, offset=min(bevel, (z1 - z0) / 2 - 1e-3), segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True)
    mesh = bpy.data.meshes.new(name)
    b.to_mesh(mesh)
    return add(name, mesh, material, matrix, parent)


def lathe(name, profile, material, matrix=None, seg=96, parent=None, close=True):
    """Spins (distance along axis, radius) around Z."""
    b = bmesh.new()
    rings = []
    for z, r in profile:
        rings.append([b.verts.new((r * math.cos(2 * math.pi * i / seg), r * math.sin(2 * math.pi * i / seg), z)) for i in range(seg)] if r > 1e-5 else [b.verts.new((0, 0, z))])
    for a, c in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            q = [a[i % len(a)], a[j % len(a)], c[j % len(c)], c[i % len(c)]]
            q = list(dict.fromkeys(q))
            if len(q) > 2:
                b.faces.new(q)
    if close:
        for ring in (rings[0], rings[-1]):
            if len(ring) > 1:
                b.faces.new(ring)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    mesh = bpy.data.meshes.new(name)
    b.to_mesh(mesh)
    return add(name, mesh, material, matrix, parent)


def tube(name, points, r, material, parent=None, seg=10, cyclic=False, flat=1):
    """A round wire through points."""
    c = bpy.data.curves.new(name, 'CURVE')
    c.dimensions, c.bevel_depth, c.bevel_resolution, c.use_fill_caps = '3D', r, seg // 4 + 1, True
    s = c.splines.new('NURBS')
    s.points.add(len(points) - 1)
    for pt, q in zip(s.points, points):
        pt.co = (*q, 1)
    s.order_u, s.use_endpoint_u, s.use_cyclic_u, s.resolution_u = 3, True, cyclic, 5
    o = bpy.data.objects.new(name, c)
    bpy.context.collection.objects.link(o)
    mesh = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(o)
    return add(name, mesh, material, None, parent)


def leaks(o):
    b = bmesh.new()
    b.from_mesh(o.data)
    return sum(not e.is_manifold for e in b.edges)


def cut(target, *cutters, how='DIFFERENCE'):
    for c in cutters:
        if leaks(c) or leaks(target):
            print('OPEN MESH', target.name, leaks(target), c.name, leaks(c))
        m = target.modifiers.new('cut', 'BOOLEAN')
        m.operation, m.solver, m.object = how, 'EXACT', c
        m.material_mode = 'TRANSFER'
        apply(target)
        bpy.data.objects.remove(c)
    return target


def apply(o):
    mesh = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    o.modifiers.clear()
    o.data = mesh


def soften(o, width=0.15, seg=2, angle=40):
    """Rounds every edge that a cut left sharp."""
    b = bmesh.new()
    b.from_mesh(o.data)
    bmesh.ops.remove_doubles(b, verts=b.verts, dist=1e-3)
    bmesh.ops.dissolve_limit(b, angle_limit=math.radians(0.5), verts=b.verts, edges=b.edges)
    b.to_mesh(o.data)
    m = o.modifiers.new('bevel', 'BEVEL')
    m.width, m.segments, m.limit_method, m.angle_limit, m.use_clamp_overlap, m.miter_outer = width, seg, 'ANGLE', math.radians(angle), True, 'MITER_ARC'
    apply(o)
    return o


def mirror(o):
    o.data.transform(Matrix.Diagonal((-1, 1, 1, 1)))
    o.data.flip_normals()
    return o


def join(name, objs, parent=None):
    """One mesh from several parts, keeping their materials."""
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = objs[0]
    o.name = o.data.name = name
    return adopt(o, parent)


# Which way a face looks, as (right, up, out) in device space.
FACES = {
    'top': (Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))),
    'bottom': (Vector((-1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, -1))),
    'left': (Vector((0, -1, 0)), Vector((0, 0, 1)), Vector((-1, 0, 0))),
    'right': (Vector((0, 1, 0)), Vector((0, 0, 1)), Vector((1, 0, 0))),
    'back': (Vector((1, 0, 0)), Vector((0, 0, 1)), Vector((0, -1, 0))),
    'front': (Vector((-1, 0, 0)), Vector((0, 0, 1)), Vector((0, 1, 0))),
}


def on(face, at=(0, 0, 0)):
    """Matrix that lays XY artwork on a face, Z pointing outwards."""
    r, u, o = FACES[face]
    return Matrix.Translation(at) @ Matrix((r, u, o)).transposed().to_4x4()


def hull(name, rings, material, bevel=0.8, seg=4, angle=18):
    """The tight skin round some outlines, each at its own height, with its edges rounded."""
    b = bmesh.new()
    for outline, z in rings:
        for x, y in outline:
            b.verts.new((x, y, z))
    r = bmesh.ops.convex_hull(b, input=b.verts)
    bmesh.ops.delete(b, geom=list({g for g in r['geom_interior'] + r['geom_unused'] if isinstance(g, bmesh.types.BMVert)}), context='VERTS')
    bmesh.ops.dissolve_limit(b, angle_limit=math.radians(0.5), verts=b.verts, edges=b.edges)
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    me = bpy.data.meshes.new(name)
    b.to_mesh(me)
    o = add(name, me, material)
    return soften(o, bevel, seg, angle) if bevel else o


def stack(name, rings, material):
    """Skin over outlines with equal numbers of points, each at its own height."""
    b = bmesh.new()
    rows = [[b.verts.new((x, y, z)) for x, y in o] for o, z in rings]
    for r0, r1 in zip(rows, rows[1:]):
        for i in range(len(r0)):
            b.faces.new((r0[i - 1], r0[i], r1[i], r1[i - 1]))
    b.faces.new(rows[0][::-1])
    b.faces.new(rows[-1])
    bmesh.ops.recalc_face_normals(b, faces=b.faces)
    me = bpy.data.meshes.new(name)
    b.to_mesh(me)
    return add(name, me, material)


def pillow(outline, z0, z1, r0, r1, n=6):
    """Rings for `stack`: `outline(d)` drawn `d` smaller, so that the lower rim is rounded by r0 and the upper one by r1."""
    out = []
    for k in range(n + 1):
        a = math.radians(90 * k / n)
        out.append((outline(r0 * (1 - math.sin(a))), z0 + r0 * (1 - math.cos(a))))
    for k in range(n + 1):
        a = math.radians(90 * k / n)
        out.append((outline(r1 * (1 - math.cos(a))), z1 - r1 * (1 - math.sin(a))))
    return out


def fillet(corners, r, n=6):
    """A polygon with rounded corners. `r` is one radius or one for each corner."""
    out = []
    for i, c in enumerate(corners):
        p, a, b = Vector(c), Vector(corners[i - 1]), Vector(corners[(i + 1) % len(corners)])
        u, v = (a - p).normalized(), (b - p).normalized()
        rad = r[i] if isinstance(r, (list, tuple)) else r
        half = u.angle(v) / 2
        t = min(rad / math.tan(half), (a - p).length * 0.49, (b - p).length * 0.49)
        q0, q1 = p + u * t, p + v * t
        mid = p + (u + v).normalized() * (t / math.cos(half))
        a0, turn = math.atan2(*(q0 - mid).yx), 0
        turn = math.atan2(*(q1 - mid).yx) - a0
        turn = (turn + math.pi) % (2 * math.pi) - math.pi
        rr = (q0 - mid).length
        out += [(mid.x + rr * math.cos(a0 + turn * k / n), mid.y + rr * math.sin(a0 + turn * k / n)) for k in range(n + 1)]
    return out


def sheet(x, y, w, h):
    """Bounds in mm of a drawing in prints.tsx, whose units are quarter millimetres with Y down."""
    return (x / 4, -(y + h) / 4, (x + w) / 4, -y / 4)


def screw(face, at, r, material='screw', sunk=0.0):
    """A Phillips head with a real cross."""
    m = on(face, at)
    head = lathe('screw', [(-1.2, r * 0.7), (-0.35, r), (0.0, r * 0.96), (0.14, r * 0.72), (0.18, 0)], material, None, 32)
    for a in (0, 90):
        cut(head, plate('x', rrect(-r * 0.62, -r * 0.14, r * 0.62, r * 0.14, 0.05), -0.45, 1, 'dark', bevel=0.01, matrix=Matrix.Rotation(math.radians(a + 20), 4, 'Z')))
    head.data.transform(m @ Matrix.Translation((0, 0, -sunk)))
    return head


def quad(name, face, at, rect, material, parent=None, grow=0.0):
    """A flat picture area, its texture filling it."""
    b = bmesh.new()
    uv = b.loops.layers.uv.new('UVMap')
    x0, y0, x1, y1 = rect
    vs = [b.verts.new((x, y, 0)) for x, y in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
    f = b.faces.new(vs)
    for loop, t in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop[uv].uv = t
    me = bpy.data.meshes.new(name)
    b.to_mesh(me)
    o = add(name, me, material, on(face, at), parent)
    o['decal'] = 1
    return o


def tree(objs):
    bpy.context.view_layer.update()
    b = bmesh.new()
    for o in objs:
        m = o.data.copy()
        m.transform(o.matrix_world)
        b.from_mesh(m)
    bmesh.ops.triangulate(b, faces=b.faces)
    return BVHTree.FromBMesh(b)


def decal(name, face, rect, sheet, onto, parent=None, step=0.8, lift=0.035, material=None):
    """Printed matter that follows the surface below it. rect and sheet are (x0, y0, x1, y1) on the face, in mm; the sheet fills the picture."""
    r, u, o = FACES[face]
    bvh = tree(onto)
    x0, y0, x1, y1 = rect
    nx, ny = max(1, round((x1 - x0) / step)), max(1, round((y1 - y0) / step))
    b = bmesh.new()
    uv = b.loops.layers.uv.new('UVMap')
    grid = {}
    for i in range(nx + 1):
        for j in range(ny + 1):
            x, y = x0 + (x1 - x0) * i / nx, y0 + (y1 - y0) * j / ny
            hit = bvh.ray_cast(r * x + u * y + o * 300, -o)
            if hit[0] is not None:
                grid[i, j] = (b.verts.new(hit[0] + o * lift), ((x - sheet[0]) / (sheet[2] - sheet[0]), (y - sheet[1]) / (sheet[3] - sheet[1])))
    for i in range(nx):
        for j in range(ny):
            q = [grid.get(k) for k in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))]
            if all(q):
                f = b.faces.new([v for v, _ in q])
                f.smooth = True
                for loop, (_, t) in zip(f.loops, q):
                    loop[uv].uv = t
    b.normal_update()
    bmesh.ops.dissolve_limit(b, angle_limit=math.radians(0.3), verts=b.verts, edges=b.edges)
    bmesh.ops.triangulate(b, faces=b.faces)
    mesh = bpy.data.meshes.new(name)
    b.to_mesh(mesh)
    d = add(name, mesh, material or name)
    d['decal'] = 1
    return adopt(d, parent)


def finish(o, angle=38):
    """Smooth shading, and surface grain laid out in millimetres."""
    if o.type != 'MESH' or o.get('decal'):
        return
    me = o.data
    me.update()
    while me.uv_layers and not o.get('uv'):
        me.uv_layers.remove(me.uv_layers[0])
    if not o.get('uv'):
        uv = me.uv_layers.new(name='UVMap')
        for poly in me.polygons:
            n = poly.normal
            k = max(range(3), key=lambda a: abs(n[a]))
            for li in poly.loop_indices:
                c = me.vertices[me.loops[li].vertex_index].co
                uv.data[li].uv = (c.y, c.z) if k == 0 else (c.x, c.z) if k == 1 else (c.x, c.y)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle))
    m = o.modifiers.new('n', 'WEIGHTED_NORMAL')
    m.keep_sharp, m.weight = True, 80
    flag = dict(o.items())
    apply(o)
    for k, v in flag.items():
        o[k] = v


def bake(objs, file, size=1024, samples=48, distance=25, hide=()):
    """Soft shading between parts, one picture for all objects on their second layout."""
    done = set()
    objs = [o for o in objs if o.type == 'MESH' and not o.get('decal') and not (o.data.name in done or done.add(o.data.name))]
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        uv = o.data.uv_layers.new(name='ao')
        o.data.uv_layers.active = uv
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(50), island_margin=0.0)
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.average_islands_scale()
    bpy.ops.uv.pack_islands(margin=2.5 / size, rotate=True, shape_method='AABB')
    bpy.ops.object.mode_set(mode='OBJECT')
    img = bpy.data.images.new('ao', size, size)
    for m in {s.material for o in objs for s in o.material_slots}:
        n = m.node_tree.nodes.new('ShaderNodeTexImage')
        n.image = img
        m.node_tree.nodes.active = n
    sc = bpy.context.scene
    sc.render.engine, sc.cycles.samples, sc.cycles.device = 'CYCLES', samples, 'CPU'
    sc.world = sc.world or bpy.data.worlds.new('w')
    sc.world.light_settings.distance = distance
    sc.render.bake.margin = 3
    for o in hide:
        o.hide_render = True
    bpy.ops.object.bake(type='AO')
    for o in hide:
        o.hide_render = False
    img.filepath_raw, img.file_format = os.path.join(OUT, file), 'WEBP'
    img.save(quality=86)


def contact(name, margin=30, size=256):
    """How dark the desk gets right under and around a device: a picture of its bounds plus a margin."""
    bpy.context.view_layer.update()
    pts = [o.matrix_world @ Vector(c) for o in bpy.data.objects if o.type == 'MESH' for c in o.bound_box if not o.name.startswith(('lead', 'print'))]
    x0, x1 = min(p.x for p in pts) - margin, max(p.x for p in pts) + margin
    y0, y1 = min(p.y for p in pts) - margin, max(p.y for p in pts) + margin
    z = min(p.z for p in pts) - 0.1
    b = bmesh.new()
    uv = b.loops.layers.uv.new('ao')
    f = b.faces.new([b.verts.new(c) for c in ((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z))])
    for loop, t in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop[uv].uv = t
    me = bpy.data.meshes.new('ground')
    b.to_mesh(me)
    o = add('ground', me, 'ground')
    img = bpy.data.images.new('ground', size, size)
    n = mat('ground').node_tree.nodes.new('ShaderNodeTexImage')
    n.image = img
    mat('ground').node_tree.nodes.active = n
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    sc = bpy.context.scene
    sc.render.engine, sc.cycles.samples, sc.cycles.device = 'CYCLES', 256, 'CPU'
    sc.world = sc.world or bpy.data.worlds.new('w')
    sc.world.light_settings.distance = 45
    for q in bpy.data.objects:
        q.hide_render = q.name.startswith('lead')
    bpy.ops.object.bake(type='AO')
    img.filepath_raw, img.file_format = os.path.join(OUT, f'{name}-contact.webp'), 'WEBP'
    img.save(quality=90)
    bpy.data.objects.remove(o)
    print('contact', name, [round(v, 1) for v in (x0, x1, y0, y1)])


def export(name):
    for o in bpy.data.objects:
        if o.type == 'MESH':
            while len(o.data.uv_layers) > 2:
                o.data.uv_layers.remove(o.data.uv_layers[-1])
    path = os.path.join(OUT, f'{name}.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=False, export_materials='EXPORT',
                              export_image_format='NONE', export_animations=False, export_tangents=False, export_extras=False)
    tris = sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == 'MESH' for p in o.data.polygons)
    print(name, 'triangles', tris, 'KB', os.path.getsize(path) // 1024)


def usb_c(body, matrix, material='nickel'):
    """The oval socket with its tongue, cut into a body. Returns the parts inside."""
    o = rrect(-4.47, -1.6, 4.47, 1.6, 1.6, 8)
    wide = rrect(-4.75, -1.88, 4.75, 1.88, 1.88, 8)
    cut(body, plate('hole', wide, -7, 3, 'dark', bevel=0.01, matrix=matrix))
    return [plate('shield', wide, -6.8, -0.35, material, holes=[o], bevel=0.1, matrix=matrix),
            plate('floor', wide, -7.2, -6.7, 'dark', bevel=0.01, matrix=matrix),
            plate('tongue', rrect(-3.3, -0.36, 3.3, 0.36, 0.2), -6.8, -1.0, 'black', bevel=0.1, matrix=matrix)]


def build(name, objs, ao=1024, samples=48, distance=15, apart=(), hide=()):
    """Shades, bakes and saves a finished device. `apart` holds pivots that sit elsewhere while the shading is baked."""
    for o in list(bpy.data.objects):
        finish(o)
    if '--fast' not in sys.argv:
        for i, (p, move) in enumerate(apart):
            p.location += Vector(move)
        bpy.context.view_layer.update()
        bake(objs, f'{name}-ao.webp', ao, samples, distance, hide=[o for o in bpy.data.objects if o.get('decal') or o in hide])
        for p, move in apart:
            p.location -= Vector(move)
        contact(name)
    export(name)
