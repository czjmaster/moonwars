#!/usr/bin/env python3
"""A PORT'S OWN ROOMS IN THE SAME HAND AS THE MODULES (update394).

jj, 27.12: „kolory w stacjach są zbyt mocne … tylko te elementy, co są pomarańczowe, zmienić trzeba na kolor korporacyjny"; „niektóre
moduły w stacjach są ciemniejsze niż inne"; „lampki powietrza są kwadratowe, a powinny być małe kropki". The eight rooms of a port
that are no module (art/room_st_*.webp: the bar, the broker's, customs …) came from another sheet: teal walls, a grey margin round
them (black bars in customs), no lamps. Here each is cut to its picture, stood under the modules' beam and on their floor
(art/room_wall_terra.png), given the modules' four air lamps, its teal steel turned into Terra's warm grey and its cyan lamps into
amber, as bright as a module. The originals are kept in tools/v394/src. Then stationhull.js can turn the amber into any house's
colour through a mask (tools/v394/masks.py), like the base's buildings.      python3 tools/v394/station_rooms.py
"""
import os
import numpy as np, cv2
HERE = os.path.dirname(os.path.abspath(__file__)); ART = os.path.join(HERE, '..', '..', 'art'); SRC = os.path.join(HERE, 'src')
W, H = 400, 200
BEAM, FLOOR = 31, 158                               # of the modules' wall: under the beam, over the grille
#           x0  x1   y0   y1    the picture inside its margin (its floor line at y1)
CUT = {'bar': (9, 391, 4, 166), 'broker': (9, 391, 3, 163), 'customs': (9, 391, 17, 157), 'dock': (9, 391, 2, 166), 'gate': (13, 387, 3, 154),
       'lab': (9, 391, 2, 155), 'quarters': (9, 391, 3, 165), 'storage': (9, 391, 2, 165)}
ramp = lambda x, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))

wall = cv2.imread(os.path.join(ART, 'room_wall_terra.png'), cv2.IMREAD_UNCHANGED)[..., :3].astype(np.float32)
for name, (x0, x1, y0, y1) in CUT.items():
    p = os.path.join(SRC, f'room_st_{name}.webp'); im = cv2.imread(p, cv2.IMREAD_UNCHANGED)[..., :3]
    q = cv2.resize(im[y0:y1, x0:x1], (W, FLOOR + 6 - BEAM + 4), interpolation=cv2.INTER_AREA).astype(np.float32)
    b, g, r = q[..., 0], q[..., 1], q[..., 2]; V = q.max(-1); S = (V - q.min(-1)) / np.maximum(V, 1)
    cool = ramp(np.minimum(b, g) - r, 4, 22) * ramp(S, .12, .3)                   # teal and cyan: blue and green over red
    sky = ramp(b - g, 14, 34); cool *= 1 - sky                                     # a night window, a violet sign: they stay
    lamp = cool * ramp(V, 118, 186)                                                # …of it, what shines
    L = b * .114 + g * .587 + r * .299
    steel = np.stack([L * .82, L * .95, L * 1.08], -1) * 1.22 + np.array([5, 7, 9], np.float32)          # Terra's warm grey, a shade up
    pale = 1 - np.clip(S * 1.25, 0, 1); amber = np.stack([V * (.12 + .74 * pale), V * (.60 + .34 * pale), np.minimum(255, V * 1.06)], -1)      # the deeper the cyan, the deeper the orange
    o = q * (1 - cool[..., None]) + (steel * (1 - lamp[..., None]) + amber * lamp[..., None]) * cool[..., None]
    out = wall.copy(); y = BEAM - 2; out[y:y + o.shape[0]] = o
    # the shadow of the beam on the room, the grille under the furniture
    sh = np.clip(1 - np.arange(14) / 14, 0, 1)[:, None, None] * .45; out[BEAM:BEAM + 14] *= 1 - sh
    out[FLOOR + 6:] = wall[FLOOR + 6:]; m = np.linspace(0, 1, 8)[:, None, None]; out[FLOOR - 2:FLOOR + 6] = out[FLOOR - 2:FLOOR + 6] * (1 - m) + wall[FLOOR - 2:FLOOR + 6] * m; out[:BEAM] = wall[:BEAM]
    # as bright as a module between the beam and the floor
    mid = slice(BEAM, FLOOR); aim, now = 60., float((out[mid] @ np.array([.114, .587, .299], np.float32)).mean()); out[mid] = np.clip(out[mid] * np.clip(aim / now, .9, 1.32), 0, 255)
    # the four air lamps on their strip (systems.js MODULE_WALL.terra.lamps)
    x, xx, ya, yb = 302, 378, 35, 55; out[ya:yb, x:xx] = wall[ya:yb, x:xx]; cv2.rectangle(out, (x, ya), (xx - 1, yb - 1), (18, 22, 26), 1)
    f = os.path.join(ART, f'room_st_{name}.webp'); cv2.imwrite(f, out.astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 90]); print(f'{name:9s} x{aim / now:.2f}  {os.path.getsize(f)} bytes')
