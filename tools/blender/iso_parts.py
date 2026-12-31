"""WHAT EVERY SHIP IN THE 3D FIGHT IS PUT TOGETHER FROM (update400): the bay (five squares by three), its walls and doors, the lift, the way
out at the bow, and THE MODULES, each a block of its own that fits any bay of any ship. A hull's own script says setup(metals), then lays
bays with room(), bulk(), leaves(), hatch() and — for its pictures — a module with module(kind, x, yt).

Coordinates: kit.py's side view (x along her, y down, in the pixels of the old picture; 1 px = 0.01 m), depth d into the ship: a bay goes
from B0 (the open side) to B1 (the back wall). A bay is 150 px wide and 84 high, the duct under its deck 21 more."""
import bpy, bmesh, math
from mathutils import Vector, Matrix
import kit
from kit import metal, glow, coll, bolt, box, prism, beam, tube, ring, pipe
B0, B1 = -46, 37                                                    # her rooms: from the open side to the back wall
ROW = (B1 - B0) / 3; ROW1 = B1 - ROW                                # 27.7 px deep each; the module's row starts at depth 9.3
DA, DB = -19.4, 11.4                                                # a doorway: the middle row
C12 = math.cos(math.radians(12))
class Plain(kit.Sheet):                                             # straight world: y is height at the windows' plane, depth moves nothing
    off = 0
    def P(s, x, y, d=0.0, ref=None): return Vector((x * kit.U, (d + s.off) * kit.U, (s.h - y) * kit.U / C12))
