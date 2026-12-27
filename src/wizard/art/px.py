"""Shared pixel helpers. Images are arrays of palette indexes, so nothing can leave the master palette."""
import json
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[2] / 'public' / 'wizard'
PALETTE = json.loads((HERE.parent / 'palette.json').read_text())
NAMES = list(PALETTE)
assert len(NAMES) <= 32
IDX = {name: i for i, name in enumerate(NAMES)}
CLEAR = 255

STONE = ['ink', 'night1', 'night2', 'night3', 'night4', 'stone1', 'stone2', 'stone3', 'stone4']
ROBE = ['robe1', 'robe2', 'robe3', 'robe4', 'robe5']
WOOD = ['ink', 'wood1', 'wood2', 'wood3', 'gold1']
GOLD = ['wood2', 'wood3', 'gold1', 'gold2', 'gold3', 'gold4']
PARCH = ['wood2', 'parch1', 'parch2', 'parch3', 'parch4']
SKIN = ['wood3', 'gold1', 'parch2', 'parch3']
BEARD = ['stone1', 'stone2', 'stone3', 'stone4', 'parch4']
MOSS = ['ink', 'moss1', 'moss2']
SPELL = ['spell1', 'spell2', 'spell3', 'spell4']
BLOOD = ['wood1', 'wood2', 'blood']

BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 + 1 / 32


def blank(w, h):
    return np.full((h, w), CLEAR, np.uint8)


def grid(img):
    h, w = img.shape
    y, x = np.mgrid[0:h, 0:w]
    return x + .5, y + .5


def shade(img, mask, ramp, value, dither=1.0):
    """Paint mask with ramp[value * len], ordered-dithered between steps."""
    h, w = img.shape
    b = np.tile(BAYER, (h // 4 + 1, w // 4 + 1))[:h, :w]
    v = np.broadcast_to(value, img.shape) * (len(ramp) - 1)
    i = np.clip(np.floor(v + .5 + (b - .5) * dither), 0, len(ramp) - 1).astype(int)
    lut = np.array([IDX[n] for n in ramp], np.uint8)
    img[mask] = lut[i][mask]


def fill(img, mask, name):
    img[mask] = IDX[name]


def curve(points, closed=True, steps=14):
    """Catmull-Rom through points."""
    p = np.array(points, float)
    n = len(p)
    out = []
    for i in range(n if closed else n - 1):
        a, b, c, d = (p[(i + k) % n] if closed else p[min(max(i + k, 0), n - 1)] for k in (-1, 0, 1, 2))
        t = np.linspace(0, 1, steps, endpoint=False)[:, None]
        out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t**2 + (3 * b - a - 3 * c + d) * t**3))
    if not closed:
        out.append(p[-1:])
    return np.concatenate(out)


def poly(img, points):
    """Even-odd polygon mask sampled at pixel centres."""
    x, y = grid(img)
    p = np.asarray(points, float)
    q = np.roll(p, -1, 0)
    inside = np.zeros(img.shape, bool)
    for (x1, y1), (x2, y2) in zip(p, q):
        if y1 == y2:
            continue
        inside ^= ((y1 > y) != (y2 > y)) & (x < (x2 - x1) * (y - y1) / (y2 - y1) + x1)
    return inside


def outline(img, name='ink', mask=None):
    """One-pixel outline around opaque pixels (or a mask)."""
    m = (img != CLEAR) if mask is None else mask
    g = np.pad(m, 1)
    edge = (g[:-2, 1:-1] | g[2:, 1:-1] | g[1:-1, :-2] | g[1:-1, 2:]) & ~m
    img[edge & (img == CLEAR)] = IDX[name]


def line(img, points, name):
    h, w = img.shape
    pts = [(int(np.floor(x)), int(np.floor(y))) for x, y in points]
    for (x, y), (x2, y2) in zip(pts, pts[1:] or pts):
        n = max(abs(x2 - x), abs(y2 - y), 1)
        for i in range(n + 1):
            a, b = round(x + (x2 - x) * i / n), round(y + (y2 - y) * i / n)
            if 0 <= a < w and 0 <= b < h:
                img[b, a] = IDX[name]


def stamp(img, x, y, rows, key):
    """Hand-placed pixels: rows of characters looked up in key."""
    for j, row in enumerate(rows):
        for i, c in enumerate(row):
            if c in key and 0 <= y + j < img.shape[0] and 0 <= x + i < img.shape[1]:
                img[y + j, x + i] = IDX[key[c]]


def paste(img, sprite, x, y):
    h, w = sprite.shape
    x0, y0 = max(x, 0), max(y, 0)
    x1, y1 = min(x + w, img.shape[1]), min(y + h, img.shape[0])
    s = sprite[y0 - y:y1 - y, x0 - x:x1 - x]
    d = img[y0:y1, x0:x1]
    d[s != CLEAR] = s[s != CLEAR]


def noise(w, h, cell, seed):
    """Smooth value noise, 0..1."""
    r = np.random.default_rng(seed).random((h // cell + 3, w // cell + 3))
    y, x = np.mgrid[0:h, 0:w] / cell
    i, j = y.astype(int), x.astype(int)
    fy, fx = y - i, x - j
    fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
    return (r[i, j] * (1 - fx) + r[i, j + 1] * fx) * (1 - fy) + (r[i + 1, j] * (1 - fx) + r[i + 1, j + 1] * fx) * fy


def to_image(img):
    im = Image.fromarray(np.where(img == CLEAR, len(NAMES), img).astype(np.uint8), 'P')
    im.putpalette([int(PALETTE[n][k:k + 2], 16) for n in NAMES for k in (1, 3, 5)] + [0, 0, 0])
    im.info['transparency'] = len(NAMES)
    return im


def save(img, name):
    OUT.mkdir(parents=True, exist_ok=True)
    to_image(img).save(OUT / name, transparency=len(NAMES), optimize=True)
