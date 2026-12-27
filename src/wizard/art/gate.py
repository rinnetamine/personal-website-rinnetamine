"""Outdoor scenery: sky, moon, clouds, mist, mountains, forest, the tower wall and the courtyard."""
import numpy as np

from px import *

TH = 840                   # world height of the gate; the wall goes SKY rows higher
SKY = 1012                 # a whole number of courses
LOW = 160                  # rows above zero that belong to the lower half, drawn from its own noise
TURN = 704                 # columns once around the shaft
CX = TURN // 2             # column of the portal
GROUND = 784               # y where the courtyard starts, shared with scene.ts
R = 112                    # shaft radius
GAL = 452                  # gallery
COURSE = 11
FLOOR = (111, 299)         # the dragon's floor, between two string courses
OPEN = 4.6 - 2 * np.pi     # angle at which its wall opens, once the tower has turned that far
TAIL = 1.3                 # the window with the tail, measured from there
SEA, HALL = (-374, -209), (-891, -682)     # ceiling and floor of the two upper openings
OPEN_SEA, OPEN_HALL = 9.5 - 4 * np.pi, 14.2 - 4 * np.pi
CROWN = 96                 # columns after which the crown repeats
rng = np.random.default_rng(7)


def sky():
    w, h = 720, 440
    img = blank(w, h)
    x, y = grid(img)
    n = noise(w, h, 90, 3) * .16 + noise(w, h, 34, 4) * .08
    shade(img, np.ones_like(img, bool), ['ink', 'night1', 'night2', 'night3', 'night4', 'stone1'], .06 + .84 * (y / h)**1.25 + n - .12, 1.)
    for _ in range(230):
        a, b = rng.integers(2, w - 2), int(rng.random()**1.4 * h * .8)
        img[b, a] = IDX[rng.choice(['stone1', 'stone2', 'stone2', 'stone3', 'stone4'])]
    for _ in range(12):
        a, b = rng.integers(8, w - 8), rng.integers(6, 220)
        stamp(img, a - 2, b - 2, ['  a  ', '  b  ', 'abcba', '  b  ', '  a  '], {'a': 'stone1', 'b': 'stone3', 'c': 'parch4'})
    return img


def moon():
    s = 104
    img = blank(s, s)
    x, y = grid(img)
    c = s / 2
    d = np.hypot(x - c, y - c)
    halo = (d < 51) & (np.tile(BAYER, (26, 26)) < np.clip((51 - d) / 26, 0, 1) * .55)
    fill(img, halo, 'night4')
    halo2 = (d < 42) & (np.tile(BAYER, (26, 26)) < np.clip((42 - d) / 14, 0, 1) * .6)
    fill(img, halo2, 'stone1')
    r = 30
    m = d < r
    v = .92 - .5 * np.clip(((x - c) * .7 + (y - c) * .6) / r, -.3, 1)
    v -= .34 * (noise(s, s, 13, 11) > .56) + .12 * (noise(s, s, 6, 12) > .6)
    for a, b, q in ((40, 44, 5), (58, 62, 7), (62, 40, 4), (44, 64, 3)):
        e = np.hypot(x - a, y - b)
        v = np.where(e < q, v - .2, v)
        v = np.where((e >= q) & (e < q + 1.3) & (x > a), v + .25, v)
    shade(img, m, ['stone2', 'stone3', 'stone4', 'parch4', 'parch4'], v, .8)
    return img


def cloud(seed, w, h, lit):
    img = blank(w, h)
    x, y = grid(img)
    top = np.full(w, h, float)
    r = np.random.default_rng(seed)
    v = np.zeros((h, w)) - 9
    for i in range(int(w / 6)):
        cx = r.uniform(16, w - 16)
        env = np.sin(cx / w * np.pi)
        rad = r.uniform(4, 9) + 9 * env * r.random()
        cy = h - 5 - r.uniform(0, h * .55) * env
        d = np.hypot((x - cx) / 1.5, y - cy)
        light = 1 - ((x - cx) * .3 + (y - cy) * .9) / rad * .5
        v = np.where(d < rad, np.maximum(v * .0 + light - d / rad * .35, v - .28), v)
    m = (v > -5) & (y < h - 3 - 1.5 * np.sin(x * .13))
    shade(img, m, lit, np.clip(v * .62 - (y / h) * .32, 0, 1), .8)
    return img