M = {}                                                              # her metals and lamps, by name
HOUSE = {                                                           # what a house builds its insides of
    'terra': dict(WALL=(0.120, 0.098, 0.078), WALLW=(0.45, 0.38, 0.30), FLOOR=(0.205, 0.180, 0.150), FLOORW=(0.42, 0.37, 0.31), ZOLTY=(0.62, 0.30, 0.02), LINE=(0.62, 0.30, 0.02), LAMP=(1.0, 0.62, 0.22), ROOM=(1.0, .82, .62)),
    'aquarius': dict(WALL=(0.052, 0.080, 0.104), WALLW=(0.30, 0.41, 0.48), FLOOR=(0.104, 0.132, 0.150), FLOORW=(0.32, 0.41, 0.46), ZOLTY=(0.62, 0.30, 0.02), LINE=(0.015, 0.26, 0.38), LAMP=(0.42, 0.84, 1.0), ROOM=(.80, .93, 1.0), DRZWI=(0.145, 0.190, 0.215)),
    'pegasus': dict(WALL=(0.205, 0.232, 0.270), WALLW=(0.58, 0.64, 0.72), FLOOR=(0.235, 0.262, 0.300), FLOORW=(0.58, 0.64, 0.70), ZOLTY=(0.62, 0.30, 0.02), LINE=(0.025, 0.25, 0.46), LAMP=(0.50, 0.86, 1.0), ROOM=(.88, .95, 1.0), DRZWI=(0.34, 0.38, 0.44)),
    'phoenix': dict(WALL=(0.085, 0.052, 0.046), WALLW=(0.42, 0.27, 0.22), FLOOR=(0.130, 0.100, 0.092), FLOORW=(0.36, 0.28, 0.25), ZOLTY=(0.62, 0.30, 0.02), LINE=(0.50, 0.035, 0.012), LAMP=(1.0, 0.40, 0.16), ROOM=(1.0, .74, .56)),
}
def setup(house='terra', **metals):
    """`metals`: the hull's own — STAL, JASNA, CIEMNA, LUFA, POMAR (the house's paint), GUMA, LAMPA, CZERN."""
    H = HOUSE[house]; M.update(metals); M['house'] = house; M['ROOM'] = H['ROOM']
    M['WALL'] = metal('Sciana', H['WALL'], worn=H['WALLW'], rough=0.55, metallic=0.25, wear=0.6, dirt=0.6, grain=0.22)
    M['FLOOR'] = metal('Podloga', H['FLOOR'], worn=H['FLOORW'], rough=0.55, metallic=0.20, wear=0.5, dirt=0.55, grain=0.22)
    M['PALE'] = metal('Winda', (0.34, 0.32, 0.29), worn=(0.6, 0.56, 0.5), rough=0.45, metallic=0.25, wear=0.6, dirt=0.55, grain=0.15)
    M['DRZWI'] = metal('Drzwi', H.get('DRZWI', (0.27, 0.245, 0.215) if house == 'terra' else (0.20, 0.135, 0.12)), worn=(0.6, 0.55, 0.48), rough=0.48, metallic=0.25, wear=0.5, dirt=0.45, grain=0.15)
    M['ZOLTY'] = metal('Pas', H['ZOLTY'], worn=(0.3, 0.22, 0.15), rough=0.6, metallic=0.0, wear=0.8, dirt=0.4)
    M['LINE'] = M['ZOLTY'] if H['LINE'] == H['ZOLTY'] else metal('Linia', H['LINE'], worn=(0.3, 0.22, 0.15), rough=0.6, metallic=0.0, wear=0.8, dirt=0.4)
    M['CYAN'] = glow('Ekran', (0.10, 0.75, 1.0), 1.0, 5.0); M['AMBER'] = glow('Swiatlo', H['LAMP'], 1.25, 26.0); M['CORE'] = glow('Rdzen', (1.0, 0.42, 0.05), 1.3, 22.0)
    M['GREEN'] = glow('Zielona', (0.1, 1.0, 0.45), 1.1, 5.0); M['RED'] = glow('Czerwona', (1.0, 0.10, 0.04), 1.2, 6.0)
    M['DUCT'] = metal('Kanal', (0.06, 0.055, 0.05), worn=(0.2, 0.17, 0.14), rough=0.7, metallic=0.2, wear=0.3, dirt=0.5, grain=0.2); M['NIEB'] = metal('Niebieska', (0.05, 0.30, 0.55), worn=(0.4, 0.6, 0.8), rough=0.45, metallic=0.1, wear=0.6, dirt=0.4)
    M['MOSIADZ'] = metal('Mosiadz', (0.55, 0.33, 0.08), worn=(0.9, 0.7, 0.35), rough=0.32, metallic=0.75, wear=0.5, dirt=0.35, grain=0.12); M['CZERW'] = metal('Czerwony lakier', (0.45, 0.03, 0.02), worn=(0.6, 0.3, 0.2), rough=0.4, metallic=0.2, wear=0.6, dirt=0.4)
    M['NIEBO'] = glow('Widok', (0.03, 0.10, 0.30), 1.0, 3.0, (0.10, 0.35, 0.75)); M['ZIEL'] = glow('Turbina', (0.10, 1.0, 0.55), 1.15, 12.0); M['GLASS'] = glow('Szyba lazienki', (.35, .62, .80), .10, .05)
    # the blocks' own
    M['BIEL'] = metal('Biel', (0.62, 0.64, 0.66), worn=(0.35, 0.37, 0.40), rough=0.40, metallic=0.05, wear=0.5, dirt=0.35, grain=0.10); M['MATER'] = metal('Materac', (0.10, 0.34, 0.42), worn=(0.2, 0.4, 0.45), rough=0.75, metallic=0, wear=0.2, dirt=0.3, grain=0.10)
    M['ZNAK'] = glow('Znak', (0.05, 0.95, 0.35), 1.15, 8.0); M['BIALA'] = glow('Biala lampa', (0.85, 0.97, 1.0), 1.15, 16.0); M['TARCZA'] = glow('Tarcza', (0.05, 0.32, 1.0), 1.35, 26.0); M['FIOLET'] = glow('Fiolet', (0.55, 0.06, 1.0), 1.3, 24.0)
    M['LOD'] = glow('Lod', (0.26, 0.66, 0.92), 0.85, 7.0, (0.10, 0.34, 0.60)); M['CIALO'] = metal('W lodzie', (0.10, 0.22, 0.32), worn=(0.4, 0.6, 0.7), rough=0.3, metallic=0.1, wear=0.4, dirt=0.4, grain=0.2); M['WIAZKA'] = glow('Wiazka', (0.02, 0.80, 0.78), 1.3, 22.0); M['ROBOT'] = metal('Robot', (0.62, 0.36, 0.02), worn=(0.4, 0.33, 0.22), rough=0.4, metallic=0.15, wear=0.9, dirt=0.45, grain=0.15)
    return M
