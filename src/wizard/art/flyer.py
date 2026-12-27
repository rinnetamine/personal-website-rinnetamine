"""The wizard in the air. One row per view, 8 frames each: near, middle and far side view, then flying away and flying closer.

Every size is drawn from the same outline points and rasterised at that size; no finished sprite is ever resized.
"""
import numpy as np

from px import *

W, H = 150, 116
TAU = 2 * np.pi
HAND = {'k': 'wood1', 'P': 'parch4', 'N': 'parch3', 'n': 'parch2', 'd': 'gold1'}

FACES = {
    1.: (['  sssssssss  ', ' ssssssssssss', 'mBBb.bBBBb   ', 'mm.dkd.Ndkd  ', 'mm...nNNN... ', 'mm.c.nNNNNc. ', 'mMMcnNNNNNn  ', 'MMMMMnnnMMMM ', 'MMMMMMMMMMMMm', 'mMMmmMMMmMMMm', ' mm  mddm  mm'], (6, 0)),
    .72: (['  sssssss ', 'mbBb.bBb  ', 'm.dkNdk.  ', 'm..nNNN.  ', 'mMcnNNNn  ', 'MMMMnnMMm ', 'MMMMMMMMMm', ' mm mdm m '], (4, 0)),
    .5: ([' sssss ', 'mbkNk. ', 'm.nNN. ', 'MMMnMMm', 'mMMMMm '], (3, 0)),
}
FACE_KEY = {'s': 'wood2', 'b': 'stone3', 'B': 'parch4', 'd': 'wood3', 'k': 'ink', 'n': 'gold1', 'N': 'parch3', '.': 'parch2', 'c': 'gold1', 'M': 'parch4', 'm': 'stone3'}
FISTS = {
    1.: [' kkkkkk ', 'kPNNNndk', 'kNNNnndk', 'kNdddddk', 'kPNNNNdk', 'kNdddddk', 'kPNNNNdk', 'kNnddddk', ' kkkkkk '],
    .72: [' kkkk ', 'kPNNdk', 'kNdddk', 'kPNNdk', 'kNdddk', ' kkkk '],
    .5: [' kk ', 'kPNk', 'kNdk', ' kk '],
}
GEMS = {
    1.: ['   kkkkk   ', '  kwWWWwk  ', ' kwWkkkWwk ', 'kwWkaakkWwk', 'kwkaSbakkwk', 'kwkaSbbakwk', 'kwkabbbakwk', 'kwWkabakWwk', ' kwWkkkWwk ', '  kwWWGgk  ', '   kkGgk   '],
    .72: ['  kkkk  ', ' kwWWwk ', 'kwkaakwk', 'kwaSbakk', 'kwabbakk', 'kwkaakwk', ' kwWGgk ', '  kkkk  '],
    .5: [' kkk ', 'kaSak', 'kSbak', 'kabak', ' kkk '],
}


