#!/usr/bin/env python3
"""The credits as a thing you can pick up (update394, js/rewardview.js): three stacks of CC coins and a few loose ones, in the
manner of the painted items (dark outline, hard light from the upper left). The coin wears the mark of the HUD's credit: a disc
with a slot.   python3 tools/v394/coins.py      (cairocffi, Pillow) -> art/reward_cc.webp, art/reward_coin.webp"""
import math, os
import cairocffi as C
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); ART = os.path.join(HERE, '..', '..', 'art')
S = 3                                        # drawn three times the size, brought down once

def rgb(h, a=1): h = h.lstrip('#'); return (int(h[0:2], 16) / 255, int(h[2:4], 16) / 255, int(h[4:6], 16) / 255, a)
def grad(g, stops):
    for p, c, *a in stops: g.add_color_stop_rgba(p, *rgb(c, *(a or [1])))
    return g

def coin(c, x, y, rx, ry, h, tilt=0.0, bright=1.0):
    """One coin lying at (x, y) = the middle of its top face."""
    c.save(); c.translate(x, y); c.rotate(tilt)
    def ell(yy, k=1.0): c.save(); c.translate(0, yy); c.scale(rx * k, ry * k); c.new_path(); c.arc(0, 0, 1, 0, math.tau); c.restore()
    # the edge: a band between the two ellipses
    c.new_path(); c.save(); c.scale(rx, ry); c.arc(0, 0, 1, 0, math.pi); c.restore(); c.save(); c.translate(0, h); c.scale(rx, ry); c.arc_negative(0, 0, 1, math.pi, 0); c.restore(); c.close_path()
    p = c.copy_path()
    c.set_source(grad(C.LinearGradient(-rx, 0, rx, 0), [(0, '#5a3508'), (.13, '#c98a1c'), (.3, '#fff0a8'), (.46, '#f0b02c'), (.78, '#a86a10'), (1, '#4a2a06')])); c.fill()
    c.save(); c.append_path(p); c.clip()                                      # the milled edge
    for i in range(1, 30):
        a = math.pi * i / 30; px = math.cos(a) * rx; py = math.sin(a) * ry
        c.move_to(px, py); c.line_to(px, py + h); c.set_source_rgba(*rgb('#4a2a06', .5)); c.set_line_width(rx * .02); c.stroke()
    c.restore()
    c.append_path(p); c.set_source_rgba(*rgb('#2a1604')); c.set_line_width(rx * .045); c.stroke()
    ell(0); c.set_source(grad(C.LinearGradient(-rx * .7, -ry, rx * .7, ry), [(0, '#fff6c4'), (.3, '#ffd75c'), (.62, '#eba724'), (1, '#b06f12')])); c.fill()
    ell(0); c.set_source_rgba(*rgb('#2a1604')); c.set_line_width(rx * .045); c.stroke()
    ell(0, .8); c.set_source(grad(C.LinearGradient(-rx * .6, -ry * .8, rx * .6, ry * .8), [(0, '#c98a1c'), (.45, '#f4bb3a'), (1, '#ffe486')])); c.fill()
    ell(0, .8); c.set_source_rgba(*rgb('#8a5510')); c.set_line_width(rx * .03); c.stroke()
    # the slot
    c.save(); c.scale(1, ry / rx); w, q = rx * .92, rx * .24
    def slot(k): c.new_path(); r = q * k / 2; c.arc(-w * k / 2 + r, 0, r, math.pi / 2, math.pi * 1.5); c.arc(w * k / 2 - r, 0, r, -math.pi / 2, math.pi / 2); c.close_path()
    slot(1.12); c.set_source_rgba(*rgb('#8a5510')); c.fill(); slot(1); c.set_source(grad(C.LinearGradient(0, -q / 2, 0, q / 2), [(0, '#5a3508'), (1, '#c98a1c')])); c.fill(); c.restore()
    # the glint on the rim
    c.save(); c.scale(rx, ry); c.new_path(); c.arc(0, 0, .91, math.radians(196), math.radians(262)); c.restore(); c.set_source_rgba(*rgb('#ffffff', .85)); c.set_line_width(rx * .05); c.set_line_cap(C.LINE_CAP_ROUND); c.stroke()
    c.restore()

def out(w, h, paint, name, q=88):
    sf = C.ImageSurface(C.FORMAT_ARGB32, w * S, h * S); c = C.Context(sf); c.scale(S, S); paint(c); sf.flush()
    im = Image.frombuffer('RGBA', (w * S, h * S), bytes(sf.get_data()), 'raw', 'BGRa', 0, 1).resize((w, h), Image.LANCZOS)
    im.save(os.path.join(ART, name + '.webp'), quality=q, method=6); print(name, im.size, os.path.getsize(os.path.join(ART, name + '.webp')))

def pile(c):
    R, r, H = 62, 23, 15
    def shade(x, y, k=1.0): c.save(); c.translate(x, y); c.scale(1, .34); g = C.RadialGradient(0, 0, 0, 0, 0, R * 1.35 * k); grad(g, [(0, '#000000', .55), (1, '#000000', 0)]); c.set_source(g); c.arc(0, 0, R * 1.35 * k, 0, math.tau); c.fill(); c.restore()
    def stack(x, base, n, jig):
        shade(x, base + H * .9)
        for i in range(n): coin(c, x + jig[i % len(jig)], base - i * H, R, r, H)
    stack(92, 196, 5, [0, 3, -2, 1, -3]); stack(232, 200, 8, [0, -2, 3, -1, 2, -3, 1, 0]); stack(158, 226, 4, [0, 2, -3, 1])
    for x, y, t in [(62, 250, -.10), (262, 254, .12)]: shade(x, y + 9, .8); coin(c, x, y, R * .8, r * .8, H * .8, t)

out(320, 290, pile, 'reward_cc')
out(96, 60, lambda c: coin(c, 48, 24, 42, 17, 11), 'reward_coin')
