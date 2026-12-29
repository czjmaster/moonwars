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
def room(x0, yt, w=150, kind=None, top=False):
    """`kind='lift'`: its two squares; `top`: the shaft goes on down through this deck."""
    x1 = x0 + w; yf = yt + 84; yb = yt + 105                        # the deck she stands on, the duct under it
    n = 5 if w > 60 else 2; tw = w / n; hole = kind == 'lift' and top      # the lift's shaft goes through the upper deck, by the wall only
    R[0] = 'KLAPA' if hole else 'POKLAD'
    back = ROW1 if hole else B1
    bx(x0, x1, yf, yf + 3.4, B0 + 3, B0 + 2 + ROW, N.CIEMNA, 0.5); bx(x0, x1, yf, yf + 3.4, B0 + 2 + 2 * ROW - 1, back, N.CIEMNA, .5) if not hole else None; bx(x0, x1, yb - 3, yb, B0 + 3, back, N.CIEMNA, 0.5)            # the duct: a deck above, a floor below,
    bx(x0, x1, yf + 3, yb - 3, back - 3, back, N.DUCT, 0.3); bx(x0, x1, yb - 4.2, yb - 3, B0 + 3, back, N.DUCT, 0.2)          # its far side, right under the wall: what crawls in it is seen through the grating too (jj 29.12 06:32),
    for x in (x0, x1 - 2): bx(x, x + 2, yf, yb, B0 + 1.4, back, N.STAL, 0.4)
    bx(x0, x1, yf - .4, yf + 3.6, B0 + 1, B0 + 4, N.STAL, .8); bx(x0, x1, yb - 3.2, yb + .4, B0 + 1, B0 + 4, N.STAL, .8)
    m = max(2, int(w / 7.5))                                        # …and bars at the open side: what runs in it is seen (the rats')
    for i in range(1, m): bx(x0 + i * w / m - .75, x0 + i * w / m + .75, yf + 3, yb - 3, B0 + 1.6, B0 + 3.4, N.STAL, .3, where='KRATY')
    for i in range(n):                                              # her deck: squares, three deep
        for r_ in range(2 if hole else 3):
            d0, d1 = B0 + 2 + r_ * ROW, B0 + 2 + (r_ + 1) * ROW - 1.4
            if r_ == 1:                                             # the middle row is all grating, on two bearers: the way through her
                for a in ((x0 + i * tw + .5, x0 + i * tw + 2.2), (x0 + (i + 1) * tw - 2.2, x0 + (i + 1) * tw - .5)): bx(*a, yf - 1.8, yf + 1.4, d0 + .4, d1 + .6, N.STAL, .4)
                for d in (d0 + .4, d1 - 1.2): bx(x0 + i * tw + 1.6, x0 + (i + 1) * tw - 1.6, yf - 1.8, yf + 1.4, d, d + 1.8, N.STAL, .4)
                m_ = max(3, round((tw - 4) / 4.4))
                for q in range(1, m_): bx(x0 + i * tw + 2 + q * (tw - 4) / m_ - .62, x0 + i * tw + 2 + q * (tw - 4) / m_ + .62, yf - 1.5, yf + .7, d0 + 1.4, d1 - .6, N.JASNA, .25)
                for q in (1, 2): bx(x0 + i * tw + 2, x0 + (i + 1) * tw - 2, yf - .4, yf + .8, d0 + q * (d1 - d0) / 3 - .5, d0 + q * (d1 - d0) / 3 + .5, N.STAL, .2)
            else: bx(x0 + i * tw + .7, x0 + (i + 1) * tw - .7, yf - 1.8, yf + 1, d0 + .7, d1, (N.PALE if kind == 'lift' else N.FLOOR), 0.7)
    if kind != 'lift': bx(x0 + 2, x1 - 2, yf - 2.2, yf, ROW1 - .6, ROW1 + 1.4, N.LINE, 0.2)      # the line nobody crosses: the module's row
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

