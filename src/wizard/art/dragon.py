"""The dragon's hand-shaped parts: head, wings, claws. Its body is a tube drawn by dragon.ts, in the same colours."""
import numpy as np

from px import *

HIDE = ['ink', 'wood1', 'wood2', 'blood', 'blood', 'gold1', 'gold2']
HORN = ['wood2', 'parch1', 'parch2', 'parch3', 'parch4']
SKINS = ['wood1', 'wood2', 'blood', 'blood', 'gold1']


def head(angle, look):
    """Facing left, turned up by `angle` degrees. look: 0 asleep, 1 eye open, 2 roaring. The neck joins at the centre."""
    s = 150
    img = blank(s, s)
    x, y = grid(img)
    c, n = np.cos(np.radians(angle)), np.sin(np.radians(angle))
    # screen -> head space, so everything below is written for a level head
    u = (x - s / 2) * c + (y - s / 2) * n + 72
    v = -(x - s / 2) * n + (y - s / 2) * c + 40
    tilt = np.array([[c, -n], [n, c]])
    at = lambda pts: (np.asarray(pts, float) - (72, 40)) @ tilt.T + s / 2
    gape = 13 if look == 2 else 0
    drop = lambda pts: [(a, b + gape * np.clip((60 - a) / 46, 0, 1)) for a, b in pts]
    light = lambda base, cx, cy, r: base - .34 * (((x - at([(cx, cy)])[0][0]) * .35 + (y - at([(cx, cy)])[0][1]) * .9) / r)

    def part(pts, ramp, value, smooth=True, dither=.7):
        m = poly(img, curve(at(pts)) if smooth else at(pts))
        shade(img, m, ramp, value, dither)
        edge = m & ~(np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1))
        fill(img, edge, 'ink')
        return m

    bone = .72 + .2 * np.sin(u * .9 + v * .5)
    part([(56, 20), (64, 10), (78, 5), (94, 9), (80, 11), (70, 20), (64, 26)], HORN, bone - .3)
    for pts in ([(66, 44), (90, 47), (70, 54)], [(66, 34), (94, 36), (70, 46)], [(62, 50), (80, 60), (60, 60)]):
        part(pts, HIDE, .5 + .1 * np.sin(v), False)
    if look == 2:
        part([(14, 44), (60, 44), (56, 56), (22, 58)], ['ink', 'wood1', 'blood'], .5 - .02 * (30 - u), False)
    jaw = part(drop([(10, 48), (24, 47), (44, 48), (62, 46), (66, 54), (54, 61), (36, 58), (20, 55), (12, 53)]), HIDE, light(.44, 38, 52, 14))
    chin = jaw & (v - gape * np.clip((60 - u) / 46, 0, 1) > 53)
    shade(img, chin & (img != IDX['ink']), HORN, .42 + .16 * np.sin(u * 1.2), .6)
    skull = part([(4, 40), (4, 33), (11, 29), (19, 31), (30, 28), (37, 21), (47, 16), (60, 17), (72, 24), (80, 36), (78, 48), (64, 51), (48, 47), (34, 48), (18, 48), (8, 47)], HIDE,
                 light(.6, 42, 33, 22) + .1 * (np.sin(u * 1.25 + np.floor(v / 4) * 2.2) * np.sin(v * 1.55) * (u > 26)))
    # brow and cheek ridges
    part([(28, 28), (36, 20), (48, 17), (56, 22), (46, 24), (38, 27)], HIDE, .84 - .02 * (v - 16))
    part([(50, 40), (62, 34), (74, 40), (64, 46)], HIDE, light(.7, 62, 40, 9))
    part([(50, 20), (56, 9), (68, 1), (86, -1), (100, 5), (84, 6), (72, 11), (63, 23)], HORN, bone)
    part([(24, 29), (28, 22), (31, 28)], HORN, .8, False)
    part([(14, 30), (18, 24), (21, 30)], HORN, .8, False)
    near = lambda a, b, r, k=1.: np.hypot(u - a, (v - b) * k) < r
    fill(img, near(9, 36, 2.6, 1.5), 'ink')
    fill(img, near(9, 33.6, 1.8, 1.6) & skull, 'gold2')
    # teeth
    for i, a in enumerate(range(9, 48, 5)):
        z = (np.abs(u - a) < 1.9 * (1 - np.clip((v - 46.5) / (6 if i % 3 == 0 else 4), 0, 1))) & (v > 46.5) & (v < 53)
        fill(img, z, 'parch4')
        if gape and a > 9:
            q = v - gape * np.clip((60 - u) / 46, 0, 1)
            fill(img, (np.abs(u - a - 2) < 1.7 * np.clip((q - 43) / 5, 0, 1)) & (q > 43) & (q < 49), 'parch3')
    # eye
    if look:
        eye = np.hypot((u - 42) / 6.2, (v - 30 - (u - 42) * -.12) / 3.6) < 1
        fill(img, np.hypot((u - 42) / 7.6, (v - 30) / 5) < 1, 'ink')
        fill(img, eye, 'gold3')
        fill(img, eye & (v < 29.5), 'gold4')
        fill(img, eye & (np.abs(u - 41) < 1.1), 'ink')
    else:
        lid = np.abs(v - 30 - 2.6 * (1 - ((u - 42) / 7)**2))
        fill(img, (np.abs(u - 42) < 7) & (v > 26) & (v < 33), 'blood')
        fill(img, (np.abs(u - 42) < 7) & (lid < 1), 'ink')
    outline(img)
    return img