class _N:
    """The metals as names: N.STAL."""
    def __getattr__(s, k): return M[k]
N = _N()
R = ['WNETRZE']                                                     # the collection things go to now
def bx(x0, x1, y0, y1, d0, d1, m, bev=1.0, where=None, **k): return box(x0, y0, x1, y1, d0, d1, m, bev, where=where or R[0], **k)
def cyl(a, b, r, m, where=None, **k): return tube(a, b, r, m, where=where or R[0], **k)
def bolt_r(x, y, d, r=1.1):
    o = bolt(x, y, d, N.STAL, r); coll('NITY').objects.unlink(o); coll('NITY').objects.link(o)

# ── A BAY: five squares by three (jj 29.12 04:30). The row by the wall (ROW1) belongs to the module and nobody walks there; the middle row
#    is the way through her, with the doors in it; the row at the open side is for standing, fighting, lying ──
PIT = (92, 292, -16.3, 34)                                          # a hangar's lift: from where to where along the room, and into her
def room(x0, yt, w=150, kind=None, top=False):
    """`kind='lift'`: its two squares; `top`: the shaft goes on down through this deck. `kind='hangar'` (update407): two bays in one, a pit where the
    platform of its lift goes down (PIT): the platform and the fighter on it are pictures of their own."""
    x1 = x0 + w; yf = yt + 84; yb = yt + 105                        # the deck she stands on, the duct under it
    n = round(w / 30) if w > 60 else 2; tw = w / n; pit = kind == 'hangar'; P0, P1, PD0, PD1 = x0 + PIT[0], x0 + PIT[1], PIT[2], PIT[3]; hole = kind == 'lift' and top      # the lift's shaft goes through the upper deck, by the wall only
    R[0] = 'KLAPA' if hole else 'POKLAD'
    back = ROW1 if hole else B1
    bx(x0, x1, yf, yf + 3.4, B0 + 3, B0 + 2 + ROW, N.CIEMNA, 0.5); bx(x0, P0 if pit else x1, yf, yf + 3.4, B0 + 2 + 2 * ROW - 1, back, N.CIEMNA, .5) if not hole else None; bx(x0, x1, yb - 3, yb, B0 + 3, PD0 - 1 if pit else back, N.CIEMNA, 0.5)            # the duct: a deck above, a floor below,
    bx(x0, x1, yf + 3, yb - 3, back - 3, back, N.DUCT, 0.3); bx(x0, x1, yb - 4.2, yb - 3, B0 + 3, back, N.DUCT, 0.2)          # its far side, right under the wall: what crawls in it is seen through the grating too (jj 29.12 06:32),
    for x in (x0, x1 - 2): bx(x, x + 2, yf, yb, B0 + 1.4, back, N.STAL, 0.4)
    bx(x0, x1, yf - .4, yf + 3.6, B0 + 1, B0 + 4, N.STAL, .8); bx(x0, x1, yb - 3.2, yb + .4, B0 + 1, B0 + 4, N.STAL, .8)
    m = max(2, int(w / 7.5))                                        # …and bars at the open side: what runs in it is seen (the rats')
    for i in range(1, m): bx(x0 + i * w / m - .75, x0 + i * w / m + .75, yf + 3, yb - 3, B0 + 1.6, B0 + 3.4, N.STAL, .3, where='KRATY')
    if pit:                                                         # the shaft of its lift: dark walls, a striped edge, nothing to be seen at the bottom
        for a, b, c, d, w_ in ((P0 - 2, P1 + 2, PD0 - 2, PD0, None), (P0 - 2, P1 + 2, PD1, PD1 + 2, 'WNETRZE'), (P0 - 2, P0, PD0, PD1, 'WNETRZE'), (P1, P1 + 2, PD0, PD1, 'WNETRZE')): bx(a, b, yf, yb + 34, c, d, N.CIEMNA, .4, where=w_)      # (only the near one hides what goes down in it)
        bx(P0, P1, yb + 30, yb + 34, PD0, PD1, N.CZERN, .2, where='WNETRZE'); bx(x0, P0 - 2, yb - 3, yb, PD0, back, N.CIEMNA, .4); bx(P1 + 2, x1, yf - .6, yf + 3.4, PD0 - 2, back, N.STAL, .5)
        for q in range(20): bx(P0 + q * 10, P0 + q * 10 + 9.6, yf - 2.0, yf + 1.4, PD0 - 3.6, PD0 - .2, N.CZERN if q % 2 else N.ZOLTY, .3)
        for q in range(5): bx(P0 - 3.6, P0 - .2, yf - 2.0, yf + 1.4, PD0 + q * 10.2, PD0 + q * 10.2 + 9.8, N.ZOLTY if q % 2 else N.CZERN, .3)
    for i in range(n):                                              # her deck: squares, three deep
        for r_ in range(2 if hole else 3):
            if pit and r_ and i >= 3: continue
            d0, d1 = B0 + 2 + r_ * ROW, B0 + 2 + (r_ + 1) * ROW - 1.4
            if r_ == 1:                                             # the middle row is all grating, on two bearers: the way through her
                for a in ((x0 + i * tw + .5, x0 + i * tw + 2.2), (x0 + (i + 1) * tw - 2.2, x0 + (i + 1) * tw - .5)): bx(*a, yf - 1.8, yf + 1.4, d0 + .4, d1 + .6, N.STAL, .4)
                for d in (d0 + .4, d1 - 1.2): bx(x0 + i * tw + 1.6, x0 + (i + 1) * tw - 1.6, yf - 1.8, yf + 1.4, d, d + 1.8, N.STAL, .4)
                m_ = max(3, round((tw - 4) / 4.4))
                for q in range(1, m_): bx(x0 + i * tw + 2 + q * (tw - 4) / m_ - .62, x0 + i * tw + 2 + q * (tw - 4) / m_ + .62, yf - 1.5, yf + .7, d0 + 1.4, d1 - .6, N.JASNA, .25)
                for q in (1, 2): bx(x0 + i * tw + 2, x0 + (i + 1) * tw - 2, yf - .4, yf + .8, d0 + q * (d1 - d0) / 3 - .5, d0 + q * (d1 - d0) / 3 + .5, N.STAL, .2)
            else: bx(x0 + i * tw + .7, x0 + (i + 1) * tw - .7, yf - 1.8, yf + 1, d0 + .7, d1, (N.PALE if kind == 'lift' else N.FLOOR), 0.7)
    if kind != 'lift': bx(x0 + 2, (P0 - 4 if pit else x1 - 2), yf - 2.2, yf, ROW1 - .6, ROW1 + 1.4, N.LINE, 0.2)      # the line nobody crosses: the module's row
    R[0] = 'WNETRZE'
    bx(x0, x1, yt, yb, B1, B1 + 5, N.WALL, 0.6)                     # the back wall
    for i in range(n):
        a = x0 + i * tw; bx(a + 2, a + tw - 2, yt + 26, yf - 10, B1 - 3, B1 + 1, N.WALL if i % 2 else N.STAL, 1.4)
        for y in (yt + 30, yf - 14): bolt_r(a + 5, y, B1 - 3.4); bolt_r(a + tw - 5, y, B1 - 3.4)
    bx(x0 + 8, x1 - 8, yf - 9, yf - 5, B1 - 5, B1, N.CIEMNA, 0.8)
    if kind != 'lift':
        for a, b in ((x0 + 14, x0 + w / 2 - 8), (x0 + w / 2 + 8, x1 - 14)): bx(a - 2, b + 2, yt + 16, yt + 23, B1 - 6, B1, N.CIEMNA, 1.0); bx(a, b, yt + 17.8, yt + 21.2, B1 - 7, B1 - 2, N.AMBER, 0.6)