# ── THE MODULES: each like itself (jj), all of it in the row by the wall, right of what the wall before it hides. (x, y) is the left wall of
#    the bay and its deck; the machine has x+84 .. x+146 to itself ──
def station(x, y, m, wide=26):
    """Its control: a desk with a lit top, and over it on the wall the screen the game writes the module's sign on."""
    a, b = x + 56, x + 56 + wide; yt = y - 84; r = R[0]
    bx(a, b, y - 17, y - 2, ROW1 + 7, B1 - 6, N.STAL, 1.6); beam(a - 1, b + 1, [(ROW1 + 3, y - 16), (ROW1 + 15, y - 27), (B1 - 6, y - 27), (B1 - 6, y - 14)], N.JASNA, 1.0, where=r); beam(a + 1.4, b - 1.4, [(ROW1 + 3.4, y - 17.6), (ROW1 + 14, y - 27.4), (ROW1 + 14.6, y - 26.6), (ROW1 + 4, y - 16.6)], m, 0.2, where=r)
    bx(a - 2, a + 28, yt + 33, yt + 56, B1 - 7, B1 - 2, N.STAL, 1.8); bx(a + 1, a + 25, yt + 35.4, yt + 53.6, B1 - 8, B1 - 5, N.CZERN, .8)
def piloting(x, y):
    """A wide view ahead over a curved desk, a yoke, a seat's back."""
    station(x, y, N.CYAN); r = R[0]; bx(x + 84, x + 145, y - 55, y - 31, B1 - 7, B1 - 2, N.STAL, 2); bx(x + 87, x + 142, y - 52, y - 34, B1 - 8.4, B1 - 5, N.NIEBO, .8)
    bx(x + 86, x + 144, y - 18, y - 2, ROW1 + 9, B1 - 5, N.STAL, 1.8); beam(x + 84, x + 146, [(ROW1 + 6, y - 16), (ROW1 + 16, y - 26), (B1 - 5, y - 26), (B1 - 5, y - 14)], N.JASNA, 1.2, where=r)
    for q in (88, 108, 128): beam(x + q, x + q + 15, [(ROW1 + 6.6, y - 17.4), (ROW1 + 15, y - 26.2), (ROW1 + 15.6, y - 25.4), (ROW1 + 7.2, y - 16.6)], N.CYAN if q != 108 else N.AMBER, .2, where=r)
    cyl((x + 115, y - 20, ROW1 + 8), (x + 115, y - 31, ROW1 + 2), 1.6, N.GUMA, n=14); bx(x + 106, x + 124, y - 34, y - 30, ROW1 - .5, ROW1 + 3, N.GUMA, 1.4); [bx(x + q - 1.8, x + q + 1.8, y - 39, y - 30, ROW1 - .5, ROW1 + 3, N.POMAR, 1.2) for q in (106.5, 123.5)]
def oxygen(x, y):
    """A fan as tall as a man behind a grille, and a bottle with a blue band."""
    station(x, y, N.CYAN); r = R[0]; X, Y = x + 109, y - 29; cyl((X, Y, B1 - 10), (X, Y, B1 - 1), 24, N.STAL, n=56, bev=2); cyl((X, Y, B1 - 11), (X, Y, B1 - 6), 20.5, N.CZERN, n=56, bev=.5); ring((X, Y, B1 - 11), 21.4, 2.0, N.NIEB, axis='Y', where=r)
    for k in range(6):
        t = k * math.pi / 3 + .2; q = [(X + math.cos(t + u) * r_, Y + math.sin(t + u) * r_) for r_, u in ((4, -.4), (18.6, -.30), (18.6, .26), (4, .4))]; prism(q, B1 - 13, B1 - 11.6, N.JASNA, .5, where=r)
    cyl((X, Y, B1 - 16), (X, Y, B1 - 10), 5, N.NIEB, n=30, bev=1.2)
    q = x + 139; D = ROW1 + 9; cyl((q, y - 2, D), (q, y - 40, D), 7, N.PALE, n=30, bev=3); cyl((q, y - 27, D), (q, y - 20, D), 7.5, N.NIEB, n=30, bev=.4); cyl((q, y - 40, D), (q, y - 45, D), 2.6, N.POMAR, n=16)
    pipe([(q, y - 45, D), (q, y - 50, ROW1 + 12), (q - 7, y - 54, B1 - 8)], 1.5, N.NIEB, where=r)
