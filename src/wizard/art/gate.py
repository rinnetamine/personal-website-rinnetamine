"""Gate scenery: sky, moon, clouds, mountains, forest, tower and courtyard."""
import numpy as np

from px import *

TW, TH = 380, 840          # tower sprite
CX = TW // 2
GROUND = 784               # y where the courtyard starts, shared with Gate.tsx
R = 112                    # shaft radius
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

def tower():
    img = blank(TW, TH)
    x, y = grid(img)
    row = np.arange(TH) + .5
    # radius: plinth flares towards the ground, gallery juts out
    rad = np.full(TH, float(R))
    rad += 26 * np.clip((row - (GROUND - 92)) / 92, 0, 1)**1.7
    GAL = 452
    rad = np.where((row > GAL - 12) & (row < GAL + 10), R + 15, rad)
    rad = np.where((row >= GAL + 10) & (row < GAL + 34), R + 15 - 15 * np.clip((row - GAL - 10) / 24, 0, 1)**.8, rad)
    rr = rad[:, None]
    u = (x - CX) / rr
    m = (np.abs(u) < 1) & (y < GROUND + 4 + 8 * np.sqrt(np.clip(1 - u**2, 0, 1)))
    a = np.arcsin(np.clip(u, -1, 1))
    # courses bend upwards in the middle the further they are above the eye
    bend = np.clip((GROUND - 50 - y) / 620, -.05, 1) * 26
    yc = y + bend * np.cos(a) - bend * .5

    def stones(y0, y1, course, width, seed, base=.5, vary=.17):
        """Masonry between two curved heights; returns the value map."""
        sel = m & (yc >= y0) & (yc < y1)
        k = np.floor((yc - y0) / course).astype(int)
        fy = (yc - y0) / course - k
        r = np.random.default_rng(seed)
        off = r.random(400)
        wid = width * (.8 + .5 * r.random(400))
        q = a / wid[np.clip(k, 0, 399)] + off[np.clip(k, 0, 399)] * 7 + 50
        b = np.floor(q).astype(int)
        fx = q - b
        tone = r.random((400, 128))[np.clip(k, 0, 399), b % 128]
        px_w = wid[np.clip(k, 0, 399)] * rr * np.maximum(np.cos(a), .15)
        ex, ey = 1 / np.maximum(px_w, 2), 1 / course
        val = base + (tone - .5) * 2 * vary
        val += .13 * (fy < ey * 2) + .08 * (fx < ex * 2) - .12 * (fy > 1 - ey * 2) - .1 * (fx > 1 - ex * 1.6)
        val = np.where((fy < ey) | (fx < ex), base - .36, val)
        return sel, val

    val = np.zeros(img.shape) + .4
    for sel, v in (stones(-60, GROUND - 92, 11, .2, 1),
                   stones(GROUND - 92, GROUND + 40, 17, .24, 2, .52, .15)):
        val[sel] = v[sel]
    grime = noise(TW, TH, 46, 5) * .5 + noise(TW, TH, 15, 6) * .3 + noise(TW, TH, 5, 8) * .2
    val += (grime - .5) * .5
    chip = noise(TW, TH, 3, 21) > .86
    val -= chip * .1

    # carved string courses
    def band(yb, hgt, dent=True):
        nonlocal val
        s = m & (yc >= yb) & (yc < yb + hgt)
        f = (yc - yb) / hgt
        prof = np.interp(f, [0, .12, .2, .5, .62, .7, 1], [.95, .8, .5, .62, .3, .6, .28])
        if dent:
            t = np.floor(a / .075)
            prof = np.where((f > .66), np.where(t % 2 == 0, .66, .12), prof)
        val = np.where(s, prof, val)
        under = m & (yc >= yb + hgt) & (yc < yb + hgt + 5)
        val = np.where(under, val - .24, val)
    band(GROUND - 104, 14)
    band(604, 11)
    band(300, 11)
    band(150, 11)

    # gallery: parapet slab, corbels below
    s = m & (y > GAL - 12) & (y <= GAL + 10)
    f = (y - GAL + 12) / 22
    quat = np.abs(((a / .16) % 1) - .5)
    slab = np.interp(f, [0, .1, .16, .24, .3, .8, .86, 1], [1., .85, .4, .7, .5, .5, .75, .35])
    slab = np.where((f > .3) & (f < .8) & (quat < .3) & (np.abs(f - .55) / .25 + quat / .3 < 1.05), .12, slab)
    val = np.where(s, slab, val)
    s = m & (y > GAL + 10) & (y < GAL + 34)
    g = (a / .15) % 1
    arch = (y - GAL - 10) / 24
    cor = np.where((g < .5), .72 - .5 * arch - .3 * (g > .36), .1)
    cor = np.where((g >= .5) & (arch < .28 - .28 * np.sin((g - .5) * 2 * np.pi)), .62, cor)
    val = np.where(s, cor, val)
    s = m & (y >= GAL + 34) & (y < GAL + 46)
    val = np.where(s, val - .3 * (1 - (y - GAL - 34) / 12), val)

    # cylinder light: moon from the left, falling to shadow on the right
    light = 1.02 - .74 * (np.clip(a / (np.pi / 2), -1, 1) * .5 + .5)**.85
    light = np.where(a < -1.32, light + .22, light)
    light += .10 * np.exp(-((a - 1.38) / .12)**2)
    lift = np.interp(row, [0, 420, 700, GROUND], [.78, .9, 1., .96])[:, None]
    shade(img, m, STONE, np.clip(val * light * lift * 1.06 + .03, .03, 1), .75)

    # ---- windows
    def window(ang, yb, w, h, glow=True, bars=True):
        cx = CX + np.sin(ang) * R
        sq = np.cos(ang)
        by = yb - (np.clip((GROUND - 50 - yb) / 620, 0, 1) * 26) * (np.cos(ang) - .5)
        lx, ly = (x - cx) / sq, by - y

        def lancet(half, height, base=0):
            spring = height - half * 1.5
            c = np.sqrt(np.clip(1 - np.clip((ly - spring) / (half * 1.5), 0, 1)**1.7, 0, 1))
            return (ly > base) & (ly < height) & (np.abs(lx) < half * np.where(ly > spring, c, 1))
        frame = lancet(w / 2 + 7, h + 8, -1)
        inner = lancet(w / 2, h)
        cut = lancet(w / 2 + 2, h + 2, -1)
        # voussoirs and jambs
        ang2 = np.arctan2(ly - (h - w * .75), lx)
        joint = np.where(ly > h - w * .75, (ang2 * 4.2) % 1 < .16, (ly % 10) < 1)
        fv = .74 - .24 * (lx > 0) - .4 * joint - .22 * ang * 1.1 + .1 * (noise(TW, TH, 4, 31) - .5)
        shade(img, frame, STONE, fv, .6)
        ring = frame & ~lancet(w / 2 + 6, h + 7, -1)
        fill(img, ring, 'night2')
        fill(img, cut & ~inner, 'ink')
        reveal = inner & (lx < -w / 2 + 3)
        if glow:
            d = np.hypot(lx * 1.1, (ly - h * .34) * .62) / (h * .5)
            shade(img, inner, ['wood3', 'gold1', 'gold2', 'gold3', 'gold4'], 1.02 - d * .95 + .14 * (noise(TW, TH, 5, 41) - .5), .9)
            fill(img, reveal, 'gold1')
            if bars:
                lat = ((lx + ly) % 8 < 1) | ((lx - ly) % 8 < 1)
                fill(img, inner & lat, 'wood2')
            fill(img, inner & (np.abs(lx) < 1.1), 'wood1')
            fill(img, inner & (np.abs(ly - h * .56) < 1), 'wood1')
        else:
            shade(img, inner, ['ink', 'night1', 'night2', 'night3'], .3 + .3 * (lx + ly) / h, .9)
            fill(img, inner & (((lx + ly) % 8 < 1) | ((lx - ly) % 8 < 1)), 'ink')
            fill(img, inner & (np.abs(lx) < 1.1), 'ink')
        sill = (ly <= 0) & (ly > -7) & (np.abs(lx) < w / 2 + 11)
        shade(img, sill, STONE, .86 + ly * .08 - .22 * (lx > 0) - .2 * ang, .5)
        fill(img, (ly <= -7) & (ly > -9) & (np.abs(lx) < w / 2 + 10), 'night1')
        return cx, by

    lights = []
    for ang, yb, w, h, g in ((-.62, 590, 17, 48, True), (.55, 556, 17, 48, True), (0., 588, 15, 42, False), (1.12, 640, 13, 38, False),
                             (-.78, 280, 17, 48, True), (.1, 262, 17, 48, False), (.8, 238, 17, 48, True), (-.3, 120, 17, 48, True), (.5, 90, 17, 48, False)):
        cx, by = window(ang, yb, w, h, g)
        if g:
            lights.append((int(cx), int(by - h * .4)))
    # robing-room window above the gallery, with the robe stands in silhouette
    cx, by = window(0, 430, 50, 78, True, False)
    base = int(by)
    lights.append((CX, base - 36))
    for sx, sh in ((-14, 34), (13, 38)):
        body = poly(img, curve([(CX + sx - 4, base - sh), (CX + sx + 4, base - sh), (CX + sx + 9, base - sh + 9), (CX + sx + 6, base - sh + 14), (CX + sx + 8, base - 6),
                                (CX + sx - 8, base - 6), (CX + sx - 6, base - sh + 14), (CX + sx - 9, base - sh + 9)]))
        fill(img, body, 'wood1')
        line(img, [(CX + sx, base - sh - 4), (CX + sx, base - 1)], 'wood1')
        line(img, [(CX + sx - 5, base - 1), (CX + sx + 5, base - 1)], 'wood1')
    for sx in (-34, 34):
        lights.append((CX + sx, base - 20))

    # ---- buttresses
    for side in (-1, 1):
        bx = CX + side * 116
        for yy in range(GROUND - 150, GROUND + 9):
            f = (yy - GROUND + 150) / 158
            half = 13 + 5 * (f > .34) + 6 * (f > .7)
            cap = f < .12
            if cap:
                half = 1 + 12 * f / .12
            for xx in range(int(bx - half), int(bx + half)):
                q = (xx - bx) / half
                step = min(abs(f - .34), abs(f - .7))
                course = int((yy - 3) / 13)
                jx = (xx + course * 11) % 22
                v = .62 - .2 * (q > .1) - .16 * (q > .72) + .2 * (q < -.82) + .2 * (0 <= f - .34 < .02 or 0 <= f - .7 < .02 or cap and q < 0)
                v += (.5 - ((course * 37 + (xx + course * 11) // 22 * 53) % 17) / 17) * .2
                if not cap and ((yy - 3) % 13 == 0 or jx == 0):
                    v -= .3
                if step * 158 < 3 and f < max(.34, .7) and (0 > f - .34 > -.02 or 0 > f - .7 > -.02):
                    v -= .3
                v *= .98 if side < 0 else .62
                if 0 <= xx < TW and yy < TH:
                    b = BAYER[yy % 4, xx % 4]
                    img[yy, xx] = IDX[STONE[int(np.clip(v * 8 + .5 + (b - .5) * .7 + (grime[yy, xx] - .5) * 2.4, 0, 8))]]
            for xx in (int(bx - half) - 1, int(bx + half)):
                if 0 <= xx < TW and yy < TH:
                    img[yy, xx] = IDX['ink']

    # ---- portal
    by = GROUND + 2
    lx, ly = x - CX, by - y

    def arch_(half, height):
        spring = height - half * 1.25
        c = np.sqrt(np.clip(1 - np.clip((ly - spring) / (half * 1.25), 0, 1)**1.8, 0, 1))
        return (ly >= 0) & (ly < height) & (np.abs(lx) < half * np.where(ly > spring, c, 1))
    dist = np.arctan2(ly - 62, lx)
    for half, height, tone, seg in ((47, 124, .82, 3.4), (41, 117, .34, 0), (38, 114, .7, 5.), (33, 108, .28, 0), (30, 105, .58, 6.2)):
        z = arch_(half, height)
        v = tone - .2 * (lx > 0) + .12 * (noise(TW, TH, 4, half) - .5)
        if seg:
            v = v - .42 * np.where(ly > 62, (dist * seg) % 1 < .09, (ly % 14) < 1)
        shade(img, z, STONE, v, .6)
        fill(img, z & ~np.roll(z, 1, 0) | z & ~np.roll(z, 1, 1) & (lx < 0), 'stone3' if seg else 'night1')
    # runes on the middle arch
    glyphs = ['a a\naaa\n a ', 'aa \n a \n aa', ' a \naaa\na a', 'a  \naa \na a', 'aaa\n a \na a', ' aa\na  \naaa', 'a a\n a \na a']
    for i in range(11):
        t = np.pi * (i + .5) / 11
        gx, gy = CX + np.cos(t) * 35.2, by - 63 - np.sin(t) * 45.5
        stamp(img, int(gx) - 1, int(gy) - 1, glyphs[i % 7].split('\n'), {'a': 'spell2'})
    door = arch_(26, 100)
    plank = np.floor((lx + 26) / 6.5)
    tone = np.array([.52, .66, .44, .6, .56, .42, .62, .46, .5])[np.clip(plank, 0, 8).astype(int)]
    grain = .16 * np.sin(lx * 2.1 + 2.5 * np.sin(ly * .09 + plank)) + .16 * (noise(TW, TH, 7, 77) - .5)
    v = tone + grain - .34 * ((lx + 26) % 6.5 < 1) - .16 * (ly > 70) * (ly - 70) / 30 - .1 * (lx > 0)
    shade(img, door, WOOD, v, .6)
    fill(img, door & ~arch_(25, 98), 'ink')
    fill(img, door & (np.abs(lx) < .8), 'ink')
    # iron: straps, studs, rings
    for yy in (18, 46, 74):
        strap = door & (np.abs(ly - yy) < 2.6)
        shade(img, strap, STONE, .56 - .1 * (ly - yy < 0) * 2 + .1 * (np.abs(lx) % 9 < 1), .4)
        fill(img, door & (np.abs(ly - yy + 3) < .6), 'ink')
        for xx in range(-22, 24, 9):
            stamp(img, CX + xx, by - yy - 1, ['ab', 'bc'], {'a': 'stone4', 'b': 'stone2', 'c': 'night2'})
        for sg in (-1, 1):
            ex = CX + sg * 6
            stamp(img, ex - 2, by - yy - 4, [' a ', 'a a', ' a '][0:1], {'a': 'stone2'})
    for sg in (-1, 1):
        stamp(img, CX + sg * 6 - 4 + (sg > 0), by - 40, ['  gg   ', ' gGGg  ', 'gG  Gg ', 'g    g ', 'g    g ', 'gg  gg ', ' gggg  '], {'g': 'gold1', 'G': 'gold3'})

    # ---- lanterns either side
    for sg in (-1, 1):
        ox = CX + sg * 60
        oy = by - 102
        line(img, [(CX + sg * 48, oy - 4), (ox, oy - 4)], 'ink')
        line(img, [(CX + sg * 48, oy - 5), (ox, oy - 5)], 'stone2')
        line(img, [(CX + sg * 49, oy + 2), (ox - sg * 5, oy - 4)], 'stone1')
        stamp(img, ox - 5, oy - 3, [
            '    kk     ', '    ss     ', '   kssk    ', '  kSsssk   ', ' kSssssnk  ', ' knnnnnnk  ', ' kGgkkgGk  ', ' kGWkkWGk  ',
            ' kWWkkWWk  ', ' kWWkkWWk  ', ' kGWkkWGk  ', ' kGgkkgGk  ', ' knnnnnnk  ', '  kSssnk   ', '   ksnk    ', '    kk     '],
            {'k': 'ink', 's': 'stone1', 'S': 'stone3', 'n': 'night3', 'G': 'gold2', 'g': 'gold1', 'W': 'gold4'})
        lights.append((ox, oy + 5))

    # ---- banners
    for ang in (-.83, .83):
        bx = int(CX + np.sin(ang) * (R + 1))
        t0 = GROUND - 176
        hw = 12
        z = (np.abs(x - bx) < hw) & (y > t0) & (y < t0 + 66 - np.abs(np.abs(x - bx) - 6) * 1.2 + 4)
        v = .52 + .2 * np.sin((x - bx) * .55 + (y - t0) * .045) - .16 * (ang > 0) - .1 * (y - t0) / 66
        shade(img, z, ROBE, v, .7)
        edge = z & ~(np.roll(z, 1, 1) & np.roll(z, -1, 1) & np.roll(z, -2, 0))
        shade(img, edge, GOLD, .56 - .2 * (ang > 0), .5)
        outline_ = (np.roll(z, 1, 1) | np.roll(z, -1, 1) | np.roll(z, -1, 0) | np.roll(z, 2, 0)) & ~z
        fill(img, outline_, 'ink')
        line(img, [(bx - hw - 3, t0 - 1), (bx + hw + 2, t0 - 1)], 'gold2')
        line(img, [(bx - hw - 3, t0), (bx + hw + 2, t0)], 'wood2')
        # d20, the same mark as the site favicon
        stamp(img, bx - 7, t0 + 13, [
            '       G       ', '     GGgGG     ', '   GG  g  GG   ', ' GG   g g   GG ', ' Gg   g g   gG ', ' G gg ggg gg G ', ' G  SSSSSSS  G ', ' G  gS   Sg  G ',
            ' G g  S S  g G ', ' G g  S S  g G ', ' Gg    S    gG ', ' GGgggg ggggGG ', '   GG  g  GG   ', '     GGgGG     ', '       G       '],
            {'G': 'gold3', 'g': 'gold1', 'S': 'gold4'})

    # ---- ivy climbing the right side
    r = np.random.default_rng(14)
    leaf = [' ab ', 'abbc', 'abcc', ' cc ']
    keys = ({'a': 'moss2', 'b': 'moss1', 'c': 'ink'}, {'a': 'moss1', 'b': 'moss1', 'c': 'ink'}, {'a': 'stone2', 'b': 'moss2', 'c': 'moss1'})
    for x0, y0, length, drift in ((CX + 112, GROUND, 250, -.02), (CX + 122, GROUND, 170, .03), (CX + 96, GROUND, 74, .1), (CX - 104, GROUND, 90, .1), (CX - 90, GROUND, 60, .16)):
        px_, py_ = float(x0), float(y0)
        for i in range(length):
            py_ -= 1
            px_ += drift + 1.1 * np.sin(i * .07 + x0) * .4
            th = (1 - i / length) * 12 + 1.5
            for _ in range(2 if i < length * .7 else 1):
                lx_, ly_ = int(px_ + r.normal(0, th * .6)), int(py_ + r.integers(-2, 3))
                stamp(img, lx_, ly_, leaf, keys[r.choice(3, p=[.5, .33, .17])])

    # steps
    for i, (half, yy, h) in enumerate(((44, GROUND + 1, 7), (54, GROUND + 8, 8), (66, GROUND + 16, 9))):
        z = (np.abs(x - CX) < half) & (y > yy) & (y < yy + h)
        f = (y - yy) / h
        jo = ((x - CX + i * 9) % 25 < 1)
        shade(img, z, STONE, np.where(f < .42, .8, .42) - .2 * jo - .1 * (x > CX) + .16 * (grime - .5), .6)
        fill(img, z & (y > yy + h - 1), 'ink')
    outline(img, 'ink')
    img[:, :1] = CLEAR
    return img, lights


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
    t, lights = tower()
    save(t, 'tower.png')
    save(ground(), 'ground.png')
    (HERE.parent / 'lights.json').write_text(json.dumps(lights) + '\n')