def plate(x, yt, d0, d1):
    """Where the air of the room is told: a dark strip on the wall, the game lights its five lamps."""
    bx(x - 5.0, x - 3.6, yt + 33, yt + 71, d0, d1, N.CZERN, .8, where='SCIANA')
def bulk(x, yt, door=True, near='wall'):
    """A wall across her with a doorway in the middle row; solid from the door to the open side (or glass, before the lift)."""
    yf = yt + 84; a, b = DA, DB; S = dict(where='SCIANA')
    if door:
        bx(x - 3, x + 3, yt, yf, b, B1, N.WALL, 1.0, **S); bx(x - 3, x + 3, yt, yt + 24, a, b, N.WALL, 1.0, **S)
        for d in (a, b): bx(x - 4.4, x + 4.4, yt + 22, yf, d - 1.6, d + 1.6, N.POMAR, 0.8, **S)
        bx(x - 4.4, x + 4.4, yt + 21, yt + 25.5, a - 2, b + 2, N.POMAR, 0.8, **S); bx(x - 4.8, x + 4.8, yt + 13, yt + 16, -8, 2, N.GREEN, 0.4, **S)
        bx(x - 4.4, x + 4.4, yf - 1.6, yf + .6, a, b, N.CIEMNA, .5, **S)      # the sill the lower half goes down behind
        if near == 'wall':
            bx(x - 3, x + 3, yt, yf + 1, B0 + 1, a, N.WALL, 1.0, **S); bx(x - 4, x + 4, yt + 26, yf - 8, B0 + 5, a - 5, N.STAL, 1.2, **S); bx(x - 4.6, x + 4.6, yf - 5, yf, B0 + 2, a - 1.6, N.CIEMNA, .8, **S)
            for d in (B0 + 6.6, a - 6.6):
                for y in (yt + 29, yf - 11): bx(x - 4.7, x - 3.4, y - 1, y + 1, d - 1, d + 1, N.JASNA, .4, **S)
            plate(x, yt, B0 + 9, a - 9)
        else:
            bx(x - 1, x + 1, yt + 24, yf - 14, B0 + 3, a - 1, N.GLASS, .3, where='SZYBA'); bx(x - 2.4, x + 2.4, yf - 14, yf, B0 + 1, a, N.STAL, 1.0, where='SZYBA'); bx(x - 2, x + 2, yt, yt + 25, B0 + 1, a, N.STAL, 1.0, where='SZYBA')
    else: bx(x - 3, x + 3, yt, yf, B0 + 2, B1, N.STAL, 1.0, **S)
    if near == 'wall' or not door: bx(x - 3.4, x + 3.4, yt, yf + 21, B0 - 2, B0 + 2, N.STAL, 1.0, **S)        # the post at the open side