def reactor(x, y):
    """A burning core in a cage."""
    station(x, y, N.AMBER); X, D = x + 109, ROW1 + 13.6; r = R[0]
    cyl((X, y - 2, D), (X, y - 11, D), 15, N.STAL, n=48, bev=2); cyl((X, y - 11, D), (X, y - 47, D), 8.6, N.CORE, n=40); cyl((X, y - 47, D), (X, y - 58, D), 15, N.STAL, n=48, bev=2)
    for q in (20, 29, 38): ring((X, y - q, D), 10.6, 1.3, N.STAL, where=r)
    for k in range(5): a = k * math.pi * 2 / 5 + .55; q, d = X + math.cos(a) * 12.6, D + math.sin(a) * 12.6; cyl((q, y - 9, d), (q, y - 50, d), 1.6, N.POMAR, n=14)
    for q in (X - 28, X + 26): bx(q - 8, q + 8, y - 34, y - 2, ROW1 + 8, B1 - 4, N.STAL, 2); bx(q - 5.5, q + 5.5, y - 30, y - 22, ROW1 + 7, ROW1 + 10, N.AMBER, .6); [bx(q - 5.5, q + 5.5, y - 18 + i * 5, y - 15.4 + i * 5, ROW1 + 7.2, ROW1 + 10, N.CZERN, .3) for i in range(3)]
    pipe([(X - 20, y - 28, ROW1 + 12), (X - 14, y - 28, ROW1 + 12), (X - 12, y - 28, ROW1 + 13)], 2, N.POMAR, where=r); pipe([(X + 20, y - 28, ROW1 + 12), (X + 14, y - 28, ROW1 + 12), (X + 12, y - 28, ROW1 + 13)], 2, N.POMAR, where=r)
def hold(x, y):
    """Cases in a stack, strapped."""
    for q, d, w, h, up, m in ((49, 1, 34, 22, 0, N.JASNA), (86, 3, 26, 20, 0, N.POMAR), (115, 1, 29, 24, 0, N.STAL), (53, 4, 26, 19, 22, N.POMAR), (119, 4, 22, 18, 24, N.JASNA), (84, 6, 24, 17, 20, N.STAL)):
        a = x + q; y1 = y - 2 - up; y0 = y1 - h; d0 = ROW1 + d; bx(a, a + w, y0, y1, d0, B1 - 4, m, 2.2); [bx(a + w * f - 1.6, a + w * f + 1.6, y0 - .8, y1, d0 - .8, B1 - 3.4, N.CIEMNA, 0.6) for f in (.25, .75)]; bx(a + w * .42, a + w * .58, y0 + 5, y0 + 9, d0 - 1.6, d0 + 1, N.ZOLTY, .4)
def engines(x, y):
    """Two turbines through her stern wall, one over the other, burning behind their rings."""
    station(x, y, N.GREEN); r = R[0]; D = ROW1 + 14
    for q in (y - 17, y - 43):
        k = 12.4; cyl((x + 86, q, D), (x + 148, q, D), k - 2.4, N.LUFA, n=40, bev=2)
        for a in (89, 102, 132, 145): cyl((x + a - 2.6, q, D), (x + a + 2.6, q, D), k, N.STAL, n=40, bev=1)
        cyl((x + 109, q, D), (x + 125, q, D), k - 1.4, N.ZIEL, n=40, bev=.6); [cyl((x + a - .8, q, D), (x + a + .8, q, D), k - .6, N.STAL, n=40) for a in (113, 117, 121)]
    [bx(x + a - 4, x + a + 4, y - 8, y - 2, ROW1 + 5, B1 - 6, N.CIEMNA, 1) for a in (95, 138)]; pipe([(x + 82, y - 17, D), (x + 77, y - 20, D), (x + 77, y - 40, D), (x + 82, y - 43, D)], 2.6, N.POMAR, where=r)
def weapons(x, y):
    """A rack of shells as long as an arm, a hoist up to the turret, a sight."""
    station(x, y, N.RED); r = R[0]; D = ROW1 + 9; bx(x + 89, x + 123, y - 6, y - 2, ROW1 + 3, B1 - 4, N.STAL, 1); bx(x + 89, x + 123, y - 50, y - 46, ROW1 + 8, B1 - 4, N.STAL, 1); [bx(x + q - 1.6, x + q + 1.6, y - 50, y - 2, B1 - 9, B1 - 4, N.STAL, .8) for q in (90, 122)]
    for i in range(3):
        q = x + 96 + i * 10; cyl((q, y - 6, D), (q, y - 29, D), 4.3, N.MOSIADZ, n=22, bev=.8); tube((q, y - 29, D), (q, y - 42, D), 4.3, N.CZERW, r2=.9, n=22, bev=.3, where=r); cyl((q, y - 27, D), (q, y - 29.6, D), 4.6, N.STAL, n=22, bev=.3)
    q = x + 137.5; D = ROW1 + 11; bx(x + 129, x + 146, y - 84, y - 2, ROW1 + 12, B1 - 3, N.STAL, 1.8); bx(x + 131.5, x + 143.5, y - 60, y - 8, ROW1 + 10.6, ROW1 + 14, N.CZERN, 1); cyl((q, y - 14, D), (q, y - 32, D), 3.8, N.MOSIADZ, n=20, bev=.8); tube((q, y - 32, D), (q, y - 43, D), 3.8, N.CZERW, r2=.8, n=20, bev=.3, where=r)
