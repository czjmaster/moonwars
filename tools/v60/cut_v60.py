"""update363 — jj's GPT v60 (Moon_Wars_v60.zip): SUPPLY, DISPATCH, HANGAR and THE GATE with their empty places.
Usage: python3 tools/v60/cut_v60.py <folder with the zip's files>
room_bg_<room>_v60.png (1920x1080) -> art/room_bg_<room>.webp (quality 84), in the old ones' place.
The places are in tools/v60/slots_v60.json; the game keeps them in basescreen.js (SLOTS59).
"""
import sys, os
from PIL import Image
src = sys.argv[1]
art = os.path.join(os.path.dirname(__file__), '..', '..', 'art')
for room in ['supply', 'dispatch', 'hangar', 'gate']:
    im = Image.open(os.path.join(src, f'room_bg_{room}_v60.png')).convert('RGB')
    assert im.size == (1920, 1080), im.size
    im.save(os.path.join(art, f'room_bg_{room}.webp'), 'WEBP', quality=84, method=6)
print('ok')