# ── A DOOR INSIDE HER (update400, jj 29.12 08:33: „zrób takie góra dół po połowie … takie rygle"): two halves, one goes up, one down, and they bite
#    into each other: a tongue of the upper one in a notch of the lower, the house's colour along the bite, a lock that burns in the middle. It is
#    sixteen pixels wide in the game: big plain shapes, thin ink ──
def leaves(x, yt, up='DRZWI_GORA', down='DRZWI_DOL'):
    yf = yt + 84; a, b = DA + .8, DB - .8; m = yt + 54; w = 2.3; c = (a + b) / 2
    cut = [(b, m - 7), (c + 7.5, m - 7), (c + 4.5, m + 7), (c - 4.5, m + 7), (c - 7.5, m - 7), (a, m - 7)]      # the seam: (depth, y), from the far side to the near one
    beam(x - w, x + w, [(a, yt + 24)] + [(b, yt + 24)] + [(d, y - .4) for d, y in cut], N.DRZWI, .6, where=up)
    beam(x - w, x + w, [(d, y + .4) for d, y in cut] + [(a, yf - 1), (b, yf - 1)], N.DRZWI, .6, where=down)
    for q, r_ in zip(cut, cut[1:]):                                  # the bite: a broad band of paint on either side of it
        for off, where in ((-5.4, up), (.4, down)): beam(x - w - .7, x + w, [(q[0], q[1] + off), (r_[0], r_[1] + off), (r_[0], r_[1] + off + 5.0), (q[0], q[1] + off + 5.0)], N.POMAR, .2, where=where)
    beam(x - w - .7, x, [(a + 3.4, yt + 28), (b - 3.4, yt + 28), (b - 3.4, m - 14.5), (a + 3.4, m - 14.5)], N.STAL, .5, where=up); bx(x - w - 1.4, x, yt + 31, yt + 36, a + 7, b - 7, N.CYAN, .3, where=up)
    beam(x - w - .7, x, [(a + 3.4, m + 13), (b - 3.4, m + 13), (b - 3.4, yf - 4), (a + 3.4, yf - 4)], N.STAL, .5, where=down)
    cyl((x - w - 1.6, m - 1, c), (x, m - 1, c), 3.7, N.AMBER, n=24, bev=.5, where=up)