def shields(x, y):
    """A blue sun hung between two poles, hoops turning round it."""
    station(x, y, N.TARCZA); r = R[0]; X, Y, D = x + 113, y - 31, ROW1 + 14
    cyl((X, y - 2, D), (X, y - 7, D), 17, N.STAL, n=48, bev=1.6); tube((X, y - 7, D), (X, y - 15, D), 12, N.JASNA, r2=5, n=40, bev=1, where=r); tube((X, y - 56, D), (X, y - 47, D), 13, N.JASNA, r2=5, n=40, bev=1, where=r); cyl((X, y - 84, D), (X, y - 55, D), 7, N.STAL, n=32, bev=1)
    kit._ball = getattr(kit, '_ball', None); bpy.ops.mesh.primitive_uv_sphere_add(radius=11.5 * kit.U, segments=40, ring_count=24, location=kit.SH.P(X, Y, D)); o = bpy.context.object; [q.objects.unlink(o) for q in list(o.users_collection)]; coll(r).objects.link(o); o.data.materials.append(N.TARCZA); [setattr(p, 'use_smooth', True) for p in o.data.polygons]
    for rot, k in (((.5, .35, 0), 17.5), ((1.35, -.5, 0), 16.2)): o = ring((X, Y, D), k, 1.5, N.STAL, where=r); o.rotation_euler = rot
    for q in (x + 91, x + 137):
        cyl((q, y - 2, D + 3), (q, y - 52, D + 3), 4.4, N.STAL, n=24, bev=1); [cyl((q, y - 9 - i * 7, D + 3), (q, y - 12 - i * 7, D + 3), 6.6, N.MOSIADZ, n=28, bev=.7) for i in range(6)]; cyl((q, y - 52, D + 3), (q, y - 56, D + 3), 3, N.TARCZA, n=20, bev=.8)
def medbay(x, y):
    """A white bed under a hoop that reads you, a green cross on the wall."""
    station(x, y, N.CYAN); r = R[0]; a, b = x + 86, x + 145
    bx(a + 4, b - 4, y - 9, y - 2, ROW1 + 6, B1 - 7, N.STAL, 1.4); bx(a, b, y - 15, y - 9, ROW1 + 2, B1 - 4, N.BIEL, 2.2); bx(a + 2, b - 2, y - 18.4, y - 14, ROW1 + 4, B1 - 6, N.MATER, 2.0); bx(a + 3, a + 15, y - 21.6, y - 17, ROW1 + 6, B1 - 8, N.BIEL, 2.0); bx(b - 3, b + 1, y - 24, y - 9, ROW1 + 2, B1 - 4, N.BIEL, 1.4)
    X, D = x + 121, ROW1 + 14; o = ring((X, y - 23, D), 15.5, 2.6, N.BIEL, axis='X', where=r); o = ring((X, y - 23, D), 13.4, 1.1, N.CYAN, axis='X', where=r)      # the hoop round the bed
    bx(x + 86, x + 107, y - 52, y - 31, B1 - 6, B1 - 1, N.BIEL, 1.6); bx(x + 94.1, x + 98.9, y - 49, y - 34, B1 - 7.4, B1 - 5, N.ZNAK, .4); bx(x + 89, x + 104, y - 43.9, y - 39.1, B1 - 7.4, B1 - 5, N.ZNAK, .4)
    cyl((x + 143, y - 14, ROW1 + 21), (x + 143, y - 50, ROW1 + 21), 1.0, N.PALE, n=12, bev=0); bx(x + 139.4, x + 146.6, y - 51, y - 38, ROW1 + 19, ROW1 + 23, N.CYAN, 1.6)
