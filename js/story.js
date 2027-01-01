/* ══════════════════════════════════════════════════════════════════════════════════════════════════
 * STORY — THE CHAPTERS OF ACT I (update297), AND OF ACT II (update311)
 *
 * jj 4.12.2026: „nie mieszałbym za bardzo mechaniki w grze, i tak dużo jest dla gracza do poznania …
 * trzeba się skupić na dobrym story progress, aby powoli w misjach poznawać mechaniki i story" — and
 * „zróbmy tak, będziemy powoli dopracowywać". Plan: project doc `claude/sciezka-fabularna-akt1-2026-12-04.md`.
 *
 * A CHAPTER is a contract on the DISPATCH board with a name, a person at the base who hands it to you
 * (Marcus, Mei, Harold — their keepers in the town, TownView.KEEPERS), one new thing to learn (`teaches`)
 * and what stays out of it until later (`off`). It flies as one of the MISSIONS (`mission`); the run
 * carries its id (`Save.getRun().story`). A won contract closes it; the next one comes up.
 *
 * DOSING (`on(mech)`): what a new player has not been shown yet does not happen to him. Three rules:
 *   1. inside a chapter, what it keeps out (`off`) is out, and what it teaches is in;
 *   2. a mechanic is held back only in a NEW GAME (Base `story.fresh`, set by game.js `_newGame`) — a save
 *      from before the chapters sees everything it always saw;
 *   3. only a mechanic whose chapter has been WRITTEN is held back — until it exists, nothing is taken away;
 *   4. but what lives on the captain's board (`CAPTAIN_MECHS`) waits in a new game until the act pays the captain out
 *      (update310, `captainHeld`).
 * ══════════════════════════════════════════════════════════════════════════════════════════════════ */
