"""update318 (jj 8.12): „ikonka kokpitu — ten fotel słaby, powinna być kierownicza sterownica taka, jak w kokpicie mamy;
tak samo silnik powinien być jako silnik od razu rozumiany po ikonce".

Redraws the inside of art/icon_piloting.png (a yoke: two grips up, the bar, the hub, the column) and art/icon_engines.png
(a thruster: the chamber, the flared bell, its flame), keeping each icon's dashed ring. White on transparent, tinted by
the game (Renderer.drawSystemIcon). Drawn 4x and brought down, so the edges are smooth.

Run from the repo root: python3 -I tools/icons_v318/icons.py
"""
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ART = Path('art')
S = 4                      # supersampling
N = 64
INNER = 24.3               # what of the old icon inside this radius goes (the ring stays)
RING_FROM = 'icon_shields.png'


def ring_of(name):
    im = Image.open(ART / RING_FROM).convert('RGBA')          # the same dashed ring on every icon: the shield's has nothing near it
    a = np.array(im)
    yy, xx = np.mgrid[0:N, 0:N]
    d = np.hypot(xx - (N - 1) / 2, yy - (N - 1) / 2)
    a[d < INNER] = 0
    return Image.fromarray(a, 'RGBA')


def canvas():
    return Image.new('L', (N * S, N * S), 0)


def P(x, y):
    return (x * S, y * S)


def yoke():
    m = canvas(); d = ImageDraw.Draw(m)
    W = 255
    # the column, from the hub down into the console
    d.rounded_rectangle([P(29.6, 33), P(34.4, 47)], radius=1.2 * S, fill=W)
    d.rounded_rectangle([P(25, 45.5), P(39, 49)], radius=1.5 * S, fill=W)          # the base plate
    # the bar: a shallow U from grip to grip
    d.rounded_rectangle([P(15, 27.5), P(49, 33)], radius=2.6 * S, fill=W)
    # the grips, up and a little outward
    for sx in (-1, 1):
        cx = 32 + sx * 14.5
        poly = [P(cx - 3.2, 31), P(cx + 3.2, 31), P(cx + 3.2 + sx * 0.8, 17.5), P(cx - 3.2 + sx * 0.8, 17.5)]
        d.polygon(poly, fill=W)
        d.ellipse([P(cx - 3.2 + sx * 0.8, 15.5), P(cx + 3.2 + sx * 0.8, 20)], fill=W)   # the round top of a grip
        # the thumb button, cut out
        d.ellipse([P(cx - 1.1 + sx * 0.7, 18.2), P(cx + 1.1 + sx * 0.7, 20.4)], fill=0)
    # the hub, a ring
    d.ellipse([P(26.2, 24.6), P(37.8, 36.2)], fill=W)
    d.ellipse([P(29.4, 27.8), P(34.6, 33)], fill=0)
    d.ellipse([P(30.9, 29.3), P(33.1, 31.5)], fill=W)
    return m


def engine():
    """A thruster seen from the side, as on her hull: the nacelle with its ribs, the flared bell, three tongues of flame."""
    m = canvas(); d = ImageDraw.Draw(m)
    W = 255
    d.rounded_rectangle([P(31, 25), P(51, 39)], radius=3.5 * S, fill=W)             # the nacelle
    for rx in (37, 43):                                                              # its ribs
        d.rectangle([P(rx, 26), P(rx + 1.3, 38)], fill=0)
    d.polygon([P(32, 27.5), P(32, 36.5), P(23, 42), P(23, 22)], fill=W)              # the bell, flaring aft
    d.line([P(27.4, 25), P(27.4, 39)], fill=0, width=int(1.1 * S))                   # its band

    def leaf(x0, y0, x1, y1, w):                                                     # a tongue of flame, x0 at the bell
        pts = []
        for i in range(17):
            t = i / 16
            off = w * math.sin(math.pi * t) * (1 - 0.55 * t)
            pts.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t - off))
        low = []
        for i in range(17):
            t = i / 16
            off = w * math.sin(math.pi * t) * (1 - 0.55 * t)
            low.append((x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + off))
        d.polygon([P(*q) for q in pts] + [P(*q) for q in reversed(low)], fill=W)
    leaf(21.2, 32, 8, 32, 5.2)
    leaf(21.2, 25.2, 12, 22.4, 2.7)
    leaf(21.2, 38.8, 12, 41.6, 2.7)
    d.polygon([P(20.2, 30.2), P(20.2, 33.8), P(14.5, 32)], fill=0)                   # the hot core, cut out
    return m


def compose(name, draw):
    ring = ring_of(name)
    big = draw()
    small = big.resize((N, N), Image.LANCZOS)
    out = Image.new('RGBA', (N, N), (255, 255, 255, 0))
    out.putalpha(small)
    out = Image.alpha_composite(ring, out)
    out.save(ART / name)


def main():
    compose('icon_piloting.png', yoke)
    compose('icon_engines.png', engine)
    print('icons: piloting (yoke), engines (thruster)')


if __name__ == '__main__':
    main()
