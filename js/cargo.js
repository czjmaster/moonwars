/* ============================================================
   MOON WARS — cargo.js
   The grid hold: Tetris-shaped salvage in a fixed number of cells.

   Two ideas carry the whole system:

     1. SHAPE.  An item is a mask of cells, not a line in a list.
        A 3x2 gun crate and a 1x2 He2 canister compete for the same
        hold, so what you leave behind on a wreck is a real decision.

     2. NEIGHBOURS.  Some cargo cares what is packed next to it. An
        unstable core cooks whatever touches it; a cooler crate
        smothers the core. Packing is a puzzle, not just a fit test.

   Nothing here draws or reads input — lootscreen.js does that.
   Nothing here knows about the run — game.js/ui.js spend the items.

   Resource model (update39 — this note used to say the opposite):
     ONLY CC is a plain number now. Warheads live in racks and He2 in
     cells, both of them real items on real shelves, and the launchers
     and the drive feed straight out of them. `run.missiles` and
     `run.fuel` survive as MIRRORS of the hold, for the HUD, the shop
     and old saves — never as the truth. Nothing is "unpacked" into a
     counter any more.
   ============================================================ */

'use strict';

/* ── Item catalogue ──────────────────────────────────────────
   cells : rows of '#' (filled) and '.' (empty). Omit for a plain
           w x h block. The mask is the source of truth for size.
   kind  : 'fuel' | 'missiles' | 'torpedoes' | 'heal' | 'weapon' | 'trade' | 'scan'
           | 'sidearm' (a crewman's weapon, update174 — crewarms.js)
   value : base sell price in CC
   tag   : 'rad' emitter, 'cool' absorber — see hazardTick()
*/
/** What a research post pays for one bagged enemy (update93c). */
const ENEMY_BODY_PRICE = 20;