# ── THE LIFT: two squares by the wall, so the middle row is always free. Rails, a car with a floor, a back and a roof ──
def lift(x0, top, bottom):
    """`x0`: the left side of its bay; `top`, `bottom`: the ceilings of its first and its last deck."""
    a, b = x0 + 4, x0 + 41; W = 'WINDA'; Y = bottom
    for x in (x0 + 6, x0 + 39): bx(x - 1.4, x + 1.4, top, bottom + 84, B1 - 6, B1 - 3, N.PALE, 0.6)
    bx(x0 + 1, x0 + 44, top + 83, top + 87, ROW1 - 2.4, ROW1, N.ZOLTY, .6)       # the edge of the shaft in the upper deck
    bx(a, b, Y + 78, Y + 83, ROW1 + 1.4, B1 - 6, N.PALE, 1.2, where=W); bx(a + 1, b - 1, Y + 77.4, Y + 80, ROW1 + 1, ROW1 + 3.4, N.ZOLTY, 0.6, where=W); bx(a, b, Y + 20, Y + 24, ROW1 + 1.4, B1 - 6, N.STAL, 1.2, where=W)
    bx(a + 1, b - 1, Y + 24, Y + 78, B1 - 8.4, B1 - 6.4, N.STAL, .8, where=W); bx(a + 6, b - 6, Y + 30, Y + 60, B1 - 9.4, B1 - 8, N.CIEMNA, 1.0, where=W); bx(a + 10, b - 10, Y + 24.4, Y + 26, ROW1 + 6, B1 - 12, N.AMBER, .5, where=W)
    for x in (a + 1.4, b - 1.4): bx(x - 1.2, x + 1.2, Y + 22, Y + 79, B1 - 10, B1 - 7, N.POMAR, .6, where=W)

# ── THE WAY OUT AT THE BOW: a collar as thick as her side, a chamber behind it, and a hatch that slides (jj: „masywniejsze"). The near jamb is
#    thin (update400, jj 08:40: „trochę jakby ucięte"): the whole of the hatch is seen past it ──
def bow(x, yt):
    yf = yt + 84; a, b = DA, DB; S = dict(where='SCIANA')
    bx(x - 3, x + 3, yt, yf, b, B1, N.WALL, 1, **S); bx(x - 3, x + 3, yt, yf + 1, B0 + 1, a - 2, N.WALL, 1, **S); bx(x - 3, x + 3, yt, yt + 24, a, b, N.WALL, 1, **S); bx(x - 3.4, x + 3.4, yt, yf + 21, B0 - 2, B0 + 2, N.STAL, 1.0, **S)
    bx(x - 11, x + 2, yt + 19, yf, b - 1, b + 6, N.STAL, 2.2, **S); bx(x - 12, x - 9, yt + 27, yf - 8, b + .6, b + 4.4, N.POMAR, .8, **S)
    bx(x - 3.8, x + 2, yt + 19, yf, a - 6, a + 1, N.STAL, 1.2, **S); bx(x - 4.6, x - 2.8, yt + 27, yf - 8, a - 4.4, a - .6, N.POMAR, .6, **S)
    bx(x - 11, x + 2, yt + 16, yt + 25, a + 1, b + 6, N.STAL, 2.2, **S); bx(x - 3.8, x + 2, yt + 16, yt + 25, a - 6, a + 2, N.STAL, 1.2, **S); bx(x - 12.4, x - 9, yt + 18, yt + 22, a + 5, b - 3, N.LAMPA, .8, **S); bx(x - 10, x + 2, yf - 4, yf, a, b, N.ZOLTY, .8, **S)
    bx(x + 14, x + 17, yt + 20, yf + 2, a - 2, b + 2, N.STAL, 1); bx(x + 3, x + 16, yt + 22, yt + 26, a, b, N.CIEMNA, .6); bx(x + 3, x + 16, yf - 2, yf + 1, a, b, N.FLOOR, .6); bx(x + 3, x + 16, yt + 24, yf, b, b + 3, N.CIEMNA, .6)
    bx(x + 12.4, x + 14.4, yt + 32, yf - 6, a + 6, b - 6, N.JASNA, 1.4); bx(x + 11.6, x + 13, yt + 36, yt + 44, a + 10, b - 10, N.CYAN, .5); bx(x + 4, x + 13, yt + 26, yt + 28, a + 9, b - 9, N.AMBER, .4)
    bx(x - 4, x + 4, yt + 26, yf - 8, B0 + 5, a - 9, N.STAL, 1.2, **S); bx(x - 4.6, x + 4.6, yf - 5, yf, B0 + 2, a - 6, N.CIEMNA, .8, **S)
    for d in (B0 + 6.6, a - 10.4):
        for y in (yt + 29, yf - 11): bx(x - 4.7, x - 3.4, y - 1, y + 1, d - 1, d + 1, N.JASNA, .4, **S)
    plate(x, yt, B0 + 8, a - 11)
