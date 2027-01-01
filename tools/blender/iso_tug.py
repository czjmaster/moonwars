"""THE YARD'S TUG (update408, jj 31.12: „pojazdy na księżycu czy w hangarach wyglądają jak jakieś klocki dla dzieci, do poprawki … więcej detali, tak jak moduły"): one lunar tractor for the
town (iso_town.py) and the hangar's hall (iso_hangar.py). A ladder frame on four wheels with treads, a nose with its grille and lamps, a cab with a cage and glass, a bed with what it carries.
    tug(box, side, tube, M, x, d, e=1, k=1, load=0)
`box(x0, x1, h0, h1, d0, d1, m, bev)`, `side([(x, h)], d0, d1, m, bev)`, `tube(a, b, r, m, n)` draw in the caller's own corner, heights up from its floor; M: its metals by name; (x, d) the middle of it on
the floor, `e` 1 with the nose to the right, -1 to the left; 124 long and 58 wide, `k` times over. python3 tools/blender/iso_tug.py <out.png>: a picture of it alone, both ways round."""
import math
def tug(box, side, tube, M, x, d, e=1, k=1, load=0):
    X = lambda a: x + e * a * k
    def b(x0, x1, h0, h1, d0, d1, m, bev=1): a, c = sorted((X(x0), X(x1))); box(a, c, h0 * k, h1 * k, d + d0 * k, d + d1 * k, M[m], max(.15, bev * k))
    def s(L, d0, d1, m, bev=1): side([(X(a), h * k) for a, h in L], d + d0 * k, d + d1 * k, M[m], max(.15, bev * k))
    def t(a, c, r, m, n=20): tube((X(a[0]), a[1] * k, d + a[2] * k), (X(c[0]), c[1] * k, d + c[2] * k), r * k, M[m], n)
    # the frame, its cross members, the tanks under it
    [b(-58, 56, 15, 20, q - 2.5, q + 2.5, 'STAL', .8) for q in (-13, 13)]; [b(q - 2, q + 2, 14, 19, -15, 15, 'CIEM', .6) for q in (-54, -30, -4, 20, 46)]; t((-24, 15, -19), (2, 15, -19), 5, 'STAL', 18); [b(q - 1, q + 1, 9, 21, -24.6, -13, 'CIEM', .4) for q in (-20, -2)]
    # wheels: tyre, treads, rim, hub with its bolts; a mudguard over each
    for w in (-38, 38):
        for q in (-1, 1):
            o = q * 24; t((w, 13, o - 5.5), (w, 13, o + 5.5), 12.2, 'GUMA', 28); f = o + q * 5.5
            for i in range(14): a = i * math.tau / 14; c_, s_ = math.cos(a), math.sin(a); L = [(w + c_ * r - s_ * z, 13 + s_ * r + c_ * z) for r, z in ((11.6, -1.5), (13.6, -1.1), (13.6, 1.1), (11.6, 1.5))]; s(L, o - 6, o + 6, 'GUMA', .3)
            t((w, 13, min(f, f + q)), (w, 13, max(f, f + q)), 7.4, 'STAL', 24); t((w, 13, min(f, f + q * 2.2)), (w, 13, max(f, f + q * 2.2)), 3.4, 'POMAR', 16); [t((w + math.cos(a) * 5.3, 13 + math.sin(a) * 5.3, min(f, f + q * 1.6)), (w + math.cos(a) * 5.3, 13 + math.sin(a) * 5.3, max(f, f + q * 1.6)), .8, 'CIEM', 8) for a in [z * math.tau / 6 for z in range(6)]]
            A = [(w + math.cos(a) * 16.4, 13 + math.sin(a) * 16.4) for a in [math.radians(18 + 144 * i / 8) for i in range(9)]]; B = [(w + math.cos(a) * 14.6, 13 + math.sin(a) * 14.6) for a in [math.radians(162 - 144 * i / 8) for i in range(9)]]; s(A + B, min(o - q * 7, o + q * 7), max(o - q * 7, o + q * 7), 'CIEM', .3)
    # the nose: a bonnet with vents, the grille, two lamps in their rings, a bumper with a winch
    s([(20, 20), (20, 41), (44, 38), (58, 31), (61, 22), (61, 18)], -17, 17, 'POMAR', 1.6); [b(25 + i * 5, 28 + i * 5, 38, 41.4, -10, 10, 'CIEM', .3) for i in range(4)]; b(60, 63, 21, 30, -9, 9, 'CIEM', .5); [b(61, 64, 21.6 + i * 2.8, 23 + i * 2.8, -9, 9, 'STAL', .2) for i in range(3)]
    for q in (-13, 13): t((59, 26, q), (64, 26, q), 3.6, 'CIEM', 18); t((63, 26, q), (65, 26, q), 2.7, 'LAMPA', 16)
    b(60, 67, 11, 17, -25, 25, 'STAL', 1.4); [b(66, 67.6, 12, 16, -24 + i * 8, -20 + i * 8, 'ZOL', .2) for i in range(7)]; t((66, 19.4, -7), (66, 19.4, 7), 3, 'CIEM', 14)
    [b(24, 42, 23 + i * 4, 25 + i * 4, -18.4, -16, 'CIEM', .3) for i in range(3)]; t((22, 40, 12), (22, 66, 12), 2, 'CIEM', 12); t((22, 60, 12), (22, 67, 12), 2.8, 'STAL', 12)      # louvres in its flank, the stack
    # the cab: floor and door, a cage of tubes, glass between, a roof with a rack, a beacon, a mirror
    s([(-16, 20), (-16, 40), (20, 40), (24, 34), (24, 20)], -22, 22, 'POMAR', 1.4); s([(-11, 23), (-11, 38), (14, 38), (17, 33), (17, 23)], -23.2, -20, 'STAL', .8); b(-7, -1, 33, 35, -24.4, -22, 'CIEM', .3); b(-11, 17, 26, 28.4, -23.8, -22, 'ZOL', .2); b(-10, 14, 11, 13, -30, -20, 'STAL', .5)
    s([(-14, 40), (-14, 63), (12, 63), (19, 40)], -18, 18, 'WNET', .6); s([(-10, 43), (-10, 60), (8.6, 60), (14, 43)], -19.6, -17, 'SZYBA', .4); b(-15.4, -13, 44, 60, -14, 14, 'SZYBA', .4); s([(12.6, 61), (14.0, 61), (19.8, 43), (18.4, 43)], -14.5, 14.5, 'SZYBA', .3)
    for q in (-20, 20): [t(a, c, 1.7, 'STAL', 12) for a, c in (((-15, 39, q), (-15, 64, q)), ((-15, 64, q), (12, 64, q)), ((12, 64, q), (20, 39, q)))]; t((0, 40, q), (0, 64, q), 1.1, 'STAL', 10)
    b(-19, 16, 64, 68, -22, 22, 'CIEM', 1.2); b(-15, 11, 68, 69.6, -17, 17, 'POMAR', .6); [t((-12, 71.6, q), (9, 71.6, q), 1, 'STAL', 10) for q in (-14, 0, 14)]; t((5, 69, -11), (5, 75, -11), 3, 'LAMPA', 16); t((5, 75, -11), (5, 76.2, -11), 3.3, 'CIEM', 16); [b(14, 18, 67, 71, q - 3, q + 3, 'LAMPA', .5) for q in (-14, 14)]; t((-16, 68, 15), (-16, 98, 15), .7, 'STAL', 8)
    t((16, 50, -20), (21, 52, -28), .8, 'STAL', 8); b(19.6, 22.4, 48, 57, -30, -26, 'CIEM', .5)
    # the bed: boards, stakes, a chain of stripes along its side, the tail with its lamps and the hook
    b(-60, -18, 20, 24, -24, 24, 'CIEM', .8); [b(-59, -19, 24, 25.2, -22 + i * 9, -14.6 + i * 9, 'STAL', .3) for i in range(5)]; [b(-60, -18, 24, 31, q - 1.2, q + 1.2, 'POMAR', .5) for q in (-23.6, 23.6)]; [s([(-58 + i * 8, 25), (-54 + i * 8, 25), (-51 + i * 8, 30), (-55 + i * 8, 30)], -25.4, -24.4, 'ZOL', .1) for i in range(5)]; [b(q - 1.2, q + 1.2, 20, 36, z - 1.6, z + 1.6, 'STAL', .4) for q in (-58, -39, -20) for z in (-23.6, 23.6)]
    b(-62, -59, 17, 30, -24, 24, 'STAL', .8); [b(-63.4, -61, 22, 26, q - 3, q + 3, 'CZERW', .4) for q in (-18, 18)]; b(-63, -61, 20, 27, -7, 7, 'CIEM', .4); t((-60, 16, 0), (-69, 16, 0), 2, 'STAL', 12); t((-69, 13, 0), (-69, 21, 0), 2.6, 'CIEM', 14)
    if load == 1:                                                   # two boxes and three bottles, strapped
        b(-56, -36, 25, 43, -19, 2, 'MUR', 1.2); [b(-57, -35, 25 + i, 27 + i, -20, 3, 'CIEM', .5) for i in (2, 13)]; b(-50, -42, 32, 37, -20.4, -18, 'LAMPA', .3); b(-55, -38, 25, 37, 5, 20, 'POMAR', 1.2)
        for q in (-15, -5, 5): t((-27, 25, q), (-27, 48, q), 4.4, 'LUFA', 18); t((-27, 48, q), (-27, 52, q), 1.8, 'STAL', 12)
        [b(-32.4, -21.6, h, h + 1.8, -20.4, 10.4, 'GUMA', .3) for h in (32, 42)]
    elif load == 2:                                                 # a drum of cable, a tool chest
        [t((-46, 41, q), (-46, 41, q + 2.4), 16, 'STAL', 30) for q in (-15, 11)]; t((-46, 41, -13), (-46, 41, 11), 11, 'GUMA', 28); t((-46, 41, -17), (-46, 41, 15), 3.4, 'POMAR', 16); b(-32, -21, 25, 38, -18, 18, 'POMAR', 1); [b(-29, -24, 28 + i * 4, 29.6 + i * 4, -19.6, -17.6, 'CIEM', .2) for i in range(2)]
