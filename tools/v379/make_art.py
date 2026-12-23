"""update379 — the painted UI pieces in jj's new look (obsidian, gold, the glass buttons with cut corners).
Draws art/base_ui_header.png, art/base_ui_footer.png and art/menu_buttons.png at the old files' sizes and slots,
so nothing that reads them moves. Run from the repo's root: python3 tools/v379/make_art.py"""
from PIL import Image, ImageDraw
S = 4
def grad(w, h, a, b):
    g = Image.new('RGBA', (1, h))
    for y in range(h):
        k = y / max(1, h - 1); g.putpixel((0, y), tuple(round(a[i] + (b[i] - a[i]) * k) for i in range(4)))
    return g.resize((w, h))
def hexa(s, a=255): return tuple(int(s[i:i + 2], 16) for i in (1, 3, 5)) + (a,)
GOLD, DIM = hexa('#c79a3f'), hexa('#6d5424')
def poly(img, pts, fill=None, line=None, lw=1):
    """a shape in the picture's own px, smooth: drawn at S times and brought down"""
    x0, y0 = min(p[0] for p in pts) - 3, min(p[1] for p in pts) - 3
    x1, y1 = max(p[0] for p in pts) + 3, max(p[1] for p in pts) + 3
    w, h = int(x1 - x0), int(y1 - y0); q = [((x - x0) * S, (y - y0) * S) for x, y in pts]
    if fill:
        m = Image.new('L', (w * S, h * S)); ImageDraw.Draw(m).polygon(q, fill=255); m = m.resize((w, h), Image.LANCZOS)
        g = grad(w, h, *fill); g.putalpha(Image.composite(g.getchannel('A'), Image.new('L', (w, h)), m)); img.alpha_composite(g, (int(x0), int(y0)))
    if line:
        m = Image.new('RGBA', (w * S, h * S), line[:3] + (0,)); ImageDraw.Draw(m).line(q + q[:2], fill=line, width=int(lw * S), joint='curve')
        img.alpha_composite(m.resize((w, h), Image.LANCZOS), (int(x0), int(y0)))
def box(x0, y0, x1, y1): return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
def gem(img, x, y, r=5): poly(img, [(x, y - r), (x + r, y), (x, y + r), (x - r, y)], (hexa('#f6d88f'), hexa('#c79a3f')))
def plate(img, x0, y0, x1, y1):
    poly(img, box(x0, y0, x1, y1), (hexa('#1b1e34'), hexa('#0d0f1a')), GOLD, 1.5)
    poly(img, box(x0 + 5, y0 + 5, x1 - 5, y1 - 5), None, DIM, 1.2)
    for x, y in box(x0, y0, x1, y1): gem(img, x, y, 4.5)
# the header: three plates over a gold rail
H = grad(1920, 93, hexa('#12142a'), hexa('#07080f'))
for a, b in ((25, 475), (507, 1522), (1557, 1897)): plate(H, a, 9, b, 63)
poly(H, box(0, 75, 1920, 78), (hexa('#f6d88f'), hexa('#8d6a2a'))); poly(H, box(0, 82, 1920, 83), (DIM, DIM))
H.convert('RGB').save('art/base_ui_header.png')
# the foot: the keeper's plate with his portrait's frame, the contract's plate, the buttons' bay
F = grad(1920, 192, hexa('#10122200'[:7]), hexa('#06070d'))
poly(F, box(0, 0, 1920, 2), (GOLD, DIM))
plate(F, 24, 18, 924, 173); plate(F, 942, 18, 1512, 173)
poly(F, box(43, 32, 174, 162), (hexa('#0a0c18'), hexa('#0a0c18')), GOLD, 1.5)
F.convert('RGB').save('art/base_ui_footer.png')
# the title screen's buttons: normal, hover, pressed, danger
M = Image.new('RGBA', (1024, 512))
for (x, y), (a, b), u in (((56, 60), ('#284468', '#162640'), '#58c8ff'), ((568, 60), ('#3f86b4', '#235a86'), '#b8f2ff'),
                          ((56, 300), ('#0e5d86', '#0b4a6c'), '#58c8ff'), ((568, 300), ('#7c2f34', '#491920'), '#ff7a70')):
    x0, y0, x1, y1, c = x + 4, y + 6, x + 396, y + 74, 18
    P = [(x0 + c, y0), (x1, y0), (x1, y1 - c), (x1 - c, y1), (x0, y1), (x0, y0 + c)]
    poly(M, P, (hexa(a, 244), hexa(b, 244)))
    poly(M, [(x0, y1 - 4), (x1 - c + 4, y1 - 4), (x1 - c, y1), (x0, y1)], (hexa(u), hexa(u)))
M.save('art/menu_buttons.png')
# the building buttons along the top: normal, hover, here
T = Image.new('RGBA', (1024, 256))
for x, (a, b), u in ((32, ('#22395a', '#142236'), '#58c8ff'), (362, ('#3f86b4', '#235a86'), '#b8f2ff'), (692, ('#9df4ff', '#2cbcf5'), '#ffffff')):
    x0, y0, x1, y1, c = x + 4, 87, x + 296, 169, 24
    poly(T, [(x0 + c, y0), (x1, y0), (x1, y1 - c), (x1 - c, y1), (x0, y1), (x0, y0 + c)], (hexa(a), hexa(b)))
    poly(T, [(x0, y1 - 7), (x1 - c + 7, y1 - 7), (x1 - c, y1), (x0, y1)], (hexa(u), hexa(u)))
T.save('art/base_ui_tabs.png')
