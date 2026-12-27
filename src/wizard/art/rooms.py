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


HALL = ['        GG        ', '      GGWWGG      ', '    GGWGGGGWGG    ', '  GGGGGGGGGGGGGG  ', '  gggggggggggggg  ', '   GW  GW  GW     '[:18], '   Gg  Gg  Gg  Gg '[:18], '   Gg  Gg  Gg  Gg '[:18], '   Gg  Gg  Gg  Gg '[:18], '   Gg  Gg  Gg  Gg '[:18], '  GGGGGGGGGGGGGG  ', ' GWGGGGGGGGGGGGGg ', ' gggggggggggggggg ']
HALL[5] = HALL[6]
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


CHEVRON = ['     GG     ', '    GWWG    ', '   GWGGgg   ', '  GWGggogg  ', ' GWGgo  ogg ', 'GWGgo    ogg', 'GGgo      og', 'gg         o']


def icon(rows):
    img = blank(18, 18)
    stamp(img, 1, 1, rows, {'G': 'gold3', 'W': 'gold4', 'g': 'gold2', 'o': 'gold1', 's': 'stone2', 'S': 'stone3', 'k': 'ink', 'p': 'parch3', 'P': 'parch4', 'q': 'parch1', 'r': 'robe4', 'R': 'robe5'})
    outline(img)
    return img


if __name__ == '__main__':
    save(summit(), 'room-summit.png')
    for name, img in {
        'circle': circle(), 'rune-email': rune(LETTER), 'rune-linkedin': rune(CHAIN), 'rune-github': rune(FORK),
        'page': page_frame(), 'scroll': scroll_frame(), 'slot': slot(False), 'slot-lit': slot(True),
        'up': icon(['            '] * 4 + CHEVRON), 'down': icon(['            '] * 4 + CHEVRON[::-1]),
    }.items():
        save(img, f'{name}.png')
