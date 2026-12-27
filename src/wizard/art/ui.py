"""Title lettering, start plaque and cursors."""
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from px import *

FONT = str(HERE / 'fonts' / 'new-rocker-latin-400-normal.woff2')


def word(text, size):
    """Lettering drawn at 8x and reduced to hard single pixels."""
    f = ImageFont.truetype(FONT, size * 8)
    x0, y0, x1, y1 = f.getbbox(text)
    im = Image.new('L', (x1 - x0 + 64, y1 - y0 + 64))
    ImageDraw.Draw(im).text((32 - x0, 32 - y0), text, font=f, fill=255)
    return np.array(im.resize((im.width // 8, im.height // 8), Image.BOX)) > 118


def title():
    a, b = word('Wizard', 50), word('Tower', 50)
    w, h = 176, 104
    m = np.zeros((h, w), bool)
    m[3:3 + a.shape[0], 1:1 + a.shape[1]] |= a[:h - 3, :w - 1]
    y = 49
    x = w - 7 - b.shape[1]
    m[y:y + b.shape[0], x:x + b.shape[1]] |= b[:h - y]
    img = blank(w, h)
    gx, gy = grid(img)

    # inner distance, for a chiselled bevel
    depth = np.zeros((h, w))
    e = m.copy()
    for i in range(4):
        depth += e
        p = np.pad(e, 1)
        e = p[1:-1, 1:-1] & p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:]
    dy, dx = np.gradient(np.pad(depth, 1))
    slope = (dx + dy)[1:-1, 1:-1]
    line_y = np.where(gy < 48, gy - 6, gy - 52) / 38
    v = .98 - .62 * np.clip(line_y, 0, 1) + .2 * slope
    v = np.where((line_y > .5) & (line_y < .58), v - .22, v)
    shade(img, m, ['gold1', 'gold2', 'gold3', 'gold4'], v, .8)

    # extrusion, then outline
    body = m.copy()
    for i, c in enumerate(['wood3', 'wood2', 'wood1']):
        d = np.zeros_like(m)
        d[i + 1:] = m[:h - i - 1]
        fill(img, d & ~body, c)
        body |= d
    outline(img, 'ink')
    outline(img, 'ink')

    # flourish to the left of the second word
    fy = 75
    fl = blank(w, h)
    line(fl, [(4, fy), (x - 9, fy)], 'gold2')
    line(fl, [(4, fy + 1), (x - 9, fy + 1)], 'wood3')
    stamp(fl, 1, fy - 2, ['  a  ', ' aba ', 'ab ba', ' aba ', '  a  '], {'a': 'gold2', 'b': 'gold4'})
    stamp(fl, (x - 9) // 2 - 4, fy - 5, ['     a     ', '    aba    ', '   ab ba   ', '  ab s ba  ', ' ab sSs ba ', 'ab sSSSs ba', ' ab sSs bc ', '  ab s bc  ', '   ab bc   ', '    abc    ', '     c     '],
          {'a': 'gold3', 'b': 'gold1', 'c': 'wood3', 's': 'robe4', 'S': 'robe5'})
    outline(fl, 'ink')
    keep = img != CLEAR
    fl[keep] = img[keep]
    return fl


def plaque(lit):
    """Nine-slice button: brass frame riveted onto dark stone. Slice is 9."""
    s = 27
    img = blank(s, s)
    y, x = np.mgrid[0:s, 0:s]
    d = np.minimum(np.minimum(x, y), np.minimum(s - 1 - x, s - 1 - y))
    tl = x + y < s - 1
    rings = [('ink', 'ink'), ('gold3', 'wood3'), ('gold2', 'gold1'), ('wood2', 'wood2'), ('ink', 'ink'), ('night1', 'stone1'), ('night2', 'night4')]
    if lit:
        rings = [('ink', 'ink'), ('gold4', 'gold1'), ('gold3', 'gold2'), ('spell2', 'spell2'), ('spell1', 'spell1'), ('spell1', 'spell2'), ('night3', 'spell1')]
    for i, (a, b) in enumerate(rings):
        fill(img, (d == i) & tl, a)
        fill(img, (d == i) & ~tl, b)
    fill(img, d >= len(rings), 'night3' if not lit else 'night4')
    # corner bosses
    boss = [' kkkkk ', 'kGGGgok', 'kGWGgok', 'kGGggok', 'kggggok', 'kooooDk', ' kkkkk ']
    for cx in (0, s - 7):
        for cy in (0, s - 7):
            stamp(img, cx, cy, boss, {'k': 'ink', 'G': 'gold3', 'W': 'gold4', 'g': 'gold2', 'o': 'gold1', 'D': 'wood3'})
    for cx in (0, s - 1):
        for cy in (0, s - 1):
            img[cy, cx] = CLEAR
    return img


def cursor(lit):
    img = blank(16, 16)
    stamp(img, 0, 0, [
        'kk             ', 'kWk            ', 'kWGk           ', 'kWGGk          ', 'kWGGgk         ', 'kWGGggk        ', 'kWGGgggk       ', 'kWGGggggk      ',
        'kWGggoooook    ', 'kWgokkkkkk     ', 'kWok tTk       ', 'kok  ktTk      ', 'kk    ktTk     ', '       ktk     ', '        k      '],
        {'k': 'ink', 'W': 'spell4' if lit else 'gold4', 'G': 'spell3' if lit else 'gold3', 'g': 'spell2' if lit else 'gold2', 'o': 'spell1' if lit else 'gold1', 't': 'wood3', 'T': 'wood2'})
    return img


if __name__ == '__main__':
    save(title(), 'title.png')
    save(plaque(False), 'plaque.png')
    save(plaque(True), 'plaque-lit.png')
    # CSS cursors cannot be scaled, so bake one per grid size
    for k in (2, 3, 4):
        for lit in (False, True):
            save(cursor(lit).repeat(k, 0).repeat(k, 1), f"cursor{'-lit' if lit else ''}-{k}x.png")