def wing(t):
    """One beat in 8 frames, flying left. The shoulder is at (40, 196)."""
    w, h = 240, 316
    img = blank(w, h)
    x, y = grid(img)
    a = np.radians(18 + 56 * np.cos(2 * np.pi * t))
    lag = np.radians(18 * np.sin(2 * np.pi * t))
    s = np.array([40., 196.])
    ray = lambda ang, r: np.array([np.cos(ang), -np.sin(ang)]) * r
    wrist = s + ray(a + .45, 68) * (.8, 1)
    tips = [wrist + ray(a * k + off + lag, r) for k, off, r in ((1.05, .3, 110), (.86, -.04, 122), (.6, -.4, 110), (.3, -.75, 92))]
    root = s + (76, 16)
    edge = [s, wrist, tips[0]]
    for p, q in zip(tips, tips[1:] + [root]):
        mid = (p + q) / 2
        edge += [mid + (wrist - mid) * .2, q]
    m = poly(img, edge)
    ang = np.arctan2(-(y - wrist[1]), x - wrist[0])
    d = np.hypot(x - wrist[0], y - wrist[1])
    shade(img, m, SKINS, .62 + .16 * np.sin(ang * 13) - .0017 * d + .12 * np.cos(2 * np.pi * t) * -1, .9)
    fill(img, m & ~(np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1)), 'ink')

    def bone(p, q, thick):
        k = int(np.abs(q - p).max() * 2) + 1
        for i in range(k + 1):
            c = p + (q - p) * i / k
            r = thick * (1 - .6 * i / k)
            z = np.hypot(x - c[0], y - c[1])
            fill(img, (z < r + 1) & (z >= r) & (img != IDX['gold1']) & (img != IDX['gold2']), 'ink')
            fill(img, z < r, 'gold1')
            fill(img, (z < r) & (y < c[1] - r * .2), 'gold2')
    for tip in tips:
        bone(wrist, tip, 2.3)
    bone(s, wrist, 5.6)
    for k in range(3):
        fill(img, np.hypot(x - wrist[0] + 2 + k, y - wrist[1] + 3 + 2 * k) < 2.6 - .7 * k, 'parch3')
    outline(img)
    return img


def folded():
    """A wing folded along the flank: elbow up at the left, fingers swept back and down to the right."""
    img = blank(136, 92)
    x, y = grid(img)
    wrist = np.array([16., 10.])
    tips = [(132, 50), (118, 66), (96, 78), (66, 84)]
    edge = [(8, 16), (14, 4), (26, 5), (70, 14), (104, 30)]
    for a, b in zip(tips, tips[1:]):
        m = (np.array(a) + b) / 2
        edge += [a, tuple(m + (wrist - m) * .1)]
    edge += [tips[-1], (44, 66), (26, 58), (12, 36)]
    m = poly(img, edge)
    ang = np.arctan2(y - wrist[1], x - wrist[0])
    shade(img, m, SKINS, .66 + .26 * np.sin(ang * 23) - .005 * (y - 8), .8)
    fill(img, m & ~(np.roll(m, 1, 0) & np.roll(m, -1, 0) & np.roll(m, 1, 1) & np.roll(m, -1, 1)), 'ink')
    for q in tips + [(14, 54)]:
        for k in np.linspace(0, 1, 260):
            c = (wrist[0] + (q[0] - wrist[0]) * k, wrist[1] + (q[1] - wrist[1]) * k - 9 * np.sin(np.pi * k) * (q[0] > 40))
            r = 3 - 1.7 * k if q[0] > 40 else 4.4
            z = np.hypot(x - c[0], y - c[1])
            fill(img, (z >= r) & (z < r + 1) & (y > c[1]) & (img != IDX['gold1']) & (img != IDX['gold2']) & m, 'ink')
            fill(img, z < r, 'gold1')
            fill(img, (z < r) & (y < c[1] - .4), 'gold2')
    fill(img, poly(img, [(12, 8), (20, 6), (10, 0)]), 'parch3')
    outline(img)
    return img


def claw():
    img = blank(46, 34)
    x, y = grid(img)
    for i, cx in enumerate((10, 20, 30)):
        toe = poly(img, curve([(cx - 5, 10), (cx + 5, 8), (cx + 6, 20), (cx + 1, 26), (cx - 6, 22)]))
        shade(img, toe, HIDE, .78 - .02 * (y - 8) - .03 * (x - cx), .6)
        fill(img, toe & (np.abs(x - cx - 5) < .8), 'ink')
        nail = poly(img, [(cx - 5, 21), (cx + 2, 23), (cx - 4, 33)])
        shade(img, nail, HORN, .95 - .05 * (y - 21), .5)
    wrist = poly(img, curve([(10, 8), (22, 2), (40, 1), (45, 10), (38, 18), (22, 13)]))
    shade(img, wrist, HIDE, .76 - .03 * (y - 2) + .08 * np.sin(x * 1.2) * np.sin(y * 1.3), .7)
    outline(img)
    return img


if __name__ == '__main__':
    save(np.concatenate([head(0, 0), head(0, 1)] + [head(a, 2) for a in range(-60, 91, 15)], 1), 'dragon-head.png')
    save(np.concatenate([wing(i / 8) for i in range(8)], 1), 'dragon-wing.png')
    save(folded(), 'dragon-folded.png')
    save(claw(), 'dragon-claw.png')