if __name__ == '__main__':
    import sys, os
    HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True; ARGS = sys.argv[:]
    from iso_house import *
    begin('terra', 4); G = 314; coll('X'); kit.light(); Y = lambda h: G - h
    bx = lambda a, b_, h0, h1, d0, d1, m, bev: box(a, Y(h1), b_, Y(h0), d0, d1, m, bev, where='X'); sd = lambda L, d0, d1, m, bev: prism([(a, Y(h)) for a, h in L], d0, d1, m, bev, where='X'); tu = lambda a, c, r, m, n: tube((a[0], Y(a[1]), a[2]), (c[0], Y(c[1]), c[2]), r, m, n=n, bev=.3, where='X')
    M = dict(STAL=N.STAL, CIEM=N.CIEMNA, GUMA=N.GUMA, POMAR=N.POMAR, LUFA=N.LUFA, MUR=N.STAL, ZOL=metal('zolty', (.60, .38, .03), rough=.5, metallic=.05), WNET=metal('wnetrze kabiny', (.02, .022, .028), rough=.8), SZYBA=glow('szyba', (.06, .42, .60), .7, 2, (.02, .14, .22)), LAMPA=glow('lampa', (1, .62, .2), 1.3, 12), CZERW=glow('tyl', (1, .08, .04), 1.2, 6))
    tug(bx, sd, tu, M, -20, 0, 1, 1, 1); tug(bx, sd, tu, M, 150, 0, -1, 1, 2)
    eye(*VIEW['B'], 3.6, (.65, 0, .25)); picture(1200, 700, os.path.abspath(ARGS[1]), 1, 32, 1.2); bpy.ops.render.render(write_still=True)