class Pen:
    """Maps outline points (drawn on a 150x116 sheet) to one size, turned by `lean` before rasterising."""

    def __init__(self, img, size, lean=0., pivot=(72, 56)):
        self.img, self.k = img, size
        self.c, self.s = np.cos(lean), np.sin(lean)
        self.p = pivot

    def at(self, points):
        q = np.asarray(points, float) - self.p
        q = np.stack([q[..., 0] * self.c - q[..., 1] * self.s, q[..., 0] * self.s + q[..., 1] * self.c], -1)
        return q * self.k + (W / 2, H / 2)

    def cloth(self, points, ramp, folds, light=.5, amp=.26, axis=(1, 0), dither=.7):
        """folds(along, across) in sheet units, so detail thins out with size."""
        m = poly(self.img, curve(self.at(points)))
        x, y = grid(self.img)
        u, v = (x - W / 2) / self.k + self.p[0], (y - H / 2) / self.k + self.p[1]
        along = u * axis[0] + v * axis[1]
        across = -u * axis[1] + v * axis[0]
        shade(self.img, m, ramp, light + amp * folds(along, across) - .006 * (v - 56), dither)
        return m

    def trim(self, mask, dx, dy, light=.6):
        n = max(1, round(3 * self.k))
        edge = mask & ~np.roll(np.roll(mask, -dy * n, 0), -dx * n, 1)
        x, y = grid(self.img)
        shade(self.img, edge, GOLD, light + .2 * np.sin(x * .6 + y * .5), .6)

    def stamp(self, point, rows, key):
        x, y = self.at(point)
        stamp(self.img, int(x) - len(rows[0]) // 2, int(y) - len(rows) // 2, rows, key)


def staff(pen, foot, head, glow):
    a, b = pen.at(foot), pen.at(head)
    n = int(max(abs(b - a)) * 2)
    half = 2 if pen.k == 1 else 1
    for i in range(n + 1):
        x, y = a + (b - a) * i / n
        for d in range(-half, half + 1):
            i2, j2 = int(x) + d, int(y)
            if 0 <= i2 < W and 0 <= j2 < H:
                pen.img[j2, i2] = IDX['ink' if abs(d) == 2 else 'wood2' if d < 0 else 'wood3' if d == 0 else 'wood1']
    pen.stamp(head, GEMS[pen.k], {'k': 'ink', 'w': 'wood2', 'W': 'wood3', 'G': 'gold3', 'g': 'gold1', 'a': glow, 'b': 'spell3', 'S': 'spell4'})


def side(t, size, lean=-.12):
    """Flying to the right, staff held out in front, everything loose streaming back."""
    img = blank(W, H)
    pen = Pen(img, size, lean)
    s = lambda k=1, p=0.: np.sin(TAU * (k * t + p))
    glow = ['spell2', 'spell3'][int(s() > 0)]

    # far sleeve and trailing hand
    far = pen.cloth([(80, 50), (70, 60), (60, 70 + s(1, .2)), (50, 80 + 2 * s(1, .35)), (58, 84 + 2 * s(1, .4)), (72, 78), (84, 66)], ROBE, lambda a, b: np.sin(a * .4), .22, .16)
    pen.trim(far, -1, 1, .4)

    # robe: a long wave running from the belt to the hem
    n = 9
    top, bottom = [], []
    for i in range(n):
        f = i / (n - 1)
        x = 88 - 78 * f
        mid = 58 + 25 * f + 5.5 * f * np.sin(TAU * (t + f * .95))
        half = 10 + 9 * f + 1.6 * f * np.sin(TAU * (t * 1 + f * 1.7 + .3))
        top.append((x, mid - half))
        bottom.append((x + 3 * f, mid + half))
    hem = [(5 + 3 * s(1, .55), top[-1][1] + 9), (13 + 3 * s(1, .7), top[-1][1] + 17), (4 + 3 * s(1, .85), bottom[-1][1] - 8)]
    for bx, by in ((17, 6), (24, 11)):
        c = np.array(hem[1]) + (bx - 14, by - 2)
        boot = poly(img, curve(pen.at([c + (4, -5), c + (-7, -4), c + (-13, 1), c + (-8, 5), c + (4, 4)])))
        shade(img, boot, WOOD, .55, .5)
    robe = pen.cloth(top + hem + bottom[::-1], ROBE, lambda a, b: np.sin(b * .62 - a * .13 + TAU * t) * np.clip(1.25 - (a - 10) / 90, .3, 1), .47, .3, axis=(.95, -.3))
    hx = pen.at([(16, 0)])[0][0]
    x, y = grid(img)
    pen.trim(robe & (x < hx + 12 * size), -1, 0, .62)

    # tabard edge along the underside, belt, book
    tab = pen.cloth([(82, 68), (64, 73 + s(1, .5)), (40, 84 + 3 * s(1, .75)), (30, 92 + 4 * s(1, .85)), (40, 96 + 4 * s(1, .8)), (62, 84 + s(1, .55)), (82, 76)], PARCH, lambda a, b: np.sin(b * .8), .5, .16, axis=(.95, -.3))
    tab &= robe | tab
    pen.trim(tab, 0, 1, .55)
    belt = poly(img, pen.at([(76, 47), (81, 46), (86, 74), (80, 76)])) & (robe | tab)
    shade(img, belt, WOOD, .6, .5)
    pen.stamp((81, 66), {1.: ['GGGG', 'G.WG', 'G..G', 'gggg'], .72: ['GGG', 'G.g', 'ggg'], .5: ['Gg']}[size], {'G': 'gold3', 'g': 'gold1', '.': 'wood1', 'W': 'gold4'})

    # cape streaming off the shoulders
    cape = pen.cloth([(98, 46), (88, 41), (72, 41 + s(1, .2)), (54, 44 + 3 * s(1, .4)), (38, 42 + 5 * s(1, .6)), (31 + 2 * s(1, .7), 48 + 5 * s(1, .65)), (40, 57 + 5 * s(1, .6)), (58, 58 + 3 * s(1, .4)), (76, 57), (92, 57)],
                     ROBE, lambda a, b: np.sin(b * .7 + a * .1 - TAU * t), .6, .25, axis=(1, -.05))
    pen.trim(cape, -1, 1, .68)

    # beard blown back over the chest
    pen.cloth([(100, 40), (108, 46), (104, 54), (94, 60), (80, 62 + 1.5 * s(1, .3)), (64, 60 + 3 * s(1, .5)), (74, 55 + 2 * s(1, .4)), (88, 52), (95, 46)], BEARD, lambda a, b: np.sin(b * 1.0 + a * .12 - TAU * t), .66, .24, axis=(.95, -.2), dither=.5)

    # head
    rows, _ = FACES[size]
    pen.stamp((103, 40), rows, FACE_KEY)

    # hat, tip whipping behind
    tip = (42 + 3 * s(1, .1), 27 + 6 * s(1, .25))
    hat = pen.cloth([(92, 31), (84, 20), (73, 14 + s(1, .1)), (58, 17 + 2.5 * s(1, .18)), tip, (58, 11 + 2.5 * s(1, .16)), (75, 5 + s(1, .1)), (93, 8), (106, 20), (113, 31)], ROBE, lambda a, b: np.sin(a * .28 + b * .15), .57, .2)
    band = poly(img, pen.at([(89, 24), (109, 24), (113, 31), (91, 31)])) & hat
    shade(img, band, GOLD, .7, .6)
    brim = pen.cloth([(80 + s(1, .4), 33), (90, 29), (106, 29), (124, 32), (127, 35 + .6 * s(1, .2)), (112, 37), (96, 38), (84, 37)], ROBE, lambda a, b: np.where(b < 33.5, .9, -.8), .52, .26)
    fill(img, brim & ~np.roll(brim, 1, 0), 'robe5')

    # staff and near arm
    staff(pen, (100, 88 + s(1, .2)), (134, 25), glow)
    sleeve = pen.cloth([(90, 47), (100, 50), (112, 55), (117, 60), (112, 70), (102, 76 + s(1, .1)), (88, 80 + 2 * s(1, .2)), (80, 76 + 2 * s(1, .25)), (88, 66), (84, 56)], ROBE, lambda a, b: np.sin(a * .5 + b * .4), .6, .24)
    pen.trim(sleeve, 0, 1, .7)
    pen.stamp((115, 60), FISTS[size], HAND)
    outline(img)
    return img


def turn(t, closer, size=.72):
    """Banking around the corner, seen from behind (closer=False) or from the front."""
    img = blank(W, H)
    pen = Pen(img, size, .24 if not closer else -.24)
    s = lambda k=1, p=0.: np.sin(TAU * (k * t + p))
    glow = ['spell2', 'spell3'][int(s() > 0)]
    if not closer:
        staff(pen, (112, 92), (118, 14), glow)
    robe = pen.cloth([(68, 48), (62, 66), (56 + s(1, .2), 84), (46 + 3 * s(1, .4), 104 + s()), (58, 110 + 2 * s(1, .5)), (72, 106 + 2 * s(1, .7)), (84, 111 + 2 * s(1, .9)), (98, 107 + 2 * s(1, .1)), (112 + 3 * s(1, .3), 103), (102, 84), (96, 66), (92, 48)],
                     ROBE, lambda a, b: np.sin(a * (.75 - (b - 50) * .004) + TAU * t * .5) * np.clip((b - 40) / 40, .3, 1), .45, .28)
    pen.trim(robe, 0, 1)
    if closer:
        tab = pen.cloth([(75, 58), (87, 58), (90, 82), (92 + s(1, .1), 104), (80, 108 + s(1, .4)), (69 + s(1, .1), 104), (72, 82)], PARCH, lambda a, b: np.sin(a * .7), .58, .2)
        pen.trim(tab, 0, 1)
        belt = poly(img, pen.at([(65, 66), (97, 66), (98, 71), (64, 71)])) & (robe | tab)
        shade(img, belt, WOOD, .6, .5)
    else:
        belt = poly(img, pen.at([(65, 68), (97, 68), (98, 72), (64, 72)])) & robe
        shade(img, belt, WOOD, .5, .5)
    # both sleeves spread like wings
    for sg in (-1, 1):
        q = lambda dx, y: (80 + sg * dx, y)
        sl = pen.cloth([q(8, 46), q(20, 48), q(34, 54 + s(1, .2)), q(41, 60), q(39, 72 + 2 * s(1, .3)), q(30, 80 + 3 * s(1, .45)), q(24, 70), q(13, 62)], ROBE, lambda a, b: np.sin(a * .55 - b * .3), .5 + .08 * (sg < 0), .24)
        pen.trim(sl, 0, 1)
        if sg < 0 or closer:
            pen.stamp(q(41, 61), FISTS[size], HAND)
    cape = pen.cloth([(70, 43), (90, 43), (103, 52), (106 + s(1, .2), 68 + 2 * s(1, .1)), (94, 72 + 2 * s(1, .3)), (80, 70 + 2 * s(1, .5)), (66, 72 + 2 * s(1, .7)), (54 + s(1, .4), 68 + 2 * s(1, .9)), (57, 52)] if not closer else [(68, 43), (92, 43), (102, 52), (98, 60), (80, 57), (62, 60), (58, 52)],
                     ROBE, lambda a, b: np.sin(a * .6 + TAU * t * .5), .58, .24)
    pen.trim(cape, 0, 1, .68)
    if closer:
        pen.cloth([(70, 40), (90, 40), (91, 50), (86, 62), (80 + 2 * s(1, .2), 74 + s(1, .4)), (74, 62), (69, 50)], BEARD, lambda a, b: np.sin(a * 1.0 + b * .1), .66, .24, dither=.5)
        pen.stamp((80, 40), ['  ssssssss  ', ' mbBb..bBbm ', ' m.kd..dk.m ', ' m...nN...m ', ' mMcnNNncMm ', ' MMMMnnMMMM ', ' mMMMMMMMMm ', '  mm mddm m '], FACE_KEY)
        staff(pen, (46, 94), (36, 12), glow)
        pen.stamp((40, 60), FISTS[size], HAND)
    hat = pen.cloth([(68, 31), (71, 18), (74, 6 + s(1, .2)), (82 - (6 if closer else -8) + 3 * s(1, .1), -8 + 2 * s(1, .3)), (87, 6), (91, 18), (94, 31)], ROBE, lambda a, b: np.sin(a * .35 + b * .3), .55, .22)
    band = poly(img, pen.at([(69, 24), (92, 24), (94, 31), (67, 31)])) & hat
    shade(img, band, GOLD, .68, .6)
    brim = pen.cloth([(54, 34 + s(1, .2)), (66, 29), (94, 29), (106, 34 - s(1, .2)), (94, 38), (66, 38)], ROBE, lambda a, b: np.where(b < 33.5, .9, -.8), .52, .26)
    fill(img, brim & ~np.roll(brim, 1, 0), 'robe5')
    outline(img)
    return img


if __name__ == '__main__':
    rows = [lambda t: side(t, 1.), lambda t: side(t, .72), lambda t: side(t, .5), lambda t: turn(t, False), lambda t: turn(t, True)]
    save(np.concatenate([np.concatenate([row(i / 8) for i in range(8)], 1) for row in rows], 0), 'flyer.png')
