"""The ship from the sea floor, and the dragon as it looks from far away.

Every size and tilt is drawn from the same outline points and rasterised there; no finished sprite is resized or turned.
"""
import numpy as np

from px import *

TILTS = [-15, -10, -5, 0, 5, 10, 15]    # degrees, bow down is positive
SIZES = {'ship': (1., 124, 112), 'ship-mid': (.62, 78, 70), 'ship-far': (.38, 48, 43)}
LIGHTS = [(-38, -31), (39, -19)]        # stern and bow lantern


def ship(size, w, h, tilt):
    """Side view, bow to the right. (0, 0) is the waterline amidships, at (w * .43, h * .8) of the frame."""
    img = blank(w, h)
    c, s = np.cos(np.radians(tilt)), np.sin(np.radians(tilt))

    def at(points):
        q = np.asarray(points, float)
        return np.stack([q[:, 0] * c - q[:, 1] * s, q[:, 0] * s + q[:, 1] * c], -1) * size + (w * .43, h * .8)
    x, y = grid(img)
    x, y = (x - w * .43) / size, (y - h * .8) / size
    u, v = x * c + y * s, -x * s + y * c                 # back to ship units, so planks tilt with the hull

    def rope(a, b, name='wood1'):
        line(img, at([a, b]), name)

    def part(points, ramp, value, dither=.6):
        m = poly(img, at(points))
        shade(img, m, ramp, value, dither)
        return m

    def sail(mx, top, foot, half, fat):
        """A square sail, blown out towards the bow."""
        edge = [(mx - half * .8, top), (mx + half * .8, top)]
        for t in np.linspace(.1, .9, 7):
            edge.append((mx + half * (.8 + .25 * t) + fat * np.sin(t * np.pi), top + (foot - top) * t))
        edge += [(mx + half * 1.05, foot), (mx + 1, foot - 3), (mx - half * .95, foot)]
        for t in np.linspace(.9, .1, 7):
            edge.append((mx - half * (.75 + .25 * t) + fat * .55 * np.sin(t * np.pi), top + (foot - top) * t))
        f = (u - mx) / half
        m = part(edge, ['parch1', 'parch2', 'parch3', 'parch4'], .74 - .3 * f + .16 * np.sin(u * 1.1) * (size > .5) - .25 * (v - top) / (foot - top) + .1, .8)
        fill(img, m & ~np.roll(m, -1, 0), 'parch1')
        rope((mx - half - 1, top - .5), (mx + half + 1, top - .5), 'wood2')

    # masts and rigging behind the sails
    for mx, top in ((-25, -56), (0, -80), (24, -64)):
        for d in (-.5, .5):
            rope((mx + d, -10), (mx + d, top), 'wood2' if d < 0 else 'wood3')
    if size > .5:
        for a, b in (((-40, -26), (-25, -54)), ((-14, -12), (0, -76)), ((13, -12), (0, -76)), ((12, -12), (24, -61)), ((35, -15), (24, -61)), ((-34, -20), (-25, -50))):
            rope(a, b)
    rope((38, -15), (58, -25), 'wood3')
    rope((57, -25), (24, -62))
    part([(56, -25), (25, -58), (30, -20)], ['parch1', 'parch2', 'parch3'], .7 - .02 * (v + 40), .7)
    sail(-25, -52, -27, 9, 4)
    sail(0, -76, -52, 11, 5)
    sail(0, -49, -17, 14, 7)
    sail(24, -60, -41, 9, 4)
    sail(24, -38, -18, 11, 6)
    # pennant
    part([(0, -86), (-9, -84), (-18, -86), (-16, -83), (-19, -80), (-9, -80), (0, -82)], ['robe3', 'robe4', 'robe5'], .5 + .4 * np.sin(u * .5), .5)
    rope((0, -78), (0, -86), 'wood2')

    # hull: high stern, sweeping up again to the bow
    hull = [(-42, -28), (-30, -26), (-27, -15), (-10, -11), (12, -11), (26, -14), (40, -19), (38, -10), (31, 2), (22, 9), (0, 11), (-24, 10), (-34, 4), (-38, -8)]
    plank = np.floor(v / 3.4 + .012 * u**2 / 4)
    m = part(hull, ['ink', 'wood1', 'wood2', 'wood3', 'gold1'], .66 - .028 * (v + 8) - .24 * ((v / 3.4 + .003 * u**2) % 1 < .3) - .003 * u + .05 * np.sin(plank * 9), .6)
    trim = m & ~np.roll(m, max(1, round(1.8 * size)), 0)
    fill(img, trim, 'gold2')
    if size > .5:
        fill(img, np.roll(trim, max(2, round(5 * size)), 0) & m, 'gold1')
    for gx in (-20, -10, 0, 10, 20):
        g = (np.abs(u - gx) < 1.7) & (np.abs(v + 4) < 1.7) & m
        fill(img, g, 'ink')
    for gx in (-37, -32):
        fill(img, (np.abs(u - gx) < 1.8) & (np.abs(v + 16) < 2.6) & m, 'gold4' if gx < -34 else 'gold3')
    outline(img)
    # lanterns
    for a, b in LIGHTS:
        (px_, py_), = at([(a, b)]).astype(int)
        if size > .5:
            stamp(img, px_ - 2, py_ - 4, [' kkk ', 'kgGgk', 'kGWGk', 'kGWGk', 'kgGgk', ' kkk '], {'k': 'ink', 'g': 'gold2', 'G': 'gold3', 'W': 'gold4'})
        else:
            stamp(img, px_ - 1, py_ - 2, ['gG', 'GW', 'gG'], {'g': 'gold2', 'G': 'gold3', 'W': 'gold4'})
    return img


