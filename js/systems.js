/* ============================================================
   MOON WARS — systems.js
   Ship system definitions and runtime instances.
   Reactor manages total power budget.
   Each system: power slots, damage levels, crew bonuses.
   ============================================================ */

'use strict';

// ── System type registry ──────────────────────────────────

/* ── WHAT AN OLD SAVE CALLS IT (update77) ──────────────────
 *
 * The brig became the carbonite bay, and a hull saved before that
 * carries the string 'brig' in `extraModules` and in her systems list.
 * ONE table, read everywhere a module type arrives from outside — the
 * alternative is an `if (type === 'brig')` at each of the four doors
 * and a fifth door added next year without one.
 *
 * It is a RENAME, not a new module: the same hardware, doing a job the
 * player redefined. Nothing is lost and nothing is added on load.
 */
const SYSTEM_ALIASES = { brig: 'carbonite' };
function systemType(type) { return SYSTEM_ALIASES[type] ?? type; }

/** Repair bar filled per second by one unskilled hand (update97: was 0.12). */
const SYSTEM_REPAIR_RATE = 0.10;

const SYSTEM_DEFS = {
  reactor: {
    label: 'Reactor', icon: 'icon_reactor',
    maxLevel: 16,   // pips = reactor level (1 power each)
    description: 'Powers all systems. 1 power per level. Hits knock out power.',
  },
  shields: {
    label: 'Shields', icon: 'icon_shields',
    // Shield MODULE levels 1-3; each level = 1 layer and needs 2 power
    // to run. Pips = level × 2 (max 6 pips = 3 layers).
    maxLevel: 6, powerPerLayer: 2,
    // A shield generator is useless below one full layer, so a freshly
    // fitted one starts at TWO pips, not one. (It used to arrive at
    // level 1 = half a layer, which could never raise a bubble.)
    startLevel: 2,
    rechargeTime: 7,
    description: 'Each shield level = 1 layer, 2 power per level. Max lvl 3.',
  },
  weapons: {
    label: 'Weapons', icon: 'icon_weapons',
    maxLevel: 8,
    description: 'Powers weapon systems. Each weapon needs its power cost.',
  },
  engines: {
    label: 'Engines', icon: 'icon_engines',
    maxLevel: 8,
    description: '+2% evasion per powered level.',
  },
  oxygen: {
    label: 'O₂', icon: 'icon_oxygen',
    maxLevel: 8,
    description: 'Higher powered level = faster oxygen refill.',
  },
  cloaking: {
    label: 'Cloak', icon: 'icon_cloaking',
    maxLevel: 2,
    description: 'Active cloak: tap to vanish for a few seconds (big evasion), then recharge.',
    cloakDuration: 6,    // seconds invisible (level I)
    cloakCooldown: 22,   // seconds to recharge after it ends (level I)
    /* BY LEVEL (update105, jj): a bigger cloak takes longer to charge and
       holds longer. Index = powered level − 1. */
    cloakLevels: [{ dur: 6, cd: 22 }, { dur: 10, cd: 30 }],
  },
  autorepair: {
    /* ONE DRONE A LEVEL (update229, jj: „na każdy 1 lev będzie 1 dron naprawczy… max 8 lev") —
       see js/drones.js for what they do and what grounds them. */
    label: 'Repair Bay', icon: 'icon_autorepair',
    maxLevel: 8,
    description: 'One repair drone per level: each flies to a damaged module on its own. A drone mends like half a crewman.',
  },
  /* THE BRIG (update63). Levels are CELLS, one prisoner each — which
     is why it competes with the shield bay and the medbay for upgrade
     money rather than merely for a room. It draws power like anything
     else, and that is the whole risk: a brig with no power is a door
     a man can work on. */
  /* CARBONITE, not a brig (update77, player's spec). Same hardware,
     a different job: it does not lock men up, it STOPS THEIR CLOCK.
     Anybody goes in — a prisoner you are hauling in for the bounty or
     your own man with a spider bite that has nowhere else to go — and
     what you pay is a slab, a unit of power and his hands.
     ONE LEVEL = ONE SLAB = ONE UNIT OF POWER. Cut a unit and a slab
     goes cold: the man in it comes out, exactly as he went in. */
  carbonite: {
    label: 'Carbonite', icon: 'icon_carbonite',
    maxLevel: 3,
    description: 'Freezes a man in a slab — one slab per level, and one unit of power each. '
               + 'Time stops for whoever is inside. Cut the power and a slab thaws.',
  },
  medbay: {
    label: 'Medbay', icon: 'icon_medbay',
    maxLevel: 8,
    description: 'Heals crew inside. More power = faster healing.',
  },
  piloting: {
    label: 'Cockpit', icon: 'icon_piloting',
    maxLevel: 8,
    description: '+3% evasion per powered level. Requires a pilot.',
  },
  /* THE TRACTOR BEAM (update171, jj: "promień ściągający jak z Endoru").
     A customs cruiser's: while it runs, the ship it holds cannot jump —
     and when the clock runs out, customs come aboard. Break its levels to
     break the beam. Index of `lockTimes` = level − 1: a bigger emitter
     needs less time to drag you in. */
  /* …AND HOW MUCH DRIVE IT HOLDS (update231, jj 12.11: „jeden lev modułu
     trzymający statek 1 lev — 2 lev trzymania silnika, czyli jak mam 3 lev
     silnika mogę uciec, ale jak jest 2 lev trzymania, to uciekniemy tylko jak
     mamy co najmniej 5 lev; oczywiście uruchomiony z energią, lub możemy
     zniszczyć moduł i uciec"). Each POWERED, working level holds two levels of
     the other ship's drive (`holdPerLevel`); a drive running above that tears
     free. The clock to an inspection (`lockTimes`) went with it: the patrol
     talks now (js/patrol.js). */
  tractor: {
    label: 'Tractor', icon: 'icon_tractor',
    maxLevel: 3,
    holdPerLevel: 2,
    description: 'Holds the enemy ship: each powered level holds 2 levels of her engines. More engines than that and she breaks free.',
  },
  /* THE FIGHTER HANGAR AS A MODULE (update250, jj 21.11: „mechanika hangaru — pamiętaj, że mają być w nim moduły
     i załogant"): a room two modules wide; its powered levels fly its fighter (js/fighters.js) — one to launch, more
     to shoot faster — and a man at its launch console flies her. */
  /* TWO POWER A LEVEL, LIKE THE SHIELDS (update256, jj 22.11: „do działania hangaru 1 lev trzeba 2 energii, tak jak
     osłony"): pips in pairs, 3 tiers. A tier is the best fighter the bay can fly (Fighters.levelOf). */
  hangar: {
    label: 'Hangar', icon: 'icon_hangar',
    maxLevel: 6, powerPerLayer: 2, startLevel: 2,
    description: 'The fighter\'s bay: 2 power a tier, a man at the launch console to work the lift. LAUNCH and RECALL from the bay; she flies a Mk as high as its tier.',
  },
  artillery: {
    label: 'Artillery', icon: 'icon_artillery',
    maxLevel: 8,
    description: 'The launcher bay: a missile or torpedo launcher is fitted here, and only here. Shows the magazine.',
  },
};

// ── System instance ───────────────────────────────────────

/* ── THE INSIDE OF A MODULE AS A PICTURE (update119) ───────
 *
 * art/room_<type>.png (an empty bay: room_default.png), painted by
 * tools/gen_room_art.js: the room under its duct, 100x50, with the
 * module's kit at the sides and its console in the middle where the
 * operator stands. Only a FILE counts, and only at the size of a room's
 * inside — the 48px tiles js/assets.js draws for the same names are the
 * fallback, never stretched over a room as if they were the picture.
 */
/* ONE WALL FOR EVERY MODULE (update236, jj 17.11: Terra drawn in layers — „background jeden ten sam, następne będą
   indywidualne systemy"): the yard's back wall with its floor (tools/terra_v18/cut_interior.py), the same picture in
   every module of that yard, before the old per-module pictures (kept as the fallback); the module's own equipment
   comes later as a layer of its own. Its plate (12 x 11 on the guide — jj: bigger than Aquarius's) and its four round
   air lamps (jj: „lampki mają być 4, przecież mamy 4 na powietrze") measured on the picture. */
const MODULE_WALL = {
  /* update249 (jj 21.11): the new wall, cut from one continuous wall GPT drew (tools/terra_v22/walls.py) — the beam and the
     copper rail run through every module and the hangar; its square plate and its four lamps measured on the picture */
  terra: { name: 'room_wall_terra', plate: { x: 5.8, y: 10.7, w: 13.5, h: 12 }, lamps: { xs: [78.1, 83.1, 87.6, 92.1], y: 11.25, r: 1.35 },
           /* the ship's modules; a port's or a prison block's own rooms (bar, cell, intake…) keep their pictures */
           types: ['piloting', 'engines', 'weapons', 'shields', 'oxygen', 'medbay', 'reactor', 'default', 'artillery', 'autorepair',
                   'carbonite', 'cloaking', 'tractor'] },
  /* update303 (jj 5.12, GPT v33b step A: „ściana i podłoga spoko wyszła"): Phoenix's wall and floor, tools/phoenix_v303/cut.py.
     `needsEq`: a module takes it only once its own equipment picture is there (step B, one module at a time) — till then it
     keeps the picture it has; the empty module has nothing more to wait for. Plate and lamps measured on the picture. */
  phoenix: { name: 'room_wall_phoenix', needsEq: true, plate: { x: 8.25, y: 11.9, w: 14.85, h: 10 },
             lamps: { xs: [76.2, 80.0, 83.8, 88.1], y: 9.6, r: 1.25 },
             /* update333 (jj 15.12: „4 kropki, co pokazują powietrze, wchodzą na grafikę osłon modułu i powietrza — na jeden
                zegar na grafice; również na grafice modułu broni”): the plate of the four lamp sockets, cut from the wall and
                laid back OVER the machines — the lit air lamps sit in their own sockets, never on a gauge or a pipe */
             housing: { x: 74, y: 7.75, w: 17, h: 4.25 },
             types: ['piloting', 'engines', 'weapons', 'shields', 'oxygen', 'medbay', 'reactor', 'default', 'artillery', 'autorepair',
                     'carbonite', 'cloaking', 'tractor'] },
};
/* THE MODULE'S OWN EQUIPMENT ON THE WALL (update237, jj 17.11: „wnętrza do modułów po kolei po jednym"): GPT drew each
   Terra module's machines on flat magenta; tools/terra_v19/cut_equipment.py cuts them out, brings their colours to the
   set's and fits them into the module (art/room_eq_<type>_terra.png, 400 x 200) — drawn over the wall, under the plate.
   Their windows, measured in the module's 100 x 50: the screens the game writes on, the sight glass of the tank, the
   cryo slabs, the magazine, the reactor's pips (its middle window) and the drones' cradles. */
/* THE MACHINES MOVE (update242, jj 17.11: „wentylator się kręci jak działa; silnik — w tym czarnym miejscu światełka
   obkręcają się jak ładowanie; kokpit przy udanym uniku stery na konsolach w lewo lub w prawo; broń — animacja przy
   ładowaniu lasera"): `fan` the O2 fan's blades (a disc that turns), `turbine` the engine's dark ring of slots (lights
   running round it), `yokes` the grips of the helm's two yokes (they lean to one side and back on a dodge), `cells` + `port` the weapons' capacitors
   and porthole (they fill and glow with the guns' charge). Units in the room, like `screens`. Ship._drawModuleMotion. */