const CARGO_ITEMS = {

  // ── STACKS ──────────────────────────────────────────────
  // These hold a QUANTITY, not a fixed parcel. One rack takes 3 cells
  // and carries up to 8 missiles; 9 missiles is two racks. Every one
  // of them is a real object you open and use, not a token to sell.

  missile_rack: {
    label: 'Missile Rack', short: 'MSL',
    w: 3, h: 1, col: '#ffb347', kind: 'missiles',
    /* EIGHT A RACK (update212, jj: the v13 rack has eight cradles — you see
       every missile in it) */
    stackMax: 8, unitValue: 5,
    desc: 'Warheads in a launch rack — up to 8. Your launchers feed '
        + 'straight from it.',
  },
  /* TORPEDOES (update94) — their own rack, their own ammunition: a
     missile launcher cannot fire one and a tube cannot fire a missile. */
  torpedo_rack: {
    label: 'Torpedo Rack', short: 'TRP',
    w: 3, h: 1, col: '#4dd8c0', kind: 'torpedoes',
    stackMax: 4, unitValue: 12,
    desc: 'Heavy torpedoes in a launch rack — up to 4. A torpedo tube '
        + 'feeds straight from it.',
  },
  he2_small: {
    label: 'He2 Cell', short: 'He2',
    w: 1, h: 1, col: '#ff8a95', kind: 'fuel',
    stackMax: 5, unitValue: 5, vessel: true,
    desc: 'A one-cell bottle of He2 — up to 50 L. A container of its own: it is not poured into another. Into the He2 tank at a port or the base, free.',
  },
  he2_med: {
    label: 'He2 Tank', short: 'He2',
    w: 1, h: 2, col: '#ff6b7a', kind: 'fuel',
    stackMax: 15, unitValue: 5, vessel: true,
    desc: 'Standard two-cell canister — up to 150 L of He2. Into the He2 tank at a port or the base, free.',
  },
  he2_large: {
    label: 'He2 Drum', short: 'He2+',
    w: 2, h: 2, col: '#ff5566', kind: 'fuel',
    stackMax: 50, unitValue: 5, vessel: true,
    desc: 'A four-cell drum — up to 500 L of He2, the reason freighters exist. Into the He2 tank at a port or the base, free.',
  },
  /* ── AIR IN BOTTLES (update191, jj: "zdarzenia dają paliwo do inventory,
   * jak było — również teraz zbiorniki O₂") ────────────────
   * Litres of air, for the air TANK by the O₂ module. Like the He2 cells,
   * they are cargo out there: only a port or the base pours them in. */
  air_small: {
    label: 'Air Bottle', short: 'AIR',
    w: 1, h: 1, col: '#8fd4ff', kind: 'air',
    stackMax: 60, unitValue: 0.15, vessel: true,
    desc: 'A one-cell bottle of breathing air — up to 60 L. Into the air tank at a port or the base, free.',
  },
  air_med: {
    label: 'Air Cylinder', short: 'AIR',
    w: 1, h: 2, col: '#6fc4ff', kind: 'air',
    stackMax: 180, unitValue: 0.15, vessel: true,
    desc: 'A two-cell cylinder — up to 180 L of air for the tank by the O₂ module. Into the tank at a port or the base, free.',
  },
  /* the four-cell one (update199, jj: "na powietrze tak samo — mały, 2 i 4") */
  air_large: {
    label: 'Air Drum', short: 'AIR+',
    w: 2, h: 2, col: '#4db8ff', kind: 'air',
    stackMax: 600, unitValue: 0.15, vessel: true,
    desc: 'A four-cell drum of breathing air — up to 600 L, a station\'s worth. Into the air tank at a port or the base, free.',
  },
  /* ── He-3, THE MINERAL (update56) ─────────────────────────
   *
   * NOT fuel, and the distinction matters more than it looks. The ship
   * runs on He2 — `kind: 'fuel'`, counted by `Ship.fuelCount()`, burnt
   * by every jump. He-3 is a strategic MINERAL: it is mined, carried,
   * bought and sold, and in this demo it does nothing else at all.
   *
   * It is deliberately `kind: 'trade'`. Anything else and the fuel
   * counter would pick it up, and the first time a player jumped on a
   * hold full of He-3 we would have two different substances sharing
   * one number — the exact failure this project keeps deleting.
   *
   * `tag: 'he3'` is how the Moon Gate parts list will count it later
   * without knowing anything about cargo internals.
   */
  he3_ore: {
    label: 'He-3 Ore', short: 'He3',
    w: 1, h: 1, value: 30, col: '#cfe4ff', kind: 'trade', tag: 'he3',
    stackMax: 10, unitValue: 30,
    desc: 'Helium-3, scraped out of lunar regolith. The Gate runs on it '
        + 'and nothing else does — not yet. Worth carrying home.',
  },
  /* A BODY IN A BAG (update63). Two cells, because that is what it
     costs to carry a man home instead of ore — the whole point of the
     dilemma at the end of a run. Sealed, so unlike a corpse left on
     the deck it does not rot, does not spread the plague and does not
     bring rats: the player answered that question directly. */
  body_bag: {
    label: 'Body Bag', short: 'BODY',
    w: 2, h: 1, value: 60, col: '#8a94a8', kind: 'trade', tag: 'body',
    desc: 'A sealed bag with a name on the tag. The bounty office pays '
        + 'for it — half of what they pay for the man alive.',
  },
  /* A CAT IS ONE CELL (update65). Same tag as the body bag above, so
     the dock has ONE rule for "a bag with somebody in it" — only the
     shape on the grid differs, which is the only thing that really
     does differ. */
  pet_bag: {
    label: 'Pet Bag', short: 'PET',
    w: 1, h: 1, value: 30, col: '#8a94a8', kind: 'trade', tag: 'body',
    desc: 'A small sealed bag. He was crew too.',
  },
  medkit: {
    label: 'Medical Supplies', short: 'MED',
    /* FOUR CELLS (update208, jj: "apteczkę zwiększ na 4 kratki, powiększ też grafikę") */
    w: 2, h: 2, col: '#1aff8c', kind: 'heal',
    /* FIVE A BOX, 30 CC (update93a, the player: 60 CC for ten was too
       dear). The dose keeps its price; the box got smaller. */
    /* FOUR A CASE (update212, jj: "apteczki 4 max" — the case has four nests) */
    stackMax: 4, unitValue: 6, healPerDose: 25,
    desc: 'Up to 4 doses. USE one to cure the corpse plague — or, with '
        + 'nobody ill, to patch up your worst-hurt crewman. It does '
        + 'nothing for a void-spider bite — that takes a level-5 medbay, '
        + 'a research post, or a vial of antiviral serum.',
  },
  /* THE CURE YOU CAN CARRY (update133, jj: "dodaj, ale przedmiot bardzo
     rzadki"). One vial, one man: the void-spider virus out of him, the
     clock stopped. Found in wrecks and nowhere else, and seldom. */
  antiviral_serum: {
    label: 'Antiviral Serum', short: 'AVX',
    w: 1, h: 1, value: 140, col: '#c9a6ff', kind: 'cure',
    desc: 'One vial of sequenced antiviral. USE it and the crewman furthest '
        + 'gone with the void-spider virus is clean — no egg, no clock. '
        + 'Very rare: wrecks only.',
  },

  // ── legacy parcels (old saves only — no longer generated) ──
  he2_canister: {
    label: 'He2 Canister', short: 'He2',
    w: 1, h: 2, value: 16, col: '#ff6b7a', kind: 'fuel', amount: 3,
    desc: 'Pressurised helium-3. Unpack for +3 He2.',
  },
  he2_drum: {
    label: 'He2 Drum', short: 'He2+',
    w: 2, h: 2, value: 42, col: '#ff5566', kind: 'fuel', amount: 8,
    desc: 'A full drum. Unpack for +8 He2 — if it fits.',
  },
  missile_crate: {
    label: 'Missile Crate', short: 'MSL',
    w: 2, h: 1, value: 20, col: '#ffb347', kind: 'missiles', amount: 4,
    desc: 'Four warheads in foam. Unpack to reload.',
  },
  /* RATIONS BECAME A STACK (update47).
     They used to be a `trade` parcel — something you sold, one cell
     for one lump sum, where the tag 'food' meant nothing except that
     rats could smell it. The crew eat now, so a pack is a box of
     MEALS and a hungry man takes one out of it: kind 'food', five to
     a box, exactly the way He2 is cells and warheads are racks. */
  /* ── FOUR WAYS TO FEED A CREW (update66) ────────────────
   *
   * `hunger` lives HERE, on the item, and `HUNGER.FOOD.ration` is gone.
   * A second table of what a meal is worth would have gone stale the
   * first time either was balanced — and with four rations there is no
   * such thing as "the" ration to look up any more.
   *
   * The real difference between them is not CC per point of hunger
   * (that is roughly a wash) — it is CELLS, and the hold has been the
   * game's real currency since update24. Field Meal feeds best and
   * takes two. Protein Paste is cheap and sends you back to a port
   * sooner. Green Ration costs more and EVERYBODY eats it.
   */
  /* the food (ration_pack, protein_paste, green_ration, field_meal, helium_meal and their bigger fridges) is
     GENERATED below from FOOD_TIERS × FRIDGE_SIZES (update272) */
  /* ── SURVEY PROBE ────────────────────────────────────────
     You do not get a map of a sector for free any more: you see the
     jump you are about to make and a hint of what lies past it. Burn
     one of these and the whole sector opens up. */
  survey_probe: {
    label: 'Survey Probe', short: 'SCAN',
    w: 1, h: 2, col: '#4dffd0', kind: 'scan',
    stackMax: 1, unitValue: 30,
    desc: 'A one-shot mapping drone. Launch it and the whole sector '
        + 'resolves — every node, every type, all the way to the exit.',
  },
  data_core: {
    label: 'Data Core', short: 'DAT',
    w: 1, h: 1, value: 45, col: '#4db8ff', kind: 'trade', science: 1.5,
    desc: 'Someone\'s navigation logs. Research posts pay well.',
  },
  /* THE FIRST OF THE GLASS (update301, Act I chapter 9 PERFECT READINGS — jj 3.12: crystals variant A, „przezroczyste,
     zimny błękit"; the picture is his, tools/crystals_A/src). Plan pkt 11 and 18: the name comes last — till stage E of
     the Chronicle it is only „Unidentified mineral". Research posts pay most for it; nobody can say what it is. */
  lunar_crystal: {
    label: 'Unidentified Mineral', short: 'MIN',
    w: 1, h: 2, value: 120, col: '#bfe6ff', kind: 'trade', science: 1.8,
    desc: 'Clear as glass, and cold longer than anything should stay cold. No lab on the moon can say what it is.',
  },
  drone_core: {
    label: 'Drone Core', short: 'DRN',
    w: 2, h: 2, value: 80, col: '#8a7dff', kind: 'trade',
    desc: 'An intact combat drone brain. Heavy, valuable.',
  },
  module_crate: {
    label: 'Module Crate', short: 'MOD',
    w: 2, h: 3, value: 120, col: '#4dd8ff', kind: 'trade',
    desc: 'A whole ship system, boxed. Awkward and worth it.',
  },
  // ── boxed guns ──
  // A gun takes hold space in proportion to how good it is: the heavy
  // stuff genuinely does not fit next to everything else. `gun_crate`
  // stays as the medium tier so older saves keep loading.
  gun_crate_s: {
    label: 'Light Gun Crate', short: 'GUN',
    w: 2, h: 2, value: 0, col: '#ffd780', kind: 'weapon',
    desc: 'A light gun, boxed. UNBOX & FIT puts it on a free weapon mount.',
  },
  gun_crate: {
    label: 'Gun Crate', short: 'GUN',
    w: 3, h: 2, value: 0, col: '#ffd780', kind: 'weapon',
    desc: 'A salvaged weapon, boxed. UNBOX & FIT puts it on a free weapon mount.',
  },
  gun_crate_l: {
    label: 'Heavy Gun Crate', short: 'GUN+',
    w: 3, h: 3, value: 0, col: '#ffb347', kind: 'weapon',
    desc: 'Serious ordnance in a serious box. UNBOX & FIT puts it on a free weapon mount.',
  },
  plating: {
    label: 'Hull Plating', short: 'PLT',
    w: 3, h: 1, value: 34, col: '#7a90a8', kind: 'trade',
    desc: 'Cut-to-size armour sheet. Yards always want it.',
  },

  // ── hazards / puzzle pieces ──
  unstable_core: {
    label: 'Unstable Core', short: 'RAD',
    w: 2, h: 2, value: 150, col: '#ff3860', kind: 'trade', tag: 'rad',
    desc: 'Worth a fortune. Cooks anything packed against it — '
        + 'unless a cooler crate is touching it.',
  },
  cooler_crate: {
    label: 'Cooler Crate', short: 'CLR',
    w: 1, h: 2, value: 22, col: '#4dd8ff', kind: 'trade', tag: 'cool',
    desc: 'Smothers one unstable core it touches.',
  },
  contraband: {
    label: 'Sealed Contraband', short: 'CTB',
    w: 2, h: 1, value: 90, col: '#ff8adf', kind: 'trade', contraband: true,
    desc: 'Unmarked, unasked-about. Free ports pay double; '
        + 'fleet yards confiscate it.',
  },
  alien_relic: {
    label: 'Alien Relic', short: 'REL',
    cells: ['##', '#.', '#.'], value: 140, col: '#c9a0ff',
    kind: 'trade', science: 1.6,
    desc: 'It does not pack neatly and it never will.',
  },
  spider_egg: {
    label: 'Sealed Egg Case', short: 'EGG',
    w: 1, h: 1, value: 60, col: '#9fff7a', kind: 'trade', tag: 'egg',
    desc: 'Warm. Faintly moving. Science posts pay a lot for it, '
        + 'and ask no questions about the noise.',
  },
  /* A SEALED CRATE (update161): somebody else's freight, taken at DISPATCH.
     It rides to the port the job names and is signed for there — never sold,
     never opened, never shelved at home. `meta.jobId` says whose it is. */
  sealed_crate: {
    label: 'Sealed Crate', short: 'SEAL',
    w: 2, h: 1, value: 0, col: '#7ad0ff', kind: 'job', tag: 'sealed',
    desc: 'Freight under seal, for the port on its tag. Deliver it whole — a '
        + 'broken seal or a crate left behind and the job has failed.',
  },
};

