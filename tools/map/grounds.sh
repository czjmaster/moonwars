#!/bin/sh
# The three countries of the sector map (update393): art/map_ground_1…3.webp, 2700 x 1240 — the chart shows a 2000 x 920 window of
# one. Told apart by what is there, never by a colour (jj, 27.12: „księżyc jest szary"): the light is 1 1 1, the dark a touch cold.
#   sh tools/map/grounds.sh        (gcc, python3 with Pillow)
set -e
cd "$(dirname "$0")"; T=$(mktemp -d)
gcc -O3 -march=native -ffast-math -fopenmp -o "$T/moongen" moongen.c -lm
gcc -O3 -march=native -ffast-math -fopenmp -o "$T/paint" paint.c -lm
#        n seed mare sun  mount crat big rill  gamma gain
ground() {
  "$T/moongen" 2700 1240 "$2" "$T/a.ppm" "$3" "$4" - "$5" "$6" "$7" "$8"
  "$T/paint" "$T/a.ppm" "$T/b.ppm" 4 "$9" "${10}" 1 1 1 .97 .985 1.045 .18 24
  python3 -c "from PIL import Image; import sys; Image.open(sys.argv[1]).save(sys.argv[2], quality=82, method=6)" "$T/b.ppm" "../../art/map_ground_$1.webp"
}
ground 1 37 .50 21  60 1  1.3 1    1.22 .84     # Mare Nubium: a bay among highlands
ground 2 52 .60 19  52 .9 1.5 1.6  1.16 .84     # Oceanus Procellarum: an ocean of basalt, bright craters, long rilles
ground 3 62 .43 17  62 1  1.3 .7   1.16 .74     # Mare Frigoris: broken land near the pole, the sun low
rm -rf "$T"
