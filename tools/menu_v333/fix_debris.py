"""update333 (jj 15.12: „asteroidy w głównym oknie na początku niektóre dalej źle wycięte i mają czarne otoczki”): the title's rock layer without the black-brown rim the cut left.
   python3 tools/menu_v333/fix_debris.py art/menu_bg_debris.png out.png"""
import sys
from PIL import Image
import numpy as np
from scipy import ndimage
src, dst = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGBA'); a = np.array(im).astype(int)
al = a[:,:,3] > 0
r,g,b = a[:,:,0],a[:,:,1],a[:,:,2]
mx = np.maximum(np.maximum(r,g),b)
warm_dark = (mx < 56) & (r > b + 3)          # the black/brown halo the cut left (the rock's shade is blue)
out = np.zeros_like(al)
lab, n = ndimage.label(al)
yy, xx = np.mgrid[-4:5, -4:5]; disk = (xx*xx + yy*yy) <= 16
for i, s in enumerate(ndimage.find_objects(lab)):
    m = lab[s] == i + 1
    if m.sum() < 30: continue                       # stray specks
    wd = warm_dark[s] & m
    # peel the halo from outside in: dark-warm pixels touching the outside, repeatedly
    cur = m.copy()
    for _ in range(40):
        outside = ~ndimage.binary_dilation(cur, iterations=0) if False else ~cur
        edge = wd & cur & ndimage.binary_dilation(outside)
        if not edge.any(): break
        cur &= ~edge
    # thin spurs off: open with a disk, keep the biggest piece, give back 1 px of rim
    op = ndimage.binary_opening(np.pad(cur, 6), structure=disk)[6:-6, 6:-6]
    l2, n2 = ndimage.label(op)
    if n2 == 0: continue
    big = l2 == (np.argmax(ndimage.sum(op, l2, range(1, n2 + 1))) + 1)
    keep = ndimage.binary_dilation(big, iterations=1) & cur
    keep = ndimage.binary_fill_holes(keep) & m
    out[s] |= keep
# soft 1-px rim
alpha = out.astype(float)
inner = ndimage.binary_erosion(out)
alpha[out & ~inner] = 0.6
a[:,:,3] = (alpha * 255).astype(int)
a[~out] = 0
Image.fromarray(a.astype(np.uint8), 'RGBA').save(dst)
print('islands', n)