/* ── FOOD BY RARITY, IN FRIDGES (update272, jj 28.11: „jedzenie tak jak rarity — metal czarna pasta, jadeite zielenina,
 *    silver srebrna normalna, złoto mięsna, helium extra 100% HP i sytości; w danej lodówce 1 rodzaj") ──────────────
 *
 * Every meal is a TUBE, every box a FRIDGE in three sizes: 1×1 with two tubes, 2×1 with four, 2×2 with eight. A fridge
 * holds one kind, so it is an ordinary stack — eating, buying, the counter, combining and the rats work as they did. The
 * old keys are the small fridges of their tier (a save keeps its food), the bigger ones are `<key>_m` and `<key>_l`.
 * The hold draws the fridge and as many tubes in its bays as are left (ITEM_BOX, the same as the missiles and medkits).
 */
const FOOD_TIERS = {
  metal:   { key: 'protein_paste', label: 'Protein Paste', short: 'PST', hunger: 25,  unitValue: 5,  meat: true,
             desc: 'Black paste, reclaimed protein. Half a meal for half the money — nobody enjoys it.' },
  jadeite: { key: 'green_ration',  label: 'Green Ration',  short: 'GRN', hunger: 50,  unitValue: 12, meat: false,
             desc: 'Vat-grown greens, no animal in it. Every mouth aboard eats it — except the cat, who has opinions.' },
  silver:  { key: 'ration_pack',   label: 'Ration',        short: 'RTN', hunger: 50,  unitValue: 8,  meat: true,
             desc: 'The standard ration. Your people open one when they get hungry — and so does the cat.' },
  gold:    { key: 'field_meal',    label: 'Field Meal',    short: 'FLD', hunger: 80,  unitValue: 16, meat: true,
             desc: 'Self-heating meat. Fills a man right up.' },
  helium:  { key: 'helium_meal',   label: 'Helium Meal',   short: 'HE',  hunger: 100, unitValue: 45, meat: true, healFull: true,
             desc: 'The extra one: a full stomach AND every hit point back. Rare — eaten last, when nothing else is left, or on your order.' },
};
const FRIDGE_SIZES = {
  s: { suffix: '',   w: 1, h: 1, n: 2, label: 'fridge of 2', box: 'item_fridge_s',
       nests: [[0.051, 0.099, 0.436, 0.811], [0.510, 0.099, 0.436, 0.811]] },
  m: { suffix: '_m', w: 2, h: 1, n: 4, label: 'fridge of 4', box: 'item_fridge_m',
       nests: [[0.025, 0.099, 0.215, 0.811], [0.253, 0.099, 0.241, 0.811], [0.506, 0.099, 0.241, 0.811], [0.759, 0.099, 0.214, 0.811]] },
  l: { suffix: '_l', w: 2, h: 2, n: 8, label: 'fridge of 8', box: 'item_fridge_l',
       nests: [0.054, 0.517].flatMap(y => [[0.025, 0.215], [0.253, 0.241], [0.506, 0.241], [0.759, 0.214]].map(([x, w]) => [x, y, w, 0.408])) },
};
const FOOD_RARITY_COL = { metal: '#9aa3ad', jadeite: '#3fd08a', silver: '#dfe8f2', gold: '#ffc83a', helium: '#b46bff' };
(function registerFood() {
  Object.entries(FOOD_TIERS).forEach(([rar, t]) => {
    Object.entries(FRIDGE_SIZES).forEach(([sz, f]) => {
      CARGO_ITEMS[t.key + f.suffix] = {
        label: t.label, short: t.short, w: f.w, h: f.h, col: FOOD_RARITY_COL[rar], kind: 'food', tag: 'food',
        stackMax: f.n, unitValue: t.unitValue, hunger: t.hunger, meat: t.meat, ...(t.healFull ? { healFull: true } : {}),
        rarity: rar, fridge: sz, foodBase: t.key,
        desc: `${t.desc} A ${f.label} (${f.w}×${f.h}).`,
      };
    });
  });
})();
/** The fridges of one food, smallest first: [key, …]. */
function fridgeKeys(baseKey) {
  return Object.values(FRIDGE_SIZES).map(f => baseKey + f.suffix).filter(k => CARGO_ITEMS[k]);
}

/* ── TABLETS ARE ORDINARY CARGO (update49 for chips, update99) ──
 *
 * Eleven tablets at four levels is forty-four catalogue entries, so
 * they are GENERATED from the one table in chips.js: a tablet's size,
 * family and colour have exactly one source.
 *
 * The point of making them cargo at all is the project's hardest
 * invariant: a tablet is on the shelf, or in the hold, or on a
 * commander's board — never in two of them. The alternative, a separate
 * list of "installed upgrades", is what gave update35 three
 * warehouses for one shelf.
 */
/* TABLETS (update99) replace the chips: the same generated entries,
   from the one table in chips.js. A save that still holds chip items
   loses them on load — CargoGrid.deserialise drops any key the
   catalogue no longer knows, and that is the whole migration (jj: the
   old chips disappear). */
