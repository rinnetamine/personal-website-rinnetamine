"""Interiors and summit. Room images are 720x500, anchored to the bottom centre; the floor starts at FLOOR."""
import numpy as np

from px import *

W, H = 720, 500
FLOOR = 432
CX = W // 2


def ashlar(img, mask, course, width, seed, base=.42, vary=.12, ramp=STONE, light=None):
    x, y = grid(img)
    r = np.random.default_rng(seed)
    k = np.floor(y / course).astype(int)
    fy = y / course - k
    q = x / width + r.random(200)[k] * 5
    b = np.floor(q).astype(int)
    fx = q - b
    tone = r.random((200, 200))[k, b % 200]
    v = base + (tone - .5) * 2 * vary + .1 * (fy < 2 / course) - .1 * (fy > 1 - 2 / course) + .06 * (fx < 2 / width)
    v = np.where((fy < 1 / course) | (fx < 1 / width), base - .28, v)
    v += (noise(img.shape[1], img.shape[0], 40, seed + 1) - .5) * .22 + (noise(img.shape[1], img.shape[0], 5, seed + 2) - .5) * .12
    if light is not None:
        v = v * light
    shade(img, mask, ramp, np.clip(v, 0, 1), .8)


def vignette():
    """Rooms fall into shadow towards the ceiling and the sides."""
    y, x = np.mgrid[0:H, 0:W]
    return np.clip(.34 + .72 * np.clip((y - 60) / 300, 0, 1), 0, 1) * (1 - .3 * np.abs(x - CX) / CX)


def boards(img, ramp, base=.5):
    """Floorboards in one-point perspective."""
    x, y = grid(img)
    d = (y - FLOOR) / (H - FLOOR)
    m = d > 0
    u = (x - CX) / (.62 + .9 * np.clip(d, 0, 1)) / 26 + 60
    b = np.floor(u).astype(int)
    fx = u - b
    tone = np.random.default_rng(3).random(160)[b % 160]
    seam = ((d * 2.2 + tone * 3) % 1) < .035
    v = base + (tone - .5) * .26 + .1 * np.sin(x * .05 + y * 1.3 + tone * 40) - .3 * (fx < .06) - .26 * seam - .22 * (d < .1) + .06 * d
    shade(img, m, ramp, v * (1 - .3 * np.abs(x - CX) / CX), .8)


def flags(img, base=.46):
    """Flagstones in perspective."""
    x, y = grid(img)
    d = np.clip((y - FLOOR) / (H - FLOOR), 0, 1)
    m = y > FLOOR
    row = np.floor(d**.6 * 5).astype(int)
    fy = d**.6 * 5 - row
    u = (x - CX) / (.62 + .9 * d) / 44 + (row % 2) * .5 + 40
    b = np.floor(u).astype(int)
    fx = u - b
    tone = np.random.default_rng(5).random((8, 100))[row, b % 100]
    v = base + (tone - .5) * .24 + .12 * (fy < .12) - .32 * ((fx < .04) | (fy > .93)) + (noise(W, H, 6, 9) - .5) * .16
    shade(img, m, STONE, v * (1 - .3 * np.abs(x - CX) / CX), .8)


def rect(img, x0, y0, x1, y1, ramp, v=.5, slope=0., dither=.6):
    x, y = grid(img)
    m = (x > x0) & (x < x1) & (y > y0) & (y < y1)
    shade(img, m, ramp, v - slope * (x - x0) / max(x1 - x0, 1), dither)
    return m


def moulding(img, y0, prof, ramp, x0=0, x1=None):
    """Horizontal carved strip: one value per row."""
    for i, v in enumerate(prof):
        row = np.zeros(img.shape, bool)
        row[y0 + i, x0:x1] = True
        shade(img, row, ramp, v, .5)


def night_window(img, cx, base, w, h):
    x, y = grid(img)
    lx, ly = x - cx, base - y

    def arch(half, height):
        sp = height - half * 1.4
        c = np.sqrt(np.clip(1 - np.clip((ly - sp) / (half * 1.4), 0, 1)**1.8, 0, 1))
        return (ly > 0) & (ly < height) & (np.abs(lx) < half * np.where(ly > sp, c, 1))
    shade(img, arch(w / 2 + 8, h + 9), STONE, .62 - .16 * (lx > 0) - .3 * (((np.arctan2(ly - h + w * .7, lx) * 4) % 1 < .12) & (ly > h - w * .7) | (ly < h - w * .7) & (ly % 13 < 1)), .5)
    fill(img, arch(w / 2 + 2, h + 2), 'ink')
    inner = arch(w / 2, h)
    shade(img, inner, ['night2', 'night3', 'night4', 'stone1'], .9 - ly / h * .8, .9)
    r = np.random.default_rng(int(cx))
    for _ in range(9):
        a, b = int(cx + r.uniform(-w / 2, w / 2)), int(base - r.uniform(h * .3, h))
        if inner[b, a]:
            img[b, a] = IDX['stone4']
    fill(img, inner & (np.abs(lx) < 1.1), 'ink')
    for f in (.3, .6):
        fill(img, inner & (np.abs(ly - h * f) < .6), 'ink')
    rect(img, cx - w / 2 - 12, base, cx + w / 2 + 12, base + 6, STONE, .7, .2)
    rect(img, cx - w / 2 - 12, base + 6, cx + w / 2 + 12, base + 8, STONE, .05)


def sconce(img, cx, cy, lights):
    stamp(img, cx - 5, cy - 14, ['     a     ', '    aW     ', '    WWa    ', '    WWa    ', '    GWG    ', '     k     ', '    ppp    ', '    pPq    ', '    pPq    ', '    pPq    ', '  GGGGGGg  ', '   gGgg    ', '    gg     ', '    Gg     ', '   Gggg    ', '    gg     '],
          {'a': 'gold2', 'W': 'gold4', 'G': 'gold3', 'g': 'gold1', 'k': 'ink', 'p': 'parch3', 'P': 'parch4', 'q': 'parch1'})
    lights.append([cx - CX, cy - 10 - H])


# ---------------------------------------------------------------- robing room