const MODULE_WALL_EQ = {
  piloting_terra:  { screens: [{ x: 31.65, y: 11.4, w: 36.6, h: 7.9 }],          // update239: v3, two pilots and the captain
                     yokes: [{ x: 20, y: 26.3, w: 8.5, h: 2.95, px: 24.25, py: 30.4 }, { x: 71.25, y: 26.3, w: 8.25, h: 2.95, px: 75, py: 30.4 }] },
  engines_terra:   { screens: [{ x: 39.65, y: 10.95, w: 22.4, h: 7.4 }], glass: { x: 80.0, y: 15.55, w: 3.1, h: 18.7 },
                     turbine: { x: 27.1, y: 30.25, r0: 4.4, r1: 8.6 } },
  weapons_terra:   { screens: [{ x: 38.9, y: 10.4, w: 23.5, h: 8.25 }],
                     cells: [{ x: 9.2, y: 25.3, w: 4.1, h: 10.4 }, { x: 17.95, y: 25.3, w: 4.1, h: 10.4 }, { x: 26.45, y: 25.3, w: 4.1, h: 10.4 }],
                     port: { x: 84.6, y: 27.9, r: 5.6 } },
  shields_terra:   { screens: [{ x: 39.05, y: 10.6, w: 22.25, h: 8.55 }] },
  oxygen_terra:    { screens: [{ x: 38.95, y: 9.9, w: 23.8, h: 9.2 }], glass: { x: 90.2, y: 15.5, w: 2.3, h: 21 },
                     fan: { x: 18.25, y: 31.05, r: 8.5 } },                        // update394: the measured axis (it was a unit too high)
  medbay_terra:    { screens: [] },
  reactor_terra:   { screens: [{ x: 22.2, y: 12.3, w: 13.8, h: 8.25 }, { x: 63.4, y: 12.3, w: 14.1, h: 8.7 }],
                     pips: { x: 45.3, y: 13.2, w: 8.9, h: 20.5 } },
  artillery_terra: { screens: [{ x: 34.75, y: 9.65, w: 30.2, h: 7.2 }],
                     magazine: { missiles: [5.78, 8.83, 11.8, 14.85, 17.91, 20.8, 23.76, 26.65].map(x => ({ x, y: 33.6, w: 2.25, h: 6 })),
                                 torpedoes: [[6.5, 18.2], [19.2, 18.2], [6.45, 24.1], [19.2, 24.1]].map(([x, y]) => ({ x, y, w: 8.9, h: 4.4 })) } },
  autorepair_terra: { screens: [{ x: 38.0, y: 12.8, w: 24.1, h: 9.9 }],
                      drones: { xs: [0, 1, 2, 3, 4, 5, 6, 7].map(i => 34.6 + i * 4.49), y: 32.5 } },
  carbonite_terra: { screens: [], slabs: { xs: [33.8, 50.2, 66.7], top: 16.75, bottom: 36.85, w: 9 } },
  cloaking_terra:  { screens: [{ x: 36.65, y: 11.4, w: 26.4, h: 8.25 }] },
  tractor_terra:   { screens: [{ x: 39.7, y: 11.0, w: 23.0, h: 7.55 }] },
};
/* PHOENIX BORROWS TERRA'S MACHINES (update304, jj 6.12: „na razie użyj grafiki modułów z Terra, tylko zamień kolory"):
   tools/phoenix_v303/from_terra.py repaints them (room_eq_<type>_phoenix) — the same pictures, so the same windows. */
Object.keys(MODULE_WALL_EQ).filter(k => k.endsWith('_terra')).forEach(k => {
  const p = k.replace(/_terra$/, '_phoenix');
  if (!MODULE_WALL_EQ[p]) MODULE_WALL_EQ[p] = MODULE_WALL_EQ[k];
});
/** A module's equipment picture over the yard's shared wall (update237), or null. */
function moduleEquip(type, yard = null) {
  if (!moduleWall(yard, type)) return null;
  const t = type === 'empty' ? 'default' : (SYSTEM_ALIASES[type] ?? type), n = `room_eq_${t}_${yard}`;
  if (!MODULE_WALL_EQ[`${t}_${yard}`] || Assets.source(n) !== 'file') return null;
  const img = Assets.get(n);
  return moduleArtFits(img) ? _deckPic(img, n) : null;
}
const _deckPic = (img, n) => (typeof deckPic === 'function' ? deckPic(img, n) : img);      // a port's decks in its house's colour (update394)
/** The yard's shared wall for a module of this type when its file is there (update236), else null. */
function moduleWall(yard, type = 'default') {
  const W = yard && MODULE_WALL[yard];
  const t = type === 'empty' ? 'default' : (SYSTEM_ALIASES[type] ?? type);
  if (!W || !W.types.includes(t)) return null;
  if (!W || typeof Assets === 'undefined' || !Assets.source || Assets.source(W.name) !== 'file') return null;
  if (W.needsEq && t !== 'default' && !(MODULE_WALL_EQ[`${t}_${yard}`] && Assets.source(`room_eq_${t}_${yard}`) === 'file')) return null;
  return moduleArtFits(Assets.get(W.name)) ? W : null;
}
/* THE STATION'S OWN ROOMS (update371, jj's GPT v62 `room_st_<kind>`, jj 18.12: „grafika portów — niektórych modułów jest stara
   grafika”): the port's rooms without a system, painted anew — before any yard's old 100 x 50 one */
const STATION_ROOM_ART = ['customs', 'broker', 'gate', 'storage', 'bar', 'dock', 'quarters', 'lab'];
function moduleArt(type, yard = null) {
  if (typeof Assets === 'undefined' || !Assets.source || typeof HULL_GRID === 'undefined') return null;
  if (STATION_ROOM_ART.includes(type) && Assets.source('room_st_' + type) === 'file') {
    const st = Assets.get('room_st_' + type);
    if (moduleArtFits(st)) return _deckPic(st, 'room_st_' + type);
  }
  const wall = moduleWall(yard, type);
  if (wall) return _deckPic(Assets.get(wall.name), wall.name);
  const name = type === 'empty' ? 'room_default' : 'room_' + (SYSTEM_ALIASES[type] ?? type);
  /* IN THE SHIP'S OWN COLOURS (update120): the yard's version first —
     the same palette the hull is painted in — and the plain one if that
     yard has none. */
  /* update249: the hangar is drawn for Terra first — the other yards borrow it until they have theirs */
  for (const n of (yard ? [name + '_' + yard, ...(type === 'hangar' ? [name + '_terra'] : []), name] : [name])) {
    if (Assets.source(n) !== 'file') continue;
    const img = Assets.get(n);
    if (!moduleArtFits(img)) continue;
    return _deckPic(img, n);
  }
  return null;
}
/* THE DRAWN ROOMS (update219, GPT v14, jj: "dodaję terra moduły, … aquarius full zestaw, … pegasus pilota dla testu"):
   a module's picture is 100 x 50 or a whole multiple of it (the v14 rooms are 400 x 200) — drawn into the same
   100 x 50, smoothly. */
function moduleArtFits(img) {
  if (typeof HULL_GRID === 'undefined' || !img) return false;
  const W = HULL_GRID.MODULE_W, H = HULL_GRID.MODULE_H - HULL_GRID.VENT_H;
  /* update249: or a whole number of modules wide at that height — the hangar's picture is two (200 x 50) */
  const n = img.width * H / (img.height * W);
  return img.width >= W && img.width % W === 0 && n >= 1 && Math.abs(n - Math.round(n)) < 1e-9;
}
/* THE FIGHTER HANGAR (update249, jj 21.11): a room two modules wide with no system (`type: 'empty', art: 'hangar'`) —
   the yard's picture `room_hangar_<yard>` (tools/terra_v22/hangar.py: the wall, the launch console and the fuel station
   at the ends, the lift's platform flush in the floor, its two posts folded). Its four air lamps, from the room's RIGHT
   100 u as every module's (RoomOxygen.draw); the fighter on the platform is drawn by the ship (Ship._drawFighter) —
   the simplest one for now (jj: „myśliwce na razie zwykła najprostsza grafika"). No mechanics yet. */
const HANGAR_ROOM = {
  terra: { lamps: { xs: [73.2, 79.1, 85.1, 91.0], y: 11.25, r: 1.6 } },
  PLATFORM: { x0: 32, x1: 198, floor: 38,        // u in the 200 x 50 room: where the fighter stands
              /* update318 (jj 8.12: „pistony są za wysoko, wychodzą na kadłub między modułami, a powinny sięgać tylko do
                 sufitu hangaru; myśliwiec też wychodzi poza sufit — obniżymy trochę windę z nim w dół delikatnie"):
                 the lift rests `sink` u down in its pit, so her canopy stays under the ceiling beam, and its posts hang
                 from the beam's underside (`ceil`), not from the top of the picture */
              sink: 5, ceil: 7 },
};
/** A big picture (update219): the drawn room, not the 100 x 50 one painted by tools/room_painter.js. */
function moduleArtBig(img) { return !!img && typeof HULL_GRID !== 'undefined' && img.width > HULL_GRID.MODULE_W; }
/** Draw a module's picture into its room: smoothly when it is a big one (update219). */
/** The air lamps' socket plate over a module's machines (update333): its rectangle of the wall, drawn again on top. */
function drawModuleHousing(ctx, type, yard, art, eq, x, y, w, h) {
  const H = yard && MODULE_WALL[yard]?.housing;
  if (!H || !art || !eq || !art.width || !moduleWall(yard, type)) return false;
  const px = art.width / HULL_GRID.MODULE_W, py = art.height / (HULL_GRID.MODULE_H - HULL_GRID.VENT_H);
  const kx = w / HULL_GRID.MODULE_W, ky = h / (HULL_GRID.MODULE_H - HULL_GRID.VENT_H);
  const sm = ctx.imageSmoothingEnabled; ctx.imageSmoothingEnabled = true;
  ctx.drawImage(art, H.x * px, H.y * py, H.w * px, H.h * py, x + H.x * kx, y + H.y * ky, H.w * kx, H.h * ky);
  ctx.imageSmoothingEnabled = sm;
  return true;
}
function drawModuleArt(ctx, img, x, y, w, h) {
  if (!moduleArtBig(img)) { ctx.drawImage(img, x, y, w, h); return; }
  const sm = ctx.imageSmoothingEnabled, q = ctx.imageSmoothingQuality;
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, x, y, w, h);
  ctx.imageSmoothingEnabled = sm; if (q) ctx.imageSmoothingQuality = q;
}
/* THE MACHINES MOVE (update242) — over a module's equipment picture, before its plate and its dark:
   - `fan` (O2): the blades turn, as fast as the module is powered; still when it is down.
   - `turbine` (engines): three lights run round the dark ring of slots, green since update318 (was He2-blue), faster with more power.
   - `cells` + `port` (weapons): the capacitors fill bottom-up with the charge of the most charged gun, the porthole
     glows with it; ready to fire — they pulse. Fed by the ship each frame (`sys._gunCharge`, Ship._feedModuleMotion).
   - `yokes` (helm): on a dodge (`sys._dodge`, set where a shot is dodged) the grips of both yokes lean to one side
     and back, 0.8 s — skewed from the console's top, so they stay on it.
   `sys` keeps its own clock (`_motionT`) so a frame drawn twice does not spin twice. */
const MODULE_MOTION = { FAN_SPEED: 9, TURBINE_SPEED: 4.2, DODGE_S: 0.8, YOKE_TILT: 0.6 };
/* THE WHEEL OF A FAN (update394, jj 27.12: „wentylacja, animacja w modułach nie kręci się równo, środek rotuje trochę
   nierówno”). The disc used to be cut out of the painted picture round a point up to a unit beside its true axis, and all of it
   turned: the hub with its highlight, the guard's bars, a piece of the rim. The axis is the measured one now (the point round which
   the picture's rings are roundest), and only the blades turn, every one alike: the clearest painted blade (`blade`, from–to in
   degrees) copied `n` times round the axis over the plain mesh (`bed`); over them stands what does not move — the guard's bars
   (`bar`, copied `bars` times) and the hub. A picture of one px a unit has its blades drawn (`paint`). */