const TABLET_VALUE = [60, 120, 240, 480];

/* Called from BOTH files, so the pair loads in either order. */
function registerTabletItems() {
  if (typeof TABLET_DEFS === 'undefined') return false;
  Object.entries(TABLET_DEFS).forEach(([key, def]) => {
    for (let lvl = 1; lvl <= 4; lvl++) {
      const shape = tabletShape(def.family, lvl);
      const roman = TABLET_LEVEL_LABELS[lvl - 1];
      CARGO_ITEMS[tabletItemKey(key, lvl)] = {
        label: `${def.label} ${roman}`,
        short: 'TAB',
        w: shape.w, h: shape.h,
        col: TABLET_FAMILIES[def.family].col,
        kind: 'tablet',
        value: TABLET_VALUE[lvl - 1],
        chipKey: key, chipLevel: lvl, chipFamily: def.family,
        desc: `${TABLET_FAMILIES[def.family].label} tablet — ${def.title}. ${def.levels[lvl - 1]}. `
            + 'Mounted only at base, among the commander\'s Destiny Tablets.',
      };
    }
  });
  /* RECORDS (update182): a papyrus or a seal, one cell, from the same
     file's one table. A board item like a tablet — `chipFamily` puts it
     on its side of the wall — and `record` says it has no level. */
  if (typeof RECORD_DEFS !== 'undefined') {
    Object.entries(RECORD_DEFS).forEach(([key, def]) => {
      const k = RECORD_KINDS[def.kind];
      CARGO_ITEMS[recordItemKey(key)] = {
        label: `${k.label}: ${def.label}`,
        short: k.label === 'Seal' ? 'SEAL' : 'PAP',
        w: 1, h: 1,
        col: k.col,
        kind: 'record',
        value: RECORD_VALUE,
        chipKey: key, chipLevel: 1, chipFamily: k.family, record: true,
        desc: `${k.word} — ${k.family === 'egypt' ? 'an Egyptian' : 'a Sumerian'} ${k.label.toLowerCase()} for the captain's book. The recipe is written in it: `
            + `open the Book in a fight. Mounted at base on the ${k.family === 'egypt' ? 'Egyptian (evil)' : 'Sumerian (good)'} side of the wall.`,   // its side by name (update291)
      };
    });
  }
  return true;
}
registerTabletItems();

/**
 * Which crate a weapon ships in. Better gun → bigger box, so carrying a
 * spare heavy laser costs you a corner of the hold, not a line in a list.
 */
function cargoCrateForWeapon(defKey) {
  const cost = (typeof WEAPON_DEFS !== 'undefined' && WEAPON_DEFS[defKey]?.cost) || 0;
  /* 65, NOT 75 (update75, player's call). At 75 the split was 2/4/2 and
     the HEAVY Laser (70 CC) came in a medium crate, so the gun's name
     and the box's name disagreed on the same screen. At 65 it is 2/3/3
     and "Heavy" means heavy again.

     Still ONE number, deliberately: the alternative was a size field on
     every gun in WEAPON_DEFS, a second register beside the price, and
     two copies of one number in this project always end the same way. */
  if (cost <= 50) return 'gun_crate_s';
  if (cost <= 65) return 'gun_crate';
  return 'gun_crate_l';
}

/** Base rate a boxed gun is worth, by crate tier. */
const GUN_CRATE_VALUE = { gun_crate_s: 40, gun_crate: 55, gun_crate_l: 75 };

/** Where a port pays over/under the odds. */
const CARGO_PORT_RATE = {
  military: 0.95,
  science:  1.10,
  general:  1.00,
  outpost:  0.85,
};

/* ── Mask helpers ────────────────────────────────────────── */

/** Base (unrotated) mask for a def key: array of arrays of bool. */
function cargoMask(defKey) {
  const def = CARGO_ITEMS[defKey];
  if (!def) return [[true]];
  if (def.cells) return def.cells.map(row => row.split('').map(ch => ch === '#'));
  const w = def.w ?? 1, h = def.h ?? 1;
  return Array.from({ length: h }, () => Array(w).fill(true));
}

/** Rotate a mask 90° clockwise, `times` times. */
function rotateMask(mask, times = 1) {
  let m = mask;
  for (let t = 0; t < ((times % 4) + 4) % 4; t++) {
    const h = m.length, w = m[0].length;
    const out = Array.from({ length: w }, () => Array(h).fill(false));
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++)
        out[x][h - 1 - y] = m[y][x];
    m = out;
  }
  return m;
}

/* ── An item instance ────────────────────────────────────── */

class CargoItem {
  constructor(defKey, meta = null) {
    this.defKey = defKey;
    this.def    = CARGO_ITEMS[defKey] || CARGO_ITEMS.ration_pack;
    this.id     = `it${Utils.uid()}`;
    this.x      = 0;
    this.y      = 0;
    this.rot    = 0;
    this.meta   = meta;      // gun_crate → weapon defKey; egg → hatch timer
    this.damaged = false;    // cooked by a core: half value, cannot unpack
    // Stacks carry a COUNT. A rack of 8 missiles and a rack of 1 are
    // the same three cells — the number is what you actually spend.
    this.qty    = this.def.stackMax ? (this.def.stackMax) : 1;
  }

  get isStack()  { return !!this.def.stackMax; }
  /** A GAS OR FUEL CONTAINER (update195, jj: "nie łączymy pojemników, nie
   *  stakujemy — jeden mały to jeden mały"): it holds what it holds, up to
   *  its size, and is never poured into another or split. */
  get isVessel() { return !!this.def.vessel; }
  /** What is in it, in litres (He2 counted in jumps, shown ×10). */
  get litres()   { return this.def.kind === 'fuel' ? this.qty * (typeof TANKS !== 'undefined' ? TANKS.HE2_L : 10) : this.qty; }
  get litresMax(){ return this.def.kind === 'fuel' ? this.stackMax * (typeof TANKS !== 'undefined' ? TANKS.HE2_L : 10) : this.stackMax; }
  get stackMax() { return this.def.stackMax ?? 1; }
  get room()     { return Math.max(0, this.stackMax - this.qty); }

  get mask()  { return rotateMask(cargoMask(this.defKey), this.rot); }
  get w()     { return this.mask[0].length; }
  get h()     { return this.mask.length; }
  get label() { return this.def.label; }

