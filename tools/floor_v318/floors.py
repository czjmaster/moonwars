"""update318 (jj 8.12): one metal floor.

  „potrzebujemy podłogę dobrą w stylu metalowym, może zastosuj tę samą podłogę w terra z phoenixa tylko zmień trochę
   odcienie aby pasowało do terra … w phoenix windy szyby mają złą i nierówną podłogę — wytnij kawałek z modułu i wstaw
   w szyb na równi z inną podłogą modułów … w terze oprócz podłogi też wstaw podłogę równo do szybów wind"

  1. Terra's wall (room_wall_terra.png) takes Phoenix's grate floor (rows FLOOR of room_wall_phoenix.png), its greys
     warmed to Terra's metal and its red underglow turned to Terra's amber.
  2. Terra's hangar (room_hangar_terra.png) takes the same floor where it had the old ribbed one (left of the lift).
  3. The lift shafts of both yards (shaft_trunk/top/bottom_<yard>.png, 120 x 280 a deck, x4 like the walls) take a
     piece of their yard's module floor in the same rows — level with the modules beside them.

Idempotent: every paste is read from a picture this tool does not change, or from its own result.
Run from the repo root: python3 -I tools/floor_v318/floors.py
"""
import colorsys
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ART = Path(sys.argv[1] if len(sys.argv) > 1 else 'art')
FLOOR = (150, 200)          # the floor band, rows of a 200-row module picture (37.5 … 50 u)
SHAFT_X = 140               # where the shaft's 120 px piece of floor is cut from the wall's 400


def rgba(name):
    return Image.open(ART / name).convert('RGBA')


def terra_tint(band):
    """Phoenix's floor in Terra's colours: greys warmed, the red glow amber."""
    a = np.array(band).astype(float) / 255.0
    out = a.copy()
    h, w = a.shape[:2]
    for y in range(h):
        for x in range(w):
            r, g, b, al = a[y, x]
            hh, ss, vv = colorsys.rgb_to_hsv(r, g, b)
            if ss > 0.38 and (hh < 0.07 or hh > 0.93) and vv > 0.25:
                nr, ng, nb = colorsys.hsv_to_rgb(0.085, min(1.0, ss * 0.92), min(1.0, vv * 1.02))
            else:
                lum = 0.299 * r + 0.587 * g + 0.114 * b
                lum = min(1.0, lum * 1.06)
                nr, ng, nb = lum * 1.10, lum * 0.98, lum * 0.82
            out[y, x] = (min(1, nr), min(1, ng), min(1, nb), al)
    return Image.fromarray((out * 255).round().astype(np.uint8), 'RGBA')


def paste_rows(dst, band, y0):
    d = dst.copy()
    d.paste(band, (0, y0))
    return d


def main():
    y0, y1 = FLOOR
    phx_wall = rgba('room_wall_phoenix.png')
    phx_band = phx_wall.crop((0, y0, phx_wall.width, y1))

    # 1. Terra's wall
    terra_band = terra_tint(phx_band)
    tw = rgba('room_wall_terra.png')
    tw.paste(terra_band, (0, y0))
    tw.save(ART / 'room_wall_terra.png')

    # 2. Terra's hangar: left of the lift's pit (x < 128 of 800)
    hg = rgba('room_hangar_terra.png')
    left = terra_band.crop((0, 0, 128, y1 - y0))
    hg.paste(left, (0, y0))
    hg.save(ART / 'room_hangar_terra.png')

    # 3. the shafts
    for yard, band in (('terra', terra_band), ('phoenix', phx_band)):
        piece = band.crop((SHAFT_X, 0, SHAFT_X + 120, y1 - y0))
        for part in ('trunk', 'top', 'bottom'):
            p = ART / f'shaft_{part}_{yard}.png'
            if not p.exists():
                continue
            im = rgba(p.name)
            assert im.size == (120, 280), (p.name, im.size)
            im.paste(piece, (0, y0))
            im.save(p)
    print('floors: terra wall, terra hangar, shafts of terra and phoenix')


if __name__ == '__main__':
    main()