def ridge(w, h, seed, cell, ramp, rough=.5):
    """Mountain ridge, lit from the left where the slope faces the moon."""
    img = blank(w, h)
    x, y = grid(img)
    prof = np.zeros(w)
    amp = 1.
    r = np.random.default_rng(seed)
    c = cell
    while c > 2:
        k = r.random(w // c + 3)
        prof += amp * np.interp(np.arange(w), np.arange(len(k)) * c, k)
        amp *= rough
        c //= 2
    prof = (prof - prof.min()) / np.ptp(prof)
    top = h * (1 - .92 * prof)
    m = y > top
    slope = np.gradient(np.convolve(np.pad(top, 4, 'edge'), np.ones(9) / 9, 'valid'))
    crag = noise(w, h, 9, seed + 1) - .5 + .7 * (noise(w, h, 4, seed + 2) - .5)
    v = .52 - slope[None] * .55 + crag * .5 - (y - top) / h * .75
    shade(img, m, ramp, v, .9)
    return img


def forest(w, h, seed, ramp, size):
    img = blank(w, h)
    x, y = grid(img)
    r = np.random.default_rng(seed)
    trees = sorted((h - r.uniform(0, h * .22), r.uniform(-5, w + 5), size * r.uniform(.7, 1.25)) for _ in range(int(w / size * 4.6)))
    for base, cx, th in trees:
        for j in range(int(th)):
            f = j / th
            yy = int(base - th + j)
            if not 0 <= yy < h:
                continue
            tier = (f * 7) % 1
            half = (.6 + f * th * .19) * (.45 + .65 * tier) + r.random() * 1.2
            for xx in range(int(cx - half), int(cx + half) + 1):
                if 0 <= xx < w:
                    lit = .62 - (xx - cx) / (half + 1) * .34 - tier * .42 + r.random() * .16
                    img[yy, xx] = IDX[ramp[int(np.clip(lit, 0, .99) * len(ramp))]]
        img[int(base):, max(int(cx) - 1, 0):int(cx) + 1] = IDX[ramp[0]]
    img[h - 4:][img[h - 4:] == CLEAR] = IDX[ramp[0]]
    return img


# ---------------------------------------------------------------- tower

def tall(cell, seed):
    """Noise over the whole wall. The lower half keeps its own field, so it does not change when the tower grows."""
    return np.vstack([noise(TURN, SKY - LOW, cell, seed + 900), noise(TURN, LOW + TH, cell, seed)])


def tower():
    """The wall unrolled: one column per step around the shaft, rows from world y -SKY to TH.

    Returned as channels, not colours, because the tower turns under a fixed moon and is lit while it is drawn:
    red is the brightness of bare stone, green the palette index of anything painted on it (255 for bare stone,
    +64 for things that give their own light), blue the distance to the middle of the stone (128 is zero).
    """
    img = blank(TURN, SKY + TH)
    shape = img.shape
    x, y = grid(img)
    y = y - SKY
    a = (x - CX) / R
    glow = np.zeros(shape, bool)
    val = np.zeros(shape) + .4
    centre = np.zeros(shape)
    joints = np.zeros(shape, bool)

    def stones(y0, y1, course, width, seed, base=.5, vary=.17):
        sel = (y >= y0) & (y < y1)
        k = np.clip(np.floor((y - y0) / course).astype(int), 0, 399)
        fy = (y - y0) / course - k
        r = np.random.default_rng(seed)
        off = r.random(400)
        count = np.round(2 * np.pi / (width * (.85 + .4 * r.random(400))))[k]   # whole stones per ring, so the ring closes
        q = (x / TURN + off[k]) * count
        b = np.floor(q).astype(int)
        fx = q - b
        size = TURN / count
        tone = r.random((400, 128))[k, (b % count.astype(int)) % 128]
        ex, ey = 1 / size, 1 / course
        v = base + (tone - .5) * 2 * vary
        v += .13 * (fy < ey * 2) + .08 * (fx < ex * 2) - .12 * (fy > 1 - ey * 2) - .1 * (fx > 1 - ex * 1.6)
        v = np.where((fy < ey) | (fx < ex), base - .36, v)
        val[sel] = v[sel]
        centre[sel] = ((.5 - fx) * size)[sel]
        joints[sel] = ((fy < ey) | (fx < ex))[sel]

    stones(-SKY, -LOW - 5, COURSE, .2, 3, .5, .2)
    stones(-LOW - 5, GROUND - 92, COURSE, .2, 1)
    stones(GROUND - 92, TH, 17, .24, 2, .52, .15)

    def wrap(n):
        """Fade the right end of a noise field into its left end."""
        f = np.clip((np.arange(TURN) - TURN + 48) / 48, 0, 1)
        return n * (1 - f) + n[:, :1] * f
    grime = wrap(tall(46, 5) * .5 + tall(15, 6) * .3 + tall(5, 8) * .2)
    val += (grime - .5) * .5 - .1 * (tall(3, 21) > .86)

    def band(yb, hgt):
        nonlocal val
        s = (y >= yb) & (y < yb + hgt)
        f = (y - yb) / hgt
        prof = np.interp(f, [0, .12, .2, .5, .62, .7, 1], [.95, .8, .5, .62, .3, .6, .28])
        prof = np.where(f > .66, np.where(np.floor(x / 8) % 2 == 0, .66, .12), prof)
        val = np.where(s, prof, val)
        val = np.where((y >= yb + hgt) & (y < yb + hgt + 5), val - .24, val)
    for yb in (GROUND - 104, 604, FLOOR[1], FLOOR[0] - 11, -90, -LOW - 6, SEA[1] + 13, SEA[0] - 11, -530, HALL[1] + 13, HALL[0] - 11):
        band(yb, 14 if yb > 650 else 11)

    # gallery: parapet slab, corbels below
    s = (y > GAL - 12) & (y <= GAL + 10)
    f = (y - GAL + 12) / 22
    quat = np.abs(((x / 17.6) % 1) - .5)
    slab = np.interp(f, [0, .1, .16, .24, .3, .8, .86, 1], [1., .85, .4, .7, .5, .5, .75, .35])
    slab = np.where((f > .3) & (f < .8) & (quat < .3) & (np.abs(f - .55) / .25 + quat / .3 < 1.05), .12, slab)
    val = np.where(s, slab, val)
    s = (y > GAL + 10) & (y < GAL + 34)
    g = (x / 17.6) % 1
    arch = (y - GAL - 10) / 24
    cor = np.where(g < .5, .72 - .5 * arch - .3 * (g > .36), .1)
    cor = np.where((g >= .5) & (arch < .28 - .28 * np.sin((g - .5) * 2 * np.pi)), .62, cor)
    val = np.where(s, cor, val)
    val = np.where((y >= GAL + 34) & (y < GAL + 46), val - .3 * (1 - (y - GAL - 34) / 12), val)
    val *= np.interp(y, [-LOW, 420, 700, GROUND], [.8, .9, 1., .96])

    def stone(mask, value):
        v = np.broadcast_to(value, shape)
        val[mask] = v[mask]
        img[mask] = CLEAR

    # ---- windows
    def window(ang, by, w, h, lit=True):
        lx = (x - CX - ang * R + TURN / 2) % TURN - TURN / 2
        ly = by - y

        def lancet(half, height, base=0):
            spring = height - half * 1.5
            c = np.sqrt(np.clip(1 - np.clip((ly - spring) / (half * 1.5), 0, 1)**1.7, 0, 1))
            return (ly > base) & (ly < height) & (np.abs(lx) < half * np.where(ly > spring, c, 1))
        frame = lancet(w / 2 + 7, h + 8, -1)
        inner = lancet(w / 2, h)
        joint = np.where(ly > h - w * .75, (np.arctan2(ly - (h - w * .75), lx) * 4.2) % 1 < .16, (ly % 10) < 1)
        stone(frame, .8 - .12 * (lx > 0) - .4 * joint)
        fill(img, frame & ~lancet(w / 2 + 6, h + 7, -1), 'night2')
        fill(img, lancet(w / 2 + 2, h + 2, -1) & ~inner, 'ink')
        lattice = ((lx + ly) % 8 < 1) | ((lx - ly) % 8 < 1)
        if lit:
            d = np.hypot(lx * 1.1, (ly - h * .34) * .62) / (h * .5)
            shade(img, inner, ['wood3', 'gold1', 'gold2', 'gold3', 'gold4'], 1.02 - d * .95 + .14 * (tall(5, 41) - .5), .9)
            fill(img, inner & (lx < -w / 2 + 3), 'gold1')
            fill(img, inner & lattice, 'wood2')
            fill(img, inner & (np.abs(lx) < 1.1), 'wood1')
            fill(img, inner & (np.abs(ly - h * .56) < 1), 'wood1')
            glow[inner] = True
        else:
            shade(img, inner, ['ink', 'night1', 'night2', 'night3'], .3 + .3 * (lx + ly) / h, .9)
            fill(img, inner & lattice, 'ink')
            fill(img, inner & (np.abs(lx) < 1.1), 'ink')
        sill = (ly <= 0) & (ly > -7) & (np.abs(lx) < w / 2 + 11)
        stone(sill, .92 + ly * .08)
        fill(img, (ly <= -7) & (ly > -9) & (np.abs(lx) < w / 2 + 10), 'night1')
        return inner

    lights = []
    for ang, by, w, h, lit in ((-.62, 590, 17, 48, 1), (.55, 556, 17, 48, 1), (0., 588, 15, 42, 0), (1.12, 640, 13, 38, 0), (1.9, 566, 17, 48, 1), (2.7, 590, 17, 48, 0),
                               (-2.5, 560, 17, 48, 1), (-1.6, 584, 15, 42, 0), (0., 432, 24, 62, 1), (1.05, 436, 17, 48, 0), (2.1, 432, 24, 62, 1), (-2.1, 432, 24, 62, 1), (-1.05, 436, 17, 48, 1),
                               (3.1, 436, 17, 48, 0), (-.5, 372, 13, 34, 0), (1.6, 366, 13, 34, 1),
                               (OPEN + 2.2, 270, 17, 48, 1), (OPEN + 3.1, 240, 17, 48, 0), (OPEN - 2.2, 250, 17, 48, 1),
                               (OPEN - .5, 68, 17, 48, 1), (OPEN + .45, 40, 17, 48, 0), (OPEN + 1.7, 60, 17, 48, 1),
                               (OPEN_SEA - .55, -60, 17, 48, 1), (OPEN_SEA + .6, -92, 17, 48, 0), (OPEN_SEA + 2.4, -110, 17, 48, 1), (OPEN_SEA + 3.3, -250, 15, 42, 0),
                               (OPEN_SEA + 1.9, -300, 17, 48, 1), (OPEN_SEA - 1.9, -270, 17, 48, 0), (OPEN_SEA - .4, -430, 17, 48, 0), (OPEN_SEA + .7, -462, 17, 48, 1),
                               (OPEN_HALL + .5, -560, 17, 48, 0), (OPEN_HALL - .6, -590, 17, 48, 1), (OPEN_HALL + 2.4, -610, 17, 48, 0), (OPEN_HALL + 3., -760, 13, 34, 1),
                               (OPEN_HALL - 2.2, -800, 13, 34, 0), (OPEN_HALL + 1.9, -930, 13, 34, 0)):
        window(ang, by, w, h, lit)
        if lit:
            lights.append((round(ang * R), int(by - h * .4)))
    # the window the dragon's tail hangs out of: no glass left in it
    broken = window(OPEN + TAIL, 192, 26, 44, False)
    fill(img, broken, 'ink')

    # ---- the sea seeps out below its floor, and the star shines out through the joints of its own
    def near(ang):
        return (x - CX - ang * R + TURN / 2) % TURN - TURN / 2
    d = near(OPEN_SEA)
    r = np.random.default_rng(88)
    ragged = wrap(tall(26, 89) * .65 + tall(9, 90) * .35) - .5
    depth = y - SEA[1]
    rise = np.clip((depth + 62 + ragged * 150) / 75, 0, 1)           # from an uneven top edge
    fall = np.clip(1.1 - depth / 175, 0, 1)
    sides = np.clip((158 - np.abs(d) - ragged * 80) / 95, 0, 1)
    damp = np.clip(rise * fall * sides * (1 + ragged * 1.2), 0, 1)
    damp = damp * damp * (3 - 2 * damp)
    bare = img == CLEAR
    val = np.where(bare, val - .2 * damp, val)
    b = np.tile(BAYER, (shape[0] // 4, TURN // 4))
    mossy = wrap(tall(11, 92)) - .42
    fill(img, bare & (damp * mossy * 3.2 > b), 'moss1')
    fill(img, bare & joints & (damp * (1.7 * wrap(tall(13, 93)) - .25) > b * .8 + .08), 'spell1')
    # single drips: down an upright joint, along a level one, now and then over the face of a stone
    for i in range(64):
        cx_ = int(CX + OPEN_SEA * R + r.normal(0, 52)) % TURN
        cy_ = int(SKY + SEA[1] + r.normal(16, 24) - 70 * ragged[SKY + SEA[1], cx_])
        way = r.choice([-1, 1])
        left = int(10 + 120 * r.random()**2.2)
        while left > 0 and cy_ < shape[0] - 1:
            if bare[cy_, cx_] and damp[cy_, cx_] > .06:
                img[cy_, cx_] = IDX['spell2' if r.random() < .16 * damp[cy_, cx_] + .02 else 'spell1']
            left -= 1
            if joints[cy_ + 1, cx_] or not joints[cy_, cx_] or r.random() < .1:
                cy_ += 1
            else:
                cx_ = (cx_ + way) % TURN
                if r.random() < .06:
                    way = -way
    d = np.hypot(near(OPEN_HALL) / 118, (y - sum(HALL) / 2) / 118)
    leak = joints & (img == CLEAR) & (tall(9, 91) > .3 + .5 * d)
    for lim, c in ((1., 'gold1'), (.8, 'gold2'), (.55, 'gold3')):
        fill(img, leak & (d < lim), c)
    glow |= leak & (d < 1)

    # ---- portal
    by = GROUND + 2
    lx, ly = x - CX, by - y

    def arch_(half, height):
        spring = height - half * 1.25
        c = np.sqrt(np.clip(1 - np.clip((ly - spring) / (half * 1.25), 0, 1)**1.8, 0, 1))
        return (ly >= 0) & (ly < height) & (np.abs(lx) < half * np.where(ly > spring, c, 1))
    dist = np.arctan2(ly - 62, lx)
    for half, height, tone, seg in ((47, 124, .86, 3.4), (41, 117, .36, 0), (38, 114, .74, 5.), (33, 108, .3, 0), (30, 105, .62, 6.2)):
        z = arch_(half, height)
        v = tone - .1 * (lx > 0) + .12 * (tall(4, half) - .5)
        if seg:
            v = v - .42 * np.where(ly > 62, (dist * seg) % 1 < .09, (ly % 14) < 1)
        stone(z, v)
        fill(img, z & ~np.roll(z, 1, 0) | z & ~np.roll(z, 1, 1) & (lx < 0), 'stone3' if seg else 'night1')
    glyphs = ['a a\naaa\n a ', 'aa \n a \n aa', ' a \naaa\na a', 'a  \naa \na a', 'aaa\n a \na a', ' aa\na  \naaa', 'a a\n a \na a']
    for i in range(11):
        t = np.pi * (i + .5) / 11
        gx, gy = CX + np.cos(t) * 35.2, by - 63 - np.sin(t) * 45.5
        stamp(img, int(gx) - 1, int(gy) - 1 + SKY, glyphs[i % 7].split('\n'), {'a': 'spell2'})
    door = arch_(26, 100)
    plank = np.floor((lx + 26) / 6.5)
    tone = np.array([.52, .66, .44, .6, .56, .42, .62, .46, .5])[np.clip(plank, 0, 8).astype(int)]
    grain = .16 * np.sin(lx * 2.1 + 2.5 * np.sin(ly * .09 + plank)) + .16 * (tall(7, 77) - .5)
    v = tone + grain - .34 * ((lx + 26) % 6.5 < 1) - .16 * (ly > 70) * (ly - 70) / 30 - .1 * (lx > 0)
    shade(img, door, WOOD, v, .6)
    fill(img, door & ~arch_(25, 98), 'ink')
    fill(img, door & (np.abs(lx) < .8), 'ink')
    for yy in (18, 46, 74):
        strap = door & (np.abs(ly - yy) < 2.6)
        shade(img, strap, STONE, .56 - .2 * (ly - yy < 0) + .1 * (np.abs(lx) % 9 < 1), .4)
        fill(img, door & (np.abs(ly - yy + 3) < .6), 'ink')
        for xx in range(-22, 24, 9):
            stamp(img, CX + xx, by - yy - 1 + SKY, ['ab', 'bc'], {'a': 'stone4', 'b': 'stone2', 'c': 'night2'})
    for sg in (-1, 1):
        stamp(img, CX + sg * 6 - 4 + (sg > 0), by - 40 + SKY, ['  gg   ', ' gGGg  ', 'gG  Gg ', 'g    g ', 'g    g ', 'gg  gg ', ' gggg  '], {'g': 'gold1', 'G': 'gold3'})

    # ---- lanterns either side
    for sg in (-1, 1):
        ox = CX + sg * 63
        oy = by - 102 + SKY
        line(img, [(CX + sg * 48, oy - 4), (ox, oy - 4)], 'ink')
        line(img, [(CX + sg * 48, oy - 5), (ox, oy - 5)], 'stone2')
        line(img, [(CX + sg * 49, oy + 2), (ox - sg * 5, oy - 4)], 'stone1')
        before = img.copy()
        stamp(img, ox - 5, oy - 3, [
            '    kk     ', '    ss     ', '   kssk    ', '  kSsssk   ', ' kSssssnk  ', ' knnnnnnk  ', ' kGgkkgGk  ', ' kGWkkWGk  ',
            ' kWWkkWWk  ', ' kWWkkWWk  ', ' kGWkkWGk  ', ' kGgkkgGk  ', ' knnnnnnk  ', '  kSssnk   ', '   ksnk    ', '    kk     '],
            {'k': 'ink', 's': 'stone1', 'S': 'stone3', 'n': 'night3', 'G': 'gold2', 'g': 'gold1', 'W': 'gold4'})
        glow |= img != before
        lights.append((ox - CX, by - 97))

    # ---- banners
    for ang in (-.87, .87, 2.4, -2.4):
        bx = int(CX + ang * R)
        t0 = GROUND - 176
        hw = 14
        z = (np.abs(x - bx) < hw) & (y > t0) & (y < t0 + 66 - np.abs(np.abs(x - bx) - 6) * 1.2 + 4)
        v = .56 + .2 * np.sin((x - bx) * .55 + (y - t0) * .045) - .1 * (y - t0) / 66
        shade(img, z, ROBE, v, .7)
        edge = z & ~(np.roll(z, 1, 1) & np.roll(z, -1, 1) & np.roll(z, -2, 0))
        shade(img, edge, GOLD, .56, .5)
        fill(img, (np.roll(z, 1, 1) | np.roll(z, -1, 1) | np.roll(z, -1, 0) | np.roll(z, 2, 0)) & ~z, 'ink')
        line(img, [(bx - hw - 3, t0 - 1 + SKY), (bx + hw + 2, t0 - 1 + SKY)], 'gold2')
        line(img, [(bx - hw - 3, t0 + SKY), (bx + hw + 2, t0 + SKY)], 'wood2')
        # d20, the same mark as the site favicon
        stamp(img, bx - 7, t0 + 13 + SKY, [
            '       G       ', '     GGgGG     ', '   GG  g  GG   ', ' GG   g g   GG ', ' Gg   g g   gG ', ' G gg ggg gg G ', ' G  SSSSSSS  G ', ' G  gS   Sg  G ',
            ' G g  S S  g G ', ' G g  S S  g G ', ' Gg    S    gG ', ' GGgggg ggggGG ', '   GG  g  GG   ', '     GGgGG     ', '       G       '],
            {'G': 'gold3', 'g': 'gold1', 'S': 'gold4'})

    # ---- ivy, thickest on the shaded side
    r = np.random.default_rng(14)
    leaf = [' ab ', 'abbc', 'abcc', ' cc ']
    keys = ({'a': 'moss2', 'b': 'moss1', 'c': 'ink'}, {'a': 'moss1', 'b': 'moss1', 'c': 'ink'}, {'a': 'stone2', 'b': 'moss2', 'c': 'moss1'})
    for x0, y0, length, drift in ((150, GROUND, 330, -.02), (176, GROUND, 260, .03), (128, GROUND, 90, .1), (-136, GROUND, 110, .1), (-118, GROUND, 66, .16),
                                  (250, GROUND, 420, .02), (-205, GROUND, 210, -.05), (330, GROUND, 520, -.03),
                                  (OPEN * R + 60, 440, 100, .15), (OPEN * R - 100, 440, 70, -.1), (OPEN * R + 190, 600, 380, .06), (OPEN * R - 190, 118, 150, .1), (OPEN_SEA * R + 150, -120, 190, -.12), (OPEN_SEA * R - 165, -150, 120, .08)):
        px_, py_ = CX + float(x0), float(y0)
        for i in range(length):
            py_ -= 1
            px_ += drift + 1.1 * np.sin(i * .07 + x0) * .4
            th = (1 - i / length) * 12 + 1.5
            for _ in range(2 if i < length * .7 else 1):
                lx_, ly_ = int(px_ + r.normal(0, th * .6)) % TURN, int(py_ + r.integers(-2, 3)) + SKY
                stamp(img, lx_, ly_, leaf, keys[r.choice(3, p=[.5, .33, .17])])

    out = np.stack([np.clip(val * 40, 0, 51).round() * 5, np.where(img == CLEAR, 255, img + 64 * glow), np.clip(centre + 128, 0, 255)], -1).round().astype(np.uint8)
    return out, lights


def crown():
    """The head of the tower: rim, wall and the corbels under it. Stone brightness only, repeating sideways."""
    w, h = CROWN, 100
    y, x = np.mgrid[0:h, 0:w] + .5
    n = np.random.default_rng(31)
    grain = np.tile(noise(w // 2, h, 5, 32), 2) - .5
    v = np.full((h, w), .5)
    k = np.floor((y - 11) / 11).astype(int)
    q = x / 24 + (k % 2) * .5
    tone = n.random((12, 4))[np.clip(k, 0, 11), np.floor(q).astype(int) % 4]
    wall = (y > 11) & (y < 44)
    v = np.where(wall, .5 + (tone - .5) * .34 - .34 * (((y - 11) % 11 < 1) | (q % 1 < 1 / 24)) + .1 * ((y - 11) % 11 < 2), v)
    slit = wall & (np.abs(x - 48) < 2.5) & (np.abs(y - 28) < 11)
    v = np.where(wall & (np.abs(x - 48) < 6) & (np.abs(y - 28) < 14), .72, v)
    v = np.where(slit, .02, v)
    rim = y <= 11
    v = np.where(rim, np.interp(y, [0, 1, 2, 5, 6, 8, 11], [1., .95, .74, .66, .3, .5, .16]), v)
    band = (y >= 44) & (y < 56)
    v = np.where(band, np.interp(y, [44, 45, 47, 51, 52, 56], [.9, .8, .6, .52, .2, .3]), v)
    v = np.where(band & (y > 47) & (y < 51) & (x % 8 < 3), .22, v)
    f = (y - 56) / (h - 56)
    g = (x / 24) % 1
    rib = np.where(g < .42, .74 - .34 * f - .26 * (g > .32) + .1 * (g < .06), .06 + .1 * f)
    arch = (g >= .42) & (f < .2 - .2 * np.sin((g - .42) / .58 * np.pi))
    rib = np.where(arch, .6, rib)
    rib = np.where((g < .42) & (((y - 56) % 17) < 1), rib - .3, rib)
    v = np.where(y >= 56, rib, v)
    return np.clip((v + grain * .18) * 40, 0, 51).round().astype(np.uint8) * 5


def clouds(seed):
    """A sea of cloud seen from above its top. Repeats sideways, ragged above and below."""
    w, h = 720, 62
    img = blank(w, h)
    x, y = grid(img)
    r = np.random.default_rng(seed)
    v = np.full((h, w), -9.)
    for _ in range(150):
        rad = r.uniform(7, 19)
        cx, cy = r.uniform(0, w), 34 + r.uniform(-13, 9) + (19 - rad) * .3
        dx = (x - cx + w / 2) % w - w / 2
        d = np.hypot(dx / 1.5, y - cy)
        light = .62 - (dx * .16 + (y - cy) * .85) / rad * .42 - (y - 30) / h * .7
        v = np.where(d < rad, np.maximum(light, v - .2), v)
    shade(img, v > -5, ['night2', 'night3', 'night3', 'night4', 'stone1', 'stone2', 'stone3'], np.clip(v, 0, 1), .85)
    return img


def buttress():
    """Square in plan, so it looks the same from every side."""
    w, h = 54, 162
    img = blank(w, h)
    n = noise(w, h, 5, 61)
    for yy in range(158):
        f = yy / 158
        cap = f < .12
        half = 1 + 12 * f / .12 if cap else 13 + 5 * (f > .34) + 6 * (f > .7)
        for xx in range(int(27 - half), int(27 + half)):
            q = (xx - 27) / half
            course = (yy - 3) // 13
            jx = (xx + course * 11) % 22
            v = .62 - .2 * (q > .1) - .16 * (q > .72) + .2 * (q < -.82) + .2 * (0 <= f - .34 < .02 or 0 <= f - .7 < .02 or cap and q < 0)
            v += (.5 - ((course * 37 + (xx + course * 11) // 22 * 53) % 17) / 17) * .2
            if not cap and ((yy - 3) % 13 == 0 or jx == 0):
                v -= .3
            if 0 > f - .34 > -.02 or 0 > f - .7 > -.02:
                v -= .3
            img[yy + 2, xx] = IDX[STONE[int(np.clip(v * 8 + .5 + (BAYER[yy % 4, xx % 4] - .5) * .7 + (n[yy, xx] - .5) * 2, 0, 8))]]
    outline(img)
    return img


def steps():
    img = blank(136, 34)
    x, y = grid(img)
    for i, (half, yy, h) in enumerate(((44, 1, 7), (54, 8, 8), (66, 16, 9))):
        z = (np.abs(x - 68) < half) & (y > yy) & (y < yy + h)
        jo = (x - 68 + i * 9) % 25 < 1
        shade(img, z, STONE, np.where((y - yy) / h < .42, .8, .42) - .2 * jo - .1 * (x > 68), .6)
        fill(img, z & (y > yy + h - 1), 'ink')
    outline(img)
    return img


def mist(seed):
    """A bank of fog that repeats sideways; holes in the dither stand in for transparency."""
    w, h = 720, 74
    img = blank(w, h)
    x, y = grid(img)
    r = np.random.default_rng(seed)
    d = np.zeros((h, w)) - 1
    for _ in range(34):
        cx, cy, rx, ry = r.uniform(0, w), 38 + r.normal(0, 9), r.uniform(40, 120), r.uniform(4, 13)
        dx = (x - cx + w / 2) % w - w / 2
        d = np.maximum(d, 1 - np.hypot(dx / rx, (y - cy) / ry))
    b = np.tile(BAYER, (h // 4 + 1, w // 4 + 1))[:h, :w]
    d *= np.sin(np.pi * y / h)
    m = d * 1.5 > b
    shade(img, m, ['night3', 'night4', 'night4', 'stone1', 'stone2'], np.clip(d * 1.1 + (38 - y) / 90, 0, 1), .9)
    return img


def ground():
    """Cobbled courtyard in rough perspective. Top edge is GROUND - 12."""
    w, h = 720, 88
    img = blank(w, h)
    x, y = grid(img)
    prof = 12 + 1.8 * np.sin(x * .05) + 1.2 * np.sin(x * .021 + 2)
    m = y > prof
    n = noise(w, h, 16, 51) * .6 + noise(w, h, 4, 52) * .4
    shade(img, m, ['ink', 'night1', 'moss1', 'moss1', 'moss2'], .72 - (y - 12) / 68 * .55 + (n - .5) * .7, 1.)
    c = w / 2
    path = m & (np.abs(x - c - 6 * np.sin(y * .12)) < 58 + (y - 12) * 2.3 + 9 * (noise(w, h, 7, 53) - .5) * 2)
    z = (y + 6) / 74
    k = np.floor(9 * z**.62 * 1.9).astype(int)
    tops = np.array([((i / 17.1)**(1 / .62)) * 74 - 6 for i in range(40)])
    fy = (y - tops[np.clip(k, 0, 38)]) / (tops[np.clip(k, 0, 38) + 1] - tops[np.clip(k, 0, 38)])
    size = 7 + 13 * z
    q = (x - c) / size + (k % 2) * .5 + 60
    b = np.floor(q).astype(int)
    fx = q - b
    tone = np.random.default_rng(54).random((64, 160))[k % 64, b % 160]
    d = np.maximum(np.abs(fx - .5) * 2, np.abs(fy - .5) * 2)**3
    v = .5 + (tone - .5) * .36 + .24 * (.5 - fy) + .08 * (.5 - fx) - .42 * (d > .62) - .16 * (y - 12) / 68
    shade(img, path, STONE[:8], v, .7)
    r = np.random.default_rng(55)
    for _ in range(800):
        gx, gy = int(r.uniform(0, w)), int(r.uniform(13, h))
        if abs(gx - c) < 46 + (gy - 12) * 2.1:
            continue
        for j in range(r.integers(3, 8)):
            yy, xx = gy - j, gx + int(j * r.uniform(-.5, .3))
            if 0 <= yy < h and 0 <= xx < w:
                img[yy, xx] = IDX['moss1' if j < 2 else 'moss2']
    # small night flowers
    for _ in range(26):
        gx, gy = int(r.uniform(0, w)), int(r.uniform(18, h - 6))
        if abs(gx - c) > 80 + gy * 2.2:
            stamp(img, gx, gy - 6, [' a ', 'aba', ' a ', ' c ', ' c '], {'a': 'robe5', 'b': 'gold4', 'c': 'moss2'})
    return img


if __name__ == '__main__':
    save(sky(), 'sky.png')
    save(moon(), 'moon.png')
    save(cloud(5, 230, 44, ['night3', 'night4', 'stone1', 'stone2', 'stone3']), 'cloud-a.png')
    save(cloud(9, 170, 30, ['night3', 'night4', 'night4', 'stone1', 'stone2']), 'cloud-b.png')
    save(ridge(720, 150, 8, 120, ['night2', 'night3', 'night4', 'night4', 'stone1']), 'peaks.png')
    save(forest(720, 96, 6, ['night1', 'night2', 'night3', 'night4'], 34), 'forest-far.png')
    save(forest(720, 84, 16, ['ink', 'night1', 'night2', 'moss1'], 52), 'forest-near.png')
    wall, lights = tower()
    Image.fromarray(wall, 'RGB').save(OUT / 'tower.png', optimize=True)
    Image.fromarray(crown(), 'L').save(OUT / 'crown.png', optimize=True)
    save(clouds(12), 'clouds.png')
    save(buttress(), 'buttress.png')
    save(steps(), 'steps.png')
    save(mist(3), 'mist.png')
    save(ground(), 'ground.png')
    (HERE.parent / 'lights.json').write_text(json.dumps(lights) + '\n')