def robing():
    img = blank(W, H)
    x, y = grid(img)
    lights = []
    vg = vignette()
    # damask wall
    fx, fy = (x % 32) - 16, (y % 44) - 22
    fx2, fy2 = ((x + 16) % 32) - 16, ((y + 22) % 44) - 22
    motif = np.zeros(img.shape)
    for a, b in ((fx, fy), (fx2, fy2)):
        r = np.abs(a) / 9 + np.abs(b) / 17
        motif += .13 * ((r < 1) & (r > .72)) + .16 * (np.hypot(a, b * .7) < 3.2) + .11 * (np.hypot(np.abs(a) - 5, np.abs(b) - 6) < 2.2)
    shade(img, y < FLOOR, ['ink', 'robe1', 'robe2', 'robe3'], (.52 + motif * 1.5 + (noise(W, H, 50, 2) - .5) * .3) * vg, .9)
    for a in range(CX - 306, W, 204):
        night_window(img, a, 268, 44, 104)
    # pilasters
    for a in range(CX - 408, W, 204):
        m = (np.abs(x - a) < 13) & (y < FLOOR)
        flute = np.sin((x - a) * 1.25)
        shade(img, m, WOOD, (.62 + .2 * flute - .012 * (x - a)) * vg * 1.1, .6)
        fill(img, (np.abs(np.abs(x - a) - 13.5) < .6) & (y < FLOOR), 'ink')
        if 0 < a < W:
            sconce(img, a, 256, lights)
    # panelling
    top = 322
    shade(img, (y > top) & (y < FLOOR), WOOD, .5 + (noise(W, H, 8, 4) - .5) * .2 + .07 * np.sin(x * 1.7 + 3 * np.sin(y * .05)), .7)
    moulding(img, top, [.95, .8, .55, .3, .6, .2], WOOD)
    moulding(img, FLOOR - 12, [.3, .85, .7, .6, .6, .5, .5, .5, .4, .4, .2, .1], WOOD)
    px_ = (x - CX + 17) % 34
    py = y - top - 14
    ph = FLOOR - 12 - top - 24
    d = np.minimum(np.minimum(px_ - 4, 30 - px_), np.minimum(py, ph - py))
    zone = (y > top + 6) & (y < FLOOR - 12)
    fill(img, zone & (d > 0) & (d < 1), 'ink')
    lit = (px_ > 28) | (py > ph - 3)
    shade(img, zone & (d >= 1) & (d < 3), WOOD, np.where(lit, .82, .22), .4)
    shade(img, zone & (d >= 3), WOOD, .58 + .08 * np.sin(y * .5 + px_ * .3), .7)
    boards(img, WOOD, .52)
    # rug
    e = np.hypot((x - CX) / 210, (y - FLOOR - 36) / 25)
    m = e < 1
    pat = .5 + .22 * np.sin(np.arctan2((y - FLOOR - 36) * 8.4, x - CX) * 24) * (e > .62) + .2 * ((e * 9) % 1 < .3)
    shade(img, m, ROBE, pat, .8)
    shade(img, (e > .86) & (e < .93), GOLD, .5, .8)
    fill(img, (e >= 1) & (e < 1.02), 'ink')
    return img, lights


def robe_stand():
    """Hanging robe with hat on a brass stand. Drawn in the robe ramp; recoloured in the browser."""
    w, h = 40, 92
    img = blank(w, h)
    x, y = grid(img)
    fill(img, (np.abs(x - 20) < 1.5) & (y > 10) & (y < 87), 'gold2')
    for i, half in enumerate((3, 6, 9, 11)):
        line(img, [(20 - half, 86 + i), (19 + half, 86 + i)], ['gold3', 'gold2', 'gold1', 'wood3'][i])
    body = curve([(15, 27), (25, 27), (30, 32), (34, 46), (33, 52), (29, 50), (31, 66), (34, 82), (26, 84), (20, 82), (13, 84), (6, 82), (9, 66), (11, 50), (7, 52), (6, 46), (10, 32)])
    m = poly(img, body)
    shade(img, m, ROBE, .5 + .3 * np.sin((x - 20) * (.95 - (y - 27) * .006)) + .16 * np.sin(x / 40 * np.pi) - .012 * (x - 14), .7)
    fill(img, m & (np.abs(x - 20) < 1.1) & (y > 34), 'robe1')
    shade(img, m & ~np.roll(m, -3, 0), GOLD, .6 + .2 * np.sin(x), .6)
    cape = poly(img, curve([(15, 26), (25, 26), (31, 33), (32, 41), (20, 45), (8, 41), (9, 33)]))
    shade(img, cape, ROBE, .66 + .25 * np.sin((x - 20) * .8) - .012 * (x - 14), .7)
    shade(img, cape & ~np.roll(cape, -2, 0), GOLD, .7, .6)
    hat = poly(img, curve([(14, 23), (15, 13), (13, 6), (8, 7), (14, 1), (21, 3), (25, 12), (27, 23)]))
    shade(img, hat, ROBE, .6 + .2 * np.sin(y * .5 + x * .3) - .02 * (x - 20), .7)
    brim = poly(img, curve([(6, 23), (14, 20), (26, 20), (35, 22), (30, 26), (20, 27), (10, 26)]))
    shade(img, brim, ROBE, .75 - .1 * (y - 21), .6)
    shade(img, hat & (y > 17) & (y < 20.5), GOLD, .7, .5)
    outline(img)
    return img