  /** Sell price, before any port modifier. */
  value(portType = 'general') {
    let v = this.isStack ? (this.def.unitValue ?? 1) * this.qty : (this.def.value ?? 0);
    /* A BODY IS WORTH THE MAN IN IT (update63). The bounty travels on
       the bag, not in a second table beside it: the event that filled
       the bag quoted a figure, and this is that same figure rather
       than a lookup that could be balanced apart from it. */
    if (this.def.tag === 'body' && this.meta && this.meta.bounty > 0) v = this.meta.bounty;
    /* ONE OF YOUR OWN IS NOT MERCHANDISE (update65). A bag carrying a
       crewman home for burial has no price at a port — the reward for
       it is karma at the dock, and putting a number on him here would
       have let the player sell his own dead to a passing trader.
       Returned EARLY, not zeroed: the `Math.max(1, …)` at the bottom of
       this function exists so nothing tradeable is ever free, and it
       would have quietly priced a dead crewman at 1 CC. */
    if (this.meta && this.meta.crewBody) return 0;
    /* ONE OF THEIRS, BAGGED (update93c): a research post pays a flat
       ENEMY_BODY_PRICE for him — "oni to używają do badań" — and nobody
       else buys him at all. Not a pirate's bounty: nobody posted one. */
    if (this.meta && this.meta.enemyBody) return portType === 'science' ? ENEMY_BODY_PRICE : 0;
    if (this.def.kind === 'weapon') {
      const w = (typeof WEAPON_DEFS !== 'undefined' && this.meta) ? WEAPON_DEFS[this.meta] : null;
      v = w?.cost ? Math.round(w.cost * 0.6) : (GUN_CRATE_VALUE[this.defKey] ?? 55);
    }
    /* RUINED CONTRABAND IS WORTH NOTHING (update104). jj had a core cook
       his sealed crate and still sold it for about 50 CC. A broken seal
       on smuggled goods is not "40% off" — nobody buys it at all. */
    if (this.damaged && this.def.contraband) return 0;
    if (this.damaged) v = Math.round(v * 0.4);
    let rate = CARGO_PORT_RATE[portType] ?? 1;
    if (this.def.science && portType === 'science') rate = this.def.science;
    if (this.def.contraband) {
      if (portType === 'military') return 0;         // confiscated, never sold
      if (portType === 'outpost')  rate = 2.0;       // no questions out here
      else rate = 1.3;
    }
    return Math.max(1, Math.round(v * rate));
  }

  /** Why a port will not buy this — or null (update93c). One answer for
   *  the button, the SELL EVERYTHING sum and the sale itself. */
  sellRefusal(portType = 'general') {
    if (this.meta && this.meta.crewBody) return 'one of your own — he goes home to be buried';
    if (this.meta && this.meta.enemyBody && portType !== 'science') return 'only a research post buys these';
    if (this.damaged && this.def.contraband) return 'ruined contraband — the seal is broken, nobody buys it';
    if (this.def.tag === 'sealed') return 'somebody else\'s freight — it is signed for, not sold';   // update161
    return null;
  }

  /** World cells this item covers at its current position. */
  cells() {
    const out = [];
    const m = this.mask;
    for (let y = 0; y < m.length; y++)
      for (let x = 0; x < m[y].length; x++)
        if (m[y][x]) out.push([this.x + x, this.y + y]);
    return out;
  }

  serialise() {
    return { defKey: this.defKey, x: this.x, y: this.y, rot: this.rot,
             meta: this.meta, damaged: this.damaged, qty: this.qty };
  }

  static deserialise(d) {
    const it = new CargoItem(d.defKey, d.meta ?? null);
    it.x = d.x ?? 0; it.y = d.y ?? 0; it.rot = d.rot ?? 0;
    it.damaged = !!d.damaged;
    // A save written before stacks existed has no qty — a full stack is
    // the right reading of "one of these".
    if (d.qty != null) it.qty = Utils.clamp(d.qty, 0, it.stackMax);
    return it;
  }
}

/* ── The grid ────────────────────────────────────────────── */

class CargoGrid {
  constructor(cols = 6, rows = 4) {
    this.cols  = cols;
    this.rows  = rows;
    this.items = [];
  }

  get capacity() { return this.cols * this.rows; }

  /** Cells currently taken, as a cols x rows array of item-or-null. */
  occupancy(ignore = null) {
    const g = Array.from({ length: this.rows }, () => Array(this.cols).fill(null));
    for (const it of this.items) {
      if (it === ignore) continue;
      for (const [cx, cy] of it.cells())
        if (cy >= 0 && cy < this.rows && cx >= 0 && cx < this.cols) g[cy][cx] = it;
    }
    return g;
  }

  usedCells() {
    let n = 0;
    for (const it of this.items) n += it.cells().length;
    return n;
  }

  /** Item under a grid cell, or null. */
  at(cx, cy) {
    for (const it of this.items)
      for (const [x, y] of it.cells())
        if (x === cx && y === cy) return it;
    return null;
  }

  /** Would `item` sit legally with its origin at (gx,gy)? */
  /**
   * Can this item stand here?
   *
   * A grid may carry an optional `rule` (update49, for the CPU board):
   *   rule.cell(x, y)              — is this CELL usable at all?
   *   rule.item(item, x, y, w, h)  — may THIS item stand at this spot?
   * The plain hold and the base shelf have no rule and behave exactly
   * as before. The rule is asked, never cached: the board's blocked
   * column moves with the commander's karma, and a remembered answer
   * would be a second copy of that karma.
   */
  fits(item, gx, gy, ignore = null) {
    const m = item.mask;
    const occ = this.occupancy(ignore ?? item);
    for (let y = 0; y < m.length; y++) {
      for (let x = 0; x < m[y].length; x++) {
        if (!m[y][x]) continue;
        const cx = gx + x, cy = gy + y;
        if (cx < 0 || cy < 0 || cx >= this.cols || cy >= this.rows) return false;
        if (occ[cy][cx]) return false;
        if (this.rule?.cell && !this.rule.cell(cx, cy)) return false;
      }
    }
    if (this.rule?.item &&
        !this.rule.item(item, gx, gy, m[0].length, m.length)) return false;
    return true;
  }

  /** Is this cell off limits entirely? Drawn as a wall, never filled. */
  blockedAt(x, y) { return !!(this.rule?.cell) && !this.rule.cell(x, y); }

  place(item, gx, gy) {
    if (!this.fits(item, gx, gy)) return false;
    item.x = gx; item.y = gy;
    if (!this.items.includes(item)) this.items.push(item);
    return true;
  }

  remove(item) {
    const i = this.items.indexOf(item);
    if (i >= 0) { this.items.splice(i, 1); return true; }
    return false;
  }

  /** First free spot, trying every rotation. Returns true on success.
   *  A grid marked `noRotate` (the CPU board) is tried as-is: the spec
   *  forbids turning a chip once it is on the board, and an autoPlace
   *  that quietly rotated it would be a back door into exactly that. */
  autoPlace(item) {
    const startRot = item.rot;
    const turns = this.noRotate ? 1 : 4;
    for (let r = 0; r < turns; r++) {
      item.rot = (startRot + r) % 4;
      for (let y = 0; y <= this.rows - item.h; y++)
        for (let x = 0; x <= this.cols - item.w; x++)
          if (this.fits(item, x, y)) { this.place(item, x, y); return true; }
    }
    item.rot = startRot;
    return false;
  }

  /** Convenience: build an item by def key and stow it. */
  add(defKey, meta = null, qty = null) {
    const it = new CargoItem(defKey, meta);
    if (qty != null) it.qty = Utils.clamp(qty, 0, it.stackMax);
    return this.autoPlace(it) ? it : null;
  }