def autorepair(x, y):
    """A yellow arm over a bench, its claw on a drone; tools on the wall."""
    station(x, y, N.GREEN); r = R[0]; D = ROW1 + 13; bx(x + 104, x + 146, y - 15, y - 11, ROW1 + 3, B1 - 5, N.JASNA, 1.2); [bx(q, q + 5, y - 11, y - 2, ROW1 + 5, B1 - 7, N.STAL, 1) for q in (x + 107, x + 138)]
    for i in range(6): bx(x + 105 + i * 7, x + 108.4 + i * 7, y - 14.8, y - 11.6, ROW1 + 2.4, ROW1 + 4, N.ZOLTY, .3)
    cyl((x + 92, y - 2, D), (x + 92, y - 11, D), 9.5, N.STAL, n=36, bev=1.4); cyl((x + 92, y - 11, D), (x + 92, y - 16, D), 7, N.ROBOT, n=32, bev=1)
    J = ((x + 92, y - 17, D), (x + 99, y - 45, D), (x + 122, y - 49, D), (x + 125, y - 35, D))
    for p, q, k in zip(J, J[1:], (4.2, 3.4, 2.4)): cyl(p, q, k, N.ROBOT, n=24, bev=1)
    for p, k in zip(J[:3], (6, 5.4, 4.6)): cyl((p[0], p[1], p[2] - 6), (p[0], p[1], p[2] + 6), k, N.STAL, n=28, bev=1)
    for s in (-1, 1): prism([(x + 125 + s * 1, y - 36), (x + 125 + s * 6, y - 32), (x + 125 + s * 5, y - 25), (x + 125 + s * 3.4, y - 25), (x + 125 + s * 3.6, y - 31), (x + 125, y - 33)], D - 2, D + 2, N.STAL, .5, where=r)
    cyl((x + 125, y - 15, D), (x + 125, y - 22, D), 8, N.PALE, n=32, bev=2.4); cyl((x + 125, y - 22, D), (x + 125, y - 25, D), 4, N.GREEN, n=20, bev=1); [cyl((x + 125 + s * 13, y - 19, D), (x + 125 + s * 13, y - 21, D), 5, N.STAL, n=24, bev=.6) for s in (-1, 1)]; cyl((x + 112, y - 19.4, D), (x + 138, y - 19.4, D), 1.3, N.STAL, n=12, bev=0)
    bx(x + 128, x + 147, y - 62, y - 36, B1 - 5, B1 - 1, N.CIEMNA, 1.2)
    for i, m in enumerate((N.CZERW, N.PALE, N.ROBOT)): bx(x + 131 + i * 5.4, x + 133 + i * 5.4, y - 58, y - 44, B1 - 6.8, B1 - 4, m, .5); bx(x + 129.8 + i * 5.4, x + 134.2 + i * 5.4, y - 44, y - 40, B1 - 7, B1 - 4, N.STAL, .6)
def cloaking(x, y):
    """Three violet crystals in a crown of coils."""
    station(x, y, N.FIOLET); r = R[0]; X, D = x + 114, ROW1 + 14
    cyl((X, y - 2, D), (X, y - 8, D), 22, N.STAL, n=52, bev=1.6); ring((X, y - 10, D), 19.6, 2.2, N.MOSIADZ, where=r); ring((X, y - 17, D), 19.6, 1.2, N.STAL, where=r)
    for q, d, h, k, lean in ((0, 2, 50, 6.6, 0), (-13, -3, 30, 4.8, -4), (13, -2, 36, 5.2, 4)):
        tube((X + q, y - 7, D + d), (X + q + lean * .7, y - h * .72, D + d), k * .62, N.FIOLET, r2=k, n=6, bev=.3, where=r); tube((X + q + lean * .7, y - h * .72, D + d), (X + q + lean, y - h - 6, D + d), k, N.FIOLET, r2=.4, n=6, bev=.2, where=r)
    for k in range(6): a = k * math.pi / 3 + .3; q, d = X + math.cos(a) * 19.6, D + math.sin(a) * 12; cyl((q, y - 6, d), (q, y - 22, d), 1.7, N.STAL, n=14, bev=.4); cyl((q, y - 22, d), (q, y - 25, d), 2.6, N.MOSIADZ, n=16, bev=.8)
    bx(x + 90, x + 146, y - 84, y - 74, ROW1 + 6, B1 - 2, N.STAL, 1.6); [cyl((x + q, y - 74, D), (x + q, y - 66, D), 3.6, N.MOSIADZ, n=20, bev=.8) for q in (98, 114, 130)]