def mirror():
    """Standing mirror. The glass is left clear so the site can draw the reflection behind the frame."""
    w, h = 78, 140
    img = blank(w, h)
    x, y = grid(img)
    e = np.hypot((x - 39) / 31, (y - 62) / 52)
    ring = (e > .83) & (e < 1)
    a = np.arctan2(y - 62, x - 39)
    shade(img, ring, GOLD, .6 - .25 * np.cos(a - 2.4) * -1 * .9 + .22 * np.sin(a * 30) - .2 * (np.abs(e - .915) > .06), .6)
    fill(img, (e > .81) & (e <= .83), 'ink')
    for sx in (-1, 1):
        leg = poly(img, [(39 + sx * 14, 108), (39 + sx * 20, 108), (39 + sx * 30, 137), (39 + sx * 23, 137)])
        shade(img, leg, GOLD, .5, .6)
        stamp(img, 39 + sx * 31 - 3, 59, [' GGG ', 'GWGGg', 'GGGgg', 'GGggo', ' ggo '], {'G': 'gold3', 'W': 'gold4', 'g': 'gold2', 'o': 'gold1'})
    stamp(img, 29, 0, ['         G         ', '        GWG        ', '    G  GGrGG  G    ', '   GWGGGrRrGGGWG   ', '    GGggrRRrggGG   ', '  GGg  ggrgg  gGG  ', ' GGg  gg o gg  gGG ', ' Gg  gg  o  gg  gG ', '  gggg       gggg  '],
          {'G': 'gold3', 'W': 'gold4', 'g': 'gold1', 'o': 'gold1', 'r': 'robe3', 'R': 'robe5'})
    rect(img, 20, 118, 58, 121, GOLD, .6, .3)
    out = (img != CLEAR) | (e < .83)
    outline(img, 'ink', out)
    return img