def far_dragon(beat, squash):
    """Flying to the right. squash narrows it as it comes round the ends of its circle."""
    w, h = 84, 64
    img = blank(w, h)
    t = beat / 8 * 2 * np.pi
    lift = np.sin(t)

    def at(points):
        return np.asarray(points, float) * (squash, 1) + (w / 2, h / 2 + 3 - 2 * lift)
    x, y = grid(img)

    def wing(dx, ramp, k):
        tip = -29 * lift * k - 5
        pts = [(7 + dx, -3), (3 + dx, tip * .62 - 4), (-15 + dx, tip - 4), (-14 + dx, tip * .62 + 3), (-21 + dx, tip * .45 + 4), (-16 + dx, tip * .25 + 4), (-17 + dx, 3), (-6 + dx, 1)]
        m = poly(img, at(pts))
        shade(img, m, ramp, .6 + .3 * np.sin((x + y * .4) * .9), .7)
        line(img, at([pts[0], pts[1], pts[2]]), 'gold1')
        return m
    wing(3, ['wood1', 'wood2'], .8)
    body = curve([(-36, 5), (-26, 3), (-16, 3), (-6, 1), (4, 0), (12, -4), (19, -8), (25, -8)], False, 10)
    r = np.interp(np.linspace(0, 1, len(body)), [0, .25, .5, .62, .78, .92, 1], [.5, 1.3, 3.4, 4.2, 2.4, 2., 1.6])
    for (a, b), q in zip(at(body + [0, 0]), r):
        b += 0
        d = np.hypot((x - a) / max(squash, .7), y - b)
        z = d < q
        shade(img, z, ['wood2', 'blood', 'blood', 'gold1'], .5 - (y - b) / q * .4, .6)
    head = poly(img, at([(23, -12), (27, -11), (35, -8), (34, -6), (26, -5), (22, -6)]))
    fill(img, head, 'blood')
    line(img, at([(24, -12), (18, -15)]), 'parch3')
    line(img, at([(28, -5), (33, -4)]), 'gold1')
    for lx in (-9, 5):
        line(img, at([(lx, 3), (lx - 4, 8)]), 'blood')
    wing(0, ['wood2', 'blood', 'blood'], 1)
    return img


if __name__ == '__main__':
    for name, (size, w, h) in SIZES.items():
        save(np.concatenate([ship(size, w, h, a) for a in TILTS], 1), name + '.png')
    save(np.concatenate([np.concatenate([far_dragon(b, q) for b in range(8)], 1) for q in (1., .72, .42)], 0), 'dragon-far.png')
