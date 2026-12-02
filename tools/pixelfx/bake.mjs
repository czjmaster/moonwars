#!/usr/bin/env node
/* MOON WARS — bake the pixel effects (update286).
 *
 * The combat effects (hull hits, a ship going up, the jump-out, deck fires, a module shorting) are drawn
 * with pixelfx (github.com/patch-gg/pixelfx, MIT) from our own effect sources in tools/pixelfx/moonwars/,
 * rendered to sprite sheets in the game's colours and played by js/pixfx.js.
 *
 *   node tools/pixelfx/bake.mjs /path/to/pixelfx
 *
 * 1. copies tools/pixelfx/moonwars/*.js into <pixelfx>/src/fx/moonwars/
 * 2. renders every VARIANT below with --sheet (transparent PNG + Aseprite JSON)
 * 3. writes art/fx_<name>.png (quantised to 256 colours) and lists them in art/manifest.json
 * 4. rewrites the table between the BAKED markers in js/pixfx.js
 * Bump art/manifest.json's "version" by hand afterwards (every art change does).
 */
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, copyFileSync, mkdirSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const PFX = process.argv[2];
if (!PFX) { console.error("usage: node tools/pixelfx/bake.mjs <pixelfx dir>"); process.exit(1); }

/* name in the game → effect id + its options. `scale` is how big the game draws it (1 = a pixel is a pixel). */
const VARIANTS = {
  hit_laser:   { id: "moonwars/hull-laser" },
  hit_heavy:   { id: "moonwars/hull-laser", opts: { k: 1.5, seed: 9, palette: ["#2a0808", "#5c140a", "#a3260f", "#e0441c", "#ff6a2a", "#ffa060", "#ffd8b0", "#ffffff"] } },
  hit_ion:     { id: "moonwars/hull-ion" },
  hit_blast:   { id: "moonwars/hull-blast" },
  hit_torpedo: { id: "moonwars/hull-blast", opts: { k: 1.35, seed: 17, ring: "#4dd8c0" } },
  ship_boom:   { id: "moonwars/ship-explode" },
  warp_out:    { id: "moonwars/warp-out" },
  fire:        { id: "moonwars/room-fire" },
  fire_blue:   { id: "moonwars/room-fire", opts: { seed: 12, palette: ["#060a24", "#0c1a5a", "#1a3aa0", "#2a64e0", "#4d9fff", "#7ab8ff", "#b0d4ff", "#f0f8ff"] } },
  sparks:      { id: "moonwars/module-sparks" },
};

const src = join(ROOT, "tools", "pixelfx", "moonwars"), dst = join(PFX, "src", "fx", "moonwars");
mkdirSync(dst, { recursive: true });
for (const f of readdirSync(src)) if (f.endsWith(".js")) copyFileSync(join(src, f), join(dst, f));

const out = "/tmp/mw_pixfx_bake", table = {};
for (const [name, v] of Object.entries(VARIANTS)) {
  const args = [join(PFX, "tools", "render.mjs"), v.id, "--sheet", "--max", "4", "--out", join(out, name)];
  if (v.opts) args.push("--opts", JSON.stringify(v.opts));
  execFileSync("node", args, { cwd: PFX, stdio: "inherit" });
  const base = join(out, name, v.id), file = v.id.split("/")[1];
  const meta = JSON.parse(readFileSync(join(base, file + ".json"), "utf8")).meta.pixelfx;
  copyFileSync(join(base, file + ".png"), join(ROOT, "art", `fx_${name}.png`));
  table[name] = { w: meta.frameSize[0], h: meta.frameSize[1], n: meta.frames, cols: meta.columns,
                  fps: meta.fps, px: meta.pivot[0], py: meta.pivot[1], loop: !!meta.loop };
}

const mf = join(ROOT, "art", "manifest.json"), M = JSON.parse(readFileSync(mf, "utf8"));
for (const name of Object.keys(VARIANTS)) if (!M.sprites.includes(`fx_${name}`)) M.sprites.push(`fx_${name}`);
writeFileSync(mf, JSON.stringify(M, null, 2) + "\n");

/* 256 colours each, as tools/optimize_art.py does the rest of the art (but only OUR sheets — that tool would also
   take every other file not yet done): the ship's blast goes 2.2 MB → 0.4 MB */
const QUANT = `import sys
from PIL import Image
for p in sys.argv[1:]:
    im = Image.open(p).convert('RGBA')
    im.quantize(256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG).save(p, 'PNG', optimize=True)`;
execFileSync("python3", ["-c", QUANT, ...Object.keys(VARIANTS).map((n) => join(ROOT, "art", `fx_${n}.png`))], { stdio: "inherit" });

const js = join(ROOT, "js", "pixfx.js"), code = readFileSync(js, "utf8");
const body = Object.entries(table).map(([k, s]) =>
  `    ${k}: { w: ${s.w}, h: ${s.h}, n: ${s.n}, cols: ${s.cols}, fps: ${s.fps}, px: ${s.px}, py: ${s.py}, loop: ${s.loop} },`).join("\n");
const next = code.replace(/(\/\* BAKED: begin[^\n]*\n)[\s\S]*?(\n\s*\/\* BAKED: end)/, `$1${body}$2`);
if (next === code && !code.includes(body)) { console.error("BAKED markers not found in js/pixfx.js"); process.exit(1); }
writeFileSync(js, next);
console.log("baked", Object.keys(table).length, "sheets");
