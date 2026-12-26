#!/usr/bin/env python3
"""update390: the plain under a fight joins the hills behind it.

The painted near strip carried its own black band and row of dark dunes on top (its first 82 rows): over the light hills
of the middle strip that was a straight dark line across the whole screen. Those rows go; what is left begins with an
uneven, soft edge; and the hills' green cast goes too, so both grounds are the same grey. Run once: a strip already
cut (606 rows) is left alone.   python3 tools/v390/blend_ground.py
"""
import os
import numpy as np
from PIL import Image

ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'art')
CUT = 82                      # rows of band and dunes on top of the near strip
near = Image.open(os.path.join(ART, 'bg_combat_near.webp')).convert('RGBA')
if near.height == 688:
    a = np.array(near).astype(np.float32)[CUT:]
    H, W = a.shape[:2]
    x = np.arange(W) / W * 2 * np.pi            # whole periods: the strip still wraps
    edge = 16 + 7 * np.sin(3 * x + .7) + 5 * np.sin(8 * x + 2.1) + 3 * np.sin(19 * x + .3) + 2 * np.sin(47 * x)
    rng = np.random.default_rng(390)
    grain = rng.random((H, W)) * 10 - 5
    y = np.arange(H)[:, None]
    al = np.clip((y - edge[None, :] + 14 + grain) / 28, 0, 1)
    al = al * al * (3 - 2 * al)
    a[..., 3] *= al
    # its first rows as light as the hills' last ones, then its own tone
    mid = np.array(Image.open(os.path.join(ART, 'bg_combat_mid.webp')).convert('RGBA')).astype(np.float32)
    want = mid[-24:, :, :3].mean((0, 1)).mean()
    have = a[20:70, :, :3].mean()
    k = 1 + (want / have - 1) * np.clip(1 - y / 150, 0, 1)
    a[..., :3] *= k[..., None]
    Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), 'RGBA').save(os.path.join(ART, 'bg_combat_near.webp'), quality=90, method=6)
    # the hills: the green cast off, the lower the more
    h = mid.shape[0]; u = np.clip((np.arange(h) - 60) / 140, 0, 1)[:, None, None]
    rgb = mid[..., :3]; lum = rgb.mean(-1, keepdims=True)
    warm = (rgb[..., :1] - rgb[..., 1:2]) > 14          # rust and lamps keep their colour
    neutral = lum * np.array([1.0, 0.995, 1.01]) * 0.8 + rgb * 0.2
    mid[..., :3] = np.where(warm, rgb, rgb * (1 - u) + neutral * u)
    Image.fromarray(np.clip(mid, 0, 255).astype(np.uint8), 'RGBA').save(os.path.join(ART, 'bg_combat_mid.webp'), quality=90, method=6)
    print('joined')
else:
    print('already joined', near.size)