def hatch(x, yt, where='WLAZ'):
    yf = yt + 84; a, b = DA + 1.4, DB - 1.4; mid = yt + 54; c = (a + b) / 2; p = lambda *q, **k: bx(*q, where=where, **k)
    p(x - 7, x - 1, yt + 25.4, yf - 4, a, b, N.JASNA, 1.6)
    for y0, y1 in ((yt + 28, yt + 36), (yf - 18, yf - 8)): p(x - 9, x - 5, y0, y1, a + 3, b - 3, N.STAL, 1.2)
    for d in (a + 3.4, b - 3.4): p(x - 9.4, x - 5, yt + 30, yf - 9, d - 1.8, d + 1.8, N.STAL, 1)
    p(x - 8, x - 6, mid - 1.6, mid + 1.6, a + 1, b - 1, N.ZOLTY, .4)
    cyl((x - 11.0, mid, c), (x - 7, mid, c), 8.4, N.POMAR, n=36, bev=1, where=where); cyl((x - 11.8, mid, c), (x - 7, mid, c), 5.4, N.STAL, n=32, bev=1, where=where); cyl((x - 12.4, mid, c), (x - 7, mid, c), 2.2, N.CYAN, n=18, bev=.4, where=where)
def lamps(at):
    """A lamp under the ceiling of every bay: (its middle, its ceiling)."""
    for x, y in at:
        L = bpy.data.lights.new('Lampa pokoju', 'AREA'); L.energy = 17; L.color = M['ROOM']; L.size = 1.0; L.size_y = .5; L.shape = 'RECTANGLE'; q = bpy.data.objects.new('Lampa pokoju', L); q.location = kit.SH.P(x, y + 6, -14); coll('LAMPY').objects.link(q)

# ── THE MODULES are in iso_mods.py (update407): each a machine by the wall of its bay, with what moves in it ──
def _ell(cx, cy, d, rx, ry, rd, m, where):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=24, ring_count=16, location=kit.SH.P(cx, cy, d)); o = bpy.context.object; o.scale = (rx * kit.U, rd * kit.U, ry * kit.U); [q.objects.unlink(o) for q in list(o.users_collection)]; coll(where).objects.link(o); o.data.materials.append(m); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; return o
KINDS = ('piloting', 'oxygen', 'reactor', 'hold', 'engines', 'weapons', 'artillery', 'shields', 'medbay', 'autorepair', 'cloaking', 'carbonite', 'tractor', 'hangar')
def module(kind, x, yt, where='MODUL'):
    import iso_mods; return iso_mods.build(kind, x, yt, where)