def staff_rack():
    w, h = 62, 104
    img = blank(w, h)
    for i, (cx, top, head) in enumerate(((12, 12, 0), (25, 4, 1), (38, 9, 2), (50, 14, 3))):
        for yy in range(top + 6, 96):
            o = int(round(.8 * np.sin(yy * (.11 + i * .02) + i)))
            for dx, c in ((-1, 'wood3'), (0, 'wood3' if yy % 9 else 'gold1'), (1, 'wood2')):
                img[yy, cx + o + dx] = IDX[c]
        heads = ([' WW ', 'WBBW', 'WBBW', ' WW ', ' ww '], ['  G  ', ' GGG ', 'G r G', 'GrRrG', 'G r G', ' GGg ', '  g  '], ['p   p', 'pp pp', ' ppp ', ' pPp ', '  p  '], ['ww   ', ' www ', '   ww', 'w  ww', ' www ', '  w  '])
        rows = heads[head]
        stamp(img, cx - len(rows[0]) // 2, top, rows, {'W': 'stone3', 'B': 'stone4', 'w': 'wood3', 'G': 'gold3', 'g': 'gold1', 'r': 'robe4', 'R': 'robe5', 'p': 'parch2', 'P': 'parch4'})
    outline(img)
    rect(img, 2, 34, 60, 40, WOOD, .8, .3)
    rect(img, 2, 40, 60, 42, WOOD, .1)
    rect(img, 1, 88, 61, 101, WOOD, .7, .3)
    rect(img, 1, 88, 61, 90, WOOD, 1.)
    for a in (3, 56):
        rect(img, a, 34, a + 4, 100, WOOD, .62, .3)
    outline(img)
    return img


# ---------------------------------------------------------------- library

SPINES = (['wood1', 'wood2', 'blood'], ['ink', 'night2', 'night4'], ['ink', 'moss1', 'moss2'], ['robe1', 'robe2', 'robe3'], ['wood1', 'wood2', 'wood3'], ['wood2', 'parch1', 'parch2'], ['night1', 'night3', 'stone1'])


def shelf_row(img, x0, x1, base, height, r, dim):
    a = x0 + 1
    while a < x1 - 3:
        kind = r.random()
        if kind < .05:
            a += r.integers(4, 9)
            continue
        if kind < .075 and x1 - a > 12:
            stamp(img, a, base - 9, ['  pppp  ', ' pPPPpp ', ' PPPPPp ', ' PkPkPp ', ' PPkPPq ', '  pPpq  ', '  PpPq  ', '  p p   '], {'p': 'parch2', 'P': 'parch3', 'q': 'parch1', 'k': 'ink'})
            a += 10
            continue
        if kind < .1 and x1 - a > 15:
            for j in range(3):
                stamp(img, a + (j % 2), base - 3 - j * 3, ['pPPPPPPPPPp', 'rppppppppq'], {'p': 'parch2', 'P': 'parch3', 'q': 'parch1', 'r': 'blood'})
            a += 14
            continue
        bw = int(r.integers(4, 9))
        bh = int(height * r.uniform(.62, .92))
        ramp = SPINES[r.integers(len(SPINES))]
        bw = min(bw, x1 - a - 1)
        for i in range(bw):
            f = i / max(bw - 1, 1)
            c = ramp[2] if .1 < f < .5 else ramp[1] if f < .85 else ramp[0]
            if dim and c == ramp[2]:
                c = ramp[1] if r.random() < .5 else c
            img[base - bh:base, a + i] = IDX[c]
        img[base - bh, a:a + bw] = IDX[ramp[1]]
        gold = 'gold1' if dim else 'gold2'
        style = r.integers(5)
        if style < 3 and bw > 3:
            for q in ((.18, .8), (.25, .3), (.5,))[style]:
                img[base - int(bh * q) - 1, a:a + bw - 1] = IDX[gold]
        if style == 3 and bw > 4:
            img[base - int(bh * .6):base - int(bh * .6) + 4, a + 1:a + bw - 2] = IDX['parch2' if not dim else 'parch1']
        img[base - bh:base, a + bw] = IDX['ink']
        a += bw + 1


def library():
    img = blank(W, H)
    x, y = grid(img)
    lights = []
    r = np.random.default_rng(21)
    fill(img, y < FLOOR, 'ink')
    bay = 120
    for bx in range(CX - 360, W, bay):
        for k, base in enumerate(range(FLOOR - 12, 20, -36)):
            shade(img, (x > bx + 12) & (x < bx + bay - 12) & (y > base - 32) & (y < base), ['ink', 'wood1'], .4 + .5 * (y - base + 32) / 32, .9)
            shelf_row(img, bx + 13, bx + bay - 13, base, 32, r, base < 190)
            v = .72 - .5 * (base < 190) - .2 * (base < 110)
            moulding(img, base, [v + .16, v - .1, v - .4, 0.], WOOD, bx + 12, bx + bay - 12)
        for a in (bx, bx + W) if bx == 0 else (bx,):
            m = (np.abs(x - a) < 12) & (y < FLOOR)
            carve = .18 * np.sin((x - a) * .9) + .12 * (np.abs(((y + 12) % 36) - 18) < 3) * (np.abs(x - a) < 7) + .2 * (np.hypot(x - a, ((y + 30) % 36) - 18) < 3)
            shade(img, m, WOOD, (.62 + carve - .01 * (x - a)) * np.clip(.4 + (y - 40) / 260, .3, 1.), .7)
            fill(img, (np.abs(np.abs(x - a) - 12.5) < .6) & (y < FLOOR), 'ink')
            if 0 < a < W:
                sconce(img, a, 236, lights)
    # arched heads over the bays
    for bx in range(CX - 360, W, bay):
        mx = bx + bay / 2
        e = np.hypot((x - mx) / 48, (y - 128) / 34)
        hood = (y < 128) & (np.abs(x - mx) < 48) & (e > .92) & (y > 84)
        shade(img, hood, WOOD, .5 + .25 * (e < 1.02) - .2 * (e > 1.3), .8)
        fill(img, (y < 128) & (np.abs(e - .92) < .025), 'ink')
    moulding(img, 78, [.7, .55, .4, .55, .25, .1], WOOD)
    shade(img, y < 78, WOOD, .22 + .1 * np.sin(x * .2), .9)
    moulding(img, FLOOR - 9, [.85, .6, .5, .5, .5, .45, .4, .2, .05], WOOD)
    # tiled floor
    d = np.clip((y - FLOOR) / (H - FLOOR), 0, 1)
    u = (x - CX) / (.62 + .9 * d) / 24 + 60
    q = d**.62 * 6
    chk = (np.floor(u) + np.floor(q)) % 2
    v = np.where(chk == 1, .62, .3) + (noise(W, H, 6, 5) - .5) * .16 - .2 * ((u % 1 < .05) | (q % 1 < .08))
    shade(img, y > FLOOR, STONE, v * (1 - .3 * np.abs(x - CX) / CX), .8)
    # ladder
    lx = CX - 268
    for yy in range(96, FLOOR + 14):
        o = int((yy - 96) * .1)
        for s in (0, 26):
            for i, c in enumerate(('wood3', 'gold1', 'wood2', 'ink')):
                img[yy, lx - o + s + i] = IDX[c]
        if (yy - 96) % 17 in (8, 9, 10):
            img[yy, lx - o + 4:lx - o + 26] = IDX[('gold1', 'wood3', 'ink')[(yy - 96) % 17 - 8]]
    return img, lights


def ledge():
    """Reading desk the three spellbooks stand on."""
    w, h = 206, 66
    img = blank(w, h)
    x, y = grid(img)
    shade(img, (y > 2) & (y < 9), WOOD, .92 - .07 * (y - 2) + .06 * np.sin(x * .4), .5)
    shade(img, (y >= 9) & (y < 12) & (np.abs(x - w / 2) < w / 2 - 3), WOOD, .25, .4)
    m = (y >= 12) & (np.abs(x - w / 2) < w / 2 - 6)
    shade(img, m, WOOD, .6 + .1 * np.sin(x * .9 + 2 * np.sin(y * .1)) - .1 * (y > 40), .7)
    for a in range(3):
        c = 40 + a * 63
        d = np.minimum(26 - np.abs(x - c), np.minimum(y - 17, 58 - y))
        fill(img, m & (d > 0) & (d < 1), 'ink')
        shade(img, m & (d >= 1) & (d < 3), WOOD, np.where((x > c + 22) | (y > 54), .9, .25), .4)
        e = np.abs(x - c) / 14 + np.abs(y - 37) / 11
        shade(img, m & (e < 1) & (e > .7), GOLD, .5, .5)
        fill(img, m & (e < .3), 'gold2')
    shade(img, (y > 60) & (np.abs(x - w / 2) < w / 2 - 3), WOOD, .7 - .1 * (y - 60), .5)
    outline(img)
    return img


def tome(ramp, emblem, key):
    """Standing spellbook, cover towards the viewer."""
    w, h = 50, 64
    img = blank(w, h)
    x, y = grid(img)
    fill(img, (x > 6) & (x < 47) & (y > 3) & (y < 62), 'parch1')
    shade(img, (x > 42) & (x < 47) & (y > 4) & (y < 61), ['parch1', 'parch2', 'parch3'], .5 + .5 * np.sin(x * 3), .3)
    m = (x > 3) & (x < 43) & (y > 2) & (y < 62)
    shade(img, m, ramp, .62 + (noise(w, h, 5, 3) - .5) * .4 - .006 * (x + y - 50) - .35 * (np.abs(x - 10) < 1), .8)
    shade(img, (x > 3) & (x < 9) & m, ramp, .5 + .35 * np.sin((x - 3) / 6 * np.pi) - .3 * (np.abs(((y - 2) % 14) - 1) < 1), .6)
    d = np.minimum(np.minimum(x - 12, 41 - x), np.minimum(y - 4, 60 - y))
    fill(img, m & (d > 1) & (d < 2), 'gold1')
    for cx, fx in ((11, 1), (35, -1)):
        for cy, fy in ((3, 1), (54, -1)):
            c = ['GGGGGGGg', 'GWGGGgg ', 'GGGGg   ', 'GGGg    ', 'GGg     ', 'Gg      ', 'g       ']
            c = c[::fy] if fy < 0 else c
            c = [q[::-1] for q in c] if fx < 0 else c
            stamp(img, cx, cy + (1 if fy < 0 else 0), c, {'G': 'gold3', 'W': 'gold4', 'g': 'gold1'})
    stamp(img, 27 - len(emblem[0]) // 2, 32 - len(emblem) // 2, emblem, key)
    for cy in (18, 44):
        stamp(img, 40, cy, ['GGGGGG', 'WGGggo', 'gggggo'], {'G': 'gold3', 'W': 'gold4', 'g': 'gold2', 'o': 'gold1'})
    outline(img)
    return img


CAR = ['       GGGGGG       '[1:-1], '     GGg   gGG    '[:18], '    Gg      gG    ', '  GGGGGGGGGGGGGG  ', ' GWGGGGGGGGGGGGGg ', ' GGGgggGGGGgggGGg ', ' ggg kk gggg kk gg'[:18], '    kGGk    kGGk  ', '     kk      kk   ']
HALL = ['        GG        ', '      GGWWGG      ', '    GGWGGGGWGG    ', '  GGGGGGGGGGGGGG  ', '  gggggggggggggg  ', '   GW  GW  GW     '[:18], '   Gg  Gg  Gg  Gg '[:18], '   Gg  Gg  Gg  Gg '[:18], '   Gg  Gg  Gg  Gg '[:18], '   Gg  Gg  Gg  Gg '[:18], '  GGGGGGGGGGGGGG  ', ' GWGGGGGGGGGGGGGg ', ' gggggggggggggggg ']
HALL[5] = HALL[6]
GLASS = [' GGGGGGGGGG ', ' gggggggggg ', '  G      g  ', '  Gppppppg  ', '  GpPPPPpg  ', '   GpPPpg   ', '    GPpg    ', '     Pp     ', '    G pg    ', '   G  p g   ', '  G   P  g  ', '  G  pPp g  ', '  GpPPPPpg  ', ' GGGGGGGGGG ', ' gggggggggg ']


# ---------------------------------------------------------------- alchemy lab

def bottle(img, bx, by, r, scale=1.):
    liquid = [('blood', 'gold2'), ('moss2', 'parch2'), ('robe4', 'robe5'), ('gold2', 'gold4'), ('stone2', 'stone4')][r.integers(5)]
    kind = r.integers(3)
    rows = ([' kk ', ' pp ', ' ss ', ' ss ', 'sLLs', 'SLlS', 'SllS', 'SllS', 'ssss'], ['   kk   ', '   ss   ', '   ss   ', '  sLLs  ', ' SLLlls ', 'SLLlllls', 'SLllllls', ' slllls ', '  ssss  '], [' pppp ', 'SssssS', 'SLLlls', 'SLllls', 'SLllls', 'SLllls', 'ssssss'])[kind]
    stamp(img, bx, by - len(rows), rows, {'k': 'wood3', 'p': 'parch2', 's': 'stone1', 'S': 'stone3', 'L': liquid[1], 'l': liquid[0]})
    return len(rows[0])


def lab():
    img = blank(W, H)
    x, y = grid(img)
    lights = []
    ashlar(img, y < FLOOR, 18, 40, 31, .4, .1, STONE, vignette() * 1.12)
    # ribbed vault
    for a in range(CX - 360, W + 1, 240):
        for sg in (-1, 1):
            t = np.clip((x - a) * sg / 120, 0, 1)
            arc = 190 - 150 * np.sqrt(np.clip(1 - (1 - t)**2, 0, 1))
            m = (np.abs(y - arc) < 9) & ((x - a) * sg > 8) & ((x - a) * sg < 121)
            shade(img, m, STONE, .5 - .035 * (y - arc) + .12 * (np.abs(y - arc) < 2) - .3 * ((t * 11) % 1 < .07), .6)
            fill(img, (np.abs(y - arc - 9.5) < .7) & ((x - a) * sg > 8) & ((x - a) * sg < 121), 'ink')
        m = (np.abs(x - a) < 14) & (y > 176) & (y < FLOOR)
        shade(img, m, STONE, .54 - .016 * (x - a) + .1 * np.sin((x - a) * .7) - .3 * ((y % 26) < 1), .6)
        fill(img, (np.abs(np.abs(x - a) - 14.5) < .6) & (y > 176) & (y < FLOOR), 'ink')
        for i, half in enumerate((20, 20, 19, 18, 17, 16)):
            for yy in (178 + i, FLOOR - 1 - i):
                m2 = np.zeros(img.shape, bool)
                m2[yy, max(a - half, 0):max(min(a + half, W), 0)] = True
                shade(img, m2, STONE, .8 - .1 * i, .4)
    # hearth, centre bay
    e = np.where(y > 356, np.abs(x - CX) / 54, np.hypot((x - CX) / 54, (y - 356) / 46))
    m = (e < 1.3) & (y < FLOOR) & (y > 296)
    ang = np.arctan2(356 - y, x - CX)
    shade(img, m, STONE, .66 - .2 * (x > CX) - .34 * np.where(y < 356, (ang * 3.6) % 1 < .07, (y % 15) < 1), .6)
    fill(img, (e < 1) & (y < FLOOR), 'ink')
    shade(img, (e < .97) & (y < FLOOR), ['ink', 'wood1', 'wood2', 'wood3', 'gold1'], (y - 330) / 105 * (1.05 - .5 * np.abs(x - CX) / 54), 1.)
    r = np.random.default_rng(41)
    for _ in range(5):
        a = int(CX + r.uniform(-34, 18))
        rect(img, a, FLOOR - 8 + r.integers(0, 4), a + 22, FLOOR - 2, WOOD, .5, .2)
    lights.append([0, FLOOR - 24 - H])
    # shelves of bottles
    for cx in (CX - 180, CX + 180, CX - 420, CX + 420):
        for base in (262, 302, 342):
            m = (np.abs(x - cx) < 74) & (y > base) & (y < base + 5)
            shade(img, m, WOOD, .85 - .12 * (y - base), .5)
            fill(img, (np.abs(x - cx) < 74) & (y > base + 5) & (y < base + 8), 'ink')
            a = cx - 70
            while a < cx + 58:
                a += (bottle(img, a, base, r) if 0 <= a < W - 10 else 8) + r.integers(3, 9)
    # workbench
    for cx in (CX - 180, CX + 180):
        rect(img, cx - 82, 392, cx + 82, 398, WOOD, .95, .2)
        rect(img, cx - 80, 398, cx + 80, 402, WOOD, .3)
        rect(img, cx - 80, 402, cx + 80, FLOOR + 3, ['ink', 'wood1', 'wood2'], .5, .3)
        for a in (-78, -30, 22, 70):
            rect(img, cx + a, 402, cx + a + 8, FLOOR + 5, WOOD, .7, .3)
        a = cx - 74
        while a < cx - 6:
            a += bottle(img, a, 392, r) + r.integers(3, 9)
        # alembic
        stamp(img, cx + 14, 354, [
            '       ssss                       ', '      sSssss                      ', '     sS    ssssss                 ', '     sS     s  sssss              ', '      sssss      sssss            ', '       ss            ssss         ',
            '      sSss             sss        ', '     sS  ss              ss       ', '    sS    ss              s       ', '   sSLLLLLLss             s       ', '  sSLLllllllss            s       ', '  sLLllllllllss          kkk      ',
            '  sLllllllllllss         sSs      ', '  sLlllllllllls         sS s      ', '   sllllllllls         sS   s     ', '    sslllllss         sSGGG  s    ', '      sssss          sSGGggg  s   ', '    kkkkkkkkk        sGGggggg s   ',
            '    k   W   k        sGgggggg s   ', '    k  WW   k         ssssssss    ', '    k  aa   k                     '],
              {'s': 'stone1', 'S': 'stone4', 'L': 'robe5', 'l': 'robe3', 'k': 'ink', 'G': 'gold3', 'g': 'gold1', 'W': 'gold4', 'a': 'gold2'})
        lights.append([cx + 22 - CX, 372 - H])
    # drying herbs on a line
    for cx in (CX - 180, CX + 180, CX):
        for a in range(cx - 80, cx + 84, 22):
            if cx == CX and abs(a - cx) > 70:
                continue
            yy = int(216 + 8 * np.sin((a - cx) / 82 * np.pi / 2 + np.pi / 2) - (24 if cx == CX else 0))
            line(img, [(a - 11, yy - 1), (a + 11, yy - 1)], 'wood3')
            c = [('moss1', 'moss2'), ('wood2', 'blood'), ('parch1', 'parch2'), ('robe2', 'robe4')][r.integers(4)]
            for _ in range(46):
                q = r.random()
                b = int(yy + 2 + q * 22)
                img[b:b + 2, int(a + r.normal(0, 1 + q * 3.2))] = IDX[c[r.integers(2)]]
            line(img, [(a - 1, yy + 1), (a + 1, yy + 1)], 'parch2')
    flags(img)
    return img, lights


def cauldron():
    w, h = 96, 74
    img = blank(w, h)
    x, y = grid(img)
    for sx in (-1, 1):
        leg = poly(img, [(48 + sx * 24, 56), (48 + sx * 33, 52), (48 + sx * 36, 72), (48 + sx * 29, 72)])
        shade(img, leg, STONE, .35, .5)
    body = np.hypot((x - 48) / 42, (y - 36) / 32) < 1
    body &= y > 14
    v = .5 - .42 * np.abs((x - 38) / 46)**1.6 - .006 * (y - 20) + .26 * np.exp(-((x - 26) / 6)**2 - ((y - 32) / 11)**2) + (noise(w, h, 3, 4) - .5) * .1
    v += .2 * np.exp(-((y - 66) / 7)**2)
    shade(img, body, ['ink', 'night1', 'night2', 'night3', 'stone1', 'stone2'], v + .16, .8)
    band = body & (np.abs(y - 28 - 3 * np.sqrt(np.clip(1 - ((x - 48) / 42)**2, 0, 1))) < 2)
    shade(img, band, GOLD, .56 - .008 * (x - 30), .6)
    for a in (22, 48, 74):
        stamp(img, a - 2, 34, ['GGGG', 'GWGg', 'gggo', ' oo '], {'G': 'gold3', 'W': 'gold4', 'g': 'gold2', 'o': 'gold1'})
    e = np.hypot((x - 48) / 44, (y - 14) / 8)
    shade(img, e < 1, ['night2', 'night4', 'stone2', 'stone3'], .5 - .008 * (x - 40) - .4 * (y - 14) / 8 * -.5, .6)
    fill(img, e < .84, 'ink')
    brew = (e < .8) & (y > 11)
    shade(img, brew, SPELL[:3], .55 + .3 * np.sin(x * .35 + y), .9)
    for sx in (-1, 1):
        ring = np.abs(np.hypot((x - 48 - sx * 43) / 4, (y - 26) / 6) - 1) < .32
        shade(img, ring, GOLD, .5, .5)
    outline(img)
    return img


# ---------------------------------------------------------------- summit

def summit():
    """Rooftop: battlements and the summoning circle. Sky layers come from the gate."""
    img = blank(W, H)
    x, y = grid(img)
    wall = FLOOR - 34
    mer = ((x - CX + 24) % 72) < 48
    m = (y > wall) & (y < FLOOR) | mer & (y > wall - 30) & (y < FLOOR)
    ashlar(img, m, 14, 30, 61, .56, .13)
    top = m & ~np.roll(m, 1, 0)
    for i, v in enumerate((.95, .85, .7, .3)):
        shade(img, np.roll(top, i, 0) & m, STONE, v, .4)
    side = m & ~np.roll(m, 1, 1)
    fill(img, side | np.roll(side, 1, 1) & m, 'stone3')
    fill(img, m & ~np.roll(m, -1, 1), 'night1')
    rise = 30
    fl = y > FLOOR - rise
    yy = (y - (FLOOR - rise)) / (H - FLOOR + rise)
    row = np.floor(np.clip(yy, 0, 1)**.7 * 6).astype(int)
    fy = np.clip(yy, 0, 1)**.7 * 6 - row
    u = (x - CX) / (.55 + .8 * np.clip(yy, 0, 1)) / 40 + (row % 2) * .5 + 40
    b = np.floor(u).astype(int)
    tone = np.random.default_rng(8).random((9, 120))[row, b % 120]
    v = .5 + (tone - .5) * .2 + .1 * (fy < .12) - .3 * ((u % 1 < .035) | (fy > .94)) + (noise(W, H, 6, 9) - .5) * .14 - .18 * (yy < .06)
    shade(img, fl, STONE, v * (1 - .3 * np.abs(x - CX) / CX), .8)
    return img


def circle():
    """Summoning circle on the floor. Drawn in spell colours only, 200x54."""
    w, h = 200, 56
    img = blank(w, h)
    x, y = grid(img)
    a, b = (x - 100) / 98, (y - 28) / 26
    e = np.hypot(a, b)
    t = np.arctan2(b, a)
    for r0, th, c in ((.97, .022, 'spell3'), (.76, .018, 'spell3'), (.36, .02, 'spell2')):
        fill(img, np.abs(e - r0) < th, c)
    # seven-pointed star, seen in the same perspective
    pts = [(100 + 98 * .75 * np.cos(-np.pi / 2 + k * 2 * np.pi * 3 / 7), 28 + 26 * .75 * np.sin(-np.pi / 2 + k * 2 * np.pi * 3 / 7)) for k in range(8)]
    line(img, pts, 'spell2')
    marks = ['a a|aaa| a ', 'aa | a | aa', ' a |aaa|a a', 'a  |aa |a a', 'aaa| a |a a', ' aa|a  |aaa', 'a a| a |a a']
    for k in range(20):
        g = k * 2 * np.pi / 20
        stamp(img, int(100 + 98 * .865 * np.cos(g)) - 1, int(28 + 26 * .865 * np.sin(g)) - 1, marks[k % 7].split('|'), {'a': 'spell3'})
    return img


def rune(rows):
    """Floating rune stone with a carved, glowing sign."""
    w, h = 46, 58
    img = blank(w, h)
    x, y = grid(img)
    slab = poly(img, [(12, 2), (33, 1), (43, 11), (44, 40), (36, 53), (22, 57), (9, 52), (2, 41), (3, 13)])
    v = .5 + (noise(w, h, 5, 2) - .5) * .4 - .012 * (x - 20) - .006 * (y - 20)
    shade(img, slab, STONE, v, .8)
    ins = slab.copy()
    for _ in range(3):
        ins &= np.roll(ins, 1, 0) & np.roll(ins, -1, 0) & np.roll(ins, 1, 1) & np.roll(ins, -1, 1)
    rim = slab & ~ins
    shade(img, rim, STONE, .78 - .34 * ((x + y) > 56), .5)
    fill(img, ins & ~(np.roll(ins, 1, 0) & np.roll(ins, 1, 1)), 'ink')
    stamp(img, 23 - len(rows[0]) // 2, 29 - len(rows) // 2, rows, {'a': 'spell3', 'b': 'spell2', 'c': 'spell4', 'd': 'spell1'})
    outline(img)
    return img


LETTER = ['aaaaaaaaaaaaaaaaaaaa', 'abb              bba', 'a bb            bb a', 'a  bb          bb  a', 'a   bb        bb   a', 'a    bb      bb    a', 'a     bb    bb     a', 'a      bbccbb      a', 'a     b cccc b     a', 'a    b  cccc  b    a', 'a   b    cc    b   a', 'a  b            b  a', 'a b              b a', 'aaaaaaaaaaaaaaaaaaaa']
CHAIN = ['   aaaaa            ', '  aabbbaa           ', ' aab   baa          ', ' ab     ba          ', ' ab    aaaaaa       ', ' ab   aabcbbaa      ', ' aab aabb   baa     ', '  aabbabb    ba     ', '   aaaabbb   ba     ', '     baabb   ba     ', '     baa    baa     ', '      baabbbaa      ', '       baaaaa       '][:13]
FORK = ['  aaa        aaa  ', ' aabaa      aabaa ', ' ab ba      ab ba ', ' aabaa      aabaa ', '  aaa        aaa  ', '   a          a   ', '   ab        ab   ', '   aab      aab   ', '    aabb  bbaa    ', '     aaabbaaa     ', '        cc        ', '        aa        ', '       aaaa       ', '      aabbaa      ', '      ab  ba      ', '      aabbaa      ', '       aaaa       ']


# ---------------------------------------------------------------- interface

def page_frame():
    """Nine-slice open book: leather, page edges, parchment. Slice is 12."""
    s = 36
    img = blank(s, s)
    yy, xx = np.mgrid[0:s, 0:s]
    d = np.minimum(np.minimum(xx, yy), np.minimum(s - 1 - xx, s - 1 - yy))
    for i, c in enumerate(('ink', 'wood3', 'wood2', 'wood2', 'ink', 'parch1', 'parch3', 'parch2', 'parch3', 'parch3', 'parch4')):
        fill(img, d == i, c)
    fill(img, d > 10, 'parch4')
    for cx, fx in ((0, 1), (s - 10, -1)):
        for cy, fy in ((0, 1), (s - 10, -1)):
            c = ['kkkkkkkkkk', 'kGGGGGGGgk', 'kGWGGGggk ', 'kGGGGggk  ', 'kGGGggk   ', 'kGGggk    ', 'kGggk     ', 'kGgk      ', 'kgk       ', 'kk        '][::fy]
            stamp(img, cx, cy, [q[::fx] for q in c], {'k': 'ink', 'G': 'gold3', 'W': 'gold4', 'g': 'gold1'})
    return img


def slot(lit):
    """Nine-slice inventory slot, sunk into stone. Slice is 4."""
    s = 12
    img = blank(s, s)
    yy, xx = np.mgrid[0:s, 0:s]
    d = np.minimum(np.minimum(xx, yy), np.minimum(s - 1 - xx, s - 1 - yy))
    tl = xx + yy < s - 1
    for i, (a, b) in enumerate((('ink', 'ink'), ('spell2', 'spell3') if lit else ('gold1', 'gold2'), ('ink', 'night4'))):
        fill(img, (d == i) & tl, a)
        fill(img, (d == i) & ~tl, b)
    fill(img, d > 2, 'spell1' if lit else 'night2')
    return img


def mirror_glass():
    img = blank(78, 140)
    x, y = grid(img)
    e = np.hypot((x - 39) / 31, (y - 62) / 52)
    shade(img, e < .85, ['night2', 'night3', 'night4', 'stone1'], .35 + .35 * (((x + y * .6) % 46) < 7) + .2 * (y / 140), .9)
    return img


def gallery():
    """Wooden gallery the robes stand on where the screen is narrow."""
    img = blank(720, 26)
    x, y = grid(img)
    shade(img, y < 6, WOOD, .95 - .09 * y + .06 * np.sin(x * .5), .5)
    shade(img, (y >= 6) & (y < 12), WOOD, .55 - .06 * (y - 6), .6)
    fill(img, (y >= 12) & (y < 13), 'ink')
    k = np.abs(((x + 24) % 48) - 24)
    shade(img, (y >= 13) & (k < 5 - (y - 13) * .3), WOOD, .6 - .02 * y, .5)
    return img


def scroll_frame():
    """Nine-slice parchment dialogue box. Slice is 8."""
    s = 24
    img = blank(s, s)
    yy, xx = np.mgrid[0:s, 0:s]
    d = np.minimum(np.minimum(xx, yy), np.minimum(s - 1 - xx, s - 1 - yy))
    for i, c in enumerate(('ink', 'wood3', 'gold2', 'wood3', 'parch2', 'parch3')):
        fill(img, d == i, c)
    fill(img, d > 5, 'parch4')
    for cx in (0, s - 6):
        for cy in (0, s - 6):
            stamp(img, cx, cy, ['kkkkkk', 'kGGGgk', 'kGWGgk', 'kGGggk', 'kgggok', 'kkkkkk'], {'k': 'ink', 'G': 'gold3', 'W': 'gold4', 'g': 'gold2', 'o': 'gold1'})
    return img


SPELL_ICONS = {
    'light': ['       g        ', '       gg       ', '      gGg       ', '      gGGg      ', '     gGGGg   g  ', '  g  gGWGGg  g  ', '  g gGGWWGg gg  ', '  gggGWWWGGgGg  ', '  gGGGWWWWGGGg  ', '  gGGWWWWWWGGg  ', '  gGGWWWWWWGGg  ', '   gGWWWWWWGg   ', '   gGGWWWWGGg   ', '    gGGWWGGg    ', '     oggggo     ', '                '],
    'snuff': ['                ', '      s         ', '       s        ', '      ss        ', '     ss         ', '      s         ', '       k        ', '      pPq       ', '      pPq       ', '     ppPq       ', '     pPPq       ', '      pPq       ', '      pPq       ', '   GGGGGGGGG    ', '    ggggggg GG  ', '      ooo   gg  '],
    'frost': ['       ss       ', '    s  SS  s    ', '     s SS s     ', '  s   sSSs   s  ', '  sS   SS   Ss  ', '    S  SS  S    ', '     SsSSsS     ', 'ssSSSSSWWSSSSSss', 'ssSSSSSWWSSSSSss', '     SsSSsS     ', '    S  SS  S    ', '  sS   SS   Ss  ', '  s   sSSs   s  ', '     s SS s     ', '    s  SS  s    ', '       ss       '],
    'float': ['            SSs ', '          SSPSs ', '        SSPPPS  ', '       SPPPPPs  ', '      SPPPPPSs  ', '     SPPPSPPs   ', '     SPPSPPSs   ', '    SPPSPPPs    ', '    SPSPPPSs    ', '    SSPPPSs     ', '    SPPSss      ', '    Sss         ', '   os           ', '  o             ', ' o              ', '                '],
    'smoke': ['     SSSS       ', '   SSWWWSS SS   ', '  SSWWWWWSSWSS  ', '  SWWWWWWWSWWS  ', ' SSWWWWWWWWWWSS ', ' SsWWWWWSSWWWsS ', ' SssWWWSSssWssS ', '  ssssSSssssss  ', '   sssssssss    ', '     sssSs      ', '      ssS       ', '       sS       ', '      Ss        ', '       s        ', '      s         ', '                '],
    'sparks': ['       W        ', '       G        ', '  g   GWG    W  ', '   G   G    G   ', '    G  G   g    ', '  W  g   g   G  ', ' GWG   W    GWG ', '  G   GWG    G  ', '       G  g     ', '    g   g       ', '      gGg       ', '       GG       ', '      GWWG      ', '     gGWWGg     ', '      gGGg      ', '                '],
}

CHEVRON = ['     GG     ', '    GWWG    ', '   GWGGgg   ', '  GWGggogg  ', ' GWGgo  ogg ', 'GWGgo    ogg', 'GGgo      og', 'gg         o']


def icon(rows):
    img = blank(18, 18)
    stamp(img, 1, 1, rows, {'G': 'gold3', 'W': 'gold4', 'g': 'gold2', 'o': 'gold1', 's': 'stone2', 'S': 'stone3', 'k': 'ink', 'p': 'parch3', 'P': 'parch4', 'q': 'parch1', 'r': 'robe4', 'R': 'robe5'})
    outline(img)
    return img


if __name__ == '__main__':
    room_lights = {}
    for name, draw in (('robing', robing), ('library', library), ('lab', lab)):
        room, room_lights[name] = draw()
        save(room, f'room-{name}.png')
    (HERE.parent / 'room-lights.json').write_text(json.dumps(room_lights) + '\n')
    save(summit(), 'room-summit.png')
    for name, img in {
        'robe-stand': robe_stand(), 'mirror': mirror(), 'staff-rack': staff_rack(), 'ledge': ledge(), 'cauldron': cauldron(), 'circle': circle(),
        'rune-email': rune(LETTER), 'rune-linkedin': rune(CHAIN), 'rune-github': rune(FORK), 'page': page_frame(), 'scroll': scroll_frame(), 'slot': slot(False), 'slot-lit': slot(True), 'mirror-glass': mirror_glass(), 'gallery': gallery(),
        'up': icon(['            '] * 4 + CHEVRON), 'down': icon(['            '] * 4 + CHEVRON[::-1]),
        'tome-octa-coach': tome(['night1', 'night2', 'night3', 'night4'], CAR, {'G': 'gold3', 'W': 'gold4', 'g': 'gold1', 'k': 'ink'}),
        'tome-my-vsaa': tome(['robe1', 'robe2', 'robe3', 'robe4'], HALL, {'G': 'gold3', 'W': 'gold4', 'g': 'gold1'}),
        'tome-timerr': tome(['wood1', 'wood2', 'blood', 'blood'], GLASS, {'G': 'gold3', 'g': 'gold1', 'p': 'parch2', 'P': 'parch4'}),
        **{f'spell-{k}': icon(v) for k, v in SPELL_ICONS.items()},
    }.items():
        save(img, f'{name}.png')