  /** Total units of a stackable kind ('missiles', 'fuel', 'heal'). */
  countOf(kind) {
    // Damaged stacks are NOT counted: takeStack() refuses to draw from
    // them, so counting them would make the HUD promise rounds the guns
    // cannot actually fire.
    return this.items.reduce(
      (n, it) => n + (it.def.kind === kind && it.isStack && !it.damaged ? it.qty : 0), 0);
  }

  /**
   * COUNT BY TAG (update56).
   *
   * `countOf` answers by KIND, which is what the fuel and missile
   * readouts need. He-3 is `kind: 'trade'` like a dozen other things —
   * it is a mineral, not a tank — so counting it needs the tag instead.
   * The Moon Gate's parts list reads the shelf the same way, which is
   * why this lives on the grid rather than in either caller.
   *
   * Same rule as `countOf` about damaged stacks: a cracked crate is not
   * inventory you can spend.
   */
  countOfTag(tag) {
    return this.items.reduce(
      (n, it) => n + (it.def.tag === tag && !it.damaged
        ? (it.isStack ? it.qty : 1) : 0), 0);
  }

  /**
   * Put `qty` units of a stackable in: top up part-filled stacks first,
   * then lay down fresh ones while there is room. Returns how many units
   * did NOT fit — the hold is a real constraint, so this can be > 0.
   */
  addStack(defKey, qty) {
    let left = Math.floor(qty);
    if (left <= 0) return 0;
    const def = CARGO_ITEMS[defKey];
    if (!def || !def.stackMax) return left;

    for (const it of this.items) {
      if (left <= 0 || def.vessel) break;        // a container is not topped up from another (update195)
      if (it.defKey !== defKey || it.damaged) continue;
      const put = Math.min(it.room, left);
      it.qty += put; left -= put;
    }
    while (left > 0) {
      const it = new CargoItem(defKey);
      it.qty = Math.min(def.stackMax, left);
      if (!this.autoPlace(it)) break;      // out of space
      left -= it.qty;
    }
    return left;
  }

  /**
   * GAS IN WHOLE CONTAINERS (update195): `n` units of He2 ('fuel') or air
   * ('air') laid down as the containers `vesselsFor` picks — and when the
   * one it picks has no room, the next smaller one, so a tight hold still
   * takes a bottle. Nothing is topped up. Returns how many did NOT fit.
   */
  addGas(kind, n) {
    let left = Math.floor(n);
    const keys = Object.keys(CARGO_ITEMS).filter(k => CARGO_ITEMS[k].vessel && CARGO_ITEMS[k].kind === kind)
      .sort((a, b) => CARGO_ITEMS[a].stackMax - CARGO_ITEMS[b].stackMax);
    for (let guard = 0; left > 0 && keys.length && guard < 60; guard++) {
      const [key, q] = vesselsFor(kind, left)[0];
      if (this.addStack(key, q) === 0) { left -= q; continue; }
      // no room for that one: the smaller ones, biggest first
      let placed = false;
      for (let i = keys.indexOf(key) - 1; i >= 0 && !placed; i--) {
        const k = keys[i], qq = Math.min(left, CARGO_ITEMS[k].stackMax);
        if (this.addStack(k, qq) === 0) { left -= qq; placed = true; }
      }
      if (!placed) break;
    }
    return left;
  }

  /**
   * FOOD IN FRIDGES (update272): `n` meals of one food (any of its fridge keys) — the part-full fridges of that food
   * topped up first, then the smallest fridge that holds what is left, else the biggest; a fridge with no room for
   * it, the next smaller. Returns how many did NOT fit.
   */
  addFood(key, n) {
    let left = Math.floor(n);
    const def = CARGO_ITEMS[key];
    if (!def || left <= 0) return Math.max(0, left);
    const keys = fridgeKeys(def.foodBase ?? key);
    if (!keys.length) return this.addStack(key, left);
    for (const it of this.items) {
      if (left <= 0) break;
      if (!keys.includes(it.defKey) || it.damaged) continue;
      const put = Math.min(it.room, left); it.qty += put; left -= put;
    }
    for (let guard = 0; left > 0 && guard < 80; guard++) {
      let i = keys.findIndex(k => CARGO_ITEMS[k].stackMax >= left);
      if (i < 0) i = keys.length - 1;
      let placed = false;
      for (; i >= 0 && !placed; i--) {
        const it = new CargoItem(keys[i]);
        it.qty = Math.min(it.stackMax, left);
        if (this.autoPlace(it)) { left -= it.qty; placed = true; }
      }
      if (!placed) break;
    }
    return left;
  }

  /**
   * Can `src` be poured into `dst`? Same kind of container, both stacks,
   * and the target not already full.
   */
  static canMerge(src, dst) {
    return !!src && !!dst && src !== dst
        && src.isStack && dst.isStack
        && !src.isVessel && !dst.isVessel          // containers are not poured together (update195)
        /* update308 (jj 7.12: „nie mogę dodać jedzenia z małej lodówki z jednym jedzeniem do większej — jedzenie to samo, tylko
           lodówka się różni wielkością; ma działać tak, że można łączyć"): the same FOOD in fridges of any size pours together */
        && (src.defKey === dst.defKey || (!!src.def.foodBase && src.def.foodBase === dst.def.foodBase))
        && !src.damaged && !dst.damaged
        && dst.room > 0 && src.qty > 0;
  }

  /**
   * POURING GAS (update201, jj: "jak mamy różne zbiorniki na powietrze lub
   * wodór w magazynie, to możemy je przelewać do siebie, jak jest miejsce;
   * jak zostaje 0, pusty pojemnik znika"): a container dropped ON another
   * of the same gas — any size into any size — pours what fits. Tidy and
   * the quick move never do it; only the player's hand.
   */
  static canPour(src, dst) {
    return !!src && !!dst && src !== dst
        && src.isVessel && dst.isVessel
        && src.def.kind === dst.def.kind
        && !src.damaged && !dst.damaged
        && dst.room > 0 && src.qty > 0;
  }
  static pour(src, dst) {
    if (!CargoGrid.canPour(src, dst)) return 0;
    const moved = Math.min(dst.room, src.qty);
    dst.qty += moved;
    src.qty -= moved;
    return moved;
  }

  /**
   * Pour `src` into `dst` up to the target's capacity.
   * Returns how many units moved; the caller decides what to do with a
   * source that is now empty.
   */
  static merge(src, dst) {
    if (!CargoGrid.canMerge(src, dst)) return 0;
    const moved = Math.min(dst.room, src.qty);
    dst.qty += moved;
    src.qty -= moved;
    return moved;
  }

  /** Tidy the whole grid: pour part-full stacks together where possible. */
  consolidate() {
    let moved = 0;
    // Both loops walk COPIES, so an item emptied and removed part-way
    // through is still in the list we are iterating. Without the
    // includes() guards the leftovers got poured into containers that
    // were no longer in the hold — three medkits holding 9 doses
    // consolidated into nothing at all.
    for (const dst of [...this.items]) {
      if (!dst.isStack || !this.items.includes(dst)) continue;
      for (const src of [...this.items]) {
        if (dst.room <= 0) break;
        if (!this.items.includes(src)) continue;
        if (!CargoGrid.canMerge(src, dst)) continue;
        moved += CargoGrid.merge(src, dst);
        if (src.qty <= 0) this.remove(src);
      }
    }
    return moved;
  }

