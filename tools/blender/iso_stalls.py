"""THE SIX STALLS OF A PORT, BUILT (update409, jj 31.12: „tylko to lądowisko i miejsce albo grafika na sklepiki, klinika, gunshop itd."): a booth of the station's own armour each, a hood in its trade's
colour, two shelves of what is sold there, a dark opening in the middle for the keeper's face (js/portview.js STALL_ART.gap). Since update410 (jj 1.01: „porty na wzór okna hangaru w bazie, sklepiki powinny być gdzieś
tam porozstawiane") they stand in the port's hall, seen from the very corner the hall is, grey steel with a little of the trade's colour; two pictures each: the whole booth, and what of it is nearer than its keeper.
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
def b(x0, x1, h0, h1, d0, d1, m, bev=1.2): return box(x0, -h1, x1, -h0, d0, d1, m, bev, where=W_)
def t(a, c, r, m, r2=None, n=22, bev=.5): return tube((a[0], -a[1], a[2]), (c[0], -c[1], c[2]), r, m, r2=r2, n=n, bev=bev, where=W_)
def s(L, d0, d1, m, bev=1.2): return prism([(x, -h) for x, h in L], d0, d1, m, bev, where=W_)
def lean(x0, x1, L, m, bev=1.2): return beam(x0, x1, [(d, -h) for d, h in L], m, bev, where=W_)      # seen from its side: (d, h)
def lamp(x, h, d, e, c, r=.10): L = bpy.data.lights.new('Lampa budki', 'POINT'); L.energy = e; L.color = c; L.shadow_soft_size = r; o = bpy.data.objects.new('Lampa budki', L); o.location = kit.SH.P(x, -h, d); coll(W_).objects.link(o)
for D_ in (COL, LIT):
    for q in D_: g_ = sum(D_[q]) / 3; D_[q] = tuple(g_ + (v - g_) * (.62 if D_ is COL else .8) for v in D_[q])      # its trade's colour, sun-bleached
def booth(k):
    C = m_('Barwa ' + k, COL[k], tuple(min(1, v * .6 + .30) for v in COL[k]), rough=.42, metallic=.1); L = glow('Swiatlo ' + k, LIT[k], 1.25, 16); rnd = random.Random(KINDS.index(k) + 3)
    b(-6, 226, -8, 0, -58, 62, CIE, 2); [b(-2 + i * 28, 24 + i * 28, -7, 1.5, -56, 60, KAD2, 1) for i in range(8)]
    # the counter: armour, three panels in the trade's colour, a lit line, a steel top
    s([(4, 0), (4, 50), (10, 56), (210, 56), (216, 50), (216, 0)], -40, -4, KAD, 2.4)
    for a, c in ((12, 66), (74, 146), (154, 208)): s([(a, 9), (a, 40), (a + 5, 45), (c - 5, 45), (c, 40), (c, 9), (c - 5, 5), (a + 5, 5)], -45, -36, CIE, 1.6); s([(a + 5, 13), (a + 5, 37), (a + 8, 40), (c - 8, 40), (c - 5, 37), (c - 5, 13), (c - 8, 10), (a + 8, 10)], -48, -42, C, 1.2); [t((x, h, -46), (x, h, -49.4), 1.3, STA, n=8) for x in (a + 8, c - 8) for h in (13, 37)]
    b(96, 124, 21, 27, -50.4, -46, L, .6); [b(x, x + 7, 2, 52, -47, -38, STA, 1) for x in (67, 146)]; b(-1, 221, 56, 62, -52, 6, STA, 2); b(3, 217, 52.6, 55, -47.6, -42, L, .5)
    # the back, four posts, the frame of the opening
    b(0, 220, 0, 164, 46, 56, KAD2, 2); [s([(x, 0), (x, 168), (x + 10, 168), (x + 10, 0)], q, q + 11, KAD, 2) for x in (-3, 213) for q in (-44, 42)]; [b(x - 1.5, x + 11.5, h, h + 5, q - 2, q + 13, STA, 1) for x in (-3, 213) for q in (-44, 42) for h in (62, 104, 146)]
    b(72, 148, 62, 160, 8, 14, CIE, .6); [b(x, x + 8, 58, 164, -8, 16, KAD, 2) for x in (66, 146)]; b(66, 154, 156, 164, -8, 16, KAD, 2); [b(x, x + 2, 74, 150, -10, -7, L, .4) for x in (69, 149)]
    for a, c in ((8, 66), (154, 212)): [b(a, c, h, h + 3, -2, 44, STA, .8) for h in (92, 122)]; b(a, c, 60, 162, 40, 46, CIE, .6); t(((a + c) / 2, 158, 14), ((a + c) / 2, 153, 14), 7, KAD, r2=9, n=20); t(((a + c) / 2, 153, 14), ((a + c) / 2, 151, 14), 6, CIEPLO, n=18); lamp((a + c) / 2, 142, 6, 2.6, (1, .76, .46))
    # the hood: ribs over plates in the trade's colour, a gutter, its lamps, the sign's rail
    for i in range(9): x0 = -10 + i * 26.6; lean(x0 + .8, x0 + 25.8, [(-74, 146), (-70, 153), (22, 190), (56, 190), (56, 184), (24, 184), (-68, 146)], (KAD, KAD2)[i % 2], 1.4)      # (update411: a station's armour, not a market's awning — the trade's colour is the band over the counter and the light in it)
    [lean(-11 + i * 26.6, -7 + i * 26.6, [(-76, 146), (-71, 156), (22, 193.4), (57, 193.4), (57, 188), (24, 188), (-68, 151)], STA, .9) for i in range(10)]; b(-13, 233, 142, 148, -79, -69, STA, 1.6); [t((8 + i * 34, 143, -74), (8 + i * 34, 139.6, -74), 3.6, CIEPLO, n=14) for i in range(7)]; [lamp(24 + i * 57, 132, -78, 1.5, (1, .74, .44)) for i in range(4)]
    b(-15, 235, 146, 166, -84, -76, C, 2.4); b(-9, 229, 151, 153.4, -85.6, -83, L, .4); [b(x, x + 9, 144, 168, -86, -74, STA, 1.2) for x in (-16, 105.5, 227)]; lean(40, 180, [(-58, 160), (-56, 164), (10, 193), (12, 189)], C, .8); b(30, 190, 194, 199, 20, 26, STA, 1); [b(x, x + 5, 186, 197, 18, 28, KAD, 1) for x in (40, 176)]; b(200, 218, 190, 204, 26, 50, KAD2, 2); [b(202 + i * 4, 204 + i * 4, 193, 201, 24.6, 27, CIE, .3) for i in range(4)]; t((14, 190, 40), (14, 224, 40), 1.1, STA, n=8); t((14, 224, 40), (14, 226, 40), 2.2, L, n=10)
    # what is sold here, shelf by shelf: (x along the shelf 0…56, its height, how deep)
    SH = [(a, h) for a in (9, 155) for h in (62, 95, 125)]
    def can(x, h, r, H, m, top=STA): t((x, h, 20), (x, h + H, 20), r, m, n=20); t((x, h + H, 20), (x, h + H + 2, 20), r * .6, top, n=14)
    def case(x, h, w, H, m, d0=8, d1=34, lit=None): b(x, x + w, h, h + H, d0, d1, m, 1.2); [b(x + w * q - 1.4, x + w * q + 1.4, h - .2, h + H + .6, d0 - 1.2, d1, CIE, .4) for q in (.22, .78)]; b(x + w * .36, x + w * .64, h + H * .36, h + H * .64, d0 - 1.8, d0, lit or STA, .4)
    def bottle(x, h, m, d=18): t((x, h, d), (x, h + 13, d), 3.2, m, n=16); t((x, h + 13, d), (x, h + 17, d), 3.0, m, r2=1.2, n=14); t((x, h + 17, d), (x, h + 21, d), 1.3, STA, n=10)
    if k == 'drydock':
        for a, h in SH[:3]: [b(a + 3 + i * 13, a + 13 + i * 13, h, h + 20 + 3 * (i % 2), 26 - i, 30 - i, (STA, C, SZA, MIE)[i], 1) for i in range(4)] if h == 62 else ([(t((a + 7 + i * 10, h + 4, 34), (a + 7 + i * 10, h + 22, 36), 1.5, STA, n=8), t((a + 7 + i * 10, h + 20, 33), (a + 7 + i * 10, h + 25, 38), 3.2, (STA, ZOL, C)[i % 3], n=6)) for i in range(5)] if h == 95 else [t((a + 12 + i * 16, h, 20), (a + 12 + i * 16, h + 14, 20), 6.6, (MIE, STA, C)[i], n=30) for i in range(3)])
        for a, h in SH[3:]: [case(a + 1 + i * 19, h, 17, 15 + 4 * ((i + h) % 2), (C, SZA, KAD)[(i + int(h)) % 3], lit=L) for i in range(3)]
        t((30, 62, -26), (30, 74, -26), 7, KAD); t((30, 74, -26), (50, 98, -26), 4, C); t((50, 98, -26), (76, 84, -34), 3.2, STA); ring((80, -80, -36), 5, 1.8, STA, axis='Y', where=W_); lamp(80, 78, -44, 1.2, (.5, .8, 1))      # a welder's arm on the counter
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
        b(-14, 6, 108, 140, -52, -46, CIE, 2); b(-6.6, -1.4, 113, 135, -54, -51, L, .5); b(-12, 4, 121.4, 126.6, -54, -51, L, .5); b(24, 52, 62, 66, -36, -14, STA, 1); [t((30 + i * 8, 66, -26), (30 + i * 8, 79, -26), 1.8, BIA, n=12) for i in range(3)]; t((178, 62, -26), (178, 66, -26), 9, KAD); t((178, 66, -26), (172, 88, -26), 2, STA, n=10); b(160, 184, 88, 104, -30, -24, CIE, 1.4); b(162, 182, 90, 102, -31.4, -29, L, .4)
    if k == 'broker':
        ore = [glow('Ruda %d' % i, c, .7, 4) for i, c in enumerate(((.25, .75, 1), (1, .65, .15), (.9, .25, .35), (.5, 1, .6)))]
        for a, h in SH:
            if h > 62:
                b(a + 1, a + 55, h, h + 7, 8, 34, BRA if h == 95 else KAD, 1)
                for i in range(13): x, d, r = a + 6 + rnd.random() * 44, 12 + rnd.random() * 18, 2.4 + 2.6 * rnd.random(); t((x, h + 5, d), (x + rnd.uniform(-2, 2), h + 8 + r * 1.8, d), r, (ore[(int(h) // 30 + (a > 99) * 2) % 4], SZA)[i % 3 == 0], r2=r * .35, n=6, bev=.2)
            else: [case(a + 1 + i * 28, h, 26, 18, (C, KAD)[i], lit=ZOL) for i in range(2)]
        t((176, 62, -26), (176, 65, -26), 10, ZOL, r2=8); t((176, 65, -26), (176, 96, -26), 1.8, ZOL, n=14); t((156, 93, -26), (196, 97, -26), 1.4, ZOL, n=12); [(t((x, h, -26), (x, h - 14, -26), .5, ZOL, n=6), t((x, h - 15, -26), (x, h - 18, -26), 7.6, ZOL, r2=4, n=24)) for x, h in ((157, 93), (195, 97))]; [t((28 + (i % 3) * 9, 62 + 2.4 * (i // 3), -26), (28 + (i % 3) * 9, 64 + 2.4 * (i // 3), -26), 4, ZOL, n=18) for i in range(11)]
    lamp(110, 118, -14, 1.3, LIT[k])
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
