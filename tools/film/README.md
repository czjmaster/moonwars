# Zwiastun i logo

- `logo_mmhe3.mp4` — animacja logo MOON MINING He3 od jj (1920×1080, 6 s, bez dźwięku). Do każdego filmu na koniec.
- `film.js` — nagrywa grę klatka po klatce: `node film.js shot UJĘCIE` (zdjęcia), `node film.js seg UJĘCIE` (film i dźwięk ujęcia).
- `scenes*.js` — sceny (walka, boss, start, reaktor…), `segs.js` — lista ujęć: co, od kiedy, jaki kadr, jaki napis. `segs_v3.js`, `segs_k.js` — starsze ujęcia, z których korzysta.
- `score.py` — muzyka, przejścia, dźwięki; `join.py` — sklejenie; `aud.sh` — głośność; `logo.js` — podpis z numerem dema pod logo.
- `full.js SCENA SEKUNDA PLIK.jpg` — cały ekran gry.

Potrzebne: node + playwright (chromium), python3 + numpy + scipy, ffmpeg. Skrypty zakładają grę w `/home/claude/czjmaster/moonwars` i pracę w `/tmp/film`.
Gra tego folderu nie ładuje.

Kolejność: `film.js seg` dla każdego ujęcia → `aud.sh` (uruchamia `score.py`) → `join.py` → `enc.sh` (dwa przebiegi, do 19 MB na Discorda).

Zasady jj: bez daty premiery i spoilerów, angielskie napisy, bez kliknięć i powtarzanego „bum”, bez pasków HP, tylko pomarańczowa baza,
działa tylko w slotach, cmentarz i kot zostają, statki daleko od siebie, widać cały ekran gry, numer dema i „work in progress” na początku i na końcu.