  /**
   * Take `qty` units of a kind out, smallest stacks first so the hold
   * defragments itself as you spend. Returns how many were actually taken.
   */
  takeStack(kind, qty) {
    let want = Math.floor(qty), got = 0;
    const stacks = this.items
      .filter(it => it.def.kind === kind && it.isStack && !it.damaged)
      .sort((a, b) => a.qty - b.qty);
    for (const it of stacks) {
      if (want <= 0) break;
      const take = Math.min(it.qty, want);
      it.qty -= take; want -= take; got += take;
      if (it.qty <= 0) this.remove(it);
    }
    return got;
  }

  /** Items orthogonally touching `item`. */
  neighbours(item) {
    const occ  = this.occupancy();
    const seen = new Set();
    const out  = [];
    for (const [cx, cy] of item.cells()) {
      for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
        const nx = cx + dx, ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= this.cols || ny >= this.rows) continue;
        const other = occ[ny][nx];
        if (!other || other === item || seen.has(other.id)) continue;
        seen.add(other.id);
        out.push(other);
      }
    }
    return out;
  }

  /**
   * One jump's worth of hazard. An uncooled unstable core damages
   * every item touching it (a damaged item is worth 40% and can no
   * longer be unpacked). Returns human-readable lines for the log.
   */
  hazardTick() {
    const msgs = [];
    for (const core of this.items) {
      if (core.def.tag !== 'rad') continue;
      const near = this.neighbours(core);
      if (near.some(n => n.def.tag === 'cool')) continue;   // smothered
      for (const victim of near) {
        if (victim.def.tag === 'cool' || victim.damaged) continue;
        victim.damaged = true;
        msgs.push(`${victim.label} was cooked by the ${core.label}`);
      }
    }
    return msgs;
  }

  /** True if an uncooled core is sitting in the hold right now. */
  hasLiveHazard() {
    return this.items.some(it =>
      it.def.tag === 'rad' && !this.neighbours(it).some(n => n.def.tag === 'cool'));
  }

  clear() { this.items = []; }

  serialise() {
    return { cols: this.cols, rows: this.rows,
             items: this.items.map(i => i.serialise()) };
  }

  static deserialise(d) {
    const g = new CargoGrid(d?.cols ?? 6, d?.rows ?? 4);
    const moved = [];
    (d?.items ?? []).forEach(raw => {
      const it = CargoItem.deserialise(raw);
      if (!CARGO_ITEMS[it.defKey]) return;
      /* A THING THAT GREW (update208: the medkit 1×1 → 2×2): an old save keeps
         it where it was if it still fits there; if not, it goes to the first
         free place after the rest — and if there is none, where it was, as before */
      if (g.fits(it, it.x, it.y)) g.items.push(it); else moved.push(it);
      /* A BOX THAT SHRANK (update212: a rack is 8, a medkit 4): what an old
         save held past the new size is not lost — it goes into a box of its
         own, placed with the rest that moved */
      let over = (raw?.qty ?? 0) - it.stackMax;
      while (it.isStack && over > 0) {
        const extra = new CargoItem(it.defKey, it.meta);
        extra.qty = Math.min(over, extra.stackMax); extra.damaged = it.damaged; extra._spill = true;
        over -= extra.qty; moved.push(extra);
      }
    });
    // a spilt-over box with no room anywhere is not laid over another one
    moved.forEach(it => { const sp = it._spill; delete it._spill; if (!g.autoPlace(it) && !sp) g.items.push(it); });
    return g;
  }
}

/* ── EACH CONTAINER ITS PICTURE (update199) ──────────────────
 * `art/item_<cargo key>.png` when the painters sent one; the gas
 * containers by their size (jj: small, two cells, four cells — He2 and
 * air alike); the old unpack-to-fuel canister and drum borrow the
 * containers of their size; any He2 without its own falls back to jj's
 * canister. null: the pictogram in code. */
const ITEM_ART = {
  he2_small: 'item_he2_small', he2_med: 'item_he2', he2_large: 'item_he2_large',
  he2_canister: 'item_he2', he2_drum: 'item_he2_large',
  air_small: 'item_air_small', air_med: 'item_air_med', air_large: 'item_air_large',
};
function itemArtName(defKey) {
  const has = (n) => typeof Assets !== 'undefined' && Assets.source?.(n) === 'file';
  const own = ITEM_ART[defKey] ?? 'item_' + defKey;
  if (has(own)) return own;
  /* one picture a tablet, all four of its sizes; one a papyrus, one a seal (update202) */
  const tab = /^tablet_(.+)_\d$/.exec(defKey);
  if (tab && has('item_tablet_' + tab[1])) return 'item_tablet_' + tab[1];
  if (CARGO_ITEMS[defKey]?.kind === 'record') {
    const r = /^seal/i.test(CARGO_ITEMS[defKey].label ?? '') ? 'item_record_seal' : 'item_record_papyrus';
    if (has(r)) return r;
  }
  if (CARGO_ITEMS[defKey]?.kind === 'fuel' && has('item_he2')) return 'item_he2';
  return null;
}
if (typeof window !== 'undefined') { window.ITEM_ART = ITEM_ART; window.itemArtName = itemArtName; }

/* ── A CASE YOU SEE INTO (update212, jj: "rakiety max 8, torpedy max 4,
 * apteczki 4 — tyle sztuk w skrzynce ile jest") ─────────────────────────
 * The open case, then one piece in each of the first `qty` nests. Nests are
 * fractions of the case picture (x, y, w, h), left to right, top to bottom —
 * measured on the v13 art and made even. */
const ITEM_BOX = {
  missile_rack: { box: 'item_missile_case', one: 'item_missile_one',
    nests: [0.057, 0.170, 0.282, 0.393, 0.504, 0.615, 0.727, 0.839].map(x => [x, 0.185, 0.105, 0.637]) },
  torpedo_rack: { box: 'item_torpedo_case', one: 'item_torpedo_one',
    nests: [[0.067, 0.120, 0.39, 0.354], [0.542, 0.120, 0.39, 0.354],
            [0.067, 0.524, 0.39, 0.354], [0.542, 0.524, 0.39, 0.354]] },
  medkit:       { box: 'item_medkit_case', one: 'item_medkit_one',
    nests: [[0.114, 0.298, 0.376, 0.218], [0.512, 0.298, 0.376, 0.218],
            [0.114, 0.546, 0.376, 0.218], [0.512, 0.546, 0.376, 0.218]] },
};
/* the food: a fridge of its size, a tube of its rarity (update272) */
Object.values(FOOD_TIERS).forEach(t => Object.values(FRIDGE_SIZES).forEach(f => {
  const rar = Object.keys(FOOD_TIERS).find(r => FOOD_TIERS[r] === t);
  ITEM_BOX[t.key + f.suffix] = { box: f.box, one: `item_tube_${rar}`, nests: f.nests };
}));
/** The case and its pieces for a stack, or null (no art: the old picture). */
function itemBox(defKey) {
  const b = ITEM_BOX[defKey];
  if (!b || typeof Assets === 'undefined' || !Assets.source) return null;
  return (Assets.source(b.box) === 'file' && Assets.source(b.one) === 'file') ? b : null;
}
if (typeof window !== 'undefined') { window.ITEM_BOX = ITEM_BOX; window.itemBox = itemBox; window.FOOD_TIERS = FOOD_TIERS; window.FRIDGE_SIZES = FRIDGE_SIZES; window.fridgeKeys = fridgeKeys; }

