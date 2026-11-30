#!/usr/bin/env python3
"""MOON WARS — update278: the Phoenix gunship and raider, their gun cups and their keel whole again (B13).

    python3 tools/phoenix_fix/fix_top_bottom.py [--dry] [--out DIR]

jj 27.11 (B13): „Phoenix — górne sloty na działka i dół źle wycięte, brakuje kadłuba". GPT's v17 background cut ate the
dark insides of the round gun cups on the deck (only the cup's front and a loose sliver of its far lip were left, the
sky showing through) and pecked holes into the keel (the frames round the grilles, the rail under the stern).
  · THE CUPS: every small solid piece floating over the deck is the cap of a cup's gun post; under it the cup is filled
    in — from the first row with a wall on both sides down to the deck, row by row between its walls — with the dark of
    its own inside (a little lighter on its top line), and the post under the cap, so the cap no longer floats.
  · THE KEEL: a see-through hole inside the hull smaller than HOLE px is filled from its neighbours (grown in from the
    edge, each pixel the mean of the solid ones round it); in the lowest KEEL rows a gap of at most GAP px between two solid
    pixels of one row is filled the same way.
Every picture of the hull: open, roof, and both enemy colourings (mirrored for the work, then back).
"""
import sys, os, numpy as np
from PIL import Image
from collections import deque
ART = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))), 'art', '')
HULLS = ['enemy_gunship', 'enemy_raider']
SOLID, LIP_MAX, HOLE, KEEL, GAP, TOP = 128, 600, 900, 40, 6, 70

def comps(mask):
    h, w = mask.shape; lab = np.zeros((h, w), np.int32); out = []; n = 0
    for y in range(h):
        for x in range(w):
            if mask[y, x] and not lab[y, x]:
                n += 1; q = deque([(y, x)]); lab[y, x] = n; pts = []
                while q:
                    cy, cx = q.popleft(); pts.append((cy, cx))
                    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        yy, xx = cy + dy, cx + dx
                        if 0 <= yy < h and 0 <= xx < w and mask[yy, xx] and not lab[yy, xx]:
                            lab[yy, xx] = n; q.append((yy, xx))
                out.append(pts)
    return out

def grow_fill(a, hole):
    """Fill `hole` (bool) from the solid pixels round it, ring by ring."""
    hole = hole.copy(); h, w = hole.shape; n = 0
    for _ in range(64):
        if not hole.any(): break
        solid = (a[..., 3] >= SOLID) & ~hole
        nxt = []
        for y, x in zip(*np.nonzero(hole)):
            y0, y1, x0, x1 = max(0, y - 1), min(h, y + 2), max(0, x - 1), min(w, x + 2)
            m = solid[y0:y1, x0:x1]
            if m.any(): nxt.append((y, x, a[y0:y1, x0:x1][m][:, :3].mean(0)))
        if not nxt: break
        for y, x, c in nxt:
            a[y, x, :3] = c; a[y, x, 3] = 255; hole[y, x] = False; n += 1
    return n

def fix(a):
    a = a.copy(); h, w = a.shape[:2]; solid = a[..., 3] >= SOLID; done = {'cups': 0, 'holes': 0, 'keel': 0}
    # ── the cups: small solid pieces in the top band, not joined to the hull
    parts = comps(solid[:TOP])
    big = max(parts, key=len) if parts else []
    for pts in parts:
        if pts is big or len(pts) > LIP_MAX or len(pts) < 8: continue
        ys = [p[0] for p in pts]; xs = [p[1] for p in pts]
        ly0, ly1, lx0, lx1 = min(ys), max(ys), min(xs), max(xs)
        if lx1 - lx0 < 20: continue                                  # a speck, not a lip
        lw, cx = lx1 - lx0 + 1, (lx0 + lx1) / 2
        X0, X1 = max(0, int(cx - max(lw * 0.95, 30))), min(w - 1, int(cx + max(lw * 0.95, 30)))
        third = (X1 - X0) * 0.3
        # the bowl: from the first row under the lip with a wall on both sides, down to the deck
        yT, rows = None, []
        for y in range(ly1 + 1, min(h, ly1 + 40)):
            s = np.nonzero(solid[y, X0:X1 + 1])[0]
            if not len(s): continue
            L, R = X0 + s[0], X0 + s[-1]
            if yT is None and L <= X0 + third and R >= X1 - third: yT = y
            if yT is not None:
                rows.append((y, L, R))
                if solid[y, L:R + 1].all() and R - L >= (X1 - X0) * 0.8: break
        if yT is None: continue
        body = np.concatenate([a[y, L:R + 1] for y, L, R in rows]); body = body[body[:, 3] >= SOLID][:, :3]
        dark = np.percentile(body, 12, axis=0) if len(body) else np.array([38, 24, 20])
        for y, L, R in rows:
            for x in range(L, R + 1):
                if a[y, x, 3] < SOLID:
                    a[y, x, :3] = np.clip(dark * (1.3 if y == yT else 1.0), 0, 255); a[y, x, 3] = 255; done['cups'] += 1
        # the post under the lip, so the lip does not float
        pw = max(3, int(lw * 0.18))
        for y in range(ly1 + 1, yT + 1):
            for x in range(int(cx - pw), int(cx + pw) + 1):
                if a[y, x, 3] < SOLID:
                    a[y, x, :3] = np.clip(dark * 1.1, 0, 255); a[y, x, 3] = 255; done['cups'] += 1
        solid = a[..., 3] >= SOLID
    # ── the holes inside the hull (not the rooms: those are big)
    for pts in comps(~solid):
        if len(pts) > HOLE: continue
        if any(y in (0, h - 1) or x in (0, w - 1) for y, x in pts): continue
        m = np.zeros((h, w), bool)
        for y, x in pts: m[y, x] = True
        done['holes'] += grow_fill(a, m)
    solid = a[..., 3] >= SOLID
    # ── the keel: short gaps in the lowest rows
    rows = np.nonzero(solid.any(1))[0]; yb = rows[-1] if len(rows) else h - 1
    m = np.zeros((h, w), bool)
    for y in range(max(0, yb - KEEL), yb + 1):
        s = solid[y]; x = 0
        while x < w:
            if not s[x]:
                x2 = x
                while x2 < w and not s[x2]: x2 += 1
                if 0 < x and x2 < w and x2 - x <= GAP: m[y, x:x2] = True
                x = x2
            else: x += 1
    done['keel'] = grow_fill(a, m)
    return a, done

if __name__ == '__main__':
    dry = '--dry' in sys.argv
    out = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else None
    for key in HULLS:
        for suf in ['', '_roof', '_enemy', '_enemy_roof']:
            p = f'{ART}hull_{key}{suf}.png'
            a = np.array(Image.open(p).convert('RGBA'))
            flip = suf.startswith('_enemy')
            if flip: a = a[:, ::-1]
            a, d = fix(a)
            if flip: a = a[:, ::-1]
            print(f'hull_{key}{suf}: {d}')
            if not dry: Image.fromarray(np.ascontiguousarray(a)).save(os.path.join(out, os.path.basename(p)) if out else p)