def carbonite(x, y):
    """Two slabs of ice standing in their frames, a man in each."""
    station(x, y, N.LOD); r = R[0]
    for i, a in enumerate((x + 87, x + 118)):
        b = a + 27; D = ROW1 + 12; bx(a, b, y - 60, y - 2, D + 3, B1 - 3, N.STAL, 1.8); bx(a - 1, b + 1, y - 7, y - 2, D - 5, B1 - 3, N.JASNA, 1.4); bx(a - 1, b + 1, y - 63, y - 57, D - 3, B1 - 3, N.JASNA, 1.4); bx(a + 3, b - 3, y - 57, y - 7, D, D + 5, N.LOD, 1.0)
        X = (a + b) / 2; ell = lambda cx, cy, rx, ry, rd=2.4: _ell(cx, cy, D - .4, rx, ry, rd, N.CIALO, r)
        ell(X, y - 48, 3.6, 4.4); ell(X, y - 35, 6.0, 8.6); ell(X - 7.2, y - 36, 1.9, 8); ell(X + 7.2, y - 36, 1.9, 8); ell(X - 3, y - 18, 2.6, 10.5); ell(X + 3, y - 18, 2.6, 10.5)
        bx(X - 5, X + 5, y - 61.6, y - 58.8, D - 4, D - 1, N.LOD if i else N.RED, .4); pipe([(X, y - 63, B1 - 8), (X, y - 74, B1 - 8), (X + (8 if i else -8), y - 80, B1 - 6)], 2.2, N.NIEB, where=r)
def _ell(cx, cy, d, rx, ry, rd, m, where):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1, segments=24, ring_count=16, location=kit.SH.P(cx, cy, d)); o = bpy.context.object; o.scale = (rx * kit.U, rd * kit.U, ry * kit.U); [q.objects.unlink(o) for q in list(o.users_collection)]; coll(where).objects.link(o); o.data.materials.append(m); [setattr(p, 'use_smooth', True) for p in o.data.polygons]; return o
def tractor(x, y):
    """A dish that looks out of her, rings of light one behind another."""
    station(x, y, N.WIAZKA); r = R[0]; X, Y = x + 115, y - 33
    bx(X - 11, X + 11, y - 9, y - 2, ROW1 + 8, B1 - 4, N.STAL, 1.6); prism([(X - 9, y - 9), (X + 9, y - 9), (X + 5, y - 20), (X - 5, y - 20)], ROW1 + 14, B1 - 6, N.STAL, 1.4, where=r)
    cyl((X, Y, B1 - 14), (X, Y, B1 - 3), 13, N.STAL, n=44, bev=2); tube((X, Y, B1 - 14), (X, Y, ROW1 + 6), 10, N.JASNA, r2=23, n=56, bev=1, where=r, cap=False); cyl((X, Y, B1 - 15), (X, Y, B1 - 12), 9, N.WIAZKA, n=36, bev=.5)
    for d, k in ((ROW1 + 5.6, 23), (ROW1 + 9.4, 17.2)): ring((X, Y, d), k, 1.6 if k > 20 else 1.1, N.STAL if k > 20 else N.WIAZKA, axis='Y', where=r)
    tube((X, Y, ROW1 + 13), (X, Y, ROW1 + 2), 3, N.WIAZKA, r2=1.2, n=20, bev=.4, where=r)
    for k in range(3): a = k * math.pi * 2 / 3 + .5; cyl((X + math.cos(a) * 22, Y + math.sin(a) * 22, ROW1 + 6), (X, Y, ROW1 + 4), 1.1, N.POMAR, n=12, bev=0)
    [cyl((x + 90 + i * 50, y - 2, B1 - 9), (x + 90 + i * 50, y - 46, B1 - 9), 4.4, N.STAL, n=24, bev=1.2) for i in (0, 1)]; [cyl((x + 90 + i * 50, y - 10 - j * 9, B1 - 9), (x + 90 + i * 50, y - 13 - j * 9, B1 - 9), 5.6, N.WIAZKA, n=24, bev=.5) for i in (0, 1) for j in range(4)]
MODULES = dict(piloting=piloting, oxygen=oxygen, reactor=reactor, hold=hold, engines=engines, weapons=weapons, shields=shields, medbay=medbay, autorepair=autorepair, cloaking=cloaking, carbonite=carbonite, tractor=tractor)
def module(kind, x, yt, where='MODUL'):
    was = R[0]; R[0] = where; MODULES[kind](x, yt + 84); R[0] = was