/* ── CONTAINERS FOR AN AMOUNT (update195) ────────────────────
 * `n` units of He2 or air as whole containers: the smallest one that
 * holds what is left, else the biggest, again and again. Returns
 * [[defKey, qty], …] — one entry, one container. */
function vesselsFor(kind, n) {
  const keys = Object.keys(CARGO_ITEMS).filter(k => CARGO_ITEMS[k].vessel && CARGO_ITEMS[k].kind === kind)
    .sort((a, b) => CARGO_ITEMS[a].stackMax - CARGO_ITEMS[b].stackMax);
  const out = [];
  let left = Math.floor(n);
  while (left > 0 && keys.length && out.length < 50) {
    const key = keys.find(k => CARGO_ITEMS[k].stackMax >= left) ?? keys[keys.length - 1];
    const q = Math.min(left, CARGO_ITEMS[key].stackMax);
    out.push([key, q]); left -= q;
  }
  return out;
}
if (typeof window !== 'undefined') window.vesselsFor = vesselsFor;

/* ── Wreck generation ────────────────────────────────────── */

/** Weighted table: what actually drifts around in a given sector. */
function cargoRollTable(sector = 1) {
  const t = [
    ['he2_small',     20],
    ['he2_med',        9],
    ['air_small',     10],   // update191: air for the tank, poured in at a port
    ['air_med',        5],
    ['missile_rack',  16],
    ['torpedo_rack',  sector >= 2 ? 4 : 0],   // update94: from sector 2
    ['medkit',         6],   // update97: was 13 — too often (jj)
    ['ration_pack',   12],
    ['helium_meal',    1],   // update272: the extra meal, rare
    ['survey_probe',   5],
    ['plating',        9],
    ['data_core',      7],
    ['cooler_crate',   6],
    ['he2_large',      2],
    ['contraband',     3 + sector],
    ['drone_core',     2 + sector],
    ['module_crate',   2 + sector],
    ['unstable_core',  1 + sector],
    ['alien_relic',    1 + Math.floor(sector / 2)],
    /* He-3 is the reason anybody flies out here (update56). Uncommon,
       and commoner deeper in — but never so common that a wreck becomes
       a Gate delivery. It has no use in the demo; it is worth carrying
       because it SELLS, and because the Gate window says what it is
       for. */
    ['he3_ore',        2 + Math.floor(sector / 2)],
    /* The serum (update133): very rare — about one roll in a hundred
       and twenty, at any depth. */
    ['antiviral_serum', 1],
    /* A CREWMAN'S WEAPON LEFT BEHIND (update174) — the crates are
       written into CARGO_ITEMS by crewarms.js. Seldom; the rifle deeper. */
    ['arm_laser_knife',   2],
    ['arm_plasma_pistol', 1 + Math.floor(sector / 3)],
    ['arm_laser_rifle',   sector >= 3 ? 1 : 0],
  ];
  return t;
}

function rollCargoKey(sector = 1) {
  const table = cargoRollTable(sector);
  const total = table.reduce((s, [, w]) => s + w, 0);
  let r = Math.random() * total;
  for (const [key, w] of table) { r -= w; if (r <= 0) return key; }
  return 'ration_pack';
}

/**
 * Build the hold of a derelict. Bigger, richer grids deeper in.
 * Always returns a grid with at least one item worth taking.
 */
function makeWreckGrid(sector = 1, opts = {}) {
  // Deliberately lean. A wreck should be a decision about WHAT to take,
  // not a free restock — an overflowing hold made the fights pointless.
  const cols = opts.cols ?? Utils.clamp(3 + Math.floor(sector / 2), 3, 5);
  const rows = opts.rows ?? Utils.clamp(3 + Math.floor(sector / 3), 3, 4);
  const g = new CargoGrid(cols, rows);
  /* LEAN (update89): a wreck the rats have had. One crate fewer, the
     stacks half-eaten, and half the chance of a chip. */
  const lean = !!opts.lean;
  const rolled = opts.tries ?? Utils.randInt(2, 4 + Math.floor(sector / 2));
  const tries = lean ? Math.max(1, rolled - 1) : rolled;
  for (let i = 0; i < tries; i++) {
    const key = rollCargoKey(sector);
    const def = CARGO_ITEMS[key];
    // Stacks come PART FULL out of a wreck. Somebody already used some.
    const qty = def?.stackMax
      ? Utils.randInt(1, Math.max(2, Math.ceil(def.stackMax * (lean ? 0.4 : 0.7))))
      : null;
    g.add(key, null, qty);
  }
  /* A TABLET IN A WRECK — SOMETIMES (update99, jj 06.10). The level is
     the SECTOR's band (1 → I, 2 → I-II, 3 → III), read off the real
     sector: a salvage crate passes a richer `sector` for its cargo,
     and `opts.tabletSector` says which one the tablet goes by. Salvage
     crates ask for none (`noTablet`) — the wreckage rolls once per hull,
     not once per crate (game.js `_spawnSalvage`). */
  if (typeof Chips !== 'undefined' && !opts.noTablet && (typeof Story === 'undefined' || Story.on('tablets'))   // their chapter (update314)
      && Math.random() < Chips.DROP.wreck * (lean ? 0.5 : 1)) {
    g.add(Chips.rollDrop(opts.tabletSector ?? sector));
  }
  /* …AND A RECORD, RARELY (update184): a papyrus or a seal somebody
     never got to use. Same rule as the tablet: the wreck rolls, a
     salvage crate does not (the hull rolls once, game.js). */
  if (typeof Chips !== 'undefined' && Chips.rollRecord && !opts.noTablet && (typeof Story === 'undefined' || Story.on('records'))
      && Math.random() < Chips.RECORD_DROP.wreck * (lean ? 0.5 : 1)) {
    g.add(Chips.rollRecord());
  }
  if (!g.items.length) g.add('ration_pack');
  return g;
}

/* Classic <script> tags: top-level const does NOT land on window.
   basescreen.js taught us that the hard way. */
if (typeof window !== 'undefined') {
  window.CARGO_ITEMS = CARGO_ITEMS;
  window.ENEMY_BODY_PRICE = ENEMY_BODY_PRICE;
  window.registerTabletItems = registerTabletItems;
  window.CargoItem   = CargoItem;
  window.CargoGrid   = CargoGrid;
  window.cargoMask   = cargoMask;
  window.rotateMask  = rotateMask;
  window.makeWreckGrid = makeWreckGrid;
  window.rollCargoKey  = rollCargoKey;
  window.cargoCrateForWeapon = cargoCrateForWeapon;
}
