"""THE SIX STALLS OF A PORT, BUILT (update409, jj 31.12: „tylko to lądowisko i miejsce albo grafika na sklepiki, klinika, gunshop itd."): a booth of the station's own armour each, a hood in its trade's
colour, two shelves of what is sold there, a dark opening in the middle for the keeper's face (js/portview.js STALL_ART.gap). Since update410 (jj 1.01: „porty na wzór okna hangaru w bazie, sklepiki powinny być gdzieś
tam porozstawiane") they stand in the port's hall, seen from the very corner the hall is, grey steel with a little of the trade's colour; two pictures each: the whole booth, and what of it is nearer than its keeper.
Since update412 (jj 1.01.2027: „sklepiki zrób tak, żeby było ładnie, logicznie i dobrze”) each is a BAY of one long building on the promenade of iso_station.py: 222 wide, wall to wall with the next, a flat roof with its
ducts, a lit band over the counter. Drawn from the right to the left they make one front.
    python3 tools/blender/iso_stalls.py <dir> [which,…] [k 2] [samples 32]      <trade>.png
    python3 tools/blender/iso_stalls.py pack <dir>                              art/stall3_<trade>.webp"""
import sys, os, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); sys.dont_write_bytecode = True; ARGS = sys.argv[:]
KINDS = ('drydock', 'guns', 'qm', 'bar', 'clinic', 'broker'); FW, FH = 320, 340
if ARGS[1] == 'pack':
    from PIL import Image, ImageFilter
    S = Image.new('RGBA', (FW * 6, FH * 2))                          # one sheet: the booths above, their near parts below
    for i, n in enumerate(KINDS):
        full, near = (Image.open(os.path.join(ARGS[2], n + e + '.png')).convert('RGBA').resize((FW, FH), Image.LANCZOS) for e in ('', '_front')); rgb = full.convert('RGB').filter(ImageFilter.UnsharpMask(radius=1, percent=40, threshold=0)).split()
        for k, q in enumerate((full, near)): S.paste(Image.merge('RGBA', (*rgb, q.getchannel('A'))), (i * FW, k * FH))      # (the near parts in the light of the whole booth)
    p = os.path.join(HERE, '..', '..', 'art', 'iso_stalls.webp'); S.save(p, quality=88, method=6); print(S.size, os.path.getsize(p) // 1024, 'KB')
    sys.exit()
from iso_house import *
begin('terra', 4); W_ = 'STRAGAN'; G = 0
def m_(n, c, w, **k): return metal(n, c, worn=w, **{**dict(rough=.5, metallic=.35, wear=.85, dirt=.6, grain=.3), **k})
COL = dict(drydock=(.03, .16, .46), guns=(.42, .03, .05), qm=(.56, .22, .02), bar=(.24, .05, .42), clinic=(.02, .30, .17), broker=(.52, .36, .02)); LIT = dict(drydock=(.12, .6, 1), guns=(1, .16, .14), qm=(1, .55, .10), bar=(.75, .30, 1), clinic=(.10, 1, .55), broker=(1, .78, .16))
KAD, KAD2, CIE, STA, MIE, ZOL = m_('Budka', (.13, .14, .16), (.5, .5, .5)), m_('Budka 2', (.075, .083, .10), (.38, .38, .40)), m_('Budka ciemna', (.018, .020, .026), (.14, .14, .16)), m_('Budka stal', (.30, .30, .31), (.72, .70, .66), metallic=.7, rough=.35), m_('Miedz', (.44, .19, .08), (.8, .5, .3), metallic=.8), m_('Mosiadz', (.50, .34, .08), (.85, .7, .35), metallic=.8, rough=.3)
BIA, ZIE, SZA, BRA, CZE, NIE, FIO = m_('Biel', (.55, .56, .56), (.8, .8, .8), metallic=0), m_('Zielen', (.03, .26, .12), (.3, .5, .4)), m_('Szary', (.20, .21, .22), (.5, .5, .5)), m_('Braz', (.24, .13, .06), (.5, .35, .2), metallic=0), m_('Czerwien', (.45, .03, .03), (.7, .3, .25)), m_('Niebieski', (.04, .14, .40), (.4, .5, .7)), m_('Fiolet', (.22, .05, .40), (.5, .35, .7))
CIEPLO = glow('Zarowka', (1, .70, .34), 1.35, 20)
AT_ = [0, 1, False]                                                  # the goods are made once, at twice their size, and set down where they belong: along, how big, is it goods
def xd(x): return x * AT_[1] + AT_[0]
def dd(d, first): return d if not AT_[2] else d * AT_[1] + (24 if first > -5 else -22)
def off(x): return AT_[2] and not 11 < xd(x) < 209
def b(x0, x1, h0, h1, d0, d1, m, bev=1.2): return None if off(x0) or off(x1) else box(xd(x0), -h1 * AT_[1], xd(x1), -h0 * AT_[1], dd(d0, d0), dd(d1, d0), m, bev * AT_[1], where=W_)
def t(a, c, r, m, r2=None, n=22, bev=.5): return None if off(a[0]) or off(c[0]) else tube((xd(a[0]), -a[1] * AT_[1], dd(a[2], a[2])), (xd(c[0]), -c[1] * AT_[1], dd(c[2], a[2])), r * AT_[1], m, r2=None if r2 is None else r2 * AT_[1], n=n, bev=bev * AT_[1], where=W_)
def s(L, d0, d1, m, bev=1.2): return None if off(L[0][0]) else prism([(xd(x), -h * AT_[1]) for x, h in L], dd(d0, d0), dd(d1, d0), m, bev * AT_[1], where=W_)
def lean(x0, x1, L, m, bev=1.2): return beam(x0, x1, [(d, -h) for d, h in L], m, bev, where=W_)      # seen from its side: (d, h)
def lamp(x, h, d, e, c, r=.10): L = bpy.data.lights.new('Lampa budki', 'POINT'); L.energy = e; L.color = c; L.shadow_soft_size = r; o = bpy.data.objects.new('Lampa budki', L); o.location = kit.SH.P(x, -h, d); coll(W_).objects.link(o)
for D_ in (COL, LIT):
    for q in D_: g_ = sum(D_[q]) / 3; D_[q] = tuple(g_ + (v - g_) * (.50 if D_ is COL else .7) for v in D_[q])      # its trade's colour, sun-bleached
def goods(k, C, L, rnd):
    # what is sold here, shelf by shelf: (x along the shelf 0…56, its height, how deep)
    SH = [(a, h) for a in (9, 155) for h in (62, 95, 125)]
    def can(x, h, r, H, m, top=STA): t((x, h, 20), (x, h + H, 20), r, m, n=20); t((x, h + H, 20), (x, h + H + 2, 20), r * .6, top, n=14)
    def case(x, h, w, H, m, d0=8, d1=34, lit=None): b(x, x + w, h, h + H, d0, d1, m, 1.2); [b(x + w * q - 1.4, x + w * q + 1.4, h - .2, h + H + .6, d0 - 1.2, d1, CIE, .4) for q in (.22, .78)]; b(x + w * .36, x + w * .64, h + H * .36, h + H * .64, d0 - 1.8, d0, lit or STA, .4)
    def bottle(x, h, m, d=18): t((x, h, d), (x, h + 13, d), 3.2, m, n=16); t((x, h + 13, d), (x, h + 17, d), 3.0, m, r2=1.2, n=14); t((x, h + 17, d), (x, h + 21, d), 1.3, STA, n=10)
    if k == 'drydock':
        for a, h in SH[:3]: [b(a + 3 + i * 13, a + 13 + i * 13, h, h + 20 + 3 * (i % 2), 26 - i, 30 - i, (STA, C, SZA, MIE)[i], 1) for i in range(4)] if h == 62 else ([(t((a + 7 + i * 10, h + 4, 34), (a + 7 + i * 10, h + 22, 36), 1.5, STA, n=8), t((a + 7 + i * 10, h + 20, 33), (a + 7 + i * 10, h + 25, 38), 3.2, (STA, ZOL, C)[i % 3], n=6)) for i in range(5)] if h == 95 else [t((a + 12 + i * 16, h, 20), (a + 12 + i * 16, h + 14, 20), 6.6, (MIE, STA, C)[i], n=30) for i in range(3)])
        for a, h in SH[3:]: [case(a + 1 + i * 19, h, 17, 15 + 4 * ((i + h) % 2), (C, SZA, KAD)[(i + int(h)) % 3], lit=L) for i in range(3)]
        t((30, 62, -26), (30, 74, -26), 7, KAD); t((30, 74, -26), (50, 98, -26), 4, C); t((50, 98, -26), (76, 84, -34), 3.2, STA); None      # a welder's arm on the counter
    if k == 'guns':
        def rifle(x, h, m, q=1): b(x + 8, x + 40, h, h + 5, 33, 37, m, .8); b(x + 40, x + 54, h + 1.4, h + 3.6, 34, 36, STA, .4); s([(x, h - 4), (x, h + 4), (x + 9, h + 5), (x + 9, h)], 33.4, 36.6, BRA, .6); b(x + 18, x + 30, h + 5, h + 8, 34, 36.4, STA, .5); s([(x + 20, h - 7), (x + 24, h), (x + 28, h), (x + 25, h - 7)], 33.6, 36.4, KAD, .4); b(x + 30, x + 36, h + 1.6, h + 3.4, 32, 33.4, L, .2)
        [rifle(10, h, m) for h, m in ((146, C), (132, KAD), (106, C), (74, SZA))]; [b(10 + i * 14, 21 + i * 14, 96, 101, 10, 22, (SZA, C)[i % 2], .8) for i in range(4)]; [t((14 + i * 9, 62, 14), (14 + i * 9, 72, 14), 3, ZOL, r2=2, n=14) for i in range(6)]
        for i in range(2): x = 166 + i * 26; t((x, 62, 22), (x, 108, 22), 7.6, (C, BIA)[i], n=28); t((x, 108, 22), (x, 122, 22), 7.6, STA, r2=1.4, n=28); [s([(x + e * 7, 62), (x + e * 13, 60), (x + e * 7, 76)], 21, 23, KAD, .4) for e in (-1, 1)]; [t((x, h, 22), (x, h + 2.4, 22), 8, ZOL, n=28) for h in (74, 98)]
        [t((162 + i * 8, 125, 18), (162 + i * 8, 138, 18), 2.8, ZOL, r2=1.6, n=14) for i in range(6)]; case(20, 62, 30, 14, KAD, -34, -12, L); [t((56 + i * 6, 62, -24), (56 + i * 6, 70, -24), 2.2, ZOL, r2=1.4, n=12) for i in range(3)]
    if k == 'qm':
        for a, h in SH:
            if h == 62: [case(a + 1 + i * 28, h, 26, 21, (C, SZA)[i], lit=L if i else None) for i in range(2)]
            elif h == 95: [can(a + 7 + i * 11, h, 4.6, 17, (CZE, NIE, C, BIA, NIE)[i]) for i in range(5)]
            else: [case(a + 2 + i * 18, h, 16, 12 + 4 * (i % 2), (BRA, C, SZA)[i]) for i in range(3)]
        can(28, 62, 8, 25, NIE); can(48, 62, 8, 22, CZE); case(166, 62, 30, 16, C, -36, -12, L); b(170, 192, 78, 80, -32, -16, ZOL, .5)
    if k == 'bar':
        gl = [glow('Butelka %d' % i, c, .9, 5) for i, c in enumerate(((1, .25, .5), (.25, .8, 1), (.6, 1, .3), (1, .6, .15), (.7, .35, 1)))]
        for a, h in SH: [bottle(a + 5 + i * 8.6, h, gl[(i * 3 + int(h) + (a > 99)) % 5] if (i + int(h)) % 3 else (KAD, ZIE, BRA)[i % 3], 16 + 8 * (i % 2)) for i in range(6)]
        for x in (22, 178): b(x, x + 24, 62, 66, -34, -14, STA, 1); [t((x + 5 + i * 7, 66, -24), (x + 5 + i * 7, 84, -24), 2.4, ZOL, n=14) for i in range(3)]; b(x, x + 24, 82, 87, -28, -20, ZOL, 1); [b(x + 3 + i * 7, x + 7 + i * 7, 87, 94, -26, -22, gl[i], .5) for i in range(3)]
        for x in (58, 160): t((x, 62, -28), (x, 63.4, -28), 4.4, BIA); t((x, 63, -28), (x, 70, -28), .8, BIA, n=8); t((x, 70, -28), (x, 78, -28), 1.4, gl[1], r2=5, n=20)
    if k == 'clinic':
        for a, h in SH:
            if h == 62: [t((a + 9 + i * 13, h + 5 + 10 * (j), 10), (a + 9 + i * 13, h + 5 + 10 * j, 34), 5, BIA, n=22) for i in range(4 - 0) for j in range(2) if a < 99] or (t((a + 6, 74, 18), (a + 50, 74, 18), 9, BIA, n=30), t((a + 12, 74, 16), (a + 44, 74, 16), 8.6, L, n=30), [b(a + x, a + x + 6, 62, 68, 8, 30, STA, 1) for x in (10, 40)])
            elif h == 95: [(b(a + 2 + i * 19, a + 18 + i * 19, h, h + 14, 12, 28, (BIA, C)[i % 2], 1.4), b(a + 8 + i * 19, a + 12 + i * 19, h + 3, h + 11, 10.6, 13, (CZE, BIA)[i % 2], .2), b(a + 6 + i * 19, a + 14 + i * 19, h + 5.4, h + 8.6, 10.4, 13, (CZE, BIA)[i % 2], .2)) for i in range(3)]
            else: [can(a + 5 + i * 8, h, 3.2, 12 + 3 * (i % 2), (L, BIA, C)[i % 3]) for i in range(6)]
        b(24, 52, 62, 66, -36, -14, STA, 1); [t((30 + i * 8, 66, -26), (30 + i * 8, 79, -26), 1.8, BIA, n=12) for i in range(3)]; t((178, 62, -26), (178, 66, -26), 9, KAD); t((178, 66, -26), (172, 88, -26), 2, STA, n=10); b(160, 184, 88, 104, -30, -24, CIE, 1.4); b(162, 182, 90, 102, -31.4, -29, L, .4)
    if k == 'broker':
        ore = [glow('Ruda %d' % i, c, .7, 4) for i, c in enumerate(((.25, .75, 1), (1, .65, .15), (.9, .25, .35), (.5, 1, .6)))]
        for a, h in SH:
            if h > 62:
                b(a + 1, a + 55, h, h + 7, 8, 34, BRA if h == 95 else KAD, 1)
                for i in range(13): x, d, r = a + 6 + rnd.random() * 44, 12 + rnd.random() * 18, 2.4 + 2.6 * rnd.random(); t((x, h + 5, d), (x + rnd.uniform(-2, 2), h + 8 + r * 1.8, d), r, (ore[(int(h) // 30 + (a > 99) * 2) % 4], SZA)[i % 3 == 0], r2=r * .35, n=6, bev=.2)
            else: [case(a + 1 + i * 28, h, 26, 18, (C, KAD)[i], lit=ZOL) for i in range(2)]
        t((176, 62, -26), (176, 65, -26), 10, ZOL, r2=8); t((176, 65, -26), (176, 96, -26), 1.8, ZOL, n=14); t((156, 93, -26), (196, 97, -26), 1.4, ZOL, n=12); [(t((x, h, -26), (x, h - 14, -26), .5, ZOL, n=6), t((x, h - 15, -26), (x, h - 18, -26), 7.6, ZOL, r2=4, n=24)) for x, h in ((157, 93), (195, 97))]; [t((28 + (i % 3) * 9, 62 + 2.4 * (i // 3), -26), (28 + (i % 3) * 9, 64 + 2.4 * (i // 3), -26), 4, ZOL, n=18) for i in range(11)]
def booth(k):
    C = m_('Barwa ' + k, COL[k], tuple(min(1, v * .6 + .30) for v in COL[k]), rough=.42, metallic=.1); L = glow('Swiatlo ' + k, LIT[k], 1.25, 16); rnd = random.Random(KINDS.index(k) + 3)
    b(0, 222, -4, 0, -70, 62, CIE, .5); [b(1 + i * 27.6, 27 + i * 27.6, -4, 1.5, -69, 60, KAD2, .8) for i in range(8)]; b(0, 222, -1, 2.4, -74, -68, STA, .8); None
    # the counter, as high as a man's belt (he is 67 of these): steel, a plinth, one line of light; the way in beside it
    b(14, 162, 2, 29, -50, -22, KAD, 2); b(14, 162, 0, 4, -48, -24, CIE, .6); b(10, 166, 29, 32.4, -54, -18, STA, 1.2); [b(20 + i * 35.4, 51 + i * 35.4, 7, 25, -52, -49, (KAD2, SZA)[i % 2], 1) for i in range(4)]; b(16, 160, 26.6, 28, -51.4, -49, L, .2); b(158, 166, 0, 30, -52, -20, STA, 1)
    b(9, 213, 1.5, 2.6, -54, 46, SZA, .2)
    b(0, 222, 0, 172, 46, 58, KAD2, 1)
    b(-1, 8, 0, 176, -56, 58, KAD, 1.6); b(214, 223, 0, 176, -56, 58, KAD, 1.6)      # the walls between it and its neighbours; what one sees of the first: ribs, a duct
    for i in range(5): b(-3.4, 0, 12, 160, -50 + i * 22, -36 + i * 22, KAD2, 1)
    b(-4, 0, 84, 90, -56, 58, STA, .8)
    for x in (-3, 212): s([(x, 0), (x + 1.5, 150), (x + 11, 150), (x + 12.5, 0)], -66, -54, KAD, 1.6); [b(x + 1, x + 12, h, h + 3, -67.4, -53, STA, .6) for h in (34, 92, 140)]
    # the back wall: cupboards, two shelves over them from wall to wall, above them a lit board with the trade's colour, a duct
    b(9, 213, 0, 31, 24, 46, KAD, 1); [b(11 + i * 25.2, 34 + i * 25.2, 3, 28, 21.6, 25, (KAD2, SZA)[i % 2], 1) for i in range(8)]; [b(20 + i * 25.2, 25 + i * 25.2, 22, 23.4, 20, 22, STA, .3) for i in range(8)]
    [b(9, 213, h, h + 1.6, 24, 46, STA, .4) for h in (31, 46, 61)]; [b(x, x + 1.8, 31, 82, 26, 46, STA, .4) for x in (48, 86, 124, 162, 200)]; b(9, 213, 31, 86, 44.5, 46, SZA, .2)
    b(9, 213, 92, 136, 41, 46, KAD, 1); b(40, 182, 97, 131, 38.6, 42, CIE, 1); b(43, 179, 100, 128, 37.4, 39.4, C, .6); b(43, 179, 97.6, 98.8, 37, 39, L, .2); t((9, 142, 36), (213, 142, 36), 4.4, STA, n=20)
    for a in (52, 110, 170): t((a, 172, -4), (a, 138, -4), .7, CIE, n=8); t((a, 138, -4), (a, 131, -4), 3, KAD, r2=9, n=24); t((a, 131, -4), (a, 130, -4), 7, CIEPLO, n=20); lamp(a, 120, -6, 2.6, (1, .80, .54))
    # the roof: flat, plates and a kerb; the band over the counter with the trade's light in it; what every building on a station carries on top
    for i in range(6): b(1 + i * 37, 36 + i * 37, 172, 181, -58, 58, (KAD, KAD2, SZA)[(i * 2 + KINDS.index(k)) % 3], 1.4)
    b(0, 222, 176, 186, 52, 60, STA, 1.4); b(-3, 0, 170, 187, -74, 60, STA, 1); b(0, 222, 148, 188, -76, -60, KAD, 2.4); b(6, 216, 153, 183, -79, -75, CIE, 1); b(10, 212, 157, 181, -81, -78, C, 1); b(10, 212, 154.2, 155.6, -82, -78, L, .3); [t((x, h, -80), (x, h, -82.4), 1.4, STA, n=8) for x in (14, 208) for h in (160, 178)]; b(0, 222, 186, 190, -78, -58, STA, 1)
    for i in range(3): s([(22 + i * 62, 160), (34 + i * 62, 176), (70 + i * 62, 176), (58 + i * 62, 160)], -82, -80.6, KAD if i % 2 else STA, .3) if False else None
    [t((18 + i * 31, 148, -68), (18 + i * 31, 145, -68), 4.4, CIEPLO, n=16) for i in range(7)]; [lamp(24 + i * 57, 134, -76, 1.9, (1, .78, .50)) for i in range(4)]; lamp(110, 40, -110, 1.6, (1, .80, .56))
    q = KINDS.index(k)
    if q % 3 == 0: b(26, 86, 181, 205, -20, 30, SZA, 2); t((56, 205, 5), (56, 208, 5), 19, CIE, n=36); [b(37 + i * 7, 40 + i * 7, 207.4, 209, -13, 23, STA, .3) for i in range(6)]; b(150, 196, 181, 196, 8, 44, KAD2, 2); [b(154 + i * 7, 158 + i * 7, 184, 193, 6.4, 9, CIE, .3) for i in range(6)]
    elif q % 3 == 1: [t((0, 189 + 12 * (i == 1), 14 + i * 15), (222, 189 + 12 * (i == 1), 14 + i * 15), 5.4, (STA, MIE, KAD)[i], n=20) for i in range(3)]; [b(x, x + 8, 181, 203, 4, 54, KAD2, 1) for x in (30, 110, 186)]; b(70, 96, 181, 193, -44, -14, SZA, 2)
    else: t((52, 181, 6), (52, 200, 6), 17, SZA, n=36); t((52, 200, 6), (52, 205, 6), 20, STA, r2=12, n=36); b(112, 190, 181, 191, -30, 34, KAD2, 2); [b(118 + i * 12, 126 + i * 12, 190.6, 192, -24, 28, CIE, .4) for i in range(6)]; t((204, 181, 40), (204, 226, 40), 1.3, STA, n=8); t((204, 226, 40), (204, 228.6, 40), 2.4, L, n=10)
    for n_, a_ in enumerate((8, 46, 160)): AT_[:] = [a_, .5, True]; goods(k, C, L, random.Random(KINDS.index(k) * 7 + n_))
    AT_[:] = [0, 1, False]
def main():
    out = os.path.abspath(ARGS[1]); os.makedirs(out, exist_ok=True); pick = ARGS[2].split(',') if len(ARGS) > 2 and ARGS[2] else KINDS; k_, n_ = float(ARGS[3]) if len(ARGS) > 3 else 2, int(ARGS[4]) if len(ARGS) > 4 else 32; light(); [setattr(q, 'energy', q.energy * v) for q, v in ((bpy.data.lights['Slonce'], .44), (bpy.data.lights['Wypelnienie'], .9), (bpy.data.lights['Kontra'], .9))]
    for q in pick:
        for o in list(coll(W_).objects): bpy.data.objects.remove(o)
        booth(q)
        for c in bpy.context.view_layer.layer_collection.children: c.exclude = c.name not in (W_, 'NITY')
        for o in [o for o in bpy.data.objects if o.type == 'CAMERA']: bpy.data.objects.remove(o)
        p = kit.SH.P(110, -96, 0); eye(*kit.AZEL, FH / 103.2, tuple(p))      # (110, 96 up, 0) lies in the middle of the picture
        near_ = {o.name for o in coll(W_).objects if o.type == 'MESH' and min((o.matrix_world @ Vector(c)).y for c in o.bound_box) < -.12}
        for e in ('', '_front'):
            if e: [setattr(o, 'hide_render', o.type == 'MESH' and o.name not in near_) for o in coll(W_).objects]
            f = os.path.join(out, q + e + '.png'); picture(FW, FH, f, k_, n_, 1.2); bpy.context.scene.render.use_freestyle = False; bpy.ops.render.render(write_still=True); kit.pen(f, k_, 1.2)
        print('ok stall', q, flush=True)
main()