const Story = (() => {

  /** The things a chapter can teach or keep out. Only those with a chapter of their own are ever held back. */
  const MECH = {
    pests: 'dust hoppers and spiders in the ducts',
    hazards: 'fire and hull breaches on your own ship',          // update298 — chapter 3
    jobs: 'the jobs office in DISPATCH: crates, passengers, convicts',   // update299 — chapter 4
    boarding: 'going across to their hull, and their storm of ours',     // update300 — chapter 5
    long: 'contracts of two sectors and more',                           // update301 — chapter 6
    records: 'papyri and seals on the captain\'s board',               // update301 — chapter 7; update310: with the captain; update314: Act III ch. 6
    tablets: 'the Destiny Tablets on the captain\'s board',             // update314 — Act III ch. 4
    carrier: 'a carrier of your own: her hangar, her fighter, her robot', // update301 — chapter 8
  };

  /** Who hands a chapter over: the base building he or she keeps (TownView.KEEPERS). */
  const GIVERS = {
    marcus: { name: 'Marcus', tab: 'HANGAR', role: 'senior engineer · the dock' },
    mei:    { name: 'Mei',    tab: 'MESS',   role: 'Moon Dust Café' },
    harold: { name: 'Harold', tab: 'GATE',   role: 'checkpoint · Central Dome' },
    /* the WANTED board's marshal (update301, chapter 6): his name is the keeper's own, rolled like any keeper's */
    marshal: { name: null,    tab: 'WANTED', role: 'marshal · the yard' },
  };
  /* ══ EVERY HOUSE ITS OWN THREE (update385, jj 23.12: „tak trzeba zrobić, żeby się to nie wiązało”) ══ The engineer in the
     dock, the café and the checkpoint are other people in every house: a name, a face, a surname under a motto. The texts are
     written once, with Marcus, Mei and Harold in them (Terra keeps the men, Aquarius keeps Mei); `say` puts the player's own
     names in, and it stands where words reach the screen (Renderer.init, the event's typed text, a motto's line) — so no
     line anywhere can let a stranger's name through. The man at each post is a man and the café is hers in every house. */
  const CAST = { on: true,
    terra:    { Marcus: ['Marcus', 'Hale', 2579],  Mei: ['Runa', '', 1247],  Harold: ['Harold', '', 1066] },
    aquarius: { Marcus: ['Corin', 'Lund', 981],    Mei: ['Mei', '', 3159],   Harold: ['Osric', '', 870] },
    pegasus:  { Marcus: ['Anders', 'Holm', 1092],  Mei: ['Livia', '', 248],  Harold: ['Edwin', '', 1055] },
    phoenix:  { Marcus: ['Viktor', 'Draga', 1129], Mei: ['Rosa', '', 1321],  Harold: ['Boris', '', 1499] } };
  const _castNow = () => { try { return CAST.on && typeof Base !== 'undefined' ? CAST[Base.corp?.()] ?? null : null; } catch (e) { return null; } };
  /** Who stands at this post in the player's house: { name, faceSeed }, or null (no house yet: as written). */
  function castOf(name) { const c = _castNow()?.[name]; return c ? { name: c[0], faceSeed: c[2] } : null; }
  function say(text) {
    if (typeof text !== 'string' || text.length < 3) return text;
    const c = _castNow();
    if (!c) return text;
    return text.replace(/\b(marcus hale|marcus|mei|harold)\b/gi, (m) => {
      const up = m === m.toUpperCase(), k = m.toLowerCase(), full = k === 'marcus hale';
      if (!up && m[0] !== m[0].toUpperCase()) return m;                    // a key, not a name
      const q = c[full || k === 'marcus' ? 'Marcus' : k === 'mei' ? 'Mei' : 'Harold'], out = full ? `${q[0]} ${q[1]}` : q[0];
      return up ? out.toUpperCase() : out;
    });
  }
  /** Who hands it over, by name: a fixed one, or the keeper's of that building. */
  function giverName(key) {
    const g = GIVERS[key];
    if (!g) return '';
    if (g.name) return say(g.name);
    try { return (typeof TownView !== 'undefined' && TownView.keeper(g.tab)?.name) || 'the marshal'; } catch (e) { return 'the marshal'; }
  }

  /* ACT I. Two written so far; the rest of the table in the plan doc comes one or two at a time. The words
     are true to the game: every hint names a control that exists (game.js `_handlePowerBarClick`, the gun
     cards and Digit1–4, Space pauses, the cat's stare of update295, the hoppers' cheeks of update293). */
  const CHAPTERS = [
    { id: 'ch1', n: 1, title: 'FIRST RUN', giver: 'marcus', mission: 'courier',
      teaches: [], off: ['pests', 'hazards'],
      line: 'One sector, one delivery, nobody at the end. Learn her.',
      brief: 'One sector, one delivery and nobody waiting for you at the end of it. Learn her before somebody '
           + 'teaches you the hard way. Keep a hand at the helm, fire when the gun is charged, and bring her back with '
           + 'the hull you took out.',
      hints: [
        'POWER — every module runs on the reactor: click the pips on its bar (bottom left). A dark pip puts power in, a lit one takes it out.',
        'THE COCKPIT — with a pilot in the cockpit and power in the engines, their shots miss more often (EVD on the engine screen).',   // update333: not HELM
        'GUNS — a gun charges by itself. Click its card (or 1–4), then the module on their hull you want hit. AUTO fires for you.',
        'SPACE pauses the fight. Give your orders, then let it run.',
      ],
      done: 'Not a scratch on the paint? Then you were lucky, or good. Mei has something for you next.' },
    { id: 'ch2', n: 2, title: 'A CAT FOR THE DUCTS', giver: 'mei', mission: 'courier',
      teaches: ['pests'], off: ['hazards'], kitten: true, stowaways: 2, short: 4,      // update394: five jumps, as chapter 1
      line: 'Seed crates came in with passengers. Take a kitten.',
      brief: 'The last seed crates from Aquarius came with passengers — dust hoppers. They were bred to carry '
           + 'air in their cheeks; now they carry themselves into every hold on the moon. Nox had kittens. '
           + 'Take one with you. Feed her, and she will keep your ducts clean.',
      hints: [
        'HOPPERS — they live in the ducts, eat the food in your hold, grow, and chew the wiring. A full hold with rations draws them in.',
        'THE CAT — a hungry cat goes up into the duct after them. A fed one stays below and stares at the grille: something is up there.',
        'FOOD — crew and cat eat from the hold: rations, green rations, field meals. Keep some aboard.',
      ],
      done: 'She came back fat and proud. Keep her — Nox has more where she came from.' },
    /* update298 — FIRE AND AIR: the first hit on the hull sets a fire, a later one opens a hole (`promise`,
       ship.js takeHit); the hints are the game's own rules (fire.js parts and venting, breach.js patching,
       oxygen.js and tanks.js, the repair of a module by a man in it). */
    { id: 'ch3', n: 3, title: 'FIRE AND AIR', giver: 'marcus', mission: 'courier',
      teaches: ['hazards'], off: [], promise: true,
      line: 'Something will burn, something will leak. Keep her breathing.',
      brief: 'Out there every hit asks you something: what burns, what leaks, what you let go. This run '
           + 'something will catch fire and something will open to space — not maybe, it will. Put the '
           + 'fire out, patch the hole, keep the air coming. Pegasus makes the air; you only have to keep it in.',
      hints: [
        'FIRE — it takes a module a quarter at a time and moves on only when all four burn. Your people put it out by standing in it: send them in early.',
        'VENT — click an airlock door on the outer wall: a module with no air does not burn. Get your people out first, and close it after.',
        'BREACH — a heavy hit can hole the hull and the air runs out of the module. A man in the module patches it.',
        'AIR — the O₂ module makes air out of the air tank. If it goes dark, every module starts to run thin. Repair it first.',
        'REPAIRS — a hit module loses its bars; a man inside repairs them one by one. Broken is not gone.',
      ],
      done: 'Scorched, holed and still breathing. That is the job.' },
    /* SHIELDS (update315, jj 7.12 02:32: „brakuje nauki osłon, cloaka, 2 rodzajów modułów broni"; 08:21: this package).
       Marcus fits a shield bay into a free compartment of the hull picked (`moduleGift`, basescreen `_storyModule`,
       Base.fitModule) — the starter scout has exactly one; none free anywhere, the yard's rebuilt hauler in a free berth; the contract flies a hull with shields (`needsModule`) and
       closes when the bubble stopped a shot (`needsShieldBlock`, ship.js receiveHit counts `shieldBlocks`). The hints:
       systems.js shields (2 power a layer, recharge), Ship.piercesShields (missile, cannon, beam), the crew's shieldBonus. */
    { id: 'a1sh', n: 4, title: 'SHIELDS', giver: 'marcus', mission: 'courier',
      teaches: [], off: [], moduleGift: { type: 'shields', hull: 'hauler' }, needsModule: 'shields', needsShieldBlock: true,
      line: 'A shield bay in her free compartment. Let it take a hit for you.',
      brief: 'After the last run I could not sleep for the sound of that hull. So I fitted her a shield bay — Pegasus make the '
           + 'generators, and they make them well. It throws a bubble round her: every layer stops one shot, then grows back. '
           + 'Give it power, or it is a box of wires. And remember what it cannot stop.',
      hints: [
        'SHIELDS — each layer stops one shot, then grows back in a few seconds. A layer takes 2 power: click the pips on its bar.',
        'WHAT GETS THROUGH — missiles, cannon shells and beams go straight through the bubble. Lasers and ion bolts do not.',
        'A HAND AT THE CONSOLE — a hand at the shield console brings the layers back sooner.',
        'SHD — the layers up now, beside EVD on her panel.',
      ],
      done: 'It took the hit so the hull did not have to. That is all a shield is for.' },
    /* update299 — THE PORT: Harold's sealed crate rides along (`job`, Base.launch) and goes to a trade port of the
       sector — the map always has one (update213); the chapter closes only when it was signed for (`needsJob`).
       Till then a new game's jobs office in DISPATCH is shut ('jobs'). */
    { id: 'ch4', n: 5, title: 'THE PORT', giver: 'harold', mission: 'courier',
      teaches: ['jobs'], off: [], needsJob: true,
      job: { client: 'Harold, Central Dome', crates: 1, port: 'general', pay: 60 },
      line: 'A sealed crate for the trade port. Nobody asks what is in it.',
      brief: 'A sealed crate for the trade port, and nobody asks what is in it — that is the job. Dock, hand it '
           + 'over, and while you are there walk the promenade: the bar signs on hands, the quartermaster sells '
           + 'He2, the broker buys what you bring back. A port is where a contract pays for itself.',
      hints: [
        'PORTS — jump to a port on the map and you dock. Customs look at your hold first; then the promenade is yours.',
        'THE JOB — the sealed crate rides in your hold. Dock at a trade port and it is handed over by itself, paid on the spot. Not delivered by the end of the contract, the job fails.',
        'THE CRATER — the bar signs on hands: pick one and SIGN ON. Each corporation\'s people are better at something.',
        'THE STALLS — QUARTERMASTER: He2, ammo, food. BROKER: buys cargo and ore. GUNSMITH and DRYDOCK: guns, hull and modules. CLINIC: wounds and pests.',
      ],
      done: 'Signed for, and the count is right. The jobs office in DISPATCH is open to you now — pick your own.' },
    /* update301 — the rest of Act I, four at once (jj 5.12 20:37: „zrób większy update, wszystko co masz").
       BORDER PATROL: the first contract of two sectors and a warlord at the end of it (MISSIONS.patrol, Rakh's
       carrier). Till then a new game flies one-sector contracts only ('long', base.js missionRefusal). The hints:
       the exit beacon, fuel for two, the posters and the bounty, their fighters (fighters.js: a gun and a click on
       one of her little modules). */
    { id: 'ch6', n: 6, title: 'BORDER PATROL', giver: 'marshal', mission: 'patrol',
      teaches: ['long'], off: [],
      line: 'Two sectors, and a warlord\'s carrier at the end of them.',
      brief: 'Two sectors out, and at the end of the second a warlord called Rakh sits on a carrier and calls the lane '
           + 'his. The yard wants the lane back. Some of the ships on the way have their faces on my board — bring '
           + 'them in and the yard pays. Alive pays double, a body pays half.',
      hints: [
        'SECTORS — a sector ends at its exit beacon on the right of the map. Jump to it and the next one opens.',
        'FUEL — two sectors burn twice the He2. Count it before you leave, and buy more at a port on the way.',
        'WANTED — a ship marked on the map has a face on the WANTED board. Beat her: the bounty is paid at home, more for her captain alive in a cell.',
        'THEIR FIGHTERS — a carrier launches one at you. Pick a gun, click one of her little modules; she can dodge.',
      ],
      done: 'Rakh\'s carrier is scrap and the lane is the yard\'s. The long contracts are open to you now.' },
    /* FIGHTERS: Terra sends a carrier — a Geb into a free berth, free, when there is none of hers in the hangar
       (basescreen `_storyCarrier`), and the chapter flies a carrier or not at all (`needsCarrier`, Base.launch).
       (Since update412 every yard sells her carrier from the first day; Terra's gift stands for whoever has none.) The hints: fighters.js. */
    { id: 'ch8', n: 7, title: 'FIGHTERS', giver: 'marcus', mission: 'courier',
      teaches: ['carrier'], off: [], needsCarrier: true, carrierGift: 'enemy_geb',
      line: 'Terra sends you a carrier. Fly her and bring her fighter home.',
      brief: 'Terra has a carrier for you — a Geb, out of their yard, with a fighter in her bay and a robot to launch '
           + 'it. They want her flown by somebody who comes back. A fighter is a little ship with a man in it: keep '
           + 'her powered, keep him at the console, and she does the rest.',
      hints: [
        'THE HANGAR — a carrier\'s hangar is a module: power it and put somebody at its launch console. In a fight her fighter goes down on the lift and flies at them.',
        'THE PILOT — the one at the console flies her. Shot down, he ejects and is picked up after the fight, hurt.',
        'THE DROID — her repair droid runs to a broken module of hers and mends it, in the air too.',
        'THE ROBOT — Terra\'s operator unit came with her. A robot needs no air: he can sit at the console through anything.',
      ],
      done: 'She came back, and so did her pilot. Terra says keep her. I say keep her fuelled.' },
    /* TWO KINDS OF GUN (update315): the second kind — an artillery bay with a missile launcher, fitted into a hull that has
       a free compartment and a free roof socket (after FIGHTERS, Terra's Geb has two compartments free — the starter scout
       spent its one on SHIELDS), or into Marcus's rebuilt hauler in a free berth when none has
       (`moduleGift` gun/ammo/hull); a rack of missiles packed for her. The contract flies a hull with an artillery bay
       (`needsModule`) and closes when the launcher fired (`needsLauncher`, combat.js counts `launcherShots`). The hints:
       systems.js artillery (the launcher bay), weaponAmmo and the racks, Ship.piercesShields, update308's loaded tubes. */
    { id: 'a1ar', n: 8, title: 'TWO KINDS OF GUN', giver: 'marcus', mission: 'courier',
      teaches: [], off: [], moduleGift: { type: 'artillery', gun: 'missile_basic', ammo: 'missile_rack', hull: 'hauler' },
      needsModule: 'artillery', needsLauncher: true,
      line: 'One gun eats power. The other eats warheads. Learn both.',
      brief: 'There are two kinds of gun on this moon. The kind in your weapons module eats power: give it pips and it charges '
           + 'for ever. The other kind lives in an artillery bay and eats warheads — every shot is a missile out of your hold, '
           + 'and when the racks are empty it is a very expensive pipe. I fitted you one and packed a rack of missiles. '
           + 'Missiles go straight through shields. Save them for the ships that have some.',
      hints: [
        'THE WEAPONS MODULE — lasers, ion and beams charge on its power, as long as it has pips. No ammunition.',
        'ARTILLERY — missile launchers and torpedo tubes live only in an artillery bay. Every shot is a warhead out of the hold.',
        'THE MAGAZINE — missiles ride in racks in the hold; pack them in LOADOUT. Torpedoes have racks of their own.',
        'THROUGH THE BUBBLE — a missile goes straight through shields. Save them for a ship with layers up.',
        'A LOADED TUBE — a launcher keeps its warhead through a power cut; a laser starts its charge again.',
      ],
      done: 'A pipe that eats money. Use it well and it pays for itself.' },
    /* THE CLOAK (update315): the yard's confiscated cloak, fitted into a free compartment of the hull picked or of
       another in the hangar — after TWO KINDS OF GUN the Geb has one left — or the yard's rebuilt hauler (`moduleGift`); the contract flies a hull with a cloak (`needsModule`) and closes when it was
       engaged (`needsCloak`, game.js `_activateCloak` counts `cloaks`). The hints: systems.js cloaking (cloakLevels I 6 s /
       22 s, II 10 s / 30 s), game.js KeyC and the power bar's icon, receiveHit (CLOAKED: every shot misses). */
    { id: 'a1ck', n: 9, title: 'THE CLOAK', giver: 'marshal', mission: 'courier',
      teaches: [], off: [], moduleGift: { type: 'cloaking', hull: 'hauler' }, needsModule: 'cloaking', needsCloak: true,
      line: 'For a few seconds they cannot see you. Pick the seconds.',
      brief: 'The yard took a cloak off a smuggler last month, and the marshal\'s office has no use for it. Your ship does. For '
           + 'six seconds nothing they fire can find you — then it needs the better part of half a minute to come back. A '
           + 'captain who cloaks at the first shot has nothing left for the big one. Wait for their heavy gun to charge. Then '
           + 'vanish.',
      hints: [
        'THE CLOAK — C, or click its icon on the power bar: for 6 seconds every shot misses. Then 22 seconds to come back.',
        'TIMING — watch their guns charge; cloak as the big one is about to fire.',
        'ITS POWER — no power, no cloak. At level II it holds 10 seconds and needs 30 to come back.',
      ],
      done: 'Nobody hit you while you were not there. The marshal says keep it — and do not use it on the yard.' },
    /* PERFECT READINGS — the end of Act I: the exit beacon of her one sector is a field of dead hulls that all read
       perfect, and between them a clear stone (game.js `_storyFinale`, `finale`). Cut a piece loose — the first
       Unidentified Mineral (cargo.js, jj's art variant A) — or log it; either way a page for the Chronicle, and
       the contract ends. Plan pkt 11: the phenomenon, then the connection; the name stays unsaid. */
    { id: 'ch9', n: 10, title: 'PERFECT READINGS', giver: 'marcus', mission: 'courier',
      teaches: [], off: [], finale: true,
      line: 'Wrecks that read perfect. Go and look. Bring something back.',
      brief: 'Out past the last beacon there are wrecks that read perfect. Full air, full power, not a scratch — on '
           + 'the scanner. I have been an engineer for thirty years and no hull I ever touched read perfect. Go and '
           + 'look at them. Do not trust the screen. Trust your hands, and bring me something back.',
      hints: [
        'THE LAST BEACON — this time the exit of the sector is not empty. Jump to it and see.',
        'TRUST YOUR HANDS — what the scanner says out there, it says. What you find is what you bring home.',
      ],
      done: 'That is not quartz. That is not anything I know. Put it on the shelf — and write it down. The end of the first part of this story.' },
  ];


  /* ══ A CHAPTER IS A MISSION (update322, jj 12.12 20:30: „robiłem story i misje i mi brakuje odczucia, że coś robię
   * faktycznie jakąś misję"; 22:15 — „Story jako misje", całość od razu) ══════════════════════════════════════════
   * Act I's chapters get three things a contract alone did not have:
   *   · A PLACE TO GET TO (`goal`) — somebody waits at the end of the lane: the sector's way out is one beacon with a
   *     name and a star on the chart (map.js `_storyGoalHere`), and jumping to it is the arrival — the person on the
   *     radio, a choice, and the contract goes on (or ends). A chapter with a goal closes only when it was reached.
   *   · SOMETHING ON THE WAY (`beat`) — after the third jump of its sector the next quiet node is somebody calling:
   *     a stranded prospector, a Syndicate voice, a convoy. Nobody is promised; what you answer is remembered.
   *   · WHAT CAME OF IT — the answers are kept (`picks`, in the base save): the place's keeper remembers what you
   *     did on the way (`goal.after`), and the chapter's closing words say it (`doneBy`, Story.doneText).
   * The people are the moon's own: a keeper at each place, of a corporation (Aquarius food, Terra mines, Pegasus
   * air, Phoenix guards), met by name and face. Rewards go through `pay` (game.js `_storyPay`), never as cards.
   * MASTER_BIBLE §4: nothing here names what the moon's story keeps for later. */
  const STAGES = {
    ch1: {
      beat: { title: 'A Beacon on the Band', who: { name: 'Pell Okon', role: 'Terra prospector · stranded', race: 'terra' },
        text: '…anyone on this band? Pell Okon, Terra survey crawler, two ridges east of you. My cells are dry and the sun '
            + 'comes over the ridge in an hour. I do not need a rescue. One cell of He2 and I walk her home.',
        choices: [
          { key: 'okon', label: 'Pass him a cell of He2', fuel: -1 },
          { key: 'passed', label: 'Fly on — you have your own cells to count' },
        ] },
      goal: { place: 'KESTREL RELAY', who: { name: 'Ines Varga', role: 'relay keeper · Pegasus', race: 'pegasus' },
        text: 'Kestrel Relay. You are Marcus\'s courier? Then those are my dish motors in your hold. Kestrel has been deaf for '
            + 'nine days — every hauler this side of the ridge is flying blind. Help me get them in, or sign and go. Either '
            + 'way, you got here.',
        after: { okon: { line: 'Pell Okon called an hour ago — a courier gave him a cell of his own. He is my sister\'s husband. This is for that.', pay: { scrap: 40 } } },
        choices: [
          { key: 'dish', label: 'Help her mount the dish motors', pay: { cargo: [['survey_probe', 1]] }, said: 'Ines: “A probe. It sees a whole sector at once. Kestrel\'s thanks.”' },
          { key: 'docket', label: 'Sign the docket and go', pay: { scrap: 50 } },
        ] },
      doneBy: { dish: 'Ines says Kestrel hears the far relays again.', docket: 'Paid and signed. Clean work.',
                okon: 'And a Terra prospector is telling every bar that a courier gave him his own cell.' },
    },
    ch2: {
      beat: { title: 'A Seed Pod Adrift', who: { crew: true, role: 'at the scope' },
        text: 'A seed pod off an Aquarius tow, tumbling slowly, its seal cracked. Something small moves behind the glass — '
            + 'a lot of somethings. Hoppers. The seeds inside are still good, if anybody gets to them first.',
        choices: [
          { key: 'pod', label: 'Open it — the cat goes in first', pay: { cargo: [['green_ration', 2]] }, said: 'The kitten comes back licking her whiskers. The seed packs are whole.' },
          { key: 'drift', label: 'Leave it tumbling' },
        ] },
      goal: { place: 'SEED BARGE LOTUS', who: { name: 'Ruth Abara', role: 'captain · Lotus · Aquarius', race: 'aquarius' },
        text: 'Lotus, seed barge, Aquarius. You are Mei\'s courier with the cat? Bless her. We have hoppers in vault three, '
            + 'eating next season\'s wheat. Lend me your kitten for an hour and I will owe you. Or keep her aboard, and I pay '
            + 'for the delivery like a stranger would.',
        after: { pod: { line: 'And that pod you opened on the way — it was ours, lost off a tow in June. Thank you for bringing it in.', pay: { scrap: 30 } } },
        choices: [
          { key: 'lent', label: 'Lend her the kitten for an hour', pay: { cargo: [['field_meal', 2]] }, said: 'Ruth: “Vault three is clean. Field meals — for you, and a little for her.”' },
          { key: 'kept', label: 'Keep the kitten aboard', pay: { scrap: 45 } },
        ] },
      doneBy: { lent: 'Ruth Abara sent her thanks with the field meals — vault three is clean.', kept: 'The Lotus paid for the delivery. Ruth will be asking me for a cat of her own.',
                pod: 'And the seed pod you opened was hers.' },
    },
    ch3: {
      beat: { title: 'The Bellows', who: { name: 'Juno Reyes', role: 'air tug Bellows · Pegasus', race: 'pegasus' },
        text: 'Air tug Bellows, Pegasus. Courier, I can see your tank from here and it is not as full as you think it is. Twenty '
            + 'CC and I put two hundred litres in it. Every hit out here costs you air — ask anybody who ever lost a module to space.',
        choices: [
          { key: 'bought', label: 'Pay 20 CC — fill the tank', scrap: -20, pay: { tankAir: 200 } },
          { key: 'declined', label: 'We have enough' },
        ] },
      goal: { place: 'AIR STATION ZEPHYR', who: { name: 'Teodor Lind', role: 'station chief · Zephyr · Pegasus', race: 'pegasus' },
        text: 'Zephyr. Your scrubber filters, at last. You took fire on the way — I can smell it on your hull from here. Pegasus '
            + 'rule: nobody leaves an air station worse than they came. Let my people patch you up, or take the delivery fee '
            + 'and the burns with it.',
        after: { bought: { line: 'You bought from the Bellows? Then the air in your tank is ours already. Top it up — Zephyr\'s compliments.', pay: { tankAir: 300 } } },
        choices: [
          { key: 'patched', label: 'Let his people patch the hull', pay: { hull: 6 } },
          { key: 'fee', label: 'Take the delivery fee', pay: { scrap: 50 } },
        ] },
      doneBy: { patched: 'Zephyr\'s people patched what the fire left. Pegasus keeps its rules.', fee: 'Zephyr paid you, burns and all.',
                bought: 'And Juno Reyes says you are the first courier this month who listened to her.' },
    },
    a1sh: {
      beat: { title: 'A Probing Shot', who: { name: 'unknown hull', role: 'no transponder', race: 'phoenix', hostile: true },
        text: 'A hull with no transponder swings in off your bow and charges a gun without a word. Testing your bubble, or '
            + 'testing you. You could raise the layers and let her find out. You could run dark past her.',
        choices: [
          { key: 'tested', label: 'Raise the shields and take her on', combat: 'normal' },
          { key: 'dark', label: 'Run dark past her' },
        ] },
      goal: { place: 'HALO YARD', who: { name: 'Sana Morrow', role: 'generator tech · Halo · Pegasus', race: 'pegasus' },
        text: 'Halo yard. So that is the bay Marcus fitted? Let me see the log. A layer gone and back, good — that is what '
            + 'it is for. Leave her with me for an hour and I will tune the generator. Or I can sell you something heavier '
            + 'for your hull; Halo makes that too.',
        after: { tested: { line: 'You let that raider try your layers on purpose? Marcus said you would. Here — for the next one.', pay: { scrap: 30 } } },
        choices: [
          { key: 'tuned', label: 'Let her tune the generator', pay: { hull: 4 }, said: 'Sana: “It will come back faster now. And I fixed the dent the last shot left.”' },
          { key: 'plating', label: 'Take a sheet of Halo plating', pay: { cargo: [['plating', 1]] } },
        ] },
      doneBy: { tuned: 'Sana Morrow tuned the bay — she says it is the best Marcus ever fitted.', plating: 'Halo plating in your hold. Marcus will want to fit it himself.',
                tested: 'You took that raider\'s shot on purpose. Good.' },
    },
    ch4: {
      beat: { title: 'Phoenix Customs', who: { name: 'Inspector Hale', role: 'cutter Aegis · Phoenix', race: 'phoenix' },
        text: 'Phoenix customs, cutter Aegis. You are carrying a sealed crate out of Central Dome. Open it for me, courier, '
            + 'or pay the inspection fee and keep it sealed. Thirty CC. Phoenix does not care which.',
        choices: [
          { key: 'opened', label: 'Break the seal — nothing to hide', said: 'Seed vials in cold foam, and a letter in Harold\'s hand, addressed to somebody at the port. Hale reads none of it and waves you on.' },
          { key: 'sealed', label: 'Pay 30 CC — it stays sealed', scrap: -30 },
        ] },
      doneBy: { opened: 'You opened it. Harold will not say a word about that — which is how you know he minds.',
                sealed: 'You paid to keep it sealed. Harold will remember that.' },
    },
    ch5: {
      beat: { title: 'A Syndicate Voice', who: { name: 'a Syndicate voice', role: 'no ship on the scope', race: 'terra', hostile: true },
        text: 'Courier. Turn your nose round, keep your door shut, and forget this lane. Forty CC for your trouble, wired '
            + 'right now. Say no, and somebody comes through that door of yours.',
        choices: [
          { key: 'paid', label: 'Take the money and fly on', pay: { scrap: 40 } },
          { key: 'defied', label: 'Tell them where to go', combat: 'normal' },
        ] },
      goal: { place: 'WATCH POST ARGUS', who: { name: 'Ilka Brandt', role: 'commander · Argus · Phoenix', race: 'phoenix' },
        text: 'Argus watch post, Phoenix. You met them at your own lock and you are still flying — that puts you ahead of '
            + 'half the haulers I log. Syndicate cutters own this lane at night. I can give you medkits for your wounded, '
            + 'or the bounty on what you put down.',
        after: { defied: { line: 'And you told the Syndicate where to go on an open channel. The whole post heard it. Drinks are on Phoenix.', pay: { scrap: 40 } },
                 paid: { line: 'You took their money first, I hear. Phoenix hears everything. Do not do it twice.' } },
        choices: [
          { key: 'medkits', label: 'Take the medkits', pay: { cargo: [['medkit', 2]] } },
          { key: 'bounty', label: 'Take the bounty', pay: { scrap: 60 } },
        ] },
      doneBy: { medkits: 'Brandt sent you off with medkits. Phoenix does not give things away — remember that.', bounty: 'Phoenix paid the bounty.',
                defied: 'And everybody at Argus heard you tell the Syndicate no.', paid: 'And you took the Syndicate\'s money. Do not do that again.' },
    },
    ch6: {
      beat: { title: 'A Robbed Convoy', who: { name: 'Mara Quill', role: 'water convoy · Aquarius', race: 'aquarius' },
        text: 'Water convoy, three tankers, Aquarius. Rakh\'s men took our lead tanker an hour ago, and one of theirs is still '
            + 'sitting on our tail. Get her off us and we make it to Last Light. Or spare us twenty CC for the toll on the next '
            + 'gate — we have nothing left to pay it with.',
        choices: [
          { key: 'escort', label: 'Get Rakh\'s raider off them', combat: 'normal' },
          { key: 'toll', label: 'Give them 20 CC for the toll', scrap: -20 },
        ] },
      goal: { place: 'OUTPOST LAST LIGHT', who: { name: 'Kade Moreno', role: 'deputy · Last Light · the yard', race: 'terra' },
        text: 'Last Light, the yard\'s last outpost. Past us the lane is Rakh\'s — his carrier sits at the end of the next '
            + 'sector. Two ways to go in: fill your cells here and go in loud, or take my survey charts and see him before '
            + 'he sees you.',
        after: { escort: { line: 'And the convoy you brought in — Mara Quill is my cousin. Last Light remembers.', pay: { scrap: 50 } } },
        sector: 1,
        choices: [
          { key: 'fuel', label: 'Fill the cells at Last Light', pay: { tankFuel: 3 } },
          { key: 'charts', label: 'Take the deputy\'s survey charts', pay: { cargo: [['survey_probe', 1]] } },
        ] },
      doneBy: { fuel: 'You went in loud, with full cells.', charts: 'You went in with Moreno\'s charts and saw him first.',
                escort: 'And an Aquarius convoy made it to Last Light because of you.', toll: 'And an Aquarius convoy paid its toll with your money.' },
    },
    ch8: {
      goal: { place: 'DEEPCUT MINE HEAD', who: { name: 'Bram Kessler', role: 'foreman · Deepcut · Terra', race: 'terra' },
        text: 'Deepcut, Terra. That is our Geb — and her pilot came back? Then Terra wants to know how she flies. Give me '
            + 'your report and Terra pays for it. Or let my robots go over her; they have not had a carrier to fuss over '
            + 'in months.',
        choices: [
          { key: 'report', label: 'Give the foreman your report', pay: { scrap: 50 } },
          { key: 'service', label: 'Let his robots go over her', pay: { hull: 8 } },
        ] },
      doneBy: { report: 'Kessler read your report out at the shift change. Terra likes you.', service: 'Deepcut\'s robots went over her bolt by bolt. She flies straighter for it.' },
    },
    a1ar: {
      beat: { title: 'Layers Up', who: { name: 'a raider', role: 'shields up, gun charging', race: 'phoenix', hostile: true },
        text: 'A raider sits across the lane with her shields up — two layers, shimmering. A laser would spend itself on that '
            + 'bubble. A missile would not.',
        choices: [
          { key: 'raider', label: 'Fight — let the launcher talk', combat: 'normal' },
          { key: 'around', label: 'Go round her' },
        ] },
      goal: { place: 'SLAGPIT ARSENAL', who: { name: 'Ada Penn', role: 'quartermaster · Slagpit · Terra', race: 'terra' },
        text: 'Slagpit arsenal. You fired the launcher? Then your racks are lighter than when you left. I can fill one for '
            + 'you, or buy back the empty casings — Terra melts them down for the next ones.',
        after: { raider: { line: 'You put a missile through a raider\'s bubble on the way in? The whole pit is talking about it.', pay: { scrap: 30 } } },
        choices: [
          { key: 'restock', label: 'Fill a rack of missiles', pay: { cargo: [['missile_rack', 1]] } },
          { key: 'casings', label: 'Sell her the empty casings', pay: { scrap: 45 } },
        ] },
      doneBy: { restock: 'Ada Penn filled your racks. Use them well.', casings: 'Terra bought your casings back. Nothing on this moon goes to waste.',
                raider: 'And a raider learned what a missile does to a bubble.' },
    },
    a1ck: {
      beat: { title: 'The Cloak\'s Owner', who: { name: 'Silas Dunmore', role: 'smuggler · no fixed hull', race: 'pegasus' },
        text: 'That is my cloak on your hull, courier. I would know her hum anywhere. I am not asking for it back. I am asking '
            + 'where the yard took my ship. Eighty CC to tell me.',
        choices: [
          { key: 'told', label: 'Tell him — take the 80 CC', pay: { scrap: 80 } },
          { key: 'cut', label: 'Cut the channel' },
        ] },
      goal: { place: 'PICKET BLINDSPOT', who: { giver: 'marshal' },
        text: 'The yard\'s blind picket. Nobody saw you coming, which is the whole point of the thing on your hull. File me '
            + 'a report on how she holds, and the yard pays. Or keep the smuggler\'s old logs she came with — I have no use '
            + 'for them, and you might.',
        after: { told: { line: 'And you sold the yard\'s business to the man we took that cloak from. The fine comes off your pay.', pay: { scrap: -40 } } },
        choices: [
          { key: 'report', label: 'File the report', pay: { scrap: 50 } },
          { key: 'logs', label: 'Keep the smuggler\'s logs', pay: { cargo: [['data_core', 1]] } },
        ] },
      doneBy: { report: 'The marshal filed your report. Keep the cloak.', logs: 'The smuggler\'s logs are in your hold. Read them somewhere quiet.',
                told: 'And Silas Dunmore knows where his ship is. The marshal knows you told him.', cut: 'And you cut a smuggler off mid-sentence. The marshal liked that.' },
    },
  };
  CHAPTERS.forEach(c => { if (STAGES[c.id]) Object.assign(c, STAGES[c.id]); });

  /** The sector a chapter's goal waits in: its own, or the contract's last. */
  function goalSector(ch, run = null) {
    if (!ch?.goal) return null;
    if (ch.goal.sector) return ch.goal.sector;
    const m = (typeof MISSIONS !== 'undefined') ? MISSIONS[ch.mission] : null;
    return run?.finalSector ?? m?.sectors ?? 1;
  }
  /* THE ANSWERS, KEPT (in the base save, `story.picks[id] = { beat, goal }`): overwritten when the chapter is flown again */
  function picks(id) { return { ...(_state()?.picks?.[id] ?? {}) }; }
  function notePick(id, kind, key) {
    if (!id || !kind) return;
    const s = _ensure();
    s.picks = { ...(s.picks ?? {}), [id]: { ...(s.picks?.[id] ?? {}), [kind]: key } };
    Save.save?.();
  }
  /** Who talks: a keeper of the base by his face, one of our own, or a stranger of the moon. */
  function speakerOf(who) {
    if (!who) return null;
    if (who.giver) {
      const g = GIVERS[who.giver];
      let rec = null;
      try { rec = (g?.tab && typeof TownView !== 'undefined' && TownView.keeper) ? TownView.keeper(g.tab) : null; } catch (e) { rec = null; }
      return { ...(rec ? { rec } : {}), name: giverName(who.giver), role: g?.role ?? '' };
    }
    if (who.crew) return null;                       // our own people say it: the report, no face across
    const seed = (typeof CrewArt !== 'undefined' && CrewArt.strHash) ? CrewArt.strHash(`story|${who.name}`) : 7;   // by name only: the same face when they come back (update323)
    return { name: who.name, role: who.role, race: who.race ?? null, seed, ...(who.hostile ? { hostile: true } : {}) };
  }
  /** One answer as an event choice: its key, its price, what it pays. */
  function _choice(c, kind, extra = null) {
    const result = { [kind === 'goal' ? 'storyGoal' : 'storyBeat']: c.key };
    if (c.fuel) result.fuel = c.fuel;
    if (c.scrap) result.scrap = c.scrap;
    if (c.combat) result.combat = c.combat;
    if (c.crew) result.crew = 1;                     // somebody comes aboard (update323)
    const pay = { ...(c.pay ?? {}) };
    if (extra) Object.entries(extra).forEach(([k, v]) => { pay[k] = k === 'cargo' ? [...(pay.cargo ?? []), ...v] : typeof v === 'number' ? (pay[k] ?? 0) + v : v; });
    if (Object.keys(pay).length) result.storyPay = pay;
    if (c.said) result.storySaid = c.said;
    return { label: c.label, result };
  }
  /* WHAT THEY REMEMBER (update323): an `after` key `ch1.beat=okon` is an answer of another chapter; a bare key, this
     chapter's own call on the way. Every one that holds: its line said, its pay added to every answer. */
  function _remembered(after, ownBeat = null) {
    const lines = [], pay = {};
    Object.entries(after ?? {}).forEach(([k, v]) => {
      const m = /^(\w+)\.(beat|goal)=(\w+)$/.exec(k);
      if (!(m ? picks(m[1])[m[2]] === m[3] : (ownBeat != null && k === ownBeat))) return;
      if (v.line) lines.push(v.line);
      Object.entries(v.pay ?? {}).forEach(([pk, pv]) => { pay[pk] = pk === 'cargo' ? [...(pay.cargo ?? []), ...pv] : (pay[pk] ?? 0) + pv; });
    });
    return { lines, pay: Object.keys(pay).length ? pay : null };
  }
  /* ══ OUR OWN PEOPLE TELL US (update384, jj 23.12: „jak już mamy tę wojnę … powinni nam mówić, informować nas nasi”) ══
     The keepers of the places a chapter flies to, and those who call on the way, are of the player's house: their role,
     their uniform and the house's name in what they say. Left as written: Phoenix's customs and cutters (a stop by another
     house is what those calls are), a line that names two houses or more, a place with a house in its name and the chapter of
     the Phoenix licence. Whoever comes shooting out of the dark flies for the Syndicate. */
  const OURS = { on: true };
  const HOUSE_WORD = { terra: 'Terra', aquarius: 'Aquarius', pegasus: 'Pegasus', phoenix: 'Phoenix' };
  const _WORDS = /\b(Terra|Aquarius|Pegasus|Phoenix)\b/g;
  const _mine = () => { try { return OURS.on && typeof Base !== 'undefined' ? Base.corp?.() ?? null : null; } catch (e) { return null; } };
  /** The house a scene's man swaps for ours, or null. */
  function _swapOf(ch, sc, kind) {
    const w = sc?.who, k = _mine();
    if (!k || !w || w.hostile || !w.race || w.race === k || !HOUSE_WORD[w.race] || !String(w.role ?? '').includes(HOUSE_WORD[w.race])) return null;
    if (kind === 'beat' && w.race === 'phoenix') return null;
    if (/TERRA|AQUARIUS|PEGASUS|PHOENIX/.test(sc.place ?? '') || /licen[cs]e/i.test(sc.text ?? '')) return null;
    return w.race;
  }
  function _ourWords(text, from) {
    const k = _mine(), t = String(text ?? '');
    if (!k || !from.length || new Set(t.match(_WORDS) ?? []).size !== 1) return t;
    return t.replace(_WORDS, (m) => from.some(f => HOUSE_WORD[f] === m) ? HOUSE_WORD[k] : m).replace(/\b([Aa])n (Terra|Pegasus|Phoenix)\b/g, '$1 $2').replace(/\b([Aa]) (Aquarius)\b/g, '$1n $2');
  }
  function _ourEvent(ev, ch, sc, kind) {
    if (ev.speaker?.hostile && OURS.on) ev.speaker.crime = true;
    const f = _swapOf(ch, sc, kind);
    if (!f || !ev.speaker) return ev;
    ev.speaker.race = _mine(); ev.speaker.role = _ourWords(ev.speaker.role, [f]);
    ev.text = _ourWords(ev.text, [f]);
    ev.choices.forEach(c => { c.label = _ourWords(c.label, [f]); if (c.result?.storySaid) c.result.storySaid = _ourWords(c.result.storySaid, [f]); });
    return ev;
  }
  /** The call on the way. */
  function beatEvent(ch) {
    const b = ch?.beat;
    if (!b) return null;
    const r = _remembered(b.after);
    return _ourEvent({ id: `story_beat_${ch.id}`, title: b.title, story: true, speaker: speakerOf(b.who), text: [b.text, ...r.lines].join(' '),
             choices: b.choices.map(c => _choice(c, 'beat', r.pay)) }, ch, b, 'beat');
  }
  /** The arrival: the keeper of the place, what he remembers of the way, the answer. */
  function arrivalEvent(ch) {
    const g = ch?.goal;
    if (!g) return null;
    const r = _remembered(g.after, picks(ch.id).beat ?? null);
    return _ourEvent({ id: `story_goal_${ch.id}`, title: g.title ?? g.place.split(' ').map(w => w[0] + w.slice(1).toLowerCase()).join(' '), story: true,
             speaker: speakerOf(g.who), text: [g.text, ...r.lines].join(' '),
             choices: g.choices.map(c => _choice(c, 'goal', r.pay)) }, ch, g, 'goal');
  }
  /** The chapter's closing words, with what came of the answers. */
  function doneText(ch) {
    if (!ch) return '';
    const p = picks(ch.id), by = ch.doneBy ?? {};
    const from = [_swapOf(ch, ch.goal, 'goal'), _swapOf(ch, ch.beat, 'beat')].filter(Boolean);      // update384
    return [ch.done, _ourWords(by[p.goal] ?? '', from), _ourWords(by[p.beat] ?? '', from)].filter(Boolean).join(' ');
  }
  /* THE OBJECTIVES (update322): what this chapter asks, each ticked when it is done — the card on the map reads it.
     The same conditions `unmet` checks, in the player's words. */
  function tasks(ch, run = null) {
    if (!ch) return [];
    const r = run ?? {};
    const out = [];
    const t = (text, done, key) => out.push({ key, text, done: !!done });
    if (ch.goal) {
      const gs = goalSector(ch, r), multi = (r.finalSector ?? (typeof MISSIONS !== 'undefined' ? MISSIONS[ch.mission]?.sectors : null) ?? 1) > 1;
      t(`Reach ${ch.goal.place}${multi ? ` (sector ${gs})` : ''} — the beacon at the end of the lane`, r.storyGoal, 'goal');
    }
    if (ch.needsJob) {
      const k = ch.job?.kind;
      t(k === 'vip' ? 'Get the passenger to a science port, alive' : k === 'convict' ? 'Sign the convict in at the Penal Block' : 'Hand the sealed crate over at a trade port',
        (r.jobs ?? []).some(j => j.story === ch.id && j.state === 'delivered'), 'job');
    }
    if (ch.needsShieldBlock) t('Let the shields stop a shot', (r.shieldBlocks ?? 0) > 0, 'shield');
    if (ch.needsLauncher) t('Fire the missile launcher', (r.launcherShots ?? 0) > 0, 'launcher');
    if (ch.needsCloak) t('Cloak in a fight (C)', (r.cloaks ?? 0) > 0, 'cloak');
    if (ch.needsHire) t('Sign somebody on at a port bar', (r.hired ?? 0) > 0, 'hire');
    if (ch.needsSkillUp) t('Somebody learns a new square', (r.skillUps ?? 0) > 0, 'skill');
    if (ch.needsOrder) t('Give an order from the chair', (r.orders ?? 0) > 0, 'order');
    if (ch.needsSpecialOrder) t('Give a special order', (r.specialOrders ?? 0) > 0, 'special');
    if (ch.needsTabletUse) t('Use a Destiny Tablet in a fight', (r.tabletsUsed ?? 0) > 0, 'tablet');
    if (ch.needsKarma) t('Answer them when they beg — move the karma scale', (r.karmaMoved ?? 0) > 0, 'karma');
    if (ch.needsMet) t('Meet him — his node is on your map', (r.wantedMet ?? 0) > 0, 'met');
    if (ch.needsTakenAlive) t('Take a man off the board alive', (r.wantedCaught ?? 0) > 0, 'alive');
    if (ch.needsBroughtIn) t('Bring him in, alive or in a bag', (r.wantedCaught ?? 0) + (r.wantedBagged ?? 0) > 0, 'brought');
    if (ch.needsParley) t('Open a channel to him', (r.parleys ?? 0) > 0, 'parley');
    if (ch.needsAllHome) t('Everybody comes home', (r.deaths ?? 0) === 0, 'home');
    if (ch.needsDeath) t('Somebody does not come home', (r.deaths ?? 0) > 0, 'death');
    return out;
  }

  /* WAITING FOR THE CAPTAIN'S ACT (update310) — PAPYRI AND SEALS went out of Act I with the captain and waited here; since
     update314 it is Act III's sixth chapter (ACT3_CHAPTERS). Nothing waits any more. */
  const LATER = [];

  /* ACT II — THE CREW (update311, jj 7.12: „ok działaj" on the plan `claude/plan-akt2-zaloga-2026-12-07.md`). Nine chapters
     planned, written one or two at a time like Act I's; until the ninth exists the act is not over (`ACTS[1].complete`). Their
     ids are their own (`a2c1`…) so Act I's stay what the saves know. Nothing in them is held back: what they teach about the
     crew is in the game already — they put it in front of the player, one thing at a time. */
  const ACT2_CHAPTERS = [
    /* NEW FACES: a hand signed on at a port's bar closes it (`needsHire`, game.js `_hireAtBar` counts them in the run);
       Harold puts the first fee in the contract's purse (`purse`), and every bar of the run has two hands at least
       (station.js). The hints: portview.js THE CRATER, station.js `feeOf`, crew.js RANKS (the sum of the squares). */
    { id: 'a2c1', n: 1, title: 'NEW FACES', giver: 'harold', mission: 'courier',
      teaches: [], off: [], needsHire: true, purse: 60,
      line: 'Every port\'s bar has hands looking for a berth. Sign one on.',
      brief: 'You flew the first stretch with the hands you started with. Good — now find more. Every port has a bar, and in '
           + 'every bar somebody is looking for a berth: a miner laid off from Terra\'s pits, an Aquarius kitchen boy who wants '
           + 'to see the sky, a Pegasus tech whose station went quiet. Pick one, pay the fee — the first one is on me — and '
           + 'bring them home in one piece.',
      hints: [
        'THE CRATER — every port has a bar. Dock, walk into THE CRATER and look over the hands in its booths.',
        'THE FEE — a hand signs on for the fee on the card, out of the contract\'s purse (CC, top bar). Harold put 60 CC in it.',
        'HOUSES — Terra, Aquarius, Pegasus, Phoenix: each house\'s people are better at something. The card says what.',
        'RANK — a hand\'s rank is the sum of the squares on the skill sheet: every square filled is a step up.',
        'THE CREW — your people are listed top left. Click a row to pick a hand; right-click it for the hand\'s menu.',
      ],
      done: 'A new face aboard, and still breathing. Keep them that way — Marcus wants a word about teaching them.' },
    /* LEARNING THE TRADE: Marcus's apprentice — a green hand off the ore docks, in the barracks when the chapter is picked
       and flying it (`apprentice`, basescreen `_storyApprentice`, Base.giftApprentice); closed when anybody aboard fills a
       new square (`needsSkillUp`, crew.js addXP counts them in the run). The hints: crew.js XP_RATES and the bonuses
       (weapons 10% a level, piloting 5%), commander.js masteredOf (a skill counts at 3/3). */
    { id: 'a2c2', n: 2, title: 'LEARNING THE TRADE', giver: 'marcus', mission: 'courier',
      teaches: [], off: [], apprentice: true, needsSkillUp: true,
      line: 'A kid off the docks who knows nothing. Let the ship do the teaching.',
      brief: 'Thirty years ago I came off the ore docks knowing two things: how to lift, and how to keep my mouth shut. An old '
           + 'engineer put me at a drive and let the drive teach me the rest. Here is one like I was — off the docks, knows '
           + 'nothing. Take the kid along. Put them where the work is and the work will do the teaching. Bring them back '
           + 'knowing one thing more than they left with.',
      hints: [
        'SKILLS — a hand learns the module worked: the helm teaches piloting with every dodge, a gun weapons with every shot, a fire firefighting, a broken module repair.',
        'THE SQUARES — three squares a skill, one a level. A gunner of 2 charges the gun 20% faster than a green one; a pilot of 3 dodges 15% more.',
        'WHERE THEY STAND — pick a hand (click them, or their row top left), then click a module: they walk there and work it.',
        '3/3 — a skill full to its third square is a SPECIALISATION. Only those count if the hand is ever made a captain.',
        'THE APPRENTICE — the kid waits in the barracks and flies this contract. Any module worked teaches something.',
      ],
      done: 'The kid came back knowing something. That is how it starts — that is how it started for me.' },
    /* FOUR HOUSES (update312): the contract flies with hands of three houses aboard or not at all (`houses`, Base.launch —
       a robot counts for its maker). The hints are crew.js CORP_PERK_TEXT and CORP_DEFS.xpBonus (twice as fast), robots.js
       (no lungs, no stomach, mended at the reactor, built-in skills). */
    { id: 'a2c3', n: 3, title: 'FOUR HOUSES', giver: 'mei', mission: 'courier',
      teaches: [], off: [], houses: 3,
      line: 'Four houses run this moon. Take three of them out together.',
      brief: 'Four houses run this moon, and every one of them eats at my counter. Aquarius grows what you eat and pipes the '
           + 'water you drink. Terra digs the regolith and wires people to machines. Pegasus makes the air and keeps the lanes '
           + 'talking. Phoenix keeps the peace — or says it does. A crew of one house knows one trick. Take three of them out '
           + 'together this time, and watch what each of them is for.',
      hints: [
        'TERRA — cyborgs: a Terra hand powers the module they stand in, even with no reactor power, and has one box of health less. Engines learned twice as fast.',
        'PEGASUS — vacuum-born: they do not breathe, so a breach or the void between two hulls does not choke them. Piloting learned twice as fast.',
        'AQUARIUS — fireproof hide: no burns while putting a fire out. Shields and repair learned twice as fast.',
        'PHOENIX — hard-wired for a fight: weapons, hand to hand and firefighting learned twice as fast.',
        'ROBOTS — no lungs, no stomach: a robot breathes and eats nothing, mends at the reactor while it charges, and never learns.',
        'THREE HOUSES — this contract flies with hands of three houses aboard, or not at all. A robot counts for its maker.',
      ],
      done: 'Now you know what each of them is for. Most crews never find out — they hire whoever is cheapest at the bar.' },
    /* STEEL IN EVERY HAND (update312; the plan's „STEEL AND SUITS" — the game has no suits to put on, so the steel only): a
       Phoenix inspector's crate, a Jadeite plasma pistol on the shelf when the chapter is picked (`sidearmGift`, basescreen
       `_storySidearm`, Base.giftSidearm, once a save); the contract flies with two hands armed at least (`armed`, Base.launch);
       their people cross to our lock as in Act I's chapter 5 (`boarders`, game.js `_storyBoarders`). The hints: crewarms.js
       CREW_ARMS (the knife ×1.5 and faster, the pistol's room and six charges, the rifle's door), CREW_RARITY, `perLvl`. */
    { id: 'a2c4', n: 4, title: 'STEEL IN EVERY HAND', giver: 'harold', mission: 'courier',
      teaches: [], off: [], armed: 2, boarders: true, sidearmGift: { key: 'plasma_pistol', rarity: 'jadeite' },
      line: 'A Phoenix licence, a pistol — and their people will come aboard.',
      brief: 'A Phoenix inspector came through my gate this morning with a licence in your name and a crate to go with it: a '
           + 'pistol, Jadeite, the green metal. Phoenix sells steel to anybody who signs for it; signing is the easy part. This '
           + 'run their people will come over the lock, and fists will not be enough. Put steel in two hands at least before '
           + 'you leave — and bring every one of those hands home.',
      hints: [
        'SIDEARMS — in LOADOUT drag a knife, a pistol or a rifle off the shelf onto a hand. Double-click it on them to take it off.',
        'THE KNIFE — in a brawl it hits half as hard again as a fist, and faster.',
        'THE PISTOL — shoots across the room they stand in, not through a door. Six charges, three seconds to reload.',
        'THE RIFLE — the only one that reaches the next room, through an open door. Hard, and slow.',
        'RARITY — Metal, Jadeite, Silver, Gold, Helium: the better the metal, the harder it hits. Helium adds a trick of its own.',
        'COMBAT — every square of COMBAT adds to a pistol\'s or a rifle\'s shot. A hand who has brawled shoots harder.',
        'THEIR STORM — this run their people cross to our airlock. Meet them with steel.',
      ],
      done: 'Every hand home, and the licence clean. Phoenix will be sorry — they hoped to sell you a funeral.' },
    /* THE REST OF ACT II, AT ONCE (update313, jj 7.12 06:31: „zrób większe paczki … całość od razu").
       BREAD AND BANDAGES: Mei's case of medical supplies on the shelf when the chapter is picked (`itemGift`); the first hit
       on our hull wounds a hand (`wounds`, ship.js — like Act I chapter 3's promise); the chapter closes when that hand is
       mended to two thirds before home (`needsHeal`). The hints: ship.js healCrew (HEAL_HP 25, HEAL_SECONDS 5), crew.js
       `_regenHp` (nobody heals by themselves), HUNGER.EFFORT, the meal a hand starts only at zero (`_startMeal`). */
    { id: 'a2c5', n: 5, title: 'BREAD AND BANDAGES', giver: 'mei', mission: 'courier',
      teaches: [], off: [], wounds: true, needsHeal: true, itemGift: { key: 'medkit', label: 'Medical Supplies' },
      line: 'Somebody will get hurt out there. Mend them before you come home.',
      brief: 'Out there nobody heals by themselves. Not a scratch, not a burn — nothing closes until somebody closes it. This '
           + 'run somebody of yours will get hurt; it happens on every run, sooner or later. I put a case of medical supplies '
           + 'on your shelf. Patch them up out there, or get them into a medbay — and bring them home whole, and fed.',
      hints: [
        'THE WOUNDED — nobody heals by themselves: only in a MEDBAY, or with a dose from a medkit.',
        'HEAL — right-click a hurt hand: HEAL. A dose from a medkit in the hold: 25 health, five seconds.',
        'THE MEDBAY — a hurt hand standing in a powered medbay heals; the more power, the faster.',
        'HUNGER — a fed hand repairs, patches and fights fires faster, a hungry one slower. At the bottom they eat by themselves, if the hold has food.',
        'FEED — right-click a hungry hand: FEED. A meal from the hold, now.',
      ],
      done: 'Mended and fed. That is half of what keeps a crew alive — the other half is you.' },
    /* THE PASSENGER: a Council surveyor rides on the bridge (the chapter's own `job`, kind 'vip' — Base.launch, game.js
       `_boardPassenger`) to a science port the map is bound to have (map.js reads the run's jobs); closed when she walked
       off alive (`needsJob`). The hints: base.js deliverJobs/passengerDeaths, the loadout's „eats with the crew". */
    { id: 'a2c6', n: 6, title: 'THE PASSENGER', giver: 'marshal', mission: 'courier',
      teaches: [], off: [], needsJob: true,
      job: { kind: 'vip', client: 'Surveyor Adaeze Kim', race: 'aquarius', port: 'science', pay: 120 },
      line: 'Somebody who matters, and says very little. Deliver her breathing.',
      brief: 'The yard has a passenger for you: a surveyor from the Council. That is all I am allowed to say, and all she will '
           + 'say. She sits on your bridge, eats with your crew, and gets off at a science port alive. She is not crew — you '
           + 'cannot order her about, and she will not man a gun. If she dies aboard, the job dies with her, and the Council '
           + 'remembers names.',
      hints: [
        'THE PASSENGER — a seat on the bridge. One of yours to every hazard — fire, thin air, boarders — and nobody\'s to order.',
        'DELIVER — dock at a science port and she walks off, paid on the spot. Dead aboard, the job is lost.',
        'ONE MORE MOUTH — a passenger eats with the crew: pack food for her too.',
        'THE BRIDGE — she sits with the helm. Keep fires and boarders out of that room.',
      ],
      done: 'She got off without a word and walked straight to the survey office. The Council pays on time, at least.' },
    /* OLD HANDS: the contract flies with a hand of rank four at least aboard (`veteran`, Base.crewRefusal — crew.js
       rankLevelOf, RANKS) and closes only if nobody of ours died (`needsAllHome`, crew.js `_noteDeath` counts the run's dead). */
    { id: 'a2c7', n: 7, title: 'OLD HANDS', giver: 'harold', mission: 'courier',
      teaches: [], off: [], veteran: 4, needsAllHome: true,
      line: 'Take an old hand along — and bring every one of them home.',
      brief: 'On the regolith we had a saying: there are old miners and there are bold miners, and no old bold ones. An old '
           + 'hand is one who came home often enough to get old. Take one with you this time — a Corporal at least, four '
           + 'squares on the sheet — and let the young ones watch how it is done. Then bring every one of them back. That is '
           + 'the whole trick.',
      hints: [
        'RANK — the sum of the squares: Recruit at none, Private at one, Corporal at four, Sergeant at six. Twenty-four is the top.',
        'THE ROSTER — LOADOUT starts with whoever flew last time. Drag hands between STAYING HOME and the deck.',
        'XP — every dodge, every shot, every fire put out and every repair fills a square a little. Fights make veterans.',
        'THE CHAIR — rank is what a hand brings to the MESS if ever promoted: the level the captain starts at.',
        'COME HOME — a hand who dies takes every square with them. This run, nobody dies.',
      ],
      done: 'All of them home. That is what an old hand looks like — the young ones were watching.' },
    /* THE WALL: somebody of ours does not come home (jj 7.12 02:32: „śmierć zawsze w rozdziale THE WALL, ale naturalnie w
       misji"). Their people board (`boarders`); and if a won fight leaves nobody dead, the worst-hurt hand dies of the
       wounds (`mortal`, game.js `_storyMortal` — after a fight that hurt somebody, or the second won fight). Closed by a
       death (`needsDeath`). The hints: crew.js takeDamage (down 35%, Ship.BLEEDOUT_SECONDS), the body menu's BAG and SEARCH,
       basescreen MEMORIAL (buried on THE HILL, NOT RECOVERED). */
    { id: 'a2c8', n: 8, title: 'THE WALL', giver: 'mei', mission: 'courier',
      teaches: [], off: [], boarders: true, mortal: true, needsDeath: true,
      line: 'Not everybody comes home. Bring them home anyway.',
      brief: 'There is a wall in the dome with two thousand names scratched into it, from the people who built it. On the hill '
           + 'outside lie the ones who did not come back from the work. Sooner or later every crew loses somebody — I am sorry, '
           + 'I think it will be this run. When it happens, do not leave them out there. Bag them, bring them home, and Harold '
           + 'will see them buried on the hill, with a lantern.',
      hints: [
        'DOWN — a hand at no health may go down wounded first: get somebody to them before they bleed out.',
        'BAG — right-click the fallen: BAG. A body bag rides home in the hold.',
        'SEARCH — right-click the fallen: SEARCH. What they carried comes back to the hold.',
        'THE HILL — bodies brought home are buried on THE HILL (MEMORIAL). The ones left out there are NOT RECOVERED.',
      ],
      done: 'They are on the hill now, or their name is. Sit with me a while when you can — then go back out. They would tell you to.' },
    /* A NAME FOR THE CHAIR — the end of Act II: a long lane (MISSIONS.patrol), a page of the Chronicle when it closes
       (`page`, game.js), and the act's pay — THE CAPTAIN among it (moved here from Act I's, jj 7.12 04:27: „gracz powinien
       go dostać jako nagrodę w poprzednim akcie" — Act III is his). */
    { id: 'a2c9', n: 9, title: 'A NAME FOR THE CHAIR', giver: 'marcus', mission: 'patrol',
      teaches: [], off: [], page: true,
      line: 'Two sectors and whatever sits at the end — then a name for the chair.',
      brief: 'Harold and I have been talking about you. A crew needs somebody in the chair — somebody who gives the orders the '
           + 'crew cannot give themselves, and carries the weight of them afterwards. Fly one more long lane for us: two '
           + 'sectors, and whatever sits at the end of it. When you come back, there will be a name on that chair.',
      hints: [
        'THE CHAIR — a captain gives the orders: special orders, the knowledge that pays for them, a board of tablets and records.',
        'TWO SECTORS — the exit beacon of the first opens the second. Count the He2 for both.',
        'THE END OF THE LANE — something big waits at the last beacon. Beat it and come home.',
      ],
      done: 'Sit them down in the mess and let them look at the chair a while. Then put them in it. The rest of this story is theirs as much as yours.' },
  ];

  /* ACT III — THE CAPTAIN (update314, jj 7.12 06:31: „zrób całość od razu"; 6.12: „Akt III = kapitan: drzewko, rozkazy,
     specjalności"; 7.12 02:32: „trzeba uczyć karmy, tabletów, pieczęci"). The captain comes with Act II's pay; this act
     teaches what he is for, one thing a chapter: the chair and its knowledge, his path, his special orders, the tablets, Ma'at,
     papyri and seals (Act I's old chapter 7, back where it belongs), and a long lane to end it. Most chapters fly with a
     captain in the chair or not at all (`needsCaptain`, Base.crewRefusal). */
  const ACT3_CHAPTERS = [
    /* THE CHAIR: a captain in the chair, and an order given — paid in knowledge now (game.js `_payOrder` counts `orders`).
       The hints: basescreen LOADOUT (STAYING HOME), commander.js ROUTINE costs and refillKnowledge (a port, home), renderer's
       commander bar, the Book (B). */
    { id: 'a3c1', n: 1, title: 'THE CHAIR', giver: 'harold', mission: 'courier',
      teaches: [], off: [], needsCaptain: true, needsOrder: true,
      line: 'Somebody sits in the chair now. Let them give the word.',
      brief: 'Your crew flew on their own word long enough. Now somebody sits in the chair, and the crew waits for them: '
           + 'every order out of that chair is paid for in knowledge, and the pool is only so deep. Put your captain in the '
           + 'chair before you leave, and give the word out there — save their places, call them back, open the doors, '
           + 'whatever the fight wants. Then bring them all home.',
      hints: [
        'THE CHAIR — in LOADOUT, click your captain under STAYING HOME to put them in the chair.',
        'KNOWLEDGE — the pool every order is paid from: a routine order costs 1, BOARD 5. It fills again at a port and at home.',
        'HIS BAR — top left in a fight: their face, the knowledge left, a flat button for every special order and tablet.',
        'THE WORD — with a captain aboard the crew waits for the word: SAVE POS, RETURN, OPEN ALL, CLOSE ALL, BOARD, RECALL, RETREAT.',
        'THE BOOK — B opens it: what they know, the tablets, the records and the Chronicle.',
      ],
      done: 'The crew listened. That is the whole of the chair — the rest is knowing what to say.' },
    /* update345 (jj 16.12: „rozkazy nie powinny działać bez kapitana, zrób abordaż tutorial dopiero jak mamy kapitana"):
       BOARDING left Act I for Act III, right after THE CHAIR — BOARD and RECALL are the captain's orders, so the chapter
       flies with a captain in the chair (`needsCaptain`). Its id stays `ch5`, as the saves know it.
       update300 — BOARDING: once in the chapter their assault team comes for our airlock when the first enemy's
       hull is down to 70% (`boarders`, game.js `_storyBoarders`). Till then a new game cannot go across in a fight
       (BOARD refused; a wreck can always be walked) and a refused surrender does not storm us. The hints are the
       game's: BOARD is an order (commander, knowledge), the void has no air but for Pegasus, RECALL, the mercy
       prisoners in the carbonite cells. */
    { id: 'ch5', n: 2, title: 'BOARDING', giver: 'harold', mission: 'courier',
      teaches: ['boarding'], off: [], boarders: true, needsCaptain: true,
      line: 'Somebody always comes through a pressure door. Meet them.',
      brief: 'I dug regolith before I stood at this gate, and every miner knows one thing about a pressure door: '
           + 'sooner or later somebody comes through it. This run somebody will — their people, onto your deck. '
           + 'Meet them at the lock. Then, if you have the stomach for it, go over and knock on theirs. Phoenix '
           + 'does this for a living. You only have to come back.',
      hints: [
        'THEIR STORM — their assault team crosses to our airlock and breaks in. Put your fighters in the module behind it before they do.',
        'BOARD — select your people, then BOARD: they walk to our airlock, cross the void and smash into theirs. It is the captain\'s order: 5 knowledge.',
        'THE VOID — no air between the hulls: Pegasus people and robots cross unhurt; anybody else loses health every second out there.',
        'RECALL — select the ones on their deck and RECALL: they come home the way they went.',
        'PRISONERS — a beaten crew may beg for mercy. Take some of them into your cells, and keep the carbonite bay powered or they thaw.',
      ],
      done: 'You went over and you came back. Phoenix would hire you for that. Don\'t let them.' },
    /* THE CAPTAIN'S PATH: Marcus's word with the dock — a level more for the captain when the chapter is picked (`levelGift`,
       basescreen `_storyLevel`, Base.giftLevel); the contract flies with no point left unspent (`needsNoPoints`). The hints:
       commander.js mirror (crew XP → his), TREE_PATHS (their blurbs), TREE_SPEC_AT 6/12, TREE_MAX_PATHS 2, TREE_MAX_SPECS 4,
       knownSpecs (a crew 3/3 lit from day one). */
    { id: 'a3c2', n: 3, title: 'THE CAPTAIN\'S PATH', giver: 'marcus', mission: 'courier',
      teaches: [], off: [], needsCaptain: true, needsNoPoints: true, levelGift: true,
      line: 'A level up for your captain. Spend it before you leave.',
      brief: 'I put in a word at the dock for your captain, and the dock listened: they come back to you one level up. A level '
           + 'is a point, and a point is a step on their path — four paths, and none of them is wrong, but a captain who '
           + 'walks all four gets nowhere. Spend it before you leave. Then fly, and let the crew\'s work teach them the next one.',
      hints: [
        'LEVELS — every XP the crew earns, the captain earns too. Each level is a point to spend; 25 at the top.',
        'THE PATH — T on the map, or PATH on their card in the MESS: the points go there.',
        'FOUR PATHS — LEADERSHIP the crew, INTELLIGENCE the helm, the drive and the tablets, ENDURANCE a ship that holds, KNOWLEDGE the pool every order is paid from.',
        'SPECIALTIES — at 6 and 12 points in a path a big seal opens: a special order. The first costs a destiny tablet, the second a papyrus or a seal. Two paths at most, four in all.',
        'WHO THEY WERE — a skill they had at 3/3 in the crew is lit on their path from the first day.',
      ],
      done: 'A captain who knows where they are going. Most of them never decide — they just get older.' },
    /* SPECIAL ORDERS: a captain who knows one (`needsSpecial`), and one given in a fight (`needsSpecialOrder`, game.js
       `_giveOrder` counts `specialOrders`). The hints: commander.js COMMANDER_ORDERS (once a fight, its cost, what each does). */
    { id: 'a3c3', n: 4, title: 'SPECIAL ORDERS', giver: 'harold', mission: 'courier',
      teaches: [], off: [], needsCaptain: true, needsSpecial: true, needsSpecialOrder: true,
      line: 'An order only a captain can give. Give it when it counts.',
      brief: 'Any fool in the chair can say open the doors. A captain worth the chair has an order of their own — the one '
           + 'thing they learned so well they can make a whole crew do it at once. It costs more than the routine ones, and '
           + 'it comes once a fight. Wait for the moment it is worth it. Then give it.',
      hints: [
        'SPECIAL ORDERS — once a fight each, from the flat buttons on their bar. They cost more knowledge than a routine one.',
        'EVASIVE PATTERN, FLANK SPEED — the helm and the drive: harder to hit for a while; the jump spools twice as fast.',
        'FULL SALVO, BATTLE FURY — every gun charged at once; your people hit harder in a brawl.',
        'DAMAGE CONTROL, HULL SEAL — the hit modules back a level; every breach closed.',
        'FIRE SUPPRESSION, EMERGENCY BUBBLE — every fire out; the shield layers back up.',
      ],
      done: 'You waited for the moment, and it came. Most captains give it too early — once.' },
    /* DESTINY TABLETS: Marcus's tablet out of the salvage, a Golden Ratio I on the shelf when the chapter is picked
       (`tabletGift`, Base.giftItem); the contract flies with a tablet on the captain's board (`needsBoardTablet`) and closes
       when one was used in a fight (`needsTabletUse`, game.js `_useTablet` counts `tabletsUsed`). Till then a new game finds
       no tablet anywhere ('tablets'). The hints: chips.js (the board, the wall, the families, the quick bar, knowledge). */
    { id: 'a3c4', n: 5, title: 'DESTINY TABLETS', giver: 'marcus', mission: 'courier',
      teaches: ['tablets'], off: [], needsCaptain: true, needsBoardTablet: true, needsTabletUse: true,
      tabletGift: { key: 'tablet_golden_ratio_1', label: 'Golden Ratio I' },
      line: 'An old stone out of the salvage. Put it on the board and use it.',
      brief: 'This came in with the salvage: a stone the size of my hand, with a spiral cut into it so fine I cannot see the '
           + 'end of it. The old hands call them tablets. On a shelf it is a stone. On a captain\'s board it does something — '
           + 'for a few seconds, for a price. I put it on your shelf. Set it on your captain\'s board, and use it when the '
           + 'shots start coming.',
      hints: [
        'TABLETS — old stones with a power in them. On the captain\'s board they work; on the shelf they are stones.',
        'THE BOARD — at home, in the MESS: KIT on their card. Drag a tablet off the shelf onto the board.',
        'THE WALL — the board has a wall that walks with their karma: Sumerian tablets on one side, Egyptian on the other, neutral on either.',
        'USE — in a fight, click the tablet on their bar. It costs knowledge.',
        'GOLDEN RATIO — +5% evasion for 5 s at level I. Somebody has to be flying her.',
        'A STONE FOR A SEAL — a tablet on the shelf, or in the hold out there, also pays for the first specialty of a path (T).',
      ],
      done: 'The stone did what the old hands said it would. Do not ask me how. I fix engines.' },
    /* MA'AT: their crew begs for mercy in the chapter's first fight at a third of their hull (`mercy`, combat.js — whatever the
       odds), and the chapter closes when the captain's Ma'at moved (`needsKarma`, Commander.shift counts `karmaMoved`). The
       hints: commander.js KARMA, chips.js (the wall), Commander.recruitInterest, CombatManager.noQuarter. */
    { id: 'a3c5', n: 6, title: 'KARMA', giver: 'mei', mission: 'courier',
      teaches: [], off: [], needsCaptain: true, mercy: true, needsKarma: true,
      line: 'They will beg. What your captain does then is written down.',
      brief: 'In Egypt they weighed a heart against a feather — Ma\'at, the order of things — karma, we say. Out there nobody weighs anything, '
           + 'but everybody remembers. This run their crew will strike and beg you for their lives. Take what they offer and '
           + 'let them go, or finish them. I will not tell you which. I will only tell you that your captain carries it home, '
           + 'and the next crew you meet will have heard.',
      hints: [
        'THE SCALE — their karma, 0 to 100. Mercy and help move it up; killing the helpless, robbery, leaving people behind, down.',
        'THE WALL — where the wall stands on their tablet board follows their karma: a tablet on its far side goes dark.',
        'WHO SIGNS ON — hands at a bar care what your captain has done: a cruel name finds fewer.',
        'NO QUARTER — sink far enough and nobody surrenders to you any more.',
        'THEIR SURRENDER — this run they will beg. Take the tribute and let them go, or finish them.',
      ],
      done: 'The scale moved. It always does — the trick is knowing which way you want it to.' },
    /* PAPYRI AND SEALS (update301 as Act I's chapter 7; out with the captain in update310; Act III's sixth since update314 —
       the id stays `ch7`, so a save that flew it in Act I keeps it flown): Mei hands a seal over — OPEN HAND, on the
       commander's board when there is a cell for it, else in the hold (game.js `_storyRecord`), its recipe heard. Till then
       a new game finds no records: no drop, and no record or recipe at her café ('records'). The hints: chips.js
       RECORD_KINDS and finish.js. */
    { id: 'ch7', n: 7, title: 'PAPYRI AND SEALS', giver: 'mei', mission: 'courier',
      teaches: ['records'], off: [], record: 'open_hand', needsCaptain: true,
      line: 'What the dead wrote down. She kept one for you.',
      brief: 'Papyri and seals — what the dead wrote down, and they wrote it to be used. A papyrus ends a fight in '
           + 'fire; a seal ends it with their colours struck. I kept one for you: a seal, OPEN HAND. It is with your '
           + 'captain now, and how to use it is in your Book. Which way you lean is your business. The scale keeps '
           + 'count either way.',
      hints: [
        'RECORDS — a papyrus is Egypt\'s, an ECLIPSE: their ship goes up. A seal is Sumer\'s, a QUARTER: they strike their colours and hand over what they have.',
        'THE RECIPE — every record has one, in the Book (B) → RECORDS. Nothing in a fight tells you; you have to remember.',
        'FINISH — when their hull is down to its last points the screen says FINISH HER! Do what the recipe says and the record fires. It costs knowledge.',
        'KARMA — a papyrus moves the scale down, a seal moves it up. The wall on the captain\'s board walks with it; a record on its far side goes dark.',
        'THE BOARD — at home, in the MESS: KIT on their card. Drag records and tablets from the shelf onto the board.',
        'A RECORD FOR A SEAL — a papyrus or a seal also pays for the second specialty of a path: the side their karma cannot use goes first.',
      ],
      done: 'You used it, or you did not. Either way it is yours now — and the dead have more to say.' },
    /* THE SERPENT — the end of Act III: Apophis (MISSIONS.mothership, three sectors), a page of the Chronicle (`page`),
       and the act's pay. Apophis is Ma'at's old enemy, the serpent of chaos — the name is the game's own. */
    { id: 'a3c7', n: 8, title: 'THE SERPENT', giver: 'harold', mission: 'mothership',
      teaches: [], off: [], needsCaptain: true, page: true,
      line: 'Three sectors, and Apophis at the end of them.',
      brief: 'In old Egypt, Apophis was the serpent who tried to swallow the sun every night — chaos itself, the thing Ma\'at '
           + 'holds back. Somebody gave that name to the biggest station a warlord ever bolted together, three sectors out. '
           + 'The lanes past it have been closed for a year. Take your captain out there, give the orders, use what is on '
           + 'their board — and bring the crew home.',
      hints: [
        'THREE SECTORS — the longest lane. Pack He2, food and medkits for all three.',
        'APOPHIS — a station, not a ship: her parts fight on their own. Take her guns first.',
        'THE CAPTAIN — the special order, the tablets, the knowledge: this is what they are for.',
      ],
      done: 'The serpent is scrap, and the lanes are open. Your captain will tell this one for the rest of their life.' },
  ];

  /* ACT IV — WANTED AND PIRATES (update316, jj 7.12 08:21: „Wanted i piraci"; 06:31: „całość od razu"). The marshal's board
     and the men on it — what update64–update166 built, one thing a chapter: the board and a hunt, a man taken alive, the
     Penal Block, a crook's bargain, a man who got out once, and the warlord at the end of every Border Patrol. Every
     chapter flies the Border Patrol: the Courier Run carries no posters (MISSIONS.courier.noWanted).
     A chapter with a `poster` pins its man on the board when it is picked (basescreen `_storyPoster`, Save.pinStoryPoster;
     id `posterId(ch)`), and the map seats him in every sector of its contract (map.js
     `_seatWanted`, `storyPoster`; met or not, till he is taken) — the warlord's (`boss`) is the carrier at the end instead (game.js `_seatWarlord`). */
  const ACT4_CHAPTERS = [
    /* THE BOARD: the marshal pins Jory Venn up; the contract flies with his hunt taken (`needsHunt`, Base.crewRefusal) and
       closes when he was met (`needsMet`, game.js `_seatWantedPirate` counts `wantedMet`). The hints: basescreen
       `_drawWanted` (four posters, his file, HUNT HIM, two hunts, GIVE UP), map.js (the hunted man first, the crosshair),
       game.js `_spawnEnemy` (two different guns, a bubble), `_maybeNegotiate` (the toll — never on his node). */
    { id: 'a4c1', n: 1, title: 'THE BOARD', giver: 'marshal', mission: 'patrol',
      teaches: [], off: [], poster: { name: 'Jory Venn', race: 'terra', level: 3 }, needsHunt: true, needsMet: true,
      line: 'A new name on my board. Take the bounty on him — then go and look at him.',
      brief: 'Every name on my board is somebody the yard wants brought in — four at most, and each one works one contract. '
           + 'This morning I pinned up a new one: Jory Venn, a small man with a fast ship, out on the Border Patrol. Read his '
           + 'file. Take the bounty on him — the board calls it a hunt — and your map will put a crosshair over him. Then go '
           + 'out there and look him in the eye.',
      hints: [
        'THE WANTED BOARD — ARCHIVE → WANTED: six posters at most. Click one for his file: his house, his level, his price, his contract.',
        'THE HUNT — HUNT HIM takes the bounty on him. Two hunts at once at most; GIVE UP THE HUNT lets one go.',
        'THE CROSSHAIR — on his contract\'s map a man you hunt takes the poster\'s node first, and wears the crosshair.',
        'HIS SHIP — a wanted man flies two different guns, a laser and a missile launcher, and a bubble if he had none.',
        'THE TOLL — the Syndicate may hail you for a toll: pay, hand somebody over, or refuse. A wanted man never asks — his node is a fight.',
      ],
      done: 'You looked at him. Most hunters never get that far. Next time, bring one back.' },
    /* COLD SLABS: Marcus fits a carbonite bay (`moduleGift`, update315's `_storyModule`); the contract flies a hull with one
       (`needsModule`) and closes when a man off the board went into a slab (`needsTakenAlive`, game.js `_lockUpCommander`
       counts `wantedCaught`). The hints: systems.js carbonite (a slab a level, a unit a slab), game.js the cleared decks
       (`_enemyCrewAliveCount`, the door only with a free cell), ship.js `prisonerTick` (ESCAPE_SECONDS 25), save.js
       `reWanted` (+2 levels, ×1.5), base.js the bounty office and the intake. */
    { id: 'a4c2', n: 2, title: 'COLD SLABS', giver: 'marcus', mission: 'patrol',
      teaches: [], off: [], moduleGift: { type: 'carbonite', hull: 'hauler' }, needsModule: 'carbonite',
      poster: { name: 'Mags Orlo', race: 'phoenix', level: 4 }, needsTakenAlive: true,
      line: 'A carbonite bay in her free compartment. Bring one back breathing.',
      brief: 'The marshal pays twice as much for a man who can still talk. So I fitted you a carbonite bay: a slab a level, a '
           + 'unit of power a slab, and time stops for whoever is inside. Clear his decks — when nobody of his is left standing, '
           + 'their commander puts his sidearm down and offers himself. Put him in a slab. Then keep the power on, because a '
           + 'slab that goes warm is a door he starts working.',
      hints: [
        'CARBONITE — one slab a level, one unit of power a slab. A man in a slab is in a cell.',
        'CLEAR HIS DECKS — every one of his people dead or down — boarding, fire, no air — and he strikes and offers himself.',
        'THE CELL DOOR — "Take him prisoner" comes only with a slab free. No free slab, no offer.',
        'KEEP IT POWERED — a slab without power thaws: he works the door, and 25 seconds later he runs for the airlock. Shut a door on him.',
        'OUT OF THE AIRLOCK — he goes back on the board: two levels more, a harder ship, and his price ×1.5.',
        'THE BOUNTY OFFICE — at home a man brought in alive pays his full price. So does the Penal Block\'s intake, out there.',
      ],
      done: 'In a slab, and breathing. The marshal will want to shake your hand. Let him.' },
    /* THE PENAL BLOCK: the court's convict in a slab at launch (`job` kind 'convict', Base.launch; game.js `_boardConvicts`),
       signed in at the Penal Block's intake (`needsJob`, Base.handOver). The block stands in the last sector but one
       (map.js `prisonSector`), the warden's secret in the last (`secretSector`). The hints: prisonview.js (INTAKE,
       INTERROGATION, THE WARDEN), game.js `_updatePrison`. */
    { id: 'a4c3', n: 3, title: 'THE PENAL BLOCK', giver: 'harold', mission: 'patrol',
      teaches: [], off: [], moduleGift: { type: 'carbonite', hull: 'hauler' }, needsModule: 'carbonite', needsJob: true,
      job: { kind: 'convict', client: 'Luna Penal Authority', convicts: [{ name: 'Dag Morrow', race: 'terra' }], port: 'prison', pay: 140 },
      line: 'One convict, frozen, for the Penal Block. Sign him in.',
      brief: 'Eleven years I checked papers at a gate, and I can tell you where the men without the right ones go: the Penal '
           + 'Block. It sits out on the lane, a hull like any other with a lift in the middle. The court has a man for it — '
           + 'Dag Morrow, frozen in your slab from the moment you leave. Keep him cold, dock at the block, and sign him in. '
           + 'While you are there, talk to the warden. He sells what he knows.',
      hints: [
        'THE BLOCK — a node of its own: in the first sector of a two-sector contract, the second of three.',
        'INTAKE — signs in the court\'s convicts (the job pays when the last is in) — and the men you caught, at the full bounty, there and then.',
        'INTERROGATION — one of your captives, an hour in the back room: every lane of the sector on your map. Once a visit; he is signed in after.',
        'THE WARDEN — for CC he marks the places on your chart you have not seen — and something hidden off the lanes in the next sector.',
        'THE CONVICT — he rides frozen. A slab gone warm, he works the door; out of the airlock, and the job has failed.',
      ],
      done: 'Signed for. The court does not say thank you. I am saying it for them.' },
    /* A CROOK'S BARGAIN: Cass Dorrin hails before the fight — in this contract whatever the captain's name (`parley`, game.js
       `_parleyRefusal`); the contract flies with a captain (`needsCaptain`) and closes when the channel was answered
       (`needsParley`, `_maybeParley` counts `parleys`). The hints: game.js `_maybeParley` / `_openBlackMarket`
       (Commander.pirateWillDeal — the port surcharge band; CON_A_CROOK +5). */
    { id: 'a4c4', n: 4, title: 'A CROOK\'S BARGAIN', giver: 'mei', mission: 'patrol',
      teaches: [], off: [], poster: { name: 'Cass Dorrin', race: 'aquarius', level: 4 }, parley: true, needsCaptain: true, needsParley: true,
      line: 'He will open a channel and offer you a deal. Answer him.',
      brief: 'Not every name on that board wants to shoot you. Some of them would rather sell you something — out of a hold '
           + 'full of things that used to be somebody else\'s. Usually they only talk to captains whose name is already '
           + 'dirty. This one will talk to yours. Listen to him. Trade, refuse, or say yes and open fire — I will not tell you '
           + 'which. The scale will.',
      hints: [
        'THE CHANNEL — a wanted man may hail you before the fight: usually only a captain the honest ports already charge extra.',
        'TRADE — his hold opens like a port\'s. The meeting is spent: he sails off with his price still on him.',
        'REFUSE — the fight you came for.',
        'ACCEPT AND STRIKE — say yes, then shoot: his shields are down while he talks. +5 karma — a crook conned a crook.',
        'THE CHAIR — only a captain answers a channel. Fly it with one.',
      ],
      done: 'You answered him. Whatever you said, he will tell the others.' },
    /* HE GOT OUT: Hollis Krane, who slipped a brig once (`poster.escapes`: save.js `_harden` — two levels more, ×1.5); his
       node is a hard fight (game.js `_startCombat`, `_spawnEnemy`: a heavy laser, a missile launcher, two layers). The
       contract closes when he is taken — alive into a slab or his body into the hold (`needsBroughtIn`: `wantedCaught`,
       `wantedBagged`). The hints: game.js `_bagCommander` (two places), `_onWin`, KILL_HELPLESS −10. */
    { id: 'a4c5', n: 5, title: 'HE GOT OUT', giver: 'harold', mission: 'patrol',
      teaches: [], off: [], poster: { name: 'Hollis Krane', race: 'pegasus', level: 5, escapes: 1 }, needsBroughtIn: true,
      line: 'He slipped a brig once. Bring him in — alive or in a bag.',
      brief: 'A hunter caught Hollis Krane last winter and let his slab go warm on the way home. Krane worked the door, ran '
           + 'for the lock, and was gone. Now he is back on the board — dearer, and harder: a man who got away once spends '
           + 'the time on a better ship and better people. He knows what a cell is. Bring him in alive if you can. If you '
           + 'cannot, the yard pays half for the body.',
      hints: [
        'ESCAPED — every escape: two levels more and his price ×1.5. His node is a hard fight: a heavy laser, a missile launcher, two shield layers.',
        'ALIVE — clear his decks, and a slab free: the full price.',
        'THE BODY — blow his ship apart and his body goes into your hold: two places, half the price. No room, and it stays out there.',
        'FINISH HIM — when he strikes you may finish him instead: the body, and −10 karma. A ship still shooting at you costs nothing to blow up.',
      ],
      done: 'He will not get out of this one. The board is a name shorter.' },
    /* THE WARLORD — the end of Act IV: Rakh in the chair of the carrier that ends every Border Patrol (BOSS_VARIANTS.carrier
       'Rakh’s Carrier'), his poster on the boss and not on a node (`poster.boss`, game.js `_seatWarlord`); a boss never
       strikes (combat.js: no surrender for the boss's AI, no offer while BossManager runs), so he comes home in a bag
       (`_bagWantedCommander` on the boss's defeat). A page of the Chronicle (`page`), and the act's pay. */
    { id: 'a4c6', n: 6, title: 'THE WARLORD', giver: 'marshal', mission: 'patrol',
      teaches: [], off: [], poster: { name: 'Rakh', race: 'terra', level: 10, bounty: 800, boss: true }, page: true,
      line: 'Rakh. The end of every Border Patrol. His name is on my board now.',
      brief: 'You have met his carriers at the end of every Border Patrol you flew — always his carrier, never him. The yard '
           + 'has had enough: Rakh himself is on my board, at the biggest price it has ever posted. This time he sits in the '
           + 'chair of that carrier. I have it from three people who would not lie to me twice. Warlords do not strike their '
           + 'colours. Bring me his body.',
      hints: [
        'THE WARLORD — his poster has no node on the map: he is the carrier at the end of the second sector.',
        'NO SURRENDER — a warlord never strikes. It ends when his carrier does.',
        'HIS BODY — two places in the hold, or it stays out there. The bounty office pays half his price for it.',
        'THE LONG LANE — two sectors and a carrier at the end: He2, food, medkits and missiles for all of it.',
      ],
      done: 'Rakh is finished, and the lane is quiet — for a while. The end of the fourth part of this story.' },
  ];

  /* THE ACTS (update311): which chapters are whose, and whether an act is written to its end. Act I is; its last chapter
     ends it (THE END OF ACT I, its pay). Act II is being written: its last chapter so far is not its end. */
  const ACTS = [
    { n: 1, roman: 'I',  chapters: CHAPTERS,      complete: true,  of: CHAPTERS.length },
    { n: 2, roman: 'II', chapters: ACT2_CHAPTERS, complete: true,  of: 9 },     // written to its end (update313)
    { n: 3, roman: 'III', chapters: ACT3_CHAPTERS, complete: true, of: 8 },     // the captain's act (update314); BOARDING its 2nd (update345)
    { n: 4, roman: 'IV', chapters: ACT4_CHAPTERS, complete: true, of: 6 },      // wanted and pirates (update316)
  ];
  /** Every chapter written, in the order they are flown. */
  const ALL = ACTS.flatMap(a => a.chapters);

  /* ══ ACTS II–IV AS MISSIONS TOO, AND THE PEOPLE COME BACK (update323, jj 12.12 23:26: „na razie róbmy następne") ══
   * The same three things as Act I's (STAGES above). The moon's people met in Act I turn up again where their house
   * has business, and remember what you did: an `after` key `ch1.beat=okon` reads Act I's answers (`picks`), a bare
   * key the chapter's own call on the way. A long contract's place is in its first sector (`sector: 1`) — the boss
   * sits at the end of the last; THE SERPENT's in the second. */
  const STAGES_LATER = {
    /* ── ACT II — THE CREW ── */
    a2c1: {
      beat: { title: 'A Stowaway', who: { name: 'Tobi Sarn', role: 'kitchen hand · Aquarius · stowaway', race: 'aquarius' },
        text: 'Your loader finds him behind the ration crates: a kitchen boy off an Aquarius barge, sixteen at most, who '
            + 'climbed in at the dock because he wanted to see the sky once. He says he can cook. He says he can learn anything else.',
        choices: [
          { key: 'kept', label: 'Let him stay — sign him on', crew: true },
          { key: 'sent', label: 'Put him off at the next port' },
        ] },
      goal: { place: 'MINERS\' HALL HADLEY', who: { name: 'Nell Kirov', role: 'hiring boss · Hadley · Terra', race: 'terra' },
        text: 'Hadley hall. Harold said you are building a crew. Every hand worth signing came through a hall like this once. '
            + 'Buy my people a round and they will tell every bar on the lane your ship is a good berth. Or take my list — '
            + 'names, houses, who drinks.',
        after: { kept: { line: 'And you signed on a stowaway kitchen boy? Ha. That one will be talked about in every hall by morning.', pay: { scrap: 20 } } },
        choices: [
          { key: 'round', label: 'Buy the hall a round (20 CC)', pay: { scrap: -20 }, said: 'The hall drinks to your ship. Somebody writes her name on the board by the door.' },
          { key: 'list', label: 'Take her list of good hands', pay: { cargo: [['data_core', 1]] } },
        ] },
      doneBy: { round: 'Hadley drank to your ship. The bars will know her name.', list: 'Nell Kirov\'s list is in your hold — read it before the next bar.',
                kept: 'And a kitchen boy who stowed away is crew now. Feed him.', sent: 'And the stowaway went back to his barge.' },
    },
    a2c2: {
      goal: { place: 'OKON\'S CLAIM', who: { name: 'Pell Okon', role: 'prospector · Terra', race: 'terra' },
        text: 'Okon\'s claim. Marcus sent you a kid who knows nothing? Good — that is the only kind worth teaching. Leave the '
            + 'kid with me for an hour at the drill and they will come back knowing which end bites. Or take a sack of my ore and go.',
        after: { 'ch1.beat=okon': { line: 'And I have not forgotten who gave me a cell when the sun was coming over the ridge. Take this too.', pay: { tankFuel: 2 } } },
        choices: [
          { key: 'drill', label: 'Let the kid work the drill for an hour', pay: { hull: 3 }, said: 'The kid comes back grey with dust and grinning. Okon\'s crew patched your plating while they waited.' },
          { key: 'ore', label: 'Take a sack of his ore', pay: { cargo: [['he3_ore', 3]] } },
        ] },
      doneBy: { drill: 'Pell Okon taught the kid which end bites. So did the drill.', ore: 'Okon\'s ore is good ore. He says hello.' },
    },
    a2c3: {
      beat: { title: 'Four Houses Arguing', who: { name: 'Dess Halloran', role: 'trader · no house', race: 'pegasus' },
        text: 'A trader on the open band, laughing: a Terra hauler and an Aquarius tanker are shouting at each other over who '
            + 'has the right of way, and a Phoenix cutter is on her way to settle it the Phoenix way. Want to see four houses '
            + 'in one lane? Tune in. Or pay me ten CC and I will tell you which lane is quiet.',
        choices: [
          { key: 'listened', label: 'Listen in on the quarrel', said: 'Terra wants the lane, Aquarius has the water, Pegasus owns the relay, and Phoenix fines everybody. Your crew argues about it all the way out.' },
          { key: 'quiet', label: 'Pay 10 CC for the quiet lane', scrap: -10, pay: { tankFuel: 1 }, said: 'The quiet lane is shorter, too.' },
        ] },
      goal: { place: 'TRADE CROSS MERIDIAN', who: { name: 'Odile Vance', role: 'cross warden · Meridian · Pegasus', race: 'pegasus' },
        text: 'Meridian, where four lanes cross and four houses pretend to get along. Three houses on one ship? I want to see '
            + 'that. Let your people work my docks an hour — each one to what their house does best — and I pay by the hour. '
            + 'Or take the warden\'s fee and fly.',
        choices: [
          { key: 'docks', label: 'Let your three houses work the docks', pay: { scrap: 60 }, said: 'The Terra hand lifts, the Aquarius one cooks for the dockers, the Pegasus one fixes the relay. Odile pays for all three.' },
          { key: 'fee', label: 'Take the fee and fly', pay: { scrap: 35 } },
        ] },
      doneBy: { docks: 'At Meridian your three houses worked as one. Odile Vance said she had never seen it.', fee: 'Meridian paid its fee.',
                listened: 'And your crew is still arguing about who had the right of way.' },
    },
    a2c4: {
      goal: { place: 'WATCH POST ARGUS', who: { name: 'Ilka Brandt', role: 'commander · Argus · Phoenix', race: 'phoenix' },
        text: 'Argus again. You carry Phoenix steel now — I signed that licence myself. Show me your people can hold it: '
            + 'an hour on my range, and I give you what they shoot well with. Or take the range fee back and go.',
        after: { 'ch5.beat=defied': { line: 'The courier who told the Syndicate no on an open channel. My people still talk about it.', pay: { scrap: 30 } },
                 'ch5.beat=paid': { line: 'And no Syndicate money this time, I hope.' } },
        choices: [
          { key: 'range', label: 'An hour on the Phoenix range', pay: { cargo: [['medkit', 1]] }, said: 'Brandt: “They shoot straight. Take a medkit — for the ones who do not.”' },
          { key: 'refund', label: 'Take the range fee back', pay: { scrap: 40 } },
        ] },
      doneBy: { range: 'Brandt saw your people on her range. Phoenix approves — for now.', refund: 'Argus paid you back the range fee. Brandt did not say goodbye.' },
    },
    a2c5: {
      beat: { title: 'Hungry Miners', who: { name: 'Gil Toma', role: 'crawler crew · Terra', race: 'terra' },
        text: 'Crawler Nine, Terra. We have been out here eleven days on a six-day job and the last ration went yesterday. '
            + 'Anything you can spare, courier. We will pay in what we dug — it is all we have.',
        choices: [
          { key: 'fed', label: 'Pass them a crate of food', pay: { cargo: [['he3_ore', 2]] }, said: 'They send back two sacks of ore and a cheer you can hear through the hull.' },
          { key: 'passed', label: 'Nothing to spare — fly on' },
        ] },
      goal: { place: 'SEED BARGE LOTUS', who: { name: 'Ruth Abara', role: 'captain · Lotus · Aquarius', race: 'aquarius' },
        text: 'Lotus again. Mei says somebody of yours is hurt. My medic owes Mei a favour: she will restock your kit and look '
            + 'over whatever dressings your people put on. Or take a crate of bread for the road.',
        after: { 'ch2.goal=lent': { line: 'And your little cat cleaned my vault three. The kitchen has not forgotten.', pay: { cargo: [['field_meal', 2]] } },
                 fed: { line: 'And you fed Crawler Nine on the way? Gil Toma is my cousin\'s boy. Aquarius looks after its own — and those who do.', pay: { scrap: 30 } } },
        choices: [
          { key: 'broth', label: 'Let her medic restock your kit', pay: { hull: 2, cargo: [['medkit', 1]] }, said: 'Ruth\'s medic restocks your kit and checks the dressings your people put on. “Good work,” she says. “Whoever did that.”' },
          { key: 'bread', label: 'Take the bread for the road', pay: { cargo: [['ration_pack', 4]] } },
        ] },
      doneBy: { broth: 'Ruth Abara\'s medic restocked your kit and said your people did good work.', bread: 'The Lotus gave you bread for the road.',
                fed: 'And Crawler Nine ate because you stopped.', passed: 'And Crawler Nine went hungry. Somebody else fed them, I hope.' },
    },
    a2c6: {
      beat: { title: 'Kestrel Calling', who: { name: 'Ines Varga', role: 'relay keeper · Kestrel · Pegasus', race: 'pegasus' },
        text: 'Kestrel Relay. Somebody is asking the far relays about your passenger — where she sits, which port. No name. '
            + 'I can scramble your transponder for the rest of the run. It costs me a favour, and you a little air for the '
            + 'extra cooling.',
        after: { 'ch1.goal=dish': { line: 'You helped me hang that dish. I owe you more than a scramble.' } },
        choices: [
          { key: 'scrambled', label: 'Scramble the transponder', said: 'Your ship goes quiet on every relay this side of the ridge.' },
          { key: 'open', label: 'Keep it open — nothing to hide' },
        ] },
      goal: { place: 'SURVEY POST ALBEDO', who: { name: 'Dr. Ansel Pike', role: 'post director · Albedo · Council', race: 'pegasus' },
        text: 'Albedo, Council survey post. Our surveyor is aboard? Alive? Thank you. She says you did not ask her a single '
            + 'question. The Council notices that. Name a price for your silence — or take the Council\'s thanks.',
        after: { scrambled: { line: 'And somebody scrambled your transponder halfway here. Whoever did it — the Council thanks them too.', pay: { scrap: 30 } } },
        choices: [
          { key: 'thanks', label: 'Take the Council\'s thanks', pay: { cargo: [['survey_probe', 1]] } },
          { key: 'price', label: 'Name a price', pay: { scrap: 70 }, said: 'Pike pays without blinking. He writes something down after.' },
        ] },
      doneBy: { thanks: 'The Council thanked you. That is worth more than it sounds.', price: 'The Council paid your price. It also wrote your name down.',
                scrambled: 'And Ines Varga hid you from whoever was asking.' },
    },
    a2c7: {
      beat: { title: 'The Bellows Again', who: { name: 'Juno Reyes', role: 'air tug Bellows · Pegasus', race: 'pegasus' },
        text: 'Bellows. Courier — you are flying with an old hand this time? Then you know what I am going to say: top the tank '
            + 'up before you need it. Twenty CC, two hundred litres.',
        after: { 'ch3.beat=bought': { line: 'You listened last time. There is a little extra in your tank already, whatever you decide.', pay: { tankAir: 50 } } },
        choices: [
          { key: 'bought', label: 'Pay 20 CC — fill the tank', scrap: -20, pay: { tankAir: 200 } },
          { key: 'declined', label: 'Your old hand says we are fine' },
        ] },
      goal: { place: 'VETERANS\' DOCK RIDGEBACK', who: { name: 'Sergeant Oda Fenn', role: 'harbour master · Ridgeback · retired Phoenix', race: 'phoenix' },
        text: 'Ridgeback, where old hands drink. You brought a Corporal? Let them tell my people how you fly — and let your '
            + 'young ones listen to mine. Or take a crate of what old hands carry and go.',
        choices: [
          { key: 'stories', label: 'An evening of old hands\' stories', pay: { scrap: 30 }, said: 'Your young ones listen till the lights go down. Fenn\'s people pay the tab.' },
          { key: 'crate', label: 'Take the old hands\' crate', pay: { cargo: [['medkit', 1], ['plating', 1]] } },
        ] },
      doneBy: { stories: 'Ridgeback\'s old hands talked till morning. Your young ones listened.', crate: 'Fenn\'s crate: a medkit and a sheet of plating. Old hands carry both.' },
    },
    a2c8: {
      goal: { place: 'THE LANTERN BUOY', who: { name: 'Brother Ilan', role: 'keeper of the buoy · no house', race: 'aquarius' },
        text: 'The Lantern Buoy. Haulers stop here to light one for the ones they lost. If somebody of yours did not come '
            + 'home, light one — it costs nothing but the stopping. Or leave a gift for the buoy\'s keeping and fly on.',
        choices: [
          { key: 'lantern', label: 'Light a lantern', said: 'A small light goes up on the buoy, among hundreds. Nobody aboard says anything for a while.' },
          { key: 'gift', label: 'Leave 20 CC for the buoy', pay: { scrap: -20 }, said: 'Brother Ilan writes your ship\'s name in the book of the buoy.' },
        ] },
      doneBy: { lantern: 'You lit a lantern at the buoy. Harold will light another on the hill.', gift: 'Your ship\'s name is in the book of the Lantern Buoy.' },
    },
    a2c9: {
      beat: { title: 'Rakh\'s Toll', who: { name: 'a toll cutter', role: 'Rakh\'s colours', race: 'terra', hostile: true },
        text: 'This lane is Rakh\'s again, courier. Thirty CC toll, or we take it off your hull.',
        choices: [
          { key: 'paid', label: 'Pay the 30 CC', scrap: -30 },
          { key: 'fought', label: 'Take it off their hull instead', combat: 'normal' },
        ] },
      goal: { place: 'OUTPOST LAST LIGHT', sector: 1, who: { name: 'Kade Moreno', role: 'deputy · Last Light · the yard', race: 'terra' },
        text: 'Last Light. You again — the yard said you would be back. Rakh\'s people are on the lane again, the way they '
            + 'always come back. Fill your cells here, or take my new charts.',
        after: { 'ch6.beat=escort': { line: 'Mara Quill sends her love. Her convoy runs every week now.', pay: { scrap: 30 } },
                 fought: { line: 'And you took a toll cutter apart on the way in. The outpost cheered.', pay: { tankFuel: 1 } } },
        choices: [
          { key: 'fuel', label: 'Fill the cells', pay: { tankFuel: 3 } },
          { key: 'charts', label: 'Take the new charts', pay: { cargo: [['survey_probe', 1]] } },
        ] },
      doneBy: { fuel: 'Last Light filled your cells again.', charts: 'You flew the second sector on Moreno\'s charts.', fought: 'And Rakh\'s toll cutter will not ask anybody for a toll again.', paid: 'And Rakh\'s men took your thirty CC.' },
    },
    /* ── ACT III — THE CAPTAIN ── */
    a3c1: {
      goal: { place: 'AIR STATION ZEPHYR', who: { name: 'Teodor Lind', role: 'station chief · Zephyr · Pegasus', race: 'pegasus' },
        text: 'Zephyr. So there is somebody in your chair now. A Pegasus station chief learns to tell a captain by the first '
            + 'order out of their mouth. Let your captain dock her by hand, and I will know. Or take the station\'s welcome and go.',
        after: { 'ch3.goal=patched': { line: 'You let my people patch you once. The rule still stands.', pay: { hull: 3 } } },
        choices: [
          { key: 'hand', label: 'Let the captain dock her by hand', pay: { tankAir: 200 }, said: 'Lind: “Smooth. That one will do.” He tops up your tank himself.' },
          { key: 'welcome', label: 'Take the welcome and go', pay: { scrap: 30 } },
        ] },
      doneBy: { hand: 'Teodor Lind watched your captain dock by hand. He says that one will do.', welcome: 'Zephyr welcomed your captain.' },
    },
    a3c2: {
      goal: { place: 'DEEPCUT MINE HEAD', who: { name: 'Bram Kessler', role: 'foreman · Deepcut · Terra', race: 'terra' },
        text: 'Deepcut. A captain with a new point spent? Terra likes a captain who knows where they are going. Come down the '
            + 'shaft and see how a pit is run — or take the shift\'s pay for the lift.',
        after: { 'ch8.goal=report': { line: 'Your carrier report is still pinned up in the canteen.', pay: { scrap: 20 } } },
        choices: [
          { key: 'shaft', label: 'Go down the shaft', pay: { cargo: [['he3_ore', 3]] }, said: 'Kessler gives your captain a hard hat and three sacks to carry up.' },
          { key: 'pay', label: 'Take the shift\'s pay', pay: { scrap: 40 } },
        ] },
      doneBy: { shaft: 'Your captain went down the Deepcut shaft and came up with ore.', pay: 'Deepcut paid the lift.' },
    },
    a3c3: {
      beat: { title: 'An Order Too Many', who: { name: 'Lt. Corwin Ash', role: 'Phoenix cutter Brand', race: 'phoenix' },
        text: 'Phoenix cutter Brand. Your captain is the one with the special order everybody talks about? Prove it: a '
            + 'practice run against my cutter, live fire, low charge. Or decline, and I log you as a rumour.',
        choices: [
          { key: 'sparred', label: 'Spar with the cutter', combat: 'normal' },
          { key: 'declined', label: 'Decline — save it for the real thing' },
        ] },
      goal: { place: 'SLAGPIT ARSENAL', who: { name: 'Ada Penn', role: 'quartermaster · Slagpit · Terra', race: 'terra' },
        text: 'Slagpit. A captain with an order of their own needs a crew that keeps up with it. I can refit a rack for you, '
            + 'or pay for the brass you bring back.',
        after: { 'a1ar.beat=raider': { line: 'You are the one who put a missile through a raider\'s bubble. The pit still talks about it.' },
                 sparred: { line: 'And you sparred with a Phoenix cutter on the way. Corwin Ash called ahead. He was impressed.', pay: { scrap: 30 } } },
        choices: [
          { key: 'rack', label: 'Refit a rack of missiles', pay: { cargo: [['missile_rack', 1]] } },
          { key: 'brass', label: 'Sell her the brass', pay: { scrap: 45 } },
        ] },
      doneBy: { rack: 'Ada Penn refitted your rack.', brass: 'Terra bought your brass back.', sparred: 'And a Phoenix lieutenant knows your captain\'s name now.' },
    },
    a3c4: {
      goal: { place: 'HALO YARD', who: { name: 'Sana Morrow', role: 'generator tech · Halo · Pegasus', race: 'pegasus' },
        text: 'Halo. Marcus says your captain carries an old stone on their board now. I have seen two in my life. Let me look '
            + 'at the spiral — I will not touch it — and I will tune your bubble for the trouble. Or take a sheet of plating.',
        after: { 'a1sh.goal=tuned': { line: 'Your generator still holds my tuning. Good.' } },
        choices: [
          { key: 'look', label: 'Let her look at the stone', pay: { hull: 4 }, said: 'Sana looks for a long time and says only: “Somebody cut that with a hand steadier than any machine.”' },
          { key: 'plating', label: 'Take a sheet of plating', pay: { cargo: [['plating', 1]] } },
        ] },
      doneBy: { look: 'Sana Morrow looked at the stone and said nothing more about it. Neither will I.', plating: 'Halo plating in your hold.' },
    },
    a3c5: {
      beat: { title: 'Mara Quill Again', who: { name: 'Mara Quill', role: 'water convoy · Aquarius', race: 'aquarius' },
        text: 'Courier — captain, now? Mara Quill. The convoy is fine. The ones who robbed us last year are not: they are '
            + 'sitting dead in the water two lanes over, out of He2, begging on every band. I want to know what your captain does.',
        after: { 'ch6.beat=escort': { line: 'You pulled Rakh\'s raider off my tail once. I trust your captain to do the right thing — whatever that is.' } },
        choices: [
          { key: 'told', label: '“We help whoever asks.”', said: 'Mara is quiet for a moment. “Then you are better than me.”' },
          { key: 'silent', label: 'Say nothing' },
        ] },
      goal: { place: 'THE LANTERN BUOY', who: { name: 'Brother Ilan', role: 'keeper of the buoy · no house', race: 'aquarius' },
        text: 'The Lantern Buoy. A captain whose scale moved on the way here — I can hear it in how your crew talks. Nobody '
            + 'judges here. Light a lantern for whoever you met, or leave something for the buoy.',
        choices: [
          { key: 'lantern', label: 'Light a lantern for them', said: 'One more small light on the buoy.' },
          { key: 'gift', label: 'Leave 20 CC for the buoy', pay: { scrap: -20 } },
        ] },
      doneBy: { lantern: 'Your captain lit a lantern at the buoy.', gift: 'Your captain left something for the buoy.' },
    },
    ch7: {
      goal: { place: 'ARCHIVE VAULT CALLISTRA', who: { name: 'Archivist Wen', role: 'keeper of records · no house', race: 'aquarius' },
        text: 'Callistra archive. You carry a seal? Then you carry somebody\'s last words. I will not ask whose. I can copy the '
            + 'recipe into the archive, so it outlives your captain. Or sell you a blank page for your own words.',
        choices: [
          { key: 'copied', label: 'Let her copy the recipe', pay: { scrap: 30 }, said: 'Wen copies it by hand. The archive pays for every page it keeps.' },
          { key: 'page', label: 'Buy a blank data page', pay: { scrap: -10, cargo: [['data_core', 1]] } },
        ] },
      doneBy: { copied: 'The Callistra archive keeps your seal\'s recipe now.', page: 'A blank page in your hold. Write it carefully.' },
    },
    a3c7: {
      beat: { title: 'The Last Free Lane', who: { name: 'Juno Reyes', role: 'air tug Bellows · Pegasus', race: 'pegasus' },
        text: 'Bellows. You are flying at Apophis? Then you will want every litre. No charge this time. Pegasus wants that '
            + 'lane open more than anybody.',
        choices: [
          { key: 'took', label: 'Take the air — and thank her', pay: { tankAir: 300 } },
          { key: 'paid', label: 'Pay her anyway (20 CC)', scrap: -20, pay: { tankAir: 300 }, said: 'Juno: “Stubborn. Fine. Come back alive and I will owe you.”' },
        ] },
      goal: { place: 'PHOENIX FORWARD BASE KITE', sector: 2, who: { name: 'Ilka Brandt', role: 'commander · forward base Kite · Phoenix', race: 'phoenix' },
        text: 'Kite, the last Phoenix base before Apophis. I asked for this posting. If your captain is going in, Phoenix '
            + 'goes in behind you — or at least, Phoenix fills your racks. Or your cells. Pick.',
        after: { 'ch5.beat=defied': { line: 'The courier who told the Syndicate no. Of course it is you.', pay: { scrap: 40 } } },
        choices: [
          { key: 'racks', label: 'Fill the racks', pay: { cargo: [['missile_rack', 1]] } },
          { key: 'cells', label: 'Fill the cells', pay: { tankFuel: 3 } },
        ] },
      doneBy: { racks: 'Phoenix filled your racks at Kite.', cells: 'Phoenix filled your cells at Kite.' },
    },
    /* ── ACT IV — WANTED (long contracts: the place in the first sector) ── */
    a4c1: {
      goal: { place: 'OUTPOST LAST LIGHT', sector: 1, who: { name: 'Kade Moreno', role: 'deputy · Last Light · the yard', race: 'terra' },
        text: 'Last Light. Hunting Jory Venn? He refuelled here two days ago and paid in bad CC. I can tell you which lane he '
            + 'took, or fill your cells for the chase.',
        choices: [
          { key: 'lane', label: 'Ask which lane he took', pay: { cargo: [['survey_probe', 1]] }, said: 'Moreno: “Lower lanes. Fast ship, small man, loud mouth.”' },
          { key: 'cells', label: 'Fill the cells', pay: { tankFuel: 3 } },
        ] },
      doneBy: { lane: 'Moreno told you where Venn went.', cells: 'You went after Venn with full cells.' },
    },
    a4c2: {
      beat: { title: 'Orlo\'s Crew', who: { name: 'a deserter', role: 'off Mags Orlo\'s ship', race: 'phoenix' },
        text: 'You are after Mags Orlo? I flew for her. Forty CC and I tell you what she does when her decks are clear: she '
            + 'never surrenders to a ship with its guns still charged.',
        choices: [
          { key: 'bought', label: 'Pay 40 CC for the tip', scrap: -40, said: '“Let your guns go cold before she runs out of crew. Then she talks.”' },
          { key: 'refused', label: 'No deal' },
        ] },
      goal: { place: 'COLD STORE FROSTLINE', sector: 1, who: { name: 'Tamsin Vey', role: 'cold store · Frostline · Terra', race: 'terra' },
        text: 'Frostline. A carbonite bay, new? Let my techs check the seals before you put anybody in it — a slab that leaks '
            + 'is a coffin. Or take a spare power coupling and trust Marcus.',
        choices: [
          { key: 'checked', label: 'Let her techs check the seals', pay: { hull: 4 } },
          { key: 'coupling', label: 'Take the spare coupling', pay: { cargo: [['plating', 1]] } },
        ] },
      doneBy: { checked: 'Frostline\'s techs checked your slabs.', coupling: 'You trusted Marcus\'s seals.', bought: 'And Orlo\'s old hand sold you her habits.' },
    },
    a4c3: {
      beat: { title: 'Customs Again', who: { name: 'Inspector Hale', role: 'cutter Aegis · Phoenix', race: 'phoenix' },
        text: 'Phoenix customs, cutter Aegis. A frozen man in your slab, bound for the Penal Block? Papers. Or I take a look '
            + 'myself — thirty CC for the trouble of thawing my curiosity.',
        after: { 'ch4.beat=opened': { line: 'You opened Harold\'s crate for me once. I remember the honest ones. Papers are fine — go.' } },
        choices: [
          { key: 'papers', label: 'Show him the court\'s papers' },
          { key: 'paid', label: 'Pay 30 CC', scrap: -30 },
        ] },
      goal: { place: 'THE WARDEN\'S OFFICE', sector: 1, who: { name: 'Warden Corlis', role: 'Penal Block · the court', race: 'terra' },
        text: 'Warden\'s office. You brought Dag Morrow in cold? Good. I sell what I know, as Harold told you. Today it is '
            + 'cheap: a chart of where the board\'s men like to hide. Or the court\'s delivery fee.',
        choices: [
          { key: 'chart', label: 'Buy the warden\'s chart (20 CC)', pay: { scrap: -20, cargo: [['survey_probe', 2]] } },
          { key: 'fee', label: 'Take the court\'s fee', pay: { scrap: 50 } },
        ] },
      doneBy: { chart: 'The warden\'s chart is in your hold.', fee: 'The court paid for Dag Morrow.' },
    },
    a4c4: {
      beat: { title: 'An Old Voice', who: { name: 'Silas Dunmore', role: 'smuggler · no fixed hull', race: 'pegasus' },
        text: 'Courier. Captain, I should say. Cass Dorrin is going to offer you a deal — I know, because I sold him half his '
            + 'stock. Fifty CC and I tell you what his hold is really worth.',
        after: { 'a1ck.beat=told': { line: 'You told me where the yard took my ship. I have not forgotten — there is something in your account for that, whatever you decide.', pay: { scrap: 30 } } },
        choices: [
          { key: 'bought', label: 'Pay 50 CC for the truth', scrap: -50, said: '“Half of it is junk. The other half is very good junk.”' },
          { key: 'cut', label: 'Cut the channel' },
        ] },
      goal: { place: 'FREEPORT GRAVEL', sector: 1, who: { name: 'Mother Ysolde', role: 'freeport broker · no house', race: 'aquarius' },
        text: 'Gravel, a freeport — no house, no customs, no questions. A captain who deals with crooks needs somewhere to '
            + 'sell what crooks sell. I take a cut. Or I sell you the quiet way out.',
        choices: [
          { key: 'cut', label: 'Let her take her cut', pay: { scrap: 45 } },
          { key: 'quiet', label: 'Buy the quiet way out', pay: { tankFuel: 2 } },
        ] },
      doneBy: { cut: 'Mother Ysolde took her cut at Gravel.', quiet: 'You left Gravel the quiet way.', bought: 'And Silas Dunmore told you what Dorrin\'s hold was worth.' },
    },
    a4c5: {
      beat: { title: 'A Brig Guard', who: { name: 'Hob Tarrant', role: 'former brig guard · Phoenix', race: 'phoenix' },
        text: 'I was on the brig the night he got out. They fired me. Take me along — I know how he thinks, and I want to see '
            + 'him in a bag or a slab. I will work for food.',
        choices: [
          { key: 'took', label: 'Take him aboard', crew: true },
          { key: 'left', label: 'Leave him at the dock' },
        ] },
      goal: { place: 'OUTPOST LAST LIGHT', sector: 1, who: { name: 'Kade Moreno', role: 'deputy · Last Light · the yard', race: 'terra' },
        text: 'Last Light. He came through here last night, the one who got out. He stole a cell and left a deputy with a '
            + 'broken arm. Bring him in. Take the cells — or take my sidearm\'s worth in CC.',
        choices: [
          { key: 'cells', label: 'Take the cells', pay: { tankFuel: 3 } },
          { key: 'cc', label: 'Take the CC', pay: { scrap: 50 } },
        ] },
      doneBy: { cells: 'Moreno filled your cells for the hunt.', cc: 'Moreno paid for the hunt.', took: 'And Hob Tarrant got to see him brought in.' },
    },
    a4c6: {
      beat: { title: 'Everyone Rakh Robbed', who: { name: 'Mara Quill', role: 'water convoy · Aquarius', race: 'aquarius' },
        text: 'You are going for Rakh himself? Every convoy he ever robbed is on this band tonight. Say the word and we pool '
            + 'what we have for your cells.',
        after: { 'ch6.beat=escort': { line: 'You pulled his raider off my tail when nobody else would. This is the least we can do.', pay: { tankFuel: 1 } } },
        choices: [
          { key: 'pooled', label: 'Say the word', pay: { tankFuel: 2 } },
          { key: 'alone', label: '“Keep it. We go as we are.”' },
        ] },
      goal: { place: 'OUTPOST LAST LIGHT', sector: 1, who: { name: 'Kade Moreno', role: 'deputy · Last Light · the yard', race: 'terra' },
        text: 'Last Light, for the last time on this, I hope. Rakh sits at the end of the next sector. The whole outpost '
            + 'is on the wall to watch you go. Take what you need.',
        after: { 'ch6.goal=charts': { line: 'You took my charts the first time. Take the new ones — he moved his carrier.', pay: { cargo: [['survey_probe', 1]] } } },
        choices: [
          { key: 'racks', label: 'Missiles', pay: { cargo: [['missile_rack', 1]] } },
          { key: 'repair', label: 'Patch her up', pay: { hull: 8 } },
        ] },
      doneBy: { racks: 'Last Light gave you missiles for Rakh.', repair: 'Last Light patched you for Rakh.', pooled: 'And every convoy Rakh robbed filled your cells.' },
    },
  };
  Object.entries(STAGES_LATER).forEach(([id, st]) => { const c = ALL.find(x => x.id === id); if (c) Object.assign(c, st); });
  ALL.forEach(c => { if (STAGES[c.id] && !CHAPTERS.includes(c)) Object.assign(c, STAGES[c.id]); });   // BOARDING kept its Act I stage in Act III (update345)
  const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI'];
  /** The act after the last one begun, by its numeral — what is being written next (update313). */
  function nextRoman(n) { return ROMAN[n + 1] ?? String(n + 1); }
  /** The act a chapter belongs to (by the chapter or its id). */
  function actOf(ch) { const id = typeof ch === 'string' ? ch : ch?.id; return ACTS.find(a => a.chapters.some(c => c.id === id)) ?? null; }
  /** „ACT II · CHAPTER 1" — the words over a chapter, everywhere it is named. */
  function kick(ch) { return `ACT ${actOf(ch)?.roman ?? 'I'} · CHAPTER ${ch?.n ?? ''}`; }
  /** Does closing this chapter end its act? Only the last chapter of an act written to its end. */
  function endsAct(ch) { const a = actOf(ch); return !!(a && a.complete && a.chapters[a.chapters.length - 1].id === ch.id); }
  /** Where the story stands when nothing is on the board: the last act begun, how much of it is flown, and of what. */
  function progress() {
    const a = [...ACTS].reverse().find(x => x.chapters.some(c => isDone(c.id))) ?? ACTS[0];
    return { act: a, flown: a.chapters.filter(c => isDone(c.id)).length, written: a.chapters.length, of: a.of, complete: a.complete };
  }
  /* WHAT A CHAPTER STILL WANTS before it closes (update311; chapter 4's crate since update299): its giver's words, or null.
     Read off the run at the contract's end (game.js `_homeAgain`). */
  function unmet(ch, run, o = {}) {
    if (!ch) return null;
    if (ch.needsJob && !(run?.jobs ?? []).some(j => j.story === ch.id && j.state === 'delivered'))
      return ch.job?.kind === 'vip' ? 'She never got off at a science port alive. Fly it again.'
           : ch.job?.kind === 'convict' ? 'He was never signed in at the Penal Block. Fly it again.'          // update316
           : 'The crate never reached a trade port. Take it again.';
    /* update313: Act II's last five — a wound mended, everybody home, somebody lost */
    if (ch.needsHeal && run?.storyWounded != null) {
      const man = (o.crew ?? []).find(c => c && String(c.id) === String(run.storyWounded));
      if (!man || man.dead || man.alive === false) return 'You lost the one who was hurt. Mend them in time — HEAL, or the medbay — and fly it again.';
      if (man.maxHp > 0 && man.hp < man.maxHp * HEAL_MENDED) return `${man.name} is still hurt. HEAL them, or get them into a medbay, before you come home.`;
    }
    /* update315: Act I's modules — the bubble stopped a shot, the launcher fired, the cloak engaged */
    if (ch.needsShieldBlock && !((run?.shieldBlocks ?? 0) > 0)) return 'The shields never stopped a thing. Give the bay power — and fly it again.';
    if (ch.needsLauncher && !((run?.launcherShots ?? 0) > 0)) return 'The launcher never fired. Missiles in the hold, power in the bay — fly it again.';
    if (ch.needsCloak && !((run?.cloaks ?? 0) > 0)) return 'You never cloaked. C, or its icon on the power bar — fly it again.';
    /* update316: Act IV's — him met, a man off the board taken alive, one brought in either way, the channel answered */
    if (ch.needsMet && !((run?.wantedMet ?? 0) > 0)) return 'You never met him. His node is on your map — fly it again.';
    if (ch.needsTakenAlive && !((run?.wantedCaught ?? 0) > 0)) return 'Nobody off the board in your slabs. Clear his decks, a slab free — fly it again.';
    if (ch.needsBroughtIn && !((run?.wantedCaught ?? 0) + (run?.wantedBagged ?? 0) > 0)) return 'He is still out there. Alive or in a bag — fly it again.';
    if (ch.needsParley && !((run?.parleys ?? 0) > 0)) return 'Nobody opened a channel. Find his node — fly it again.';
    /* update314: Act III's — an order given, a special order, a tablet used, the scale moved */
    if (ch.needsOrder && !((run?.orders ?? 0) > 0)) return 'Nobody gave the word. Out there the chair is for giving orders — fly it again.';
    if (ch.needsSpecialOrder && !((run?.specialOrders ?? 0) > 0)) return 'The special order was never given. Wait for the moment — then give it. Fly it again.';
    if (ch.needsTabletUse && !((run?.tabletsUsed ?? 0) > 0)) return 'The tablet stayed a stone. Click it on the captain\'s bar in a fight — fly it again.';
    if (ch.needsKarma && !((run?.karmaMoved ?? 0) > 0)) return 'The scale never moved. When they beg, answer them — fly it again.';
    if (ch.needsAllHome && (run?.deaths ?? 0) > 0) return 'Somebody did not come home. Old hands are the ones who do — fly it again.';
    if (ch.needsDeath && !((run?.deaths ?? 0) > 0)) return 'Everybody came home. Be glad of it — and fly it again when you are ready.';
    if (ch.needsHire && !((run?.hired ?? 0) > 0)) return 'Nobody new aboard. Every bar has somebody — sign one on, and fly it again.';
    if (ch.needsSkillUp && !((run?.skillUps ?? 0) > 0)) return 'Nobody learned a thing. Put the green ones where the work is, and fly it again.';
    /* the place last (update323): what the chapter teaches is said first */
    if (ch.goal && !run?.storyGoal) return `You never reached ${ch.goal.place}. It waits at the end of the lane — fly it again.`;   // update322
    return null;
  }
  /** How far a wound has to be mended for BREAD AND BANDAGES (update313): two thirds of their health. */
  const HEAL_MENDED = 0.66;
  /* THE GIFTS A CHAPTER HANDS OVER ONCE (update311, the apprentice): ids in the save, so a second pick gives nothing */
  function gifted(id) { return !!_state()?.gifts?.includes(id); }
  function noteGift(id) { const s = _ensure(); s.gifts = [...new Set([...(s.gifts ?? []), id])]; Save.save?.(); }

  /* THE FINALE OF ACT I (update301, chapter 9): the event at the last beacon. Both answers bring a page; the first
     brings the stone. `storyFinale` tells game.js to give them and end the contract. */
  function finaleEvent() {
    return {
      id: 'story_perfect_readings', title: 'Perfect Readings',
      text: 'The last beacon of the lane sits in a field of dead hulls. Three of them, years cold, and every one reads '
          + 'perfect on the scanner: full air, full power, not a scratch. The hulls are open to space. Between them, '
          + 'on a rock the size of a dome, something clear catches the floodlights — and the hum of our own ship goes '
          + 'quiet while we look at it.',
      choices: [
        { label: 'Cut a piece of it loose', result: { storyFinale: true, storyItem: 'lunar_crystal' } },
        { label: 'Log it and leave it be',  result: { storyFinale: true } },
      ],
    };
  }

  const chapterById = (id) => ALL.find(c => c.id === id) ?? null;               // every act's (update311)
  /** The chapter that teaches a mechanic, if one has been written. */
  const teacher = (mech) => ALL.find(c => (c.teaches ?? []).includes(mech)) ?? null;

  /* THE PLAYER'S PLACE IN IT, in the base save: { done: [ids], fresh } — fresh only for a game begun with
     the chapters in it. Missing (an older save, a test's empty base) reads as „seen it all". */
  function _state() {
    try {
      const b = (typeof Base !== 'undefined' && Base.get) ? Base.get() : null;
      const s = b?.story;
      return (s && Array.isArray(s.done)) ? s : null;
    } catch (e) { return null; }       // no save loaded yet: nothing is held back
  }
  function _ensure() {
    const b = Base.get();
    if (!b.story || !Array.isArray(b.story.done)) b.story = { done: [], fresh: false };
    return b.story;
  }
  /** A new game: the chapters from the start, the mechanics held back until their chapter. */
  function beginFresh() { Base.get().story = { done: [], fresh: true }; Save.save?.(); }
  function isDone(id) { return !!_state()?.done.includes(id); }
  function doneIds() { return [...(_state()?.done ?? [])]; }
  /** The next chapter on the board: the first not yet flown to the end. null when every written one is done. */
  function next() { return ALL.find(c => !isDone(c.id)) ?? null; }                // Act I, then Act II (update311)
  /** The chapter this run is flying, or null. */
  function current() {
    try {
      const id = (typeof Save !== 'undefined' && Save.getRun) ? Save.getRun()?.story : null;
      return id ? chapterById(id) : null;
    } catch (e) { return null; }
  }
  /** Closed: a won contract of it. Returns the chapter, or null if it was closed already. */
  function complete(id) {
    const ch = chapterById(id);
    if (!ch || isDone(id)) return null;
    _ensure().done.push(id);
    Save.save?.();
    return ch;
  }
  /* A CHAPTER CLOSED, TO BE SHOWN (update302): game.js names it when a contract closes one; the base shows it
     (StoryView.drawDone, or drawActEnd after the last) the next time it opens, and lets it go. In the save, so a
     reload between the two still shows it. */
  function announce(id) { if (!chapterById(id)) return; _ensure().news = id; Save.save?.(); }
  function news() { const id = _state()?.news; return id ? chapterById(id) : null; }
  function clearNews() { const s = _state(); if (s && s.news) { delete s.news; Save.save?.(); } }
  /** Every chapter of the act flown — Act I unless another is named (update311). */
  function actDone(n = 1) { const a = ACTS.find(x => x.n === n); return !!a && a.chapters.every(c => isDone(c.id)); }

  /* WHAT THE ACT PAYS (update309, jj 7.12: „jak są nagrody za zrobienie aktu, też powinny być info, jakie to nagrody można
     trafić, i na końcu powinny być pokazane"): said on every briefing of the act and on the DISPATCH board, paid ONCE when
     its last chapter closes (`payAct`, from game.js's chapter-closed), shown one card at a time on THE END OF ACT I.
     `pic` is RewardView's picture for it. */
  const CAPTAIN_LABEL = 'A CAPTAIN';
  const ACT_REWARDS = [
    /* THE CAPTAIN (update310) was Act I's first card till update313: he is Act II's now (ACT2_REWARDS) */
    { kind: 'cc',   value: 1500, label: '1500 CC',              pic: { kind: 'cc', badge: '+1500 CC' } },
    { kind: 'gun',  key: 'laser_burst', label: 'Burst Laser II', pic: { kind: 'gun', key: 'laser_burst', label: 'Burst Laser II', badge: 'WEAPON' } },
    { kind: 'item', key: 'field_meal_l', label: 'Field Meals ×8 (gold)', pic: { kind: 'item', key: 'field_meal_l', badge: '×8 MEALS' } },
  ];
  /* WHAT ACT II PAYS (update313): THE CAPTAIN first — a new game has nobody in the chair until the act before his own pays him
     out (jj 7.12 04:27); only owed in a new game (`actRewards`); his card is his face (basescreen `_actEndInfo`). */
  const ACT2_REWARDS = [
    { kind: 'captain', label: CAPTAIN_LABEL,                      pic: { kind: 'crew' } },      // his name on the card, no badge over it
    { kind: 'cc',   value: 2500, label: '2500 CC',               pic: { kind: 'cc', badge: '+2500 CC' } },
    { kind: 'item', key: 'arm_laser_rifle_silver', label: 'Silver Laser Rifle', pic: { kind: 'item', key: 'arm_laser_rifle_silver', badge: 'SIDEARM' } },
    { kind: 'item', key: 'medkit', label: 'Medical Supplies',     pic: { kind: 'item', key: 'medkit', badge: 'MEDKIT' } },
  ];
  /* WHAT ACT III PAYS (update314) */
  const ACT3_REWARDS = [
    { kind: 'cc',   value: 4000, label: '4000 CC',                pic: { kind: 'cc', badge: '+4000 CC' } },
    { kind: 'item', key: 'tablet_absolute_zero_2', label: 'Absolute Zero II', pic: { kind: 'item', key: 'tablet_absolute_zero_2', badge: 'TABLET' } },
    { kind: 'item', key: 'arm_plasma_pistol_gold', label: 'Gold Plasma Pistol', pic: { kind: 'item', key: 'arm_plasma_pistol_gold', badge: 'SIDEARM' } },
  ];
  /* WHAT ACT IV PAYS (update316): a hunter's — a helium rifle, and a seal that makes them strike */
  const ACT4_REWARDS = [
    { kind: 'cc',   value: 5000, label: '5000 CC',                pic: { kind: 'cc', badge: '+5000 CC' } },
    { kind: 'item', key: 'arm_laser_rifle_helium', label: 'Helium Laser Rifle', pic: { kind: 'item', key: 'arm_laser_rifle_helium', badge: 'SIDEARM' } },
    { kind: 'item', key: 'record_white_flag', label: 'Seal: WHITE FLAG', pic: { kind: 'item', key: 'record_white_flag', badge: 'SEAL' } },
  ];
  ACTS[0].rewards = ACT_REWARDS;
  ACTS[1].rewards = ACT2_REWARDS;
  ACTS[2].rewards = ACT3_REWARDS;
  ACTS[3].rewards = ACT4_REWARDS;
  /** The act whose pay brings the captain — what the mess and the loadout say he comes with (update313). */
  function captainAct() { return ACTS.find(a => (a.rewards ?? []).some(r => r.kind === 'captain')) ?? ACTS[0]; }
  /* NOBODY IN THE CHAIR YET (update310): a new game's captain comes with the act's pay. A save from before (it had its
     starter captain at the start, `starterCaptain` true) and every older one: never held. */
  const CAPTAIN_MECHS = ['records', 'tablets'];                 // + the tablets (update314)
  function captainHeld() {
    const s = _state();
    if (!s || !s.fresh || s.captain) return false;
    try { return Base.get().starterCaptain === false; } catch (e) { return false; }
  }
  /* EVERY ACT ITS OWN PAY (update313): Act I's in the save's `actPaid` as before, Act II's in `actPaid2` */
  const _paidKey = (n) => (n === 1 ? 'actPaid' : `actPaid${n}`);
  /** What this act pays THIS game: the captain only where he is owed (or was paid). Act I unless another is named. */
  function actRewards(n = 1) {
    const a = ACTS.find(x => x.n === n), paid = actPaidList(n);
    return (a?.rewards ?? []).filter(r => r.kind !== 'captain' || captainHeld() || paid.includes(r.label));
  }
  /** The act's rewards in one line, for the briefings and the board. */
  function actRewardsLine(n = 1) { return actRewards(n).map(r => r.label).join(' · '); }
  /** Paid already? */
  function actPaid(n = 1) { return !!_state()?.[_paidKey(n)]; }
  /** What it gave, by label. */
  function actPaidList(n = 1) { const p = _state()?.[_paidKey(n)]; return Array.isArray(p) ? p.slice() : []; }
  /** Pay the act's rewards — once, when its last chapter is done. Returns what was given ([labels]) or null. */
  function payAct(n = 1) {
    const a = ACTS.find(x => x.n === n);
    if (!a || !a.complete || !actDone(n) || actPaid(n) || typeof Base === 'undefined') return null;
    const got = [];
    actRewards(n).forEach(r => {
      try {
        if (r.kind === 'captain') {
          /* the chair is his from now on: the flag first, so Base.giveStarterCaptain no longer holds him back; his
             board's first records with him (Base.giveRecordGift, held till now) */
          _ensure().captain = true;
          if (Base.giveStarterCaptain?.()) got.push(r.label);
          Base.giveRecordGift?.();
        }
        else if (r.kind === 'cc') { Base.earn(r.value); got.push(r.label); }
        else if (r.kind === 'gun') { if (Base.storeWeapon?.(r.key)) got.push(r.label); }
        else if (r.kind === 'item') {
          const g = Base.warehouseGrid?.();
          if (g && g.add(r.key)) { Base.commitWarehouse?.(g); got.push(r.label); }
        }
      } catch (e) { /* the rest still comes */ }
    });
    _ensure()[_paidKey(n)] = got;
    Save.save?.();
    return got;
  }
  const lastChapter = () => CHAPTERS[CHAPTERS.length - 1];
  /* A CHAPTER'S MAN ON THE BOARD (update316, Act IV): one id a chapter, so the board, the map and the launch all find the
     same poster; `posterOf` is the record Save.pinStoryPoster puts up (the price off his level, ×1.5 an escape — the
     board's own sums, save.js `wantedBounty` / `_harden` — unless the chapter names one). */
  const posterId = (ch) => (ch?.poster ? `ws_${ch.id}` : null);
  function posterOf(ch) {
    const P = ch?.poster;
    if (!P) return null;
    const esc = P.escapes ?? 0;
    const level = (P.level ?? 4) + 2 * esc;
    const base = (typeof Save !== 'undefined' && Save.wantedBounty) ? Save.wantedBounty(P.level ?? 4) : 80 + 20 * (P.level ?? 4);
    const bounty = P.bounty ?? Math.round(base * Math.pow(1.5, esc));
    return { id: posterId(ch), name: P.name, race: P.race ?? 'terra', level, bounty, escapes: esc, state: 'wanted',
             mission: ch.mission, story: ch.id, ...(P.boss ? { boss: true } : {}) };
  }
  /** The poster of the chapter this run flies, while it is still to be closed (update316) — or null. */
  function storyPoster() {
    const ch = current();
    if (!ch?.poster || isDone(ch.id) || typeof Save === 'undefined' || !Save.wantedById) return null;
    return Save.wantedById(posterId(ch));
  }
  /* THE MODULE A HINT IS ABOUT (update305, jj 6.12: „info w tekście też powinny zawierać ikony — shield czy innych"): the
     briefing draws that module's icon in front of the hint. By the word the hint opens with. */
  const HINT_ICON = { 'POWER': 'reactor', 'SHIELDS': 'shields', 'GUNS': 'weapons', 'THE HELM': 'piloting', 'THE COCKPIT': 'piloting', 'ENGINES': 'engines',
                      'AIR': 'oxygen', 'VENT': 'i_air', 'BREACH': 'i_breach', 'REPAIRS': 'autorepair', 'THE HANGAR': 'hangar',
                      'THE PILOT': 'piloting', 'PRISONERS': 'carbonite', 'BOARD': 'weapons', 'FIRE': 'i_fire',
                      'FUEL': 'engines', 'THEIR FIGHTERS': 'weapons', 'THE DROID': 'autorepair', 'THE ROBOT': 'autorepair',
                      'RECALL': 'hangar', 'THEIR STORM': 'weapons', 'THE VOID': 'oxygen' };
  /* update308 (jj 7.12: „jak jest info hopper, kot, food — wszędzie mają być ikonki, nie tylko tekst"): the creatures and the food
     too, drawn from their own sprites (StoryView.drawHintIcon) */
  Object.assign(HINT_ICON, { 'HOPPERS': 'hopper', 'THE CAT': 'cat', 'FOOD': 'food' });
  /* Act II's are about people (update311): a face, a skill's squares, a coin (StoryView.drawHintIcon) */
  Object.assign(HINT_ICON, { 'THE CRATER': 'crew', 'THE FEE': 'cc', 'HOUSES': 'crew', 'RANK': 'squares', 'THE CREW': 'crew',
                             'SKILLS': 'squares', 'THE SQUARES': 'squares', 'WHERE THEY STAND': 'crew', '3/3': 'spec', 'THE APPRENTICE': 'crew' });
  /* …the houses by their glyphs, a robot, the sidearms by their own pictures (update312) */
  Object.assign(HINT_ICON, { 'TERRA': 'house_terra', 'PEGASUS': 'house_pegasus', 'AQUARIUS': 'house_aquarius', 'PHOENIX': 'house_phoenix',
                             'ROBOTS': 'robot', 'THREE HOUSES': 'crew', 'SIDEARMS': 'arm_plasma_pistol', 'THE KNIFE': 'arm_laser_knife',
                             'THE PISTOL': 'arm_plasma_pistol', 'THE RIFLE': 'arm_laser_rifle', 'RARITY': 'squares', 'COMBAT': 'arm_laser_knife' });
  /* …and the rest of Act II's (update313) */
  Object.assign(HINT_ICON, { 'THE WOUNDED': 'medbay', 'HEAL': 'medbay', 'THE MEDBAY': 'medbay', 'HUNGER': 'food', 'FEED': 'food',
                             'THE PASSENGER': 'crew', 'DELIVER': 'cc', 'ONE MORE MOUTH': 'food', 'THE BRIDGE': 'piloting',
                             'THE ROSTER': 'crew', 'XP': 'squares', 'THE CHAIR': 'crew', 'COME HOME': 'crew',
                             'DOWN': 'medbay', 'BAG': 'crew', 'SEARCH': 'arm_laser_knife', 'THE HILL': 'crew',
                             'TWO SECTORS': 'engines', 'THE END OF THE LANE': 'weapons' });
  /* Act I's new three (update315): the modules' own icons */
  Object.assign(HINT_ICON, { 'WHAT GETS THROUGH': 'shields', 'A HAND AT THE CONSOLE': 'shields', 'SHD': 'shields',
                             'THE WEAPONS MODULE': 'weapons', 'ARTILLERY': 'artillery', 'THE MAGAZINE': 'artillery',
                             'THROUGH THE BUBBLE': 'artillery', 'A LOADED TUBE': 'artillery',
                             'THE CLOAK': 'cloaking', 'TIMING': 'cloaking', 'ITS POWER': 'cloaking' });
  /* …and Act III's (update314): a tablet, the scale, a scroll for the records (StoryView.drawHintIcon) */
  Object.assign(HINT_ICON, { 'THE CHAIR': 'crew', 'KNOWLEDGE': 'squares', 'HIS BAR': 'crew', 'THE WORD': 'crew', 'THE BOOK': 'scroll',
                             'LEVELS': 'squares', 'THE PATH': 'squares', 'FOUR PATHS': 'squares', 'SPECIALTIES': 'crew', 'WHO THEY WERE': 'crew',
                             'SPECIAL ORDERS': 'crew', 'EVASIVE PATTERN, FLANK SPEED': 'piloting', 'FULL SALVO, BATTLE FURY': 'weapons',
                             'DAMAGE CONTROL, HULL SEAL': 'autorepair', 'FIRE SUPPRESSION, EMERGENCY BUBBLE': 'shields',
                             'TABLETS': 'tablet', 'THE BOARD': 'tablet', 'THE WALL': 'scale', 'USE': 'tablet', 'GOLDEN RATIO': 'tablet',
                             'THE SCALE': 'scale', 'WHO SIGNS ON': 'crew', 'NO QUARTER': 'weapons', 'THEIR SURRENDER': 'cc',
                             'RECORDS': 'scroll', 'THE RECIPE': 'scroll', 'FINISH': 'weapons', 'MA\'AT': 'scale', 'KARMA': 'scale',
                             'THREE SECTORS': 'engines', 'APOPHIS': 'weapons', 'THE CAPTAIN': 'crew' });
  /* …and the path's price (update317) */
  Object.assign(HINT_ICON, { 'A STONE FOR A SEAL': 'tablet', 'A RECORD FOR A SEAL': 'scroll' });
  /* …and Act IV's (update316): a poster, a slab, a bag (StoryView.drawHintIcon) */
  Object.assign(HINT_ICON, { 'THE WANTED BOARD': 'poster', 'THE HUNT': 'poster', 'THE CROSSHAIR': 'poster', 'HIS SHIP': 'weapons',
                             'THE TOLL': 'cc', 'CARBONITE': 'carbonite', 'CLEAR HIS DECKS': 'arm_laser_rifle', 'THE CELL DOOR': 'carbonite',
                             'KEEP IT POWERED': 'carbonite', 'OUT OF THE AIRLOCK': 'poster', 'THE BOUNTY OFFICE': 'cc',
                             'THE BLOCK': 'carbonite', 'INTAKE': 'cc', 'INTERROGATION': 'crew', 'THE WARDEN': 'crew', 'THE CONVICT': 'carbonite',
                             'THE CHANNEL': 'poster', 'TRADE': 'cc', 'REFUSE': 'weapons', 'ACCEPT AND STRIKE': 'scale',
                             'ESCAPED': 'poster', 'ALIVE': 'carbonite', 'THE BODY': 'bag', 'FINISH HIM': 'scale',
                             'THE WARLORD': 'poster', 'NO SURRENDER': 'weapons', 'HIS BODY': 'bag', 'THE LONG LANE': 'engines' });
  /* a hint about nothing with a picture (a port, the board) keeps its gold mark */
  function hintIcon(text) { const k = String(text ?? '').split(' — ')[0]; return HINT_ICON[k] ?? null; }
  /** Does this happen to the player now? (the three rules at the top) */
  function on(mech) {
    const ch = current();
    if (ch?.off?.includes(mech)) return false;
    if (ch?.teaches?.includes(mech)) return true;
    /* 4. what lives on the captain's board waits for the captain (update310) — its chapter is not written yet, so rule 3
          alone would let it through */
    if (CAPTAIN_MECHS.includes(mech) && captainHeld()) return false;
    const t = teacher(mech);
    if (!t) return true;
    const s = _state();
    if (!s || !s.fresh) return true;
    return s.done.includes(t.id);
  }

  return { CAST, castOf, say, OURS, MECH, GIVERS, CHAPTERS, chapterById, teacher, beginFresh, isDone, doneIds, next, current, complete, on,
           giverName, finaleEvent, announce, news, clearNews, actDone, lastChapter, HINT_ICON, hintIcon,
           ACT_REWARDS, actRewardsLine, actPaid, actPaidList, payAct,
           LATER, CAPTAIN_MECHS, captainHeld, actRewards,             // update310
           ACT2_CHAPTERS, ACTS, ALL, actOf, kick, endsAct, progress, unmet, gifted, noteGift,     // update311
           ACT2_REWARDS, CAPTAIN_LABEL, captainAct, nextRoman, HEAL_MENDED,                         // update313
           ACT3_CHAPTERS, ACT3_REWARDS,                                                             // update314
           ACT4_CHAPTERS, ACT4_REWARDS, posterId, posterOf, storyPoster,                            // update316
           STAGES, STAGES_LATER, goalSector, picks, notePick, speakerOf, beatEvent, arrivalEvent, doneText, tasks };  // update322
})();

/* a late module is found on window (game.js `_moduleLoaded`) — a top-level const is not, by itself */
if (typeof window !== 'undefined') window.Story = Story;