const FAN_WHEEL = {
  oxygen_terra:    { hub: { x: 18.35, y: 31.35, r: 2.5 }, n: 6, blade: [3, 34.5], bed: [33.5, 42.5], bar: [43.4, 46.8], bars: 8 },
  oxygen_aquarius: { hub: { x: 76.1, y: 20.1, r: 2.0 }, n: 7, blade: [216.2, 268] },
  oxygen_pegasus:  { hub: { x: 85.95, y: 34.9, r: 1.25 }, n: 4, paint: { bed: '#1d232e', blade: '#4a7a96', light: '#8dc0d8', shade: '#2f566c' } },
};
FAN_WHEEL.oxygen_phoenix = FAN_WHEEL.oxygen_terra;
const _fanWheels = new Map();
/** The two layers of a fan, painted once a picture: { turns, stands } — or null (no canvas to paint on). */
function fanWheel(img, key, F) {
  const W = FAN_WHEEL[key]; if (!W || !img?.width || typeof document === 'undefined' || !document.createElement) return null;
  const kept = _fanWheels.get(key) ?? _fanWheels.set(key, new Map()).get(key), had = kept.get(img); if (had) return had;      // by the picture too: a port's steel one beside the ship's own
  const px = img.width / (100 * Math.max(1, Math.round(img.width / (img.height * 2)))), k = Math.max(2, 8 / px) * px, side = Math.ceil(F.r * 2 * k), D = Math.PI / 180;
  const layer = () => { const c = document.createElement('canvas'); c.width = c.height = side; const g = c.getContext?.('2d'); if (!g || !g.drawImage) return null; g.imageSmoothingEnabled = true; g.translate(side / 2, side / 2); return g; };
  const a = layer(), b = layer(); if (!a || !b) return null;
  const whole = (g, x = F.x, y = F.y) => g.drawImage(img, 0, 0, img.width, img.height, -x * k, -y * k, img.width / px * k, img.height / px * k);
  /* one wedge of the picture, turned by `to` degrees */
  const wedge = (g, from, till, to) => { g.save(); g.rotate(to * D); g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, F.r * k, (from - 0.4) * D, (till + 0.4) * D); g.closePath(); g.clip(); whole(g); g.restore(); };
  if (W.paint) {
    const P = W.paint, R = F.r * k; a.fillStyle = P.bed; a.beginPath(); a.arc(0, 0, R, 0, Math.PI * 2); a.fill();
    for (let i = 0; i < W.n; i++) {                                 // a twisted blade: its lit edge leads
      a.save(); a.rotate(i * Math.PI * 2 / W.n);
      a.fillStyle = P.blade; a.beginPath(); a.moveTo(0, -R * 0.1); a.quadraticCurveTo(R * 0.5, -R * 0.3, R * 0.95, -R * 0.26); a.quadraticCurveTo(R * 1.0, 0, R * 0.93, R * 0.16); a.quadraticCurveTo(R * 0.5, R * 0.12, 0, R * 0.1); a.closePath(); a.fill();
      a.strokeStyle = P.light; a.lineWidth = R * 0.055; a.beginPath(); a.moveTo(R * 0.12, -R * 0.13); a.quadraticCurveTo(R * 0.5, -R * 0.29, R * 0.94, -R * 0.25); a.stroke();
      a.strokeStyle = P.shade; a.beginPath(); a.moveTo(R * 0.12, R * 0.1); a.quadraticCurveTo(R * 0.5, R * 0.11, R * 0.91, R * 0.14); a.stroke(); a.restore();
    }
  } else {
    if (W.bed) { const step = W.bed[1] - W.bed[0]; for (let q = 0; q < 360; q += step) wedge(a, W.bed[0], W.bed[1], q); }
    for (let i = 0; i < W.n; i++) wedge(a, W.blade[0], W.blade[1], i * 360 / W.n);
  }
  if (W.bar) for (let i = 0; i < W.bars; i++) wedge(b, W.bar[0], W.bar[1], i * 360 / W.bars);
  const H = W.hub; b.save(); b.beginPath(); b.arc((H.x - F.x) * k, (H.y - F.y) * k, H.r * k, 0, Math.PI * 2); b.clip(); whole(b); b.restore();
  const made = { img, turns: a.canvas, stands: b.canvas }; if (kept.size > 5) kept.clear(); kept.set(img, made);
  return made;
}
/** A fan `F` (its axis and radius, units) of the module `key` turned by `angle`: the blades under what stands still. */
function drawFan(ctx, img, key, F, cx, cy, kx, angle) {
  const L = fanWheel(img, key, F), r = F.r * kx; if (!L) return false;
  ctx.save(); ctx.imageSmoothingEnabled = true; ctx.translate(cx, cy);
  ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip(); ctx.rotate(angle); ctx.drawImage(L.turns, -r, -r, r * 2, r * 2); ctx.restore();
  ctx.drawImage(L.stands, -r, -r, r * 2, r * 2); ctx.restore();
  return true;
}
function _motionNow() { return (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000; }
function drawModuleMotion(ctx, sys, eq, x, y, w, h, powered) {
  const t = SYSTEM_ALIASES[sys.type] ?? sys.type, S = MODULE_WALL_EQ[`${t}_${sys.yard}`];
  if (!S || !eq || !eq.width) return false;
  const kx = w / HULL_GRID.MODULE_W, ky = h / (HULL_GRID.MODULE_H - HULL_GRID.VENT_H);
  const px = eq.width / HULL_GRID.MODULE_W;                       // picture px a unit (4)
  const now = _motionNow(), dt = Utils.clamp(now - (sys._motionT ?? now), 0, 0.1);
  sys._motionT = now;
  const share = powered ? Utils.clamp(sys.effectivePower?.() / Math.max(1, sys.level), 0, 1) : 0;
  let drew = false;
  const sm = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = true;
  if (S.fan) {                                    // the blades turn
    const F = S.fan;
    sys._fanA = ((sys._fanA ?? 0) + dt * MODULE_MOTION.FAN_SPEED * share) % (Math.PI * 2);
    if (drawFan(ctx, eq, `${t}_${sys.yard}`, F, x + F.x * kx, y + F.y * ky, kx, sys._fanA)) drew = true;
    else if (sys._fanA) {
      const cx = x + F.x * kx, cy = y + F.y * ky, r = F.r * kx;
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
      ctx.translate(cx, cy); ctx.rotate(sys._fanA);
      ctx.drawImage(eq, (F.x - F.r) * px, (F.y - F.r) * px, F.r * 2 * px, F.r * 2 * px, -r, -r, r * 2, r * 2);
      ctx.restore(); drew = true;
    }
  }
  if (S.turbine && share > 0) {                   // lights run round the dark ring
    const T = S.turbine, cx = x + T.x * kx, cy = y + T.y * ky, rr = (T.r0 + T.r1) / 2 * kx;
    sys._turbA = ((sys._turbA ?? 0) + dt * MODULE_MOTION.TURBINE_SPEED * (0.4 + 0.6 * share)) % (Math.PI * 2);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 3; k++) {
      for (let j = 0; j < 6; j++) {              // a head and its fading tail
        const a = sys._turbA + k * Math.PI * 2 / 3 - j * 0.16, al = (1 - j / 6) * 0.75;
        ctx.fillStyle = `rgba(110,255,150,${al.toFixed(3)})`;      // update318 (jj 8.12: „zmień animację silnika z niebieskiego na zielony")
        ctx.beginPath(); ctx.arc(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr, (j ? 0.75 : 1.05) * kx, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore(); drew = true;
  }
  const G = sys._gunCharge;
  if ((S.cells || S.port) && powered && G) {      // the capacitors fill, the porthole glows
    const c = Utils.clamp(G.charge ?? 0, 0, 1), pulse = G.armed ? 0.75 + 0.25 * Math.sin(now * 7) : 1;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    (S.cells ?? []).forEach((C, i) => {
      const f = Utils.clamp(c * S.cells.length - i, 0, 1);          // one after another, bottom-up
      if (f <= 0) return;
      const cx0 = x + C.x * kx, ch = C.h * ky * f, cy0 = y + (C.y + C.h) * ky - ch;
      const g = ctx.createLinearGradient(cx0, 0, cx0 + C.w * kx, 0);
      g.addColorStop(0, 'rgba(255,90,60,0.10)'); g.addColorStop(0.5, `rgba(255,120,80,${(0.55 * pulse).toFixed(3)})`); g.addColorStop(1, 'rgba(255,90,60,0.10)');
      ctx.fillStyle = g; ctx.fillRect(cx0, cy0, C.w * kx, ch);
      ctx.fillStyle = `rgba(255,200,170,${(0.6 * pulse).toFixed(3)})`; ctx.fillRect(cx0 + 0.4 * kx, cy0, C.w * kx - 0.8 * kx, 0.35 * ky);   // the meniscus
    });
    if (S.port && c > 0) {
      const P = S.port, cx = x + P.x * kx, cy = y + P.y * ky, r = P.r * kx;
      const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      g.addColorStop(0, `rgba(255,110,80,${(0.6 * c * pulse).toFixed(3)})`); g.addColorStop(1, 'rgba(255,60,40,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore(); drew = true;
  }
  if (S.yokes && sys._dodge) {                    // the yokes swing on a dodge
    const k = (now - sys._dodge.t) / MODULE_MOTION.DODGE_S;
    if (k >= 0 && k < 1) {
      const ang = sys._dodge.dir * MODULE_MOTION.YOKE_TILT * Math.sin(Math.PI * k);
      const wall = typeof MODULE_WALL !== 'undefined' && MODULE_WALL[sys.yard] && Assets.get(MODULE_WALL[sys.yard].name);
      S.yokes.forEach(Y => {
        const bx = x + Y.x * kx, by = y + Y.y * ky, bw = Y.w * kx, bh = Y.h * ky;
        if (wall) ctx.drawImage(wall, Y.x * px, Y.y * px, Y.w * px, Y.h * px, bx, by, bw, bh);   // the still grips rubbed out
        ctx.save();                                // the grips lean from where they leave the console
        ctx.translate(0, by + bh); ctx.transform(1, 0, -Math.tan(ang), 1, 0, 0);
        ctx.drawImage(eq, Y.x * px, Y.y * px, Y.w * px, Y.h * px, bx, -bh, bw, bh);
        ctx.restore();
      });
      drew = true;
    } else if (k >= 1) sys._dodge = null;
  }
  ctx.imageSmoothingEnabled = sm;
  return drew;
}
/* ══ THE ROOMS LIVE (update318) ═════════════════════════════════════════════════════════════════════════════════
 * jj 8.12: „dodaj też małą animację do innych modułów — reaktor, osłony, cloaking itd. … zrób też animacje dla modułów
 * pegasus i aquarius" and „w większości modułów mamy grafikę światełek przy suficie — dobrze by było, jak statek działa
 * i moduł, to te światła się palą, jak nie, to nie palą się … aby działały jak prawdziwe światła, trochę rozjaśniały,
 * ale nie dużo".
 *
 * MODULE_LIGHTS — the ceiling lamps GPT drew, per picture (measured on tools/lights_v318/find_lamps.py's finds and
 *   by hand), in the room's units ([x, y, w, h], a 5th `1` a thin tube). Lit with the module: a soft pool of their
 *   light on the wall under each, breathing a hair; dark glass when the module has no power or is broken; a short
 *   stutter when it comes back, as a real tube does.
 * MODULE_FX — a small motion per module and yard, only while it has power and as strong as its share of it:
 *   pulse (a glow that breathes), coil (bands of light running through a coil or a core), run (lights round a ring),
 *   scan (a medbay's beam going down and up), spin (a disc of the picture turning: a flywheel, a wheel, a fan), rise
 *   (bubbles in a tube), blink (LEDs), twinkle (a grid of LEDs), spark (a welder's flash), beat (a heart monitor),
 *   chase (a light along a conveyor). Units of the room (100 x 50, a hangar 200 x 50); `src` of a spin: the
 *   equipment layer (`eq`, Terra and Phoenix) or the room's own picture (`art`, Aquarius and Pegasus). Phoenix borrows
 *   Terra's places, as it borrows its machines. */
const MODULE_LIGHTS = {
  terra:    { col: [255, 172, 72],  off: 'rgba(30,22,14,0.82)',
              lamps: [[3.8, 4.4, 53.2, 1.9, 1], [61, 4.4, 35, 1.9, 1], [30, 8.2, 8.2, 2.4], [66.2, 8.2, 8.2, 2.4],
                      [24.3, 13.9, 2.4, 5.7], [0, 14.4, 1.2, 8.6], [98.4, 14.4, 1.6, 8.6]] },
  phoenix:  { col: [236, 240, 255], off: 'rgba(22,18,20,0.85)', lamps: [[20.5, 2.6, 8.4, 2.3], [71.2, 2.6, 8.8, 2.3]] },
  aquarius: { col: [96, 232, 255],  off: 'rgba(8,26,32,0.82)',  lamps: [[41.5, 3, 17, 2.8]] },
  hangar:   { col: [255, 172, 72],  off: 'rgba(30,22,14,0.82)', uw: 200,
              lamps: [[85, 0.3, 17, 2], [4, 4.6, 54.5, 1.5, 1], [64, 4.6, 76, 1.5, 1], [146, 4.6, 50, 1.5, 1],
                      [33.7, 8.3, 9.4, 2.2], [111, 8.3, 9.6, 2.2], [158.7, 8.3, 9.4, 2.2], [0, 14.4, 1, 8.6], [198.8, 14.4, 1.2, 8.6]] },
  BREATH: 0.08,          // ± of the glow, slowly
  POOL: 0.13,            // the glow's alpha at its brightest
  STUTTER: 0.55,         // s of a tube catching
};
const FX_C = { shield: [96, 196, 255], cloak: [204, 124, 255], heal: [96, 255, 156], core: [255, 176, 64], cyan: [96, 232, 255],
               amber: [255, 166, 64], tractor: [124, 255, 196], red: [255, 84, 84], weld: [176, 226, 255] };
const MODULE_FX = {
  /* `hub`: the middle of a wheel that stands still (update394) — its highlight is the room's light, and it does not go round */
  reactor_terra:    [{ k: 'spin', x: 12.35, y: 36, r: 4.15, hub: 2.55, sp: 2.4, src: 'eq' }, { k: 'spin', x: 87.6, y: 36, r: 4.15, hub: 2.55, sp: -2.4, src: 'eq' },
                     { k: 'pulse', x: 44.5, y: 13.5, w: 11.6, h: 21, c: FX_C.core, a: 0.22, f: 0.8 }],
  shields_terra:    [{ k: 'coil', x: 13.5, y: 24, w: 11.5, h: 11.5, c: FX_C.shield, dir: 'up', sp: 6 },
                     { k: 'coil', x: 78.5, y: 14.5, w: 11, h: 21.5, c: FX_C.shield, dir: 'up', sp: 6 }],
  cloaking_terra:   [{ k: 'pulse', x: 7.9, y: 24.5, w: 8, h: 8, c: FX_C.cloak, a: 0.55, f: 0.6 },
                     { k: 'pulse', x: 82.4, y: 16.75, w: 9, h: 9, c: FX_C.cloak, a: 0.55, f: 0.6, ph: 1.5 },
                     { k: 'pulse', x: 56.25, y: 28.1, w: 5, h: 5, c: FX_C.cloak, a: 0.4, f: 1.1 },
                     { k: 'spin', x: 49.9, y: 32.85, r: 2.45, sp: 0.7, src: 'eq' }],
  medbay_terra:     [{ k: 'scan', x: 44, y: 12, w: 15, h: 26, c: FX_C.heal, sp: 0.5 },
                     { k: 'beat', x: 68.6, y: 20.6, w: 7.2, h: 4.6, c: FX_C.heal }],
  autorepair_terra: [{ k: 'spark', x: 81.25, y: 23.75, c: FX_C.weld }, { k: 'blink', pts: [[77.5, 17.25]], c: FX_C.amber, r: 0.9 }],
  tractor_terra:    [{ k: 'spin', x: 74.7, y: 18.8, r: 5.55, hub: 1.75, sp: 1.3, src: 'eq' },
                     { k: 'coil', x: 15, y: 24, w: 19, h: 10.5, c: FX_C.tractor, dir: 'right', sp: 7 },
                     { k: 'coil', x: 69, y: 29, w: 10.4, h: 6.7, c: FX_C.tractor, dir: 'right', sp: 7 }],
  artillery_terra:  [{ k: 'chase', x0: 34, x1: 80, y: 29.6, c: FX_C.amber },
                     { k: 'coil', x: 85.5, y: 13, w: 7, h: 16, c: FX_C.amber, dir: 'down', sp: 5 }],
  piloting_terra:   [{ k: 'blink', pts: [[16.25, 30.4], [17.75, 30.4], [19, 30.4], [40.9, 35.6], [58.5, 35.6], [81.25, 30.4], [82.75, 30.4], [84.1, 30.4]],
                       c: FX_C.amber, r: 0.6 }],
  engines_aquarius: [{ k: 'pulse', x: 12.5, y: 25.6, w: 14.4, h: 7.5, c: FX_C.cyan, a: 0.45, f: 1.0 },
                     { k: 'pulse', x: 74.4, y: 25.6, w: 14.4, h: 7.5, c: FX_C.cyan, a: 0.45, f: 1.0, ph: 1.2 },
                     { k: 'coil', x: 12.5, y: 25.6, w: 14.4, h: 7.5, c: FX_C.cyan, dir: 'right', sp: 8 },
                     { k: 'coil', x: 74.4, y: 25.6, w: 14.4, h: 7.5, c: FX_C.cyan, dir: 'right', sp: 8 }],
  shields_aquarius: [{ k: 'run', x: 21.5, y: 28.25, r: 5, c: FX_C.cyan, sp: 2.5 }, { k: 'run', x: 78.1, y: 28.25, r: 5, c: FX_C.cyan, sp: -2.5 },
                     { k: 'pulse', x: 19, y: 25.75, w: 5, h: 5, c: FX_C.cyan, a: 0.5, f: 1.4 },
                     { k: 'pulse', x: 75.6, y: 25.75, w: 5, h: 5, c: FX_C.cyan, a: 0.5, f: 1.4, ph: 0.8 }],
  oxygen_aquarius:  [{ k: 'spin', x: 76.1, y: 20.1, r: 5.3, sp: 9, src: 'art', fan: true },
                     { k: 'rise', x: 8.6, y: 29.5, w: 7, h: 7.6, c: FX_C.cyan }, { k: 'rise', x: 21, y: 29.5, w: 7.6, h: 7.6, c: FX_C.cyan },
                     { k: 'pulse', x: 87.5, y: 27.25, w: 5.5, h: 6.25, c: FX_C.cyan, a: 0.35, f: 0.7 }],
  reactor_aquarius: [{ k: 'coil', x: 43.5, y: 15, w: 13, h: 18, c: FX_C.core, dir: 'up', sp: 5 },
                     { k: 'pulse', x: 42, y: 13, w: 16, h: 22, c: FX_C.core, a: 0.25, f: 0.7 },
                     { k: 'pulse', x: 8, y: 25, w: 7, h: 8, c: FX_C.cyan, a: 0.35, f: 0.9 },
                     { k: 'pulse', x: 85.5, y: 25, w: 7, h: 8, c: FX_C.cyan, a: 0.35, f: 0.9, ph: 1.1 }],
  cloaking_aquarius: [{ k: 'pulse', x: 13, y: 22.25, w: 12, h: 12, c: FX_C.cloak, a: 0.5, f: 0.7 },
                      { k: 'pulse', x: 73, y: 22.25, w: 12, h: 12, c: FX_C.cloak, a: 0.5, f: 0.7, ph: 1.6 },
                      { k: 'run', x: 19, y: 28.25, r: 7.5, c: FX_C.cloak, sp: 1.8 }, { k: 'run', x: 79, y: 28.25, r: 7.5, c: FX_C.cloak, sp: -1.8 }],
  medbay_aquarius:  [{ k: 'scan', x: 42, y: 14, w: 16, h: 23, c: FX_C.cyan, sp: 0.45 }],
  weapons_aquarius: [{ k: 'pulse', x: 6.5, y: 17, w: 10, h: 19, c: FX_C.cyan, a: 0.35, f: 1.2 },
                     { k: 'pulse', x: 20.5, y: 17, w: 10, h: 19, c: FX_C.cyan, a: 0.35, f: 1.2, ph: 0.9 }],
  autorepair_aquarius: [{ k: 'twinkle', x: 7, y: 12, w: 20, h: 30, step: 5, c: FX_C.cyan }, { k: 'twinkle', x: 72, y: 12, w: 20, h: 30, step: 5, c: FX_C.cyan }],
  piloting_aquarius: [{ k: 'chase', x0: 41, x1: 59, y: 29.5, c: FX_C.cyan }],
  artillery_aquarius: [{ k: 'chase', x0: 41, x1: 59, y: 29.5, c: FX_C.cyan }],
  engines_pegasus:  [{ k: 'pulse', x: 7, y: 31, w: 16, h: 5.5, c: FX_C.heal, a: 0.55, f: 1.1 },
                     { k: 'pulse', x: 76.25, y: 31, w: 16.25, h: 5.5, c: FX_C.heal, a: 0.55, f: 1.1, ph: 1.3 }],
  shields_pegasus:  [{ k: 'pulse', x: 11.25, y: 29.25, w: 5, h: 5, c: FX_C.shield, a: 0.6, f: 1.3 },
                     { k: 'pulse', x: 83.75, y: 29.25, w: 5, h: 5, c: FX_C.shield, a: 0.6, f: 1.3, ph: 0.9 },
                     { k: 'run', x: 13.75, y: 31.75, r: 6, c: FX_C.shield, sp: 2.6 }, { k: 'run', x: 86.25, y: 31.75, r: 6, c: FX_C.shield, sp: -2.6 }],
  oxygen_pegasus:   [{ k: 'spin', x: 85.95, y: 34.9, r: 7.9, sp: 9, src: 'art', fan: true }],
  medbay_pegasus:   [{ k: 'rise', x: 40.75, y: 12, w: 11.25, h: 27, c: FX_C.heal, n: 7 },
                     { k: 'pulse', x: 37, y: 9, w: 19, h: 33, c: FX_C.heal, a: 0.18, f: 0.9 }],
  reactor_pegasus:  [{ k: 'coil', x: 43.5, y: 8, w: 12.5, h: 34, c: FX_C.core, dir: 'up', sp: 6 },
                     { k: 'pulse', x: 37, y: 6, w: 25, h: 38, c: FX_C.core, a: 0.2, f: 0.8 }],
  cloaking_pegasus: [{ k: 'twinkle', x: 4, y: 26.5, w: 19.5, h: 15, step: 4, c: FX_C.cloak },
                     { k: 'twinkle', x: 75.5, y: 26.5, w: 19.5, h: 15, step: 4, c: FX_C.cloak }],
  artillery_pegasus: [{ k: 'run', x: 85, y: 34, r: 9.5, c: FX_C.amber, sp: 2 }],
  autorepair_pegasus: [{ k: 'spark', x: 18.75, y: 36, c: [255, 232, 128] }, { k: 'spark', x: 81.25, y: 36, c: [255, 232, 128], ph: 2.7 }],
  weapons_pegasus:  [{ k: 'blink', pts: [[80, 39.5]], c: FX_C.red, r: 1.2 }],
};
Object.keys(MODULE_FX).filter(k => k.endsWith('_terra')).forEach(k => {
  const p = k.replace(/_terra$/, '_phoenix');
  if (!MODULE_FX[p]) MODULE_FX[p] = MODULE_FX[k];
});
/** A steady pseudo-random 0..1 for (a, b) — LEDs and sparks that do not all blink together. */
function _fxHash(a, b = 0) { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); }
/** The ceiling lamps of the picture a module of this type is drawn with in this yard, or null. */
function moduleLights(type, yard = null) {
  if (typeof Assets === 'undefined' || !Assets.source || !yard) return null;
  const t = type === 'empty' ? 'default' : (SYSTEM_ALIASES[type] ?? type);
  if (t === 'hangar' || type === 'hangar') return moduleArt('hangar', yard) ? MODULE_LIGHTS.hangar : null;
  if (moduleWall(yard, type)) return MODULE_LIGHTS[yard] ?? null;
  if (yard === 'aquarius' && typeof MODULE_V16 !== 'undefined' && MODULE_V16.types.includes(t) && moduleArt(type, yard)) {
    const L = MODULE_LIGHTS.aquarius, k = MODULE_V16.tall[t] ?? 1;
    return k === 1 ? L : { ...L, lamps: L.lamps.map(([x, y, w, h, tube]) => [x, y * k, w, h * k, tube]) };
  }
  return null;
}
/** Draw a room's ceiling lamps lit (`on`) or dark. `holder` keeps the moment they came on (their stutter). */
function drawModuleLights(ctx, L, x, y, w, h, on, holder = null, now = _motionNow()) {
  if (!L) return false;
  const kx = w / (L.uw ?? 100), ky = h / 50;
  if (holder) {
    if (on && !holder._litOn) holder._litT = now;
    holder._litOn = !!on;
  }
  /* a tube catching: on and off a few times in its first half-second */
  const since = holder && holder._litT != null ? now - holder._litT : 99;
  const lit = on && (since >= MODULE_LIGHTS.STUTTER || _fxHash(Math.floor(since * 14), 7) > 0.45);
  ctx.save();
  if (!lit) {
    ctx.fillStyle = L.off;
    L.lamps.forEach(([lx, ly, lw, lh]) => ctx.fillRect(x + lx * kx, y + ly * ky, lw * kx, lh * ky));
    ctx.restore();
    return true;
  }
  const [r, g, b] = (typeof deckGlow === 'function' && deckGlow()) || L.col;      // a port's lamps throw its house's light (update394)
  ctx.globalCompositeOperation = 'lighter';
  L.lamps.forEach(([lx, ly, lw, lh, tube], i) => {
    const breath = 1 - MODULE_LIGHTS.BREATH * (0.5 + 0.5 * Math.sin(now * 1.3 + i * 1.7));
    const a = MODULE_LIGHTS.POOL * (tube ? 0.45 : 1) * breath;
    const cx = x + (lx + lw / 2) * kx, cy = y + (ly + lh * 0.6) * ky;
    const rx = Math.max(lw * 0.8, 5) * kx, ry = (tube ? 4 : 9) * ky;
    ctx.save();
    ctx.translate(cx, cy); ctx.scale(1, ry / rx);
    const gr = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    gr.addColorStop(0, `rgba(${r},${g},${b},${a.toFixed(3)})`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = `rgba(${r},${g},${b},${(0.16 * breath).toFixed(3)})`;         // the glass itself a little brighter
    ctx.fillRect(x + lx * kx, y + ly * ky, lw * kx, lh * ky);
  });
  ctx.restore();
  return true;
}
/** A MODULE AS IT STANDS IN A SHIP (update318, jj 8.12: „brakuje w stoczniach grafiki modułów — są tylko ściany, jak chcemy
 *  kupić jakiś moduł nowy"): the yard's wall, its machines over it, its lamps lit, its plate — for a card or a sale.
 *  Returns its picture, or null when the yard has none for it. */
function drawModuleCard(ctx, type, yard, x, y, w, h) {
  const art = moduleArt(type, yard);
  if (!art) return null;
  drawModuleArt(ctx, art, x, y, w, h);
  const eq = moduleEquip(type, yard);
  if (eq) drawModuleArt(ctx, eq, x, y, w, h);
  drawModuleHousing(ctx, type, yard, art, eq, x, y, w, h);                // update333
  drawModuleLights(ctx, moduleLights(type, yard), x, y, w, h, true, null);
  if (typeof drawModulePlate === 'function') drawModulePlate(ctx, type, yard, x, y, w, h, true);
  return art;
}
/** The module's little motions (MODULE_FX), over its picture, under its plate and its dark. Returns how many drew. */
function drawModuleFx(ctx, sys, art, eq, x, y, w, h, powered, now = _motionNow()) {
  const t = SYSTEM_ALIASES[sys.type] ?? sys.type, list = MODULE_FX[`${t}_${sys.yard}`];
  if (!list || !powered) return 0;
  const share = Utils.clamp((sys.effectivePower?.() ?? 1) / Math.max(1, sys.level ?? 1), 0, 1);
  if (share <= 0) return 0;
  const kx = w / HULL_GRID.MODULE_W, ky = h / (HULL_GRID.MODULE_H - HULL_GRID.VENT_H);
  const dt = Utils.clamp(now - (sys._fxT ?? now), 0, 0.1);
  sys._fxT = now;
  const X = u => x + u * kx, Y = v => y + v * ky;
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${Utils.clamp(a, 0, 1).toFixed(3)})`;
  const k = 0.45 + 0.55 * share;                    // stronger with more power
  let n = 0;
  sys._fxA = sys._fxA ?? [];
  list.forEach((F, i) => {
    const ph = F.ph ?? 0;
    ctx.save();
    if (F.k === 'spin') {
      const img = F.src === 'art' ? art : eq;
      if (!img || !img.width) { ctx.restore(); return; }
      const wide = Math.max(1, Math.round(img.width / (img.height * 2)));
      const px = img.width / (100 * wide);
      sys._fxA[i] = ((sys._fxA[i] ?? 0) + dt * F.sp * (F.fan ? share : 1)) % (Math.PI * 2);
      const cx = X(F.x), cy = Y(F.y), r = F.r * kx;
      if (F.fan && drawFan(ctx, img, `${SYSTEM_ALIASES[sys.type] ?? sys.type}_${sys.yard}`, F, cx, cy, kx, sys._fxA[i])) { ctx.restore(); n++; return; }
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); if (F.hub) ctx.arc(cx, cy, F.hub * kx, 0, Math.PI * 2, true); ctx.clip();
      ctx.imageSmoothingEnabled = true;
      ctx.translate(cx, cy); ctx.rotate(sys._fxA[i]);
      ctx.drawImage(img, (F.x - F.r) * px, (F.y - F.r) * px, F.r * 2 * px, F.r * 2 * px, -r, -r, r * 2, r * 2);
      ctx.restore(); n++; return;
    }
    ctx.globalCompositeOperation = 'lighter';
    if (F.k === 'pulse') {
      const a = F.a * k * (0.6 + 0.4 * Math.sin(now * (F.f ?? 1) * Math.PI * 2 + ph));
      const cx = X(F.x + F.w / 2), cy = Y(F.y + F.h / 2), rx = F.w / 2 * kx, ry = F.h / 2 * ky;
      ctx.translate(cx, cy); ctx.scale(1, ry / Math.max(0.01, rx));
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, rgba(F.c, a)); g.addColorStop(1, rgba(F.c, 0));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
    } else if (F.k === 'coil') {
      ctx.beginPath(); ctx.rect(X(F.x), Y(F.y), F.w * kx, F.h * ky); ctx.clip();
      const across = F.dir === 'right' || F.dir === 'left', len = across ? F.w : F.h, gap = len / 3;
      const off = ((now * F.sp * (0.5 + 0.5 * share)) % gap + gap) % gap;
      for (let s = -1; s < 4; s++) {
        let p = s * gap + off;
        if (F.dir === 'up' || F.dir === 'left') p = len - p;
        const band = 1.6;
        if (across) {
          const bx = X(F.x + p), g = ctx.createLinearGradient(bx - band * kx, 0, bx + band * kx, 0);
          g.addColorStop(0, rgba(F.c, 0)); g.addColorStop(0.5, rgba(F.c, 0.42 * k)); g.addColorStop(1, rgba(F.c, 0));
          ctx.fillStyle = g; ctx.fillRect(bx - band * kx, Y(F.y), band * 2 * kx, F.h * ky);
        } else {
          const by = Y(F.y + p), g = ctx.createLinearGradient(0, by - band * ky, 0, by + band * ky);
          g.addColorStop(0, rgba(F.c, 0)); g.addColorStop(0.5, rgba(F.c, 0.42 * k)); g.addColorStop(1, rgba(F.c, 0));
          ctx.fillStyle = g; ctx.fillRect(X(F.x), by - band * ky, F.w * kx, band * 2 * ky);
        }
      }
    } else if (F.k === 'run') {
      const a0 = now * F.sp * (0.5 + 0.5 * share), cx = X(F.x), cy = Y(F.y), rr = F.r * kx;
      for (let q = 0; q < 3; q++) for (let j = 0; j < 5; j++) {
        const an = a0 + q * Math.PI * 2 / 3 - Math.sign(F.sp) * j * 0.17;
        ctx.fillStyle = rgba(F.c, (1 - j / 5) * 0.7 * k);
        ctx.beginPath(); ctx.arc(cx + Math.cos(an) * rr, cy + Math.sin(an) * rr, (j ? 0.6 : 0.9) * kx, 0, Math.PI * 2); ctx.fill();
      }
    } else if (F.k === 'scan') {
      const s = (now * (F.sp ?? 0.5) + ph) % 2, p = s < 1 ? s : 2 - s, ly = Y(F.y + p * F.h);
      ctx.beginPath(); ctx.rect(X(F.x), Y(F.y), F.w * kx, F.h * ky); ctx.clip();
      ctx.fillStyle = rgba(F.c, 0.07 * k); ctx.fillRect(X(F.x), Y(F.y), F.w * kx, F.h * ky);
      const g = ctx.createLinearGradient(0, ly - 2.5 * ky, 0, ly + 0.6 * ky);
      g.addColorStop(0, rgba(F.c, 0)); g.addColorStop(1, rgba(F.c, 0.5 * k));
      ctx.fillStyle = g; ctx.fillRect(X(F.x), ly - 2.5 * ky, F.w * kx, 3.1 * ky);
    } else if (F.k === 'rise') {
      ctx.beginPath(); ctx.rect(X(F.x), Y(F.y), F.w * kx, F.h * ky); ctx.clip();
      for (let q = 0; q < (F.n ?? 5); q++) {
        const sp = 0.25 + 0.2 * _fxHash(q, i), p = ((now * sp + _fxHash(i, q)) % 1);
        const bx = X(F.x + F.w * (0.15 + 0.7 * _fxHash(q * 3.1, i))), by = Y(F.y + F.h * (1 - p));
        ctx.fillStyle = rgba(F.c, 0.55 * k * Math.sin(p * Math.PI));
        ctx.beginPath(); ctx.arc(bx, by, (0.45 + 0.35 * _fxHash(q, 5)) * kx, 0, Math.PI * 2); ctx.fill();
      }
    } else if (F.k === 'blink' || F.k === 'twinkle') {
      const pts = F.k === 'blink' ? F.pts : [];
      if (F.k === 'twinkle') for (let gx = F.x + F.step / 2; gx < F.x + F.w; gx += F.step) for (let gy = F.y + F.step / 2; gy < F.y + F.h; gy += F.step) pts.push([gx, gy]);
      pts.forEach(([px, py], q) => {
        const tick = Math.floor(now * (1.2 + _fxHash(q, i) * 1.6) + _fxHash(i, q) * 10);
        if (_fxHash(tick, q + i * 13) < 0.35) return;
        const r = (F.r ?? 0.7) * kx, g = ctx.createRadialGradient(X(px), Y(py), 0, X(px), Y(py), r * 2.4);
        g.addColorStop(0, rgba(F.c, 0.9 * k)); g.addColorStop(1, rgba(F.c, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X(px), Y(py), r * 2.4, 0, Math.PI * 2); ctx.fill();
      });
    } else if (F.k === 'spark') {
      const cyc = (now * 0.8 + ph) % 3;                   // a burst of welding every few seconds
      if (cyc < 0.9) {
        const fl = _fxHash(Math.floor(now * 24), i) > 0.3 ? 1 : 0.25, cx = X(F.x), cy = Y(F.y);
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 4 * kx);
        g.addColorStop(0, rgba([255, 255, 255], 0.85 * fl * k)); g.addColorStop(0.3, rgba(F.c, 0.5 * fl * k)); g.addColorStop(1, rgba(F.c, 0));
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 4 * kx, 0, Math.PI * 2); ctx.fill();
        for (let q = 0; q < 3; q++) {
          const an = _fxHash(Math.floor(now * 12), q) * Math.PI, d = (1 + 2.5 * ((now * 3 + q * 0.3) % 1)) * kx;
          ctx.fillStyle = rgba([255, 220, 140], 0.8 * k);
          ctx.fillRect(cx + Math.cos(an) * d, cy + Math.sin(an) * d, 0.5 * kx, 0.5 * kx);
        }
      }
    } else if (F.k === 'beat') {
      ctx.beginPath(); ctx.rect(X(F.x), Y(F.y), F.w * kx, F.h * ky); ctx.clip();
      const p = (now * 0.6) % 1, mid = F.y + F.h * 0.6;
      const at = u => { const d = Math.abs(u - 0.5); return d < 0.06 ? (0.06 - d) / 0.06 : 0; };
      ctx.strokeStyle = rgba(F.c, 0.75 * k); ctx.lineWidth = Math.max(0.5, 0.35 * kx);
      ctx.beginPath();
      for (let s = 0; s <= 24; s++) {
        const u = s / 24, q = (u + 1 - p) % 1;
        const yy = Y(mid - at(q) * F.h * 0.5), xx = X(F.x + u * F.w);
        if (s === 0) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
      }
      ctx.globalAlpha = 0.85; ctx.stroke();
    } else if (F.k === 'chase') {
      const p = (now * 0.35 + ph) % 1, len = F.x1 - F.x0;
      for (let j = 0; j < 6; j++) {
        const u = F.x0 + ((p * len - j * 0.9) % len + len) % len;
        ctx.fillStyle = rgba(F.c, (1 - j / 6) * 0.7 * k);
        ctx.beginPath(); ctx.arc(X(u), Y(F.y), (j ? 0.45 : 0.7) * kx, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore(); n++;
  });
  return n;
}
/* WHERE THINGS ARE IN THE DRAWN ROOMS (update219), measured on each picture in its 100 x 50: the screen(s) the
   game writes on, the sight glass of the room's tank (air, He2), the cryo windows. Only for the yard's own big
   picture; anything not listed keeps the template's place (ROOM_DISPLAY, MODULE_SCREENS, Ship.SLAB_ART). */
const MODULE_ART_SPOTS = {
  oxygen_terra:      { screens: [{ x: 31.3, y: 5.2, w: 37, h: 9.8 }],     glass: { x: 85.3, y: 30.2, w: 2.2, h: 10.5 } },
  oxygen_aquarius:   { screens: [{ x: 33.6, y: 9.5, w: 32.75, h: 11.25 }], glass: { x: 88.6, y: 25.3, w: 3, h: 8 } },        // Aquarius: v16 (update227)
  engines_terra:     { screens: [{ x: 29.75, y: 5.75, w: 40.5, h: 16 }],  glass: { x: 74.0, y: 11.2, w: 2.4, h: 9.3 } },
  engines_aquarius:  { screens: [{ x: 33.6, y: 9.6, w: 32.75, h: 11.15 }], glass: { x: 72.7, y: 12.25, w: 3.05, h: 7 } },
  piloting_terra:    { screens: [{ x: 25, y: 6.9, w: 48.75, h: 12.5 }] },
  piloting_aquarius: { screens: [{ x: 33.4, y: 9.5, w: 32.9, h: 11.15 }] },
  piloting_pegasus:  { screens: [{ x: 22, y: 9, w: 56, h: 15 }] },
  weapons_terra:     { screens: [{ x: 30.75, y: 5.75, w: 38.5, h: 13.25 }] },
  weapons_aquarius:  { screens: [{ x: 33.6, y: 9.65, w: 32.75, h: 11.1 }] },
  artillery_aquarius: { screens: [{ x: 33.4, y: 8.8, w: 33, h: 10.35 }],
    /* the magazine (update228): eight missile cradles in the rack, four torpedo cells over it */
    magazine: { missiles: [6.4, 9.65, 12.9, 16.15, 19.4, 22.6, 25.85, 29.0].map(cx => ({ x: cx - 1.1, y: 34.2, w: 2.2, h: 6 })),
                torpedoes: [[6, 18.7], [19.8, 18.7], [6, 24.7], [19.8, 24.7]].map(([x, y]) => ({ x, y, w: 9.4, h: 4 })) } },
  autorepair_aquarius: { screens: [{ x: 33.4, y: 9.5, w: 33.1, h: 11.15 }] },
  shields_terra:     { screens: [{ x: 31.75, y: 6.5, w: 35.25, h: 10.5 }] },
  shields_aquarius:  { screens: [{ x: 33.6, y: 9.6, w: 32.75, h: 11.15 }] },
  cloaking_terra:    { screens: [{ x: 30, y: 5.25, w: 40, h: 9.75 }] },
  cloaking_aquarius: { screens: [{ x: 42.4, y: 10.25, w: 15.2, h: 7.6 }] },
  reactor_terra:     { screens: [{ x: 23.25, y: 11.25, w: 14.75, h: 9 }, { x: 62, y: 11.25, w: 14.75, h: 9 }] },
  reactor_aquarius:  { screens: [{ x: 23.25, y: 24.9, w: 8.4, h: 5.4 }, { x: 68.4, y: 24.9, w: 8.5, h: 5.4 }] },
  carbonite_terra:    { slabs: { xs: [26.1, 50, 73.9], top: 15.5, bottom: 40.5, w: 11.75 } },
  carbonite_aquarius: { slabs: { xs: [18.5, 50.05, 81.3], top: 21.55, bottom: 39.65, w: 9.6 } },
  /* update250: the hangar (200 u wide — px of its room): the launch console's screen */
  hangar_terra:       { screens: [{ x: 10, y: 10, w: 17.8, h: 6.9 }] },
};
/* THE MODULE'S PLATE (update220, jj chose "ikony na tabliczkach modułów"): every drawn room has a blank plate in
   its top-left corner (the template's violet square — GPT left it empty: grey in Terra, two violet, dark blue in
   Aquarius). The game puts the module's own icon on it, in the module's colour. Measured per yard; the two big
   violet Terra plates on their own. */
const MODULE_PLATE = {
  terra:    { x: 5, y: 5.25, w: 12.5, h: 11 },
  aquarius: { x: 4.75, y: 4.75, w: 13, h: 10.5 },
  pegasus:  { x: 5, y: 5.5, w: 12, h: 12.25 },
};
const MODULE_PLATE_OWN = {
  engines_terra: { x: 4.25, y: 6, w: 14, h: 14.25 },
  hangar_terra:  { x: 15.6, y: 9.5, w: 3.2, h: 8 },          // update250: on the wall right of the launch console (×2: the room is 200 wide)
  default_terra: { x: 4, y: 6, w: 13.75, h: 14.5 },
};
/* THE v16 SET (update227, jj 10.11: Aquarius drawn again on one template — the same frame, floor, plate and four
   round air lamps in every module): the plate and the lamps measured once; three pictures GPT drew taller than
   the template (fitted into 100 x 50) have theirs a little higher. `lamps`: the centres of the four round lamps
   in the room's 100 x 50 and their radius — the game lights them (RoomOxygen.draw), a dark one is the picture's. */
const MODULE_V16 = {
  yard:  'aquarius',
  types: ['piloting', 'engines', 'weapons', 'shields', 'oxygen', 'medbay', 'reactor', 'default', 'artillery', 'autorepair', 'carbonite', 'cloaking'],
  tall:  { default: 600 / 645, artillery: 600 / 648, carbonite: 600 / 663 },
  plate: { x: 4.9, y: 6.15, w: 9, h: 8.2 },
  lamps: { xs: [79.1, 84.2, 89.2, 94.2], y: 6.75, r: 1.05 },
};
MODULE_V16.types.forEach(t => {
  const k = MODULE_V16.tall[t] ?? 1, P = MODULE_V16.plate;
  MODULE_PLATE_OWN[`${t}_${MODULE_V16.yard}`] = { x: P.x, y: P.y * k, w: P.w, h: P.h * k };
});
/** The four air lamps of a drawn room (update227), or null: the old square ones in the corner. */
function moduleLamps(type, yard = null) {
  /* the port's own rooms stand on the modules' wall now (update394, jj: „lampki powietrza są kwadratowe, a powinny być małe kropki”) */
  if (STATION_ROOM_ART.includes(type) && typeof Assets !== 'undefined' && Assets.source?.('room_st_' + type) === 'file') return MODULE_WALL.terra.lamps;
  if (type === 'hangar') return moduleArt('hangar', yard) ? (HANGAR_ROOM[yard] ?? HANGAR_ROOM.terra).lamps : null;
  if (!moduleSpots(type, yard)) return null;
  const wall = moduleWall(yard, type);
  if (wall) return wall.lamps;
  const t = type === 'empty' ? 'default' : (SYSTEM_ALIASES[type] ?? type);
  if (yard !== MODULE_V16.yard || !MODULE_V16.types.includes(t)) return null;
  const L = MODULE_V16.lamps;
  return { xs: L.xs, y: L.y * (MODULE_V16.tall[t] ?? 1), r: L.r };
}
/** The spots of a module type's picture in this yard — only when that yard's big picture is the one drawn
 *  (update220: an empty object for a drawn room with nothing measured but its plate). */
function moduleSpots(type, yard = null) {
  if (!yard || typeof Assets === 'undefined' || !Assets.get) return null;
  const wall = moduleWall(yard, type);
  if (wall) {                                      // update236: the shared wall — its own plate; update237: the equipment's places
    const t = type === 'empty' ? 'default' : (SYSTEM_ALIASES[type] ?? type);
    return { ...(moduleEquip(type, yard) ? MODULE_WALL_EQ[`${t}_${yard}`] : {}), plate: wall.plate };
  }
  const img = moduleArt(type, yard), name = (type === 'empty' ? 'room_default' : 'room_' + (SYSTEM_ALIASES[type] ?? type)) + '_' + yard;
  if (!moduleArtBig(img) || img !== Assets.get(name)) return null;
  const k = `${type === 'empty' ? 'default' : (SYSTEM_ALIASES[type] ?? type)}_${yard}`;
  return { ...(MODULE_ART_SPOTS[k] ?? {}), plate: MODULE_PLATE_OWN[k] ?? MODULE_PLATE[yard] ?? null };
}
/* THE MODULE'S SIGN (update394, jj 27.12: „ikonki modułów na statkach są za małe, chyba mało czytelne”): on the painted plate the
   icon was nine pixels wide and a third of it the dashed ring round the picture. Now a lit sign hangs from the beam over that plate —
   dark glass, a rim in the module's colour, and the picture without its ring, twice as big. Units of the room's 100 x 50 (the hangar's
   room is 200 wide: its `x` and `w` are halves). The same rectangle answers the pointer (`badgeRect`). */
const MODULE_SIGN = {
  on: true,
  terra:    { x: 4.4, y: 7.6, w: 16, h: 15.4 },
  phoenix:  { x: 7.6, y: 7.6, w: 16, h: 15.4 },
  aquarius: { x: 2.8, y: 3.8, w: 15, h: 14 },
  pegasus:  { x: 4, y: 4.4, w: 15, h: 14.4 },
  hangar:   { x: 14.6, y: 7.4, w: 7, h: 14 },
};
/** Where that sign hangs in a drawn room, or null: no picture, an empty bay, the port's own rooms. */
function moduleSign(type, yard = null) {
  if (!MODULE_SIGN.on || type === 'empty' || !moduleSpots(type, yard)?.plate) return null;
  return type === 'hangar' ? MODULE_SIGN.hangar : MODULE_SIGN[yard] ?? null;
}
/** The icon on the plate of a drawn room (update220) — dim while the module has no power. */
function drawModulePlate(ctx, type, yard, x, y, w, h, powered = true) {
  const P = moduleSpots(type, yard)?.plate;
  if (!P || type === 'empty' || typeof Renderer === 'undefined' || !Renderer.drawSystemIcon) return false;
  const G = moduleSign(type, yard);
  if (G) return drawModuleSign(ctx, type, x + G.x * w / 100, y + G.y * h / (HULL_GRID.MODULE_H - HULL_GRID.VENT_H), G.w * w / 100, G.h * h / (HULL_GRID.MODULE_H - HULL_GRID.VENT_H), powered);
  const kx = w / 100, ky = h / (HULL_GRID.MODULE_H - HULL_GRID.VENT_H);
  const cx = x + (P.x + P.w / 2) * kx, cy = y + (P.y + P.h / 2) * ky, size = Math.min(P.w * kx, P.h * ky) * 0.78;
  const col = typeof ShipConsole !== 'undefined' ? ShipConsole.modColor(type) : '#c8e8ff';
  try { Renderer.drawSystemIcon(ctx, type, cx, cy, size, col, powered ? 0.95 : 0.4); } catch (e) { return false; }
  return true;
}
/** A hex colour a share `k` of the way to white. */
function _paler(col, k) {
  const m = /^#([0-9a-f]{6})$/i.exec(col); if (!m) return col;
  const n = parseInt(m[1], 16); return '#' + [16, 8, 0].map(s => { const v = (n >> s) & 255; return Math.round(v + (255 - v) * k).toString(16).padStart(2, '0'); }).join('');
}
/** The sign itself, in the room's pixels (update394). */
function drawModuleSign(ctx, type, x, y, w, h, powered = true) {
  const col = typeof ShipConsole !== 'undefined' ? ShipConsole.modColor(type) : '#c8e8ff', u = h / 14, r = 2.2 * u, rim = powered ? col : '#66707f';
  const lit = powered ? _paler(col, 0.32) : '#8b95a5';
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.beginPath(); ctx.roundRect(x - 0.6 * u, y + 0.5 * u, w + 1.2 * u, h + 0.9 * u, r + 0.5 * u); ctx.fill();   // its shadow on the wall
  ctx.fillStyle = '#070a11'; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
  if (powered) { ctx.globalAlpha = 0.2; ctx.fillStyle = col; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill(); ctx.globalAlpha = 1; }
  ctx.strokeStyle = rim; ctx.lineWidth = 1.05 * u; ctx.beginPath(); ctx.roundRect(x + 0.52 * u, y + 0.52 * u, w - 1.04 * u, h - 1.04 * u, r - 0.4 * u); ctx.stroke();
  ctx.restore();
  try { Renderer.drawSystemIcon(ctx, type, x + w / 2, y + h / 2, Math.min(w, h) - 2.1 * u, lit, powered ? 1 : 0.85, true); } catch (e) { return false; }
  return true;
}
/* Where the big display is in a module's picture (tools/room_painter.js
   paints it there) — the oxygen bay's shows the ship's air (update120). */
const ROOM_DISPLAY = { x: 31, y: 4, w: 38, h: 15 };
/** Every module's display(s) — the picture's, where the game writes
 *  (update120): the helm's is wide, the reactor has two small ones
 *  either side of its core; the medbay and carbonite have none. */
const MODULE_SCREENS = {
  piloting: [{ x: 25, y: 4, w: 50, h: 15 }],
  reactor:  [{ x: 26, y: 6, w: 14, h: 12 }, { x: 60, y: 6, w: 14, h: 12 }],
  medbay: [], carbonite: [],
  hangar: [{ x: 10, y: 10, w: 17.8, h: 6.9 }],      // update250: every yard's hangar is Terra's picture for now
};
/** The display(s) of a module type — in this yard's drawn room where it has its own (update219). */
function moduleScreens(type, yard = null) { return moduleSpots(type, yard)?.screens ?? MODULE_SCREENS[type] ?? [ROOM_DISPLAY]; }
/** The lights down in a module with no power — dimmer, not black (update291, jj 3.12: „robi się mocno ciemny — ciemniej,
 *  ale nie tak mocno"; it was 0.55). */
const MODULE_DARK = 'rgba(4,6,12,0.32)';

class ShipSystem {
  /**
   * @param {string} type  - key into SYSTEM_DEFS
   * @param {number} level - upgrade level (1-based). Each level = 1 power slot.
   *                         For shields each LAYER costs 2 power (powerPerLayer).
   */
  constructor(type, level = 1) {
    this.type   = type;
    const def   = SYSTEM_DEFS[type];
    if (!def) throw new Error(`Unknown system type: ${type}`);

    this.label   = def.label;
    this.icon    = def.icon;
    this.level   = Math.min(level, def.maxLevel ?? 8);

    // Power model:
    //   maxPower       = level (slots you can fill)
    //   damagedLevels  = broken slots (red squares, cannot hold power)
    //   power          = currently allocated bars
    this.damagedLevels = 0;
    this.power         = 0;
    this.desiredPower  = 0;   // player/AI intent — power returns here after repair

    // Repair progress on the currently-being-fixed level (0–1)
    this.repairProgress = 0;

    // Ion damage (temporary disable)
    /* ONE BOLT, ONE LEVEL (update93c). The player: "1 pocisk stuna
       powinien zmniejszać o jeden power, nie wyłączać cały system — tak
       samo jak zwykły pocisk". Each bolt locks ONE level for its stun
       time; `ionDamage` is how many levels are locked right now. */
    this.ionDamage = 0;          // levels locked by ion, right now
    this._ionLocks = [];         // seconds left on each locked level
    this._stunT    = 0;          // the longest lock, in seconds (readout)
    this.ionTimer  = new Utils.Timer(5);   // legacy, no longer ticked

    // Crew at this system's room
    this.crew = [];

    // Room geometry (set by Ship)
    this.roomId = null;
    this.roomX = 0; this.roomY = 0;
    this.roomW = 96; this.roomH = 80;
    this.cx = 0; this.cy = 0;

    // Shields runtime
    this._shieldBars  = 0;
    this._shieldDebt  = 0;   // layers the enemy shot off and has not paid back
    this._shieldTimer = 0;

    // Artillery
    this._beamCharge = 0;

    // Cloak runtime (active ability)
    this.cloakActive = false;
    this.cloakTimer  = 0;   // seconds left while active
    this.cloakCd     = 0;   // seconds left on cooldown

    this._pulse = 0;
  }

  /** Cloak: player taps to activate. Needs power, must be off cooldown
   *  and not already active. Returns true if it fired. */
  activateCloak() {
    if (this.type !== 'cloaking') return false;
    if (this.isDisabled()) return false;
    if (this.cloakActive || this.cloakCd > 0) return false;
    this.cloakActive = true;
    this.cloakTimer  = this.cloakSecs();
    return true;
  }

  /** The level the cloak works at: its powered, working levels (update105). */
  cloakLevel() {
    const n = (this.def.cloakLevels ?? []).length || 1;
    return Utils.clamp(Math.min(this.workingLevels, this.effectivePower()), 1, n);
  }
  /** Seconds invisible / seconds to recharge, at that level. */
  cloakSecs()     { return this.def.cloakLevels?.[this.cloakLevel() - 1]?.dur ?? this.def.cloakDuration ?? 6; }
  cloakRecharge() { return this.def.cloakLevels?.[this.cloakLevel() - 1]?.cd  ?? this.def.cloakCooldown ?? 22; }

  get cloakReady() {
    return this.type === 'cloaking' && !this.cloakActive &&
           this.cloakCd <= 0 && !this.isDisabled();
  }

  get def()      { return SYSTEM_DEFS[this.type]; }
  get maxPower() { return this.level; }

  /** Usable power slots right now (level minus broken slots) */
  get workingLevels() { return Math.max(0, this.level - this.damagedLevels); }

  isDisabled() {
    // effectivePower — NOT raw power — decides this: a module with a
    // Terra cyborg standing in it runs on his +1 even with ZERO reactor
    // power allocated. Checking raw power here used to leave such a
    // module "disabled" (dark medbay, dead shields) despite the cyborg.
    return this.workingLevels <= 0 || this.effectivePower() <= 0;
  }

  /** Does a live Terra cyborg currently operate this module? */
  get hasCyborg() {
    /* AT THE CONSOLE, NOT IN THE ROOM (update93a). The player: the +1
       should switch off when he steps away from the console and switch
       on when he takes it as the module's operator — not when he walks
       in or out of the compartment. `consoleCrew` is the man on slot 0
       (Ship.consoleOperator), refreshed every frame by Ship.update; a
       module no ship has synced yet falls back to its crew list. */
    if (this.consoleCrew !== undefined) {
      const op = this.consoleCrew;
      return !!op && op.alive !== false && !op.dead && !!op.cyborg;
    }
    return this.crew.some(c => c && c.alive !== false && !c.dead && c.cyborg);
  }

  /** Units this module actually DRAWS from the reactor for a given
   *  allocation. A cyborg substitutes exactly one reactor unit, but
   *  only once the module is otherwise FULL — below that his +1 is
   *  genuine extra output (effectivePower), not a substitution, so
   *  nothing is freed. SINGLE SOURCE OF TRUTH: Reactor.distribute(),
   *  Reactor.setPower() and Ship.update()'s power-flow loop all use
   *  this. If they disagree, the bar shows power you cannot spend. */
  reactorDraw(p = this.power) {
    if (p > 0 && this.hasCyborg && p >= this.workingLevels) return p - 1;
    return p;
  }

  effectivePower() {
    let p = Math.min(this.power, this.workingLevels);
    // A Terra cyborg feeds the module they stand in like a portable
    // reactor: +1 power, but ONLY up to the module's maxPower (a full
    // module gains nothing). If the module was already full, the
    // cyborg REPLACES one reactor unit — see reclaimCyborgPower(),
    // which frees that reactor unit back to the power bank.
    if (this.workingLevels > 0 && this.hasCyborg) {
      p = Math.min(this.workingLevels, p + 1);
    }
    // Each ion-locked level takes one unit off what runs (update93c).
    if (this.ionDamage > 0) p = Math.max(0, p - this.ionDamage);
    return p;
  }

  // ── Update ───────────────────────────────────────────────

  update(dt) {
    this._pulse = (this._pulse + dt * 2) % (Math.PI * 2);
    // Somebody's hands were inside it a moment ago (see repair()).
    if (this._repairHold > 0) this._repairHold = Math.max(0, this._repairHold - dt);
    /* AN INTERRUPTED REPAIR STARTS AGAIN (update104, jj). The bar used to
       wait where the man left it — walk off at 90%, come back an hour
       later, two seconds to finish. Now, a quarter of a second after the
       last hand leaves (the same hold that stops a shield charging), what
       was done of the CURRENT level is lost. Levels already fixed stay
       fixed. */
    else if (this.repairProgress > 0) this.repairProgress = 0;

    // Clamp power to working levels — excess auto-returns to reactor pool
    if (this.power > this.workingLevels) this.power = this.workingLevels;

    /* THE DRIVE SPINS UP (update308, jj 7.12: „silnik dodatkowo po wyłączeniu uruchamia się 2-3 sekundy, taki zi, zi zi ziuu
       dźwięk do tego"): engines that come back from no power (switched off, wrecked, the reactor short) give nothing for
       ShipSystem.ENGINE_SPIN seconds — `spinUp` counts it down, Ship.evasion reads it, the ship plays the sound. */
    if (this.type === 'engines') {
      const on = this.power > 0;
      if (on && this._wasOn === false) { this.spinUp = ShipSystem.ENGINE_SPIN; this._spinStarted = true; }
      if (!on) this.spinUp = 0;
      this._wasOn = on;
      if (this.spinUp > 0) this.spinUp = Math.max(0, this.spinUp - dt);
    }

    // ION STUN decay. This is a plain countdown in SECONDS now: an ion
    // bolt buys exactly what its weapon def says it buys (1s), instead
    // of a stack of hits each worth a hard-coded five. Five seconds of
    // lockout per bolt made one ion cannon a permanent disable.
    if (this._ionLocks?.length) {
      this._ionLocks = this._ionLocks.map(t => t - dt).filter(t => t > 0);
      this.ionDamage = this._ionLocks.length;
      this._stunT = this._ionLocks.length ? Math.max(...this._ionLocks) : 0;
    } else if (this._stunT > 0) {
      // a lock set by hand (old saves, tests): it holds until the clock runs out
      this._stunT = Math.max(0, this._stunT - dt);
      if (this._stunT <= 0) this.ionDamage = 0;
    }

    if (this.type === 'shields') this._updateShields(dt);
    if (this.type === 'artillery' && !this.isDisabled()) {
      this._beamCharge = Math.min(1, this._beamCharge + dt / 30);
    }
    /* THE MEDBAY'S HEALING MOVED OUT (update78).
     *
     * It was HALF of it: this loop healed the men on their feet in the
     * room, and a second loop in ship.js healed the ones on the floor.
     * Two places, each holding half the patient list, and the only
     * reason nobody noticed is that the halves happened not to
     * overlap — until the day one of them learned a rule the other
     * did not, which is the update where a downed man could be healed
     * to standing by one and then to full by the other with two
     * different rates.
     *
     * A module does not know about rooms, orders, notifications or who
     * is lying where. The ship does. All of it is in `Ship.update` now,
     * against `medbayPatients`, which is the one list of everybody the
     * bay treats. */
    if (this.type === 'cloaking') {
      // The cloak runs on live power. Knock the module out (or cut its
      // power) and the field COLLAPSES, and the recharge stops dead
      // instead of quietly ticking down while the module is a wreck.
      if (this.isDisabled()) {
        if (this.cloakActive) {
          this.cloakActive = false;
          this.cloakTimer  = 0;
          if (this.shipIsPlayer && typeof UI !== 'undefined') {
            UI.notify?.('CLOAK COLLAPSED — module lost power!', 'alert');
          }
        }
        /* SWITCHED OFF OR BROKEN, THE CHARGE IS LOST (update105, jj): it
           used to wait where it was and carry on after the repair. Now it
           starts again, from empty, once the module runs — set below. */
        this._cloakDark = true;
        this.cloakCd = this.cloakRecharge();   // shown empty while dark
        return;   // no charging without power
      }
      if (this._cloakDark) {
        this._cloakDark = false;
        this.cloakCd = this.cloakRecharge();
      }
      if (this.cloakActive) {
        this.cloakTimer -= dt;
        if (this.cloakTimer <= 0) {
          this.cloakActive = false;
          this.cloakTimer  = 0;
          this.cloakCd = this.cloakRecharge();
        }
      } else if (this.cloakCd > 0) {
        this.cloakCd = Math.max(0, this.cloakCd - dt);
      }
    }
  }

  _updateShields(dt) {
    const layers = Math.floor(this.effectivePower() / (this.def.powerPerLayer ?? 2));
    this._shieldMax = layers;
    if (this._shieldBars > layers) this._shieldBars = layers;

    if (this._shieldBars < layers && this._repairHold > 0) return;   // under repair (update97)
    if (this._shieldBars < layers) {
      // shieldBonus() is 0.15 PER LEVEL — a fraction, like the gunner's
      // weaponChargeBonus(). It used to be SUBTRACTED from a 7-second
      // recharge, so a fully mastered shield operator bought 0.45s: a
      // 6% gain for three levels of work, invisible in play. It scales
      // the time now, capped so a stacked room cannot reach zero.
      // ONE operator at the console (update43); the cap stays as a
      // guard, it is simply no longer the thing doing the limiting.
      const op = this.consoleCrew;
      const bonus = Math.min(0.6, op ? op.shieldBonus() : 0);
      this._shieldNeed = Math.max(1, (this.def.rechargeTime ?? 7) * (1 - bonus)
                                     / (1 + (this._tabletCharge || 0)));
      this._shieldTimer += dt;
      if (this._shieldTimer >= this._shieldNeed) {
        this._shieldTimer = 0;
        this._shieldBars++;
        Audio.sfx.shieldRecharge();
        /* Pay only for layers the enemy actually took off (update44).
           Toggling the module's power still recharges the bubble — it
           simply teaches nobody, because nothing was learned. */
        if ((this._shieldDebt ?? 0) > 0) {
          this._shieldDebt--;
          // The one working the console is the one who learns from it.
          if (op && !op.dead) op.addXP('shields', XP_RATES.shields);
        }
      }
    }
  }

  get shieldBars() { return this._shieldBars; }
  get shieldMax()  { return this._shieldMax ?? 0; }
  /** 0-1 progress of the layer currently recharging (0 when full) */
  get shieldChargeProgress() {
    if (this._shieldBars >= (this._shieldMax ?? 0)) return 0;
    return Utils.clamp(this._shieldTimer / (this._shieldNeed ?? 7), 0, 1);
  }

  hitShield() {
    if (this._shieldBars > 0) {
      this._shieldBars--;
      this._shieldTimer = 0;
      /* A LAYER THAT WAS SHOT OFF IS A LAYER WORTH LEARNING FROM
         (update44). XP used to be paid for ANY recharge, and dropping
         the module's power drops its layers — so between fights the
         player could sit there flipping shields off and on and farm
         the skill for free. Only what the enemy takes down is owed
         back; the debt is what pays out, not the recharge itself. */
      this._shieldDebt = (this._shieldDebt ?? 0) + 1;
      Audio.sfx.shieldHit();
      return true;
    }
    return false;
  }

  // ── Damage / repair (FTL model) ───────────────────────────

  /** A hit breaks one level (red square). Excess power returns to pool. */
  damageLevel(count = 1) {
    this.damagedLevels = Math.min(this.level, this.damagedLevels + count);
    this.repairProgress = 0;
    if (this.power > this.workingLevels) this.power = this.workingLevels;
  }

  /** Stun this module for `seconds`. Stacks, so a burst really does
   *  hold a module down for longer than a single bolt. */
  ionHit(seconds = 1, levels = 1) {
    this._ionLocks = this._ionLocks ?? [];
    const s = Math.max(0, seconds);
    for (let i = 0; i < Math.max(1, levels); i++) {
      if (this._ionLocks.length < Math.max(1, this.level)) this._ionLocks.push(s);
      else {
        // every level already locked: the bolt holds the soonest one longer
        let k = 0;
        this._ionLocks.forEach((t, j) => { if (t < this._ionLocks[k]) k = j; });
        this._ionLocks[k] += s;
      }
    }
    this.ionDamage = this._ionLocks.length;
    this._stunT = Math.max(...this._ionLocks);
  }

  /** Seconds of stun left — what the HUD should show. */
  get stunLeft() { return this._stunT ?? 0; }

  /** Crew repair: fills repairProgress; each full bar restores one level.
   *  Base rate 10 s per level for an unskilled crew member — it was
   *  8.3 s (0.12) until jj asked for it a little slower (update97). */
  repair(amount, crew = null) {
    if (this.damagedLevels <= 0) return;
    /* A MODULE WITH ITS COVERS OFF DOES NOT RUN ITS CYCLE (update97).
       jj: the bubble must not charge while a man is repairing the shield
       generator. Each frame of work holds it for a moment; the hold runs
       out a fraction of a second after the last of it. */
    this._repairHold = 0.25;
    this.repairProgress += amount * SYSTEM_REPAIR_RATE * (crew ? crew.repairSpeed() : 1);
    if (crew) crew.addXP('repair', amount * XP_RATES.repair);
    if (this.repairProgress >= 1) {
      this.repairProgress = 0;
      this.damagedLevels = Math.max(0, this.damagedLevels - 1);
      Audio.sfx.repair();
    }
  }

  isFullyRepaired() { return this.damagedLevels <= 0; }

  // Legacy interface used by fire.js — fire slowly breaks levels
  takeDamage(amount) {
    this._fireAcc = (this._fireAcc ?? 0) + amount;
    if (this._fireAcc >= 8) {   // accumulated fire damage breaks a level
      this._fireAcc = 0;
      this.damageLevel(1);
    }
  }

  // ── Upgrade ──────────────────────────────────────────────

  upgrade() {
    const maxLvl = this.def.maxLevel ?? 8;
    if (this.level >= maxLvl) return false;
    this.level++;
    return true;
  }

  upgradeCost() { return (this.level + 1) * 40; }

  /** The module's badge in the corner of its room — where it is drawn,
   *  and the only place its hover answers (update90a). */
  badgeRect() {
    const G = moduleSign(this.type, this.yard ?? null), kx = this.roomW / 100, ky = this.roomH / (HULL_GRID.MODULE_H - HULL_GRID.VENT_H);
    if (G) return { x: this.roomX + G.x * kx - 1, y: this.roomY + G.y * ky - 1, w: G.w * kx + 2, h: G.h * ky + 2 };      // the sign's own (update394)
    return { x: this.roomX + 2, y: this.roomY + 2, w: 20, h: 20 };
  }

  // ── Draw (room interior) ─────────────────────────────────

  draw(ctx) {
    const x = this.roomX, y = this.roomY, w = this.roomW, h = this.roomH;

    /* The reactor is lit by its own rule (see below); everything else is
       lit while it is not knocked out. Asked first now (update119): the
       picture of the module goes dark with it. */
    const powered = this.type === 'reactor'
      ? (this.workingLevels > 0 && !this._offline)
      : !this.isDisabled();

    /* THE INSIDE OF THE MODULE (update119): its picture, when there is
       one that fits; the tile drawn in code otherwise. roomX..roomH is
       already the room UNDER its duct (`_fitSystemToRoom`, update73), so
       the picture goes on it as it is. A module with no power is the
       same room with the lights down. */
    const art = moduleArt(this.type, this.yard ?? null);
    if (art) {
      drawModuleArt(ctx, art, x, y, w, h);
      const eq = moduleEquip(this.type, this.yard ?? null);        // update237: its machines over the shared wall
      if (eq) drawModuleArt(ctx, eq, x, y, w, h);
      if (eq) drawModuleMotion(ctx, this, eq, x, y, w, h, powered);     // update242: the fan turns, the lights run
      drawModuleFx(ctx, this, art, eq, x, y, w, h, powered);            // update318: every module a little motion
      drawModuleHousing(ctx, this.type, this.yard ?? null, art, eq, x, y, w, h);   // update333: the air lamps' sockets over the machines
      drawModuleLights(ctx, moduleLights(this.type, this.yard ?? null), x, y, w, h, powered, this);   // …and its lamps lit with it
      drawModulePlate(ctx, this.type, this.yard ?? null, x, y, w, h, powered);
      if (!powered) {
        ctx.fillStyle = MODULE_DARK;
        ctx.fillRect(x, y, w, h);
      }
    } else {
      const tileName = `room_${this.type}`;
      const tile = Assets.get(Assets.has(tileName) ? tileName : 'room_default');
      if (tile) Assets.tileRect(ctx, tile, x, y, w, h, 48);
    }

    /* THE RED WASH OVER A BROKEN MODULE IS GONE (update54) — a fourth
       copy of one fact, and the loudest: the power bar already reddens
       the broken slots, the module smokes, and the frame greys out.
       Deleted, not faded: a faint version is the same fact again. */
    if (this.ionDamage > 0) {
      ctx.fillStyle = `rgba(77,184,255,${0.15 * this.ionDamage})`;
      ctx.fillRect(x, y, w, h);
    }

    /* THE REACTOR IS THE SOURCE, NOT A CONSUMER (update93c). It is never
       handed power, so asking it "are you powered" always said no and its
       badge sat grey like a switched-off module. It is lit while it has a
       working level and is not scrammed — `_offline` comes from the ship. */
    /* NO FRAME ROUND THE MODULE (update120, jj: "aby nie było żadnych
       linii modułowych między drzwiami — drzwi albo przejście"). The
       lights in the room say whether it has power. */

    /* THE ICON IN THE MIDDLE OF THE ROOM WENT (update88). The player:
       "te na środku są niewidoczne, jak jest tam załogant, ponadto się
       różnią" — a man standing on it hid it, and it did not match the
       mark in the corner. The corner mark is the one icon now, drawn by
       the same call as the power bar and the crew marks. */

    // ── Module badge: WHAT it is, in its corner ──
    /* With a picture the emblem is PAINTED on the wall plate there
       (update120, jj: "logo powinno się komponować w grafikę modułu");
       the badge drawn on top was a sticker. Only the code tiles get it. */
    if (!art) {
    ctx.save();
    const bg = this.badgeRect();
    ctx.fillStyle = 'rgba(7,8,15,0.72)';
    ctx.beginPath(); ctx.roundRect(bg.x, bg.y, bg.w, bg.h, 3); ctx.fill();
    if (typeof Renderer !== 'undefined' && Renderer.drawSystemIcon) {
      Renderer.drawSystemIcon(ctx, this.type, bg.x + bg.w / 2, bg.y + bg.h / 2, 18,
                              powered ? '#c8e8ff' : '#8a7b7b');
    }

  /* THE POWER PIPS USED TO BE HERE.
       Four-by-nine squares along the top-right of every room, repeating
       what the power bar at the bottom of the screen already says, in a
       place where they collided with the module badge and made a busy
       hull unreadable. The bar is the readout; the room is the picture.
       Damage still shows as the red wash and the broken-module tint. */
    ctx.restore();
    }

    /* THE REPAIR IS SHOWN IN THE POWER BAR NOW (update120, jj, like FTL):
       the broken pip being worked on fills from the left. The ring in
       the middle of the room went — a man stood on it. */

    /* NO NAME IN THE ROOM (update90a). The module's name was printed in
       the duct along the top of every compartment ("Cockpit", "Weapons"
       …) in a dark grey the player could barely read. The badge in the
       corner already says what the module is; the player: "ikony są,
       więc tekst niepotrzebny". The name is in the hover over that badge. */
  }
}
/** How long the drive takes to spin up after it had no power (update308), seconds. */
ShipSystem.ENGINE_SPIN = 2.5;

// ── Reactor ───────────────────────────────────────────────
// The reactor is now a ROOM MODULE. Module levels 1–4, each level
// provides 4 power units. Damage is tracked by the linked ShipSystem
// (one pip per power unit): every hit on the reactor room = −1 power
// until crew repair it. `level` keeps its old external meaning for
// station/UI/serialise code, but now means MODULE level (1–4).

class Reactor {
  constructor(moduleLevel = 8, maxLevel = 16) {
    // Each reactor LEVEL = 1 power unit. Max level differs per hull
    // (the starting frigate caps at 16; other ships may differ).
    this.maxLevel     = maxLevel;
    this._moduleLevel = Utils.clamp(moduleLevel, 1, this.maxLevel);
    this.sys          = null;   // linked ShipSystem in the reactor room
    this.penalty      = 0;      // environmental power loss (e.g. nebula −2)
  }

  get level()  { return this._moduleLevel; }
  set level(v) {
    this._moduleLevel = Utils.clamp(Math.round(v), 1, this.maxLevel);
    if (this.sys) {
      this.sys.level = this.capacity;
      this.sys.damagedLevels = Math.min(this.sys.damagedLevels, this.sys.level);
    }
  }

  /** Total power units this module can output when undamaged.
   *  1 power per level. */
  get capacity() { return this._moduleLevel; }

  /**
   * A TERRA CYBORG AT THE REACTOR CONSOLE (update87). His implant runs
   * any module he mans on +1 — the reactor included, where +1 is one more
   * unit for the whole ship to spend. Only while the reactor has a
   * working level left to hang it on: a wrecked core is not rescued by
   * a man standing in it.
   */
  get cyborgBonus() {
    const s = this.sys;
    return (s && s.hasCyborg && s.workingLevels > 0) ? 1 : 0;
  }

  /** HIS KNOWLEDGE (update320, Commander.SHIP_STEPS): +1 / +2 power on our own core while he commands her. */
  get captainPower() {
    const s = this.owner;
    if (!this.sys || !(this.sys.workingLevels > 0)) return 0;          // a wrecked core is not rescued by what he knows
    return (s && typeof Commander !== 'undefined' && Commander.shipBonusFor) ? Commander.shipBonusFor(s).power : 0;
  }

  get totalPower() {
    // SCRAMMED: the reactor can be shut down from the power bar like any
    // other module. Nothing draws while it is offline.
    if (this.offline) return 0;
    const dmg = this.sys ? this.sys.damagedLevels : 0;
    // `drain` — the Was sceptre's −N for 10 s (update99), like a nebula.
    // `boost` — the Djed pillar's +N for 12 s (update101), on our own core.
    return Math.max(0, this.capacity - dmg - this.penalty - (this.drain || 0))
         + this.cyborgBonus + (this.boost || 0) + this.captainPower;
  }

  /** Live output ignoring the scram, for the readout. */
  get ratedPower() {
    const dmg = this.sys ? this.sys.damagedLevels : 0;
    // `drain` — the Was sceptre's −N for 10 s (update99), like a nebula.
    return Math.max(0, this.capacity - dmg - this.penalty - (this.drain || 0)) + this.cyborgBonus + this.captainPower;
  }

  // Legacy direct-damage API (events etc.) — routed to the system
  damage(amount = 1) { if (this.sys) this.sys.damageLevel(amount); }
  repair(amount = 1) {
    if (this.sys) this.sys.damagedLevels =
      Math.max(0, this.sys.damagedLevels - amount);
  }

  upgrade() {
    if (this._moduleLevel < this.maxLevel) { this.level = this._moduleLevel + 1; return true; }
    return false;
  }

  /* upgradeCost() USED TO LIVE HERE and returned 10 + level*8.
   * It was a second, LINEAR price for a thing the station sells at an
   * exponential one, and the station shop rendered its button from this
   * copy while charging from the other — the "I have the CC but it says
   * I do not" bug. There is exactly one reactor price now and the seller
   * owns it: Station.reactorCost(ship) → REACTOR_PRICE in station.js.
   * Do not add a price back onto the hardware. */

  /** Distribute power across systems, returns leftover.
   *  A module operated by a Terra cyborg has ONE of its allocated
   *  reactor units substituted by the cyborg, so that unit is free
   *  again — the player effectively gets +1 power to spend elsewhere.
   *  This ONLY applies once the module is already fully powered
   *  (power === workingLevels): that's the unit the cyborg's own +1
   *  boost would otherwise be wasted on (effectivePower caps at
   *  workingLevels). A partially-powered module still draws exactly
   *  what's allocated — there the cyborg's +1 is genuine extra output,
   *  not a substitute for a real reactor unit, so reclaiming there
   *  used to show "free" power that didn't actually exist anywhere
   *  to spend. */
  distribute(systems) {
    let used = 0;
    systems.forEach(s => { used += s.reactorDraw(); });
    return this.totalPower - used;
  }

  setPower(system, amount, allSystems) {
    const usedByOthers = allSystems.reduce(
      (a, s) => (s === system ? a : a + s.reactorDraw()), 0);
    const free = this.totalPower - usedByOthers;
    // Walk DOWN from the requested allocation to the largest one this
    // module can actually draw from what's left. Doing the arithmetic
    // directly used to mis-handle the cyborg substitution step (the
    // draw is not linear in `amount`: it drops by 1 exactly when the
    // module becomes full), which is what put an unspendable pip on
    // the reactor bar.
    let want = Utils.clamp(Math.round(amount), 0, system.maxPower);
    while (want > 0 && system.reactorDraw(want) > free) want--;
    system.power = want;
  }
}
