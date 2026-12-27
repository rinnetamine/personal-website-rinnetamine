"""Wizard sprite sheet: 8 idle, 4 raise-staff and 8 levitate frames in one row."""
import numpy as np

from px import *

W, H = 104, 116
HAND = {'k': 'wood1', 'P': 'parch4', 'N': 'parch3', 'n': 'parch2', 'd': 'gold1'}
FEET = 108


def cloth(img, points, ramp, folds, light=.5, amp=.26, slope=0., dither=.7):
    """A closed cloth shape. folds(u, v) returns -1..1 across width u and height v."""
    m = poly(img, points)
    if not m.any():
        return m
    x, y = grid(img)
    ys = np.where(m.any(1))[0]
    xl = np.zeros(H)
    xr = np.ones(H)
    for r in ys:
        c = np.where(m[r])[0]
        xl[r], xr[r] = c[0], c[-1] + 1
    row = (y - .5).astype(int)
    u = (x - xl[row]) / (xr[row] - xl[row])
    v = (y - ys[0]) / max(len(ys), 1)
    body = .35 * np.sin(np.clip(u * 1.15 + .12, 0, 1) * np.pi)
    shade(img, m, ramp, light - .17 + body + amp * folds(u, v) + slope * (u - .5), dither)
    return m


def frame(t, wind=1., lift=0., fly=0.):
    """t: loop phase 0..1, lift: staff raised 0..1, fly: hanging in the air 0..1."""
    img = blank(W, H)
    tau = 2 * np.pi
    s = lambda k=1, p=0.: np.sin(tau * (k * t + p))
    bob = round(.6 * s(1, .1))                       # breathing
    top = bob
    gx = -4 * wind                                   # wind blows towards the left

    # --- staff (behind the front hand) ---
    sx = 78 + 2 * lift
    sy = -8 * lift
    staff_bottom = FEET - 1 - 14 * lift - 2 * fly

    # --- back sleeve, trailing ---
    hx, hy2 = int(round(26 + gx + 1.5 * s(1, .3))), int(round(79 + s(1, .45)))
    stamp(img, hx - 2, hy2 - 3, [
        '  kkkkkk ',
        ' kNNNNnk ',
        ' kPNNNnk ',
        'kNPNNNndk',
        'kNkNNNndk',
        'kNkNdNdnk',
        ' kkNdNdnk',
        '  kNdNdk ',
        '  knkndk ',
        '   k kk  '], HAND)
    back = curve([(43, 49 + top), (37, 56 + top), (31 + gx * .3, 67 + s(1, .2)), (24 + gx + 1.5 * s(1, .3), 76 + s(1, .45)),
                  (27 + gx * .8, 81 + s(1, .5)), (36, 78), (42, 70), (46, 60 + top)])
    cloth(img, back, ROBE, lambda u, v: np.sin(u * 9 + v * 4), .33)
    x, y = grid(img)
    bs = poly(img, back)
    shade(img, bs & ~np.roll(bs, -2, 0) & (y > 74) & (x < 37), GOLD, .5, .5)
    outline(img, 'ink')

    # --- hanging robe ---
    hem = FEET - 1 + 1 * fly
    k = 1 + .5 * fly
    left = [(41, 47 + top), (39, 58 + top), (37, 68), (33 + gx * .4, 80), (28 + gx + 1.2 * k * s(1, 0), 92),
            (21 + gx * 1.6 + 2.6 * k * s(1, -.15), hem - 3 + s(1, .1))]
    right = [(68 - 5 * fly + 1.4 * k * s(1, -.35), hem - 1), (66 - 3 * fly + .9 * k * s(1, -.2), 92), (63, 78), (60, 68), (62, 56 + top), (59, 47 + top)]
    n = 7
    hx0, hy0 = left[-1]
    hx1, hy1 = right[0]
    bottom = []
    for i in range(1, n):
        f = i / n
        wave = np.sin(tau * (f * 2.5 - t))
        bottom.append((hx0 + (hx1 - hx0) * f, hy0 + (hy1 - hy0) * f + (1.3 + 1.6 * fly) * wave + 2.5 * fly * np.sin(f * np.pi)))
    robe_pts = curve(left + bottom + right)

    # boots
    if fly < .5:
        for bx in (41, 57):
            stamp(img, bx, 103, [' wwwwww     ', ' wwwwwww    ', ' wWWWwwwww  ', ' wWWWWWwwww ', ' kwwwwwwwwwk', ' kkkkkkkkkkk'], {'w': 'wood2', 'W': 'wood3', 'k': 'ink'})

    def folds(u, v):
        spread = np.clip((v - .25) / .75, 0, 1)
        f = np.sin(tau * (u * (2.2 + 1.4 * spread) - .6 * v - t * spread)) * (.25 + .85 * spread)
        return f + .35 * np.sin(tau * (u * 6 + v * 1.5 - t)) * spread

    robe = cloth(img, robe_pts, ROBE, folds, .47, .27, -.28)
    x, y = grid(img)
    # hem trim follows the lower edge of the cloth
    below = robe & ~np.roll(robe, -4, 0) & (y > 84)
    shade(img, below, GOLD, .52 + .3 * np.sin(x * .55 - tau * t), .7)
    line_ = robe & ~np.roll(robe, -5, 0) & np.roll(robe, -4, 0) & (y > 84)
    fill(img, line_, 'robe1')

    # --- front panel: tabard with trim ---
    px = 1.3 * k * s(1, -.28)
    tab = curve([(50, 60 + top), (58, 60 + top), (59, 76), (60 + px * .6, 90), (61 + px, hem - 8),
                 (55 + px, hem - 3), (47 + px, hem - 8), (48 + px * .5, 90), (49, 76)])
    tm = poly(img, tab) & robe
    shade(img, tm, PARCH, .55 + .22 * np.sin((x - 50) * .75 + y * .06 - tau * t) - .3 * (y - 60) / 60, .7)
    inner = tm & np.roll(tm, 1, 1) & np.roll(tm, -1, 1) & np.roll(tm, 2, 0) & np.roll(tm, -2, 0)
    shade(img, tm & ~inner, GOLD, .55 + .2 * np.sin(y * .5), .6)
    # embroidered diamonds on the tabard
    for dy in (72, 80, 88):
        cx = int(54 + px * (dy - 60) / 45)
        stamp(img, cx - 1, dy, [' r ', 'rGr', ' r '], {'r': 'robe3', 'G': 'gold3'})

    # --- belt ---
    belt = robe & (y > 65.0) & (y < 69.0) & (x < 63)
    shade(img, belt, WOOD, .62 + .1 * np.sin(x), .5)
    fill(img, robe & (y > 69) & (y < 70), 'robe1')
    stamp(img, 51, 64, ['GGGGG', 'G...G', 'G.W.G', 'G...G', 'ggggg'], {'G': 'gold3', 'g': 'gold1', '.': 'wood1', 'W': 'gold4'})
    # book hanging from the belt
    bk = round(.8 * s(1, .4))
    stamp(img, 38 + bk, 69, [' k   ', '  k  ', 'rrrrrrr', 'rGrrrGr', 'rrrgrrp', 'rrgGgrp', 'rrrgrrp', 'rGrrrGr', 'rrrrrrr', ' pppppp'],
          {'r': 'blood', 'G': 'gold3', 'g': 'gold2', 'p': 'parch3', 'k': 'wood1'})
    line(img, [(37 + bk, 70), (37 + bk, 78)], 'ink')
    line(img, [(37 + bk, 79), (45 + bk, 79)], 'ink')

    # --- shoulder cape ---
    cape = curve([(42, 44 + top), (36, 51 + top), (33 + gx * .4, 60 + top + s(1, .1)), (40, 63 + top), (50, 62 + top), (60, 62 + top), (68, 58 + top), (65, 50 + top), (58, 44 + top)])
    cm = cloth(img, cape, ROBE, lambda u, v: np.sin(tau * (u * 3 - .5 * v)) * (.3 + v * .7), .56, .22, -.3)
    trim = cm & ~np.roll(cm, -2, 0) & (y > 55)
    shade(img, trim, GOLD, .62 + .22 * np.sin(x * .8), .6)
    under = np.roll(cm, 1, 0) & ~cm & robe
    fill(img, under, 'robe1')

    # --- hat back brim, face, beard ---
    hy = 34 + top
    face = poly(img, curve([(46, hy - 2), (59, hy - 2), (61, hy + 3), (62, hy + 9), (52, hy + 13), (46, hy + 10)]))
    shade(img, face, SKIN, .55 + (x - 54) * .04, .4)

    bw = 1.6 * wind
    beard = curve([(47, hy + 2), (44, hy + 9), (45 - bw * .3, hy + 20), (46 - bw + .8 * s(1, .1), hy + 29), (45 - 2 * bw + 1.6 * s(1, -.05), hy + 39),
                   (50 - 1.4 * bw + 1.2 * s(1, 0), hy + 35), (57 - .6 * bw, hy + 27), (63, hy + 18), (64, hy + 11), (58, hy + 9), (51, hy + 9), (50, hy + 2)])
    bm = cloth(img, beard, BEARD, lambda u, v: np.sin(tau * (u * 2.6 + .8 * v - .4 * t)), .6, .24, .1, .5)
    edge = np.roll(bm, 1, 0) & ~bm & (img != CLEAR) & (y > hy + 14)
    fill(img, edge, 'robe1')
    # moustache, nose, eye, brow
    stamp(img, 50, hy + 3, [
        '  sssssssss    ',
        ' ssssssssssss  ',
        ' bBBBb.bBBBb   ',
        ' b.dkd.Ndkd    ',
        '  ....nNN...   ',
        '  .c.nNNNNc.   ',
        '  cc.nNNNNNc   ',
        ' mMMMnnnnnMMm  ',
        'mMMMMMMMMMMMMm ',
        'mMMmmMMMmmMMMMm',
        'mm   mddm   mmm',
        '      mm       '],
        {'s': 'wood2', 'b': 'stone3', 'B': 'parch4', 'd': 'wood3', 'k': 'ink', 'n': 'gold1', 'N': 'parch3', '.': 'parch2', 'c': 'gold1', 'M': 'parch4', 'm': 'stone3'})

    # --- hat ---
    tipx, tipy = 25 + gx * .9 + 2.2 * s(1, .05), 17 + top + 1.8 * s(1, .2)
    cone = curve([(43, hy - 1), (44, hy - 9), (43, hy - 17), (38, hy - 23 + .5 * s(1, .1)), (31 + .8 * s(1, .1), hy - 23 + s(1, .15)), (tipx, tipy),
                  (32 + s(1, .1), hy - 27 + s(1, .15)), (40, hy - 31 + .6 * s(1, .1)), (49, hy - 29), (56, hy - 19), (61, hy - 7), (62, hy - 1)])
    hm = cloth(img, cone, ROBE, lambda u, v: np.sin(tau * (u * 1.7 + v * 2.2)) * .9, .55, .2, -.32)
    band = hm & (y > hy - 7 + .02 * (x - 52)**2) & (y < hy - 2 + .02 * (x - 52)**2)
    shade(img, band, GOLD, .68 - (x - 48) * .02, .6)
    fill(img, hm & (np.abs(y - (hy - 7.5 + .02 * (x - 52)**2)) < .6), 'robe1')
    brim = curve([(30 + gx * .3, hy + 1 + s(1, .3) * .8), (38, hy - 4), (52, hy - 4), (66, hy - 5), (75, hy - 3 + .7 * s(1, .5)), (70, hy + 1), (60, hy + 3), (48, hy + 4), (37, hy + 4)])
    br = cloth(img, brim, ROBE, lambda u, v: np.where(v < .5, .9, -.9), .5, .28, -.2)
    fill(img, br & ~np.roll(br, 1, 0), 'robe5')
    band2 = band & br
    shade(img, band2 & (y < hy - 2), GOLD, .7, .5)
    stamp(img, 56, hy - 8, ['GGGG', 'GSsG', 'GssG', 'gggg'], {'G': 'gold4', 'g': 'gold1', 'S': 'spell4', 's': 'spell2'})

    # --- staff ---
    shaft = []
    for yy in np.arange(24 + sy, staff_bottom):
        wob = .8 * np.sin(yy * .13)
        shaft.append((sx + wob, yy))
    for a, b in shaft:
        i, j = int(a), int(b)
        if 0 <= j < H:
            knot = (j * 7) % 19 == 0
            img[j, i - 1] = IDX['wood2']
            img[j, i] = IDX['gold1' if knot else 'wood3']
            img[j, i + 1] = IDX['wood1']
            if img[j, i - 2] == CLEAR: img[j, i - 2] = IDX['ink']
            if img[j, i + 2] == CLEAR: img[j, i + 2] = IDX['ink']
    ty = int(24 + sy)
    X = int(sx)
    stamp(img, X - 7, ty - 14, [
        '    kkkk      ',
        '   kwWWwk     ',
        '  kwWkkwwk    ',
        ' kwWk  kwwk   ',
        ' kwk    kwk   ',
        'kwWk    kwwk  ',
        'kwWk    kwwk  ',
        'kwWk    kwk   ',
        'kwWwk  kwwk   ',
        ' kwWwkkwwk    ',
        '  kwWwwwk     ',
        '   kwWwk      ',
        '    kGGgk     ',
        '    kGggk     ',
        '     kwwk     '],
        {'k': 'ink', 'w': 'wood2', 'W': 'wood3', 'G': 'gold3', 'g': 'gold1'})
    glow = ['spell2', 'spell3'][int(s(1) > 0)]
    stamp(img, X - 3, ty - 11, [' aa  ', 'aSba ', 'aSbb', 'abba ', 'abba ', ' aa  '], {'a': glow, 'b': 'spell3', 'S': 'spell4'})

    # --- front sleeve and hand ---
    ay = 62 - 13 * lift + top * (1 - lift)
    hand = (X, ay)
    sl = curve([(58, 50 + top), (66, 51 + top - 2 * lift), (74, ay - 5), (77, ay - 2), (77, ay + 5), (72 + .6 * s(1, .3), ay + 12 + s(1, .2)),
                (64 + 1.2 * s(1, .25), ay + 18 + 1.4 * s(1, .15) + 3 * lift), (60, ay + 10 + 8 * lift), (57, 61 + top), (56, 52 + top)])
    mouth = poly(img, curve([(74, ay - 5), (78, ay - 1), (77, ay + 6), (71, ay + 13), (72, ay + 4)]))
    sm = cloth(img, sl, ROBE, lambda u, v: np.sin(tau * (v * 2.4 - u * 1.3)), .58, .24, -.1)
    fill(img, mouth & sm, 'robe1')
    st = sm & ~np.roll(sm, -1, 1) & (y > ay - 4)
    st |= np.roll(st, -1, 1) & sm
    shade(img, st, GOLD, .6 + .25 * np.sin(y), .5)
    se = (np.roll(sm, 1, 0) | np.roll(sm, -1, 1)) & ~sm & (img != CLEAR) & (x < 73)
    fill(img, se & (y > 52), 'robe1')
    # fist closed around the staff: thumb on top, four fingers, wrist going into the sleeve
    stamp(img, X - 6, int(ay) - 5, [
        '   kkkkk   ',
        '  kPNNNnk  ',
        ' kNNNNnndk ',
        ' kNnddddddk',
        'kNNPNNNNndk',
        'knNddddddk ',
        'kNNPNNNNndk',
        'knNddddddk ',
        'knNPNNNNndk',
        ' knddddddk ',
        '  knNNNndk ',
        '   kkkkkk  '], HAND)

    outline(img, 'ink')
    return img


def sheet():
    frames = [frame(i / 8) for i in range(8)]
    frames += [frame(i / 8, 1 + i * .12, (i + 1) / 4, (i + 1) / 4) for i in range(4)]
    frames += [frame(i / 8, 1.5, 1, 1) for i in range(8)]
    return np.concatenate(frames, 1)


if __name__ == '__main__':
    save(sheet(), 'wizard.png')
