#!/usr/bin/env python3
"""update394: the two modules that had no icon of their own — the tractor (a letter from the font) and the hangar — drawn in the
set's manner: a white picture in the same dashed ring (taken from icon_medbay.png), 128 x 128.  python3 tools/v394/icons.py"""
import os, math
import cairocffi as cairo
import numpy as np
import cv2
ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art')
N = 128


def ring():
    a = cv2.imread(os.path.join(ART, 'icon_medbay.png'), -1)[..., 3]
    a = cv2.resize(a, (N, N), interpolation=cv2.INTER_CUBIC)
    y, x = np.mgrid[0:N, 0:N]
    r = np.hypot(x - N / 2 + .5, y - N / 2 + .5) / N
    return np.where(r > .405, a, 0).astype(np.uint8)


def picture(draw):
    s = cairo.ImageSurface(cairo.FORMAT_A8, N, N)
    c = cairo.Context(s)
    c.scale(N / 64, N / 64)
    c.set_line_cap(cairo.LINE_CAP_BUTT)
    c.set_line_join(cairo.LINE_JOIN_MITER)
    draw(c)
    s.flush()
    return np.frombuffer(bytes(s.get_data()), np.uint8).reshape(N, s.get_stride())[:, :N]


def tractor(c):
    """a horseshoe magnet, its two poles, and what it pulls"""
    c.set_line_width(7.4)
    c.arc(32, 25.5, 11, math.pi, 2 * math.pi)
    c.stroke()
    for x in (21, 43):
        c.rectangle(x - 3.7, 25, 7.4, 8.6)          # a leg
        c.rectangle(x - 3.7, 35.6, 7.4, 5.2)        # its pole, a gap above it
        c.fill()
    for x, top, h in ((21, 44, 6.5), (32, 38, 12.5), (43, 44, 6.5)):
        c.rectangle(x - 1.7, top, 3.4, h)
        c.fill()


def hangar(c):
    """the bay's arch and a fighter in it"""
    c.set_line_width(4.4)
    c.move_to(14.2, 47.5)
    c.line_to(14.2, 28.5)
    c.line_to(22.6, 17.4)
    c.line_to(41.4, 17.4)
    c.line_to(49.8, 28.5)
    c.line_to(49.8, 47.5)
    c.stroke()
    c.move_to(32, 23.5)
    c.line_to(43, 46.5)
    c.line_to(32, 41)
    c.line_to(21, 46.5)
    c.close_path()
    c.fill()


R = ring()
for name, fn in (('icon_tractor', tractor), ('icon_hangar', hangar)):
    a = np.maximum(R, picture(fn))
    out = np.dstack([np.full((N, N), 255, np.uint8)] * 3 + [a])
    cv2.imwrite(os.path.join(ART, name + '.png'), out)
    print(name, a.shape, os.path.getsize(os.path.join(ART, name + '.png')))
