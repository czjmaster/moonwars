/* ============================================================
   MOON WARS — ui.js
   Canvas-rendered UI system.
   Handles: notification stack, tooltips, crew selection,
   power allocation clicks, station DOM screen, graveyard.
   ============================================================ */

'use strict';

const UI = (() => {

  /* ONE REGISTER FOR WHAT A SICKNESS LOOKS LIKE (update69).
     `Renderer.DISEASE_COL` decides; this asks it. Three screens had the
     plague's green written out by hand for the spider virus, so the
     deadly one was drawn as the harmless one in the HUD, in the station
     panel and in the barracks. */
  const _virusCol = () =>
    (typeof Renderer !== 'undefined' && Renderer.DISEASE_COL?.virus) || '#d9463c';

  // ── Notification stack ────────────────────────────────────

  const _notifs = [];
  let _notifAt = null;          // where this frame's notice goes, when not in the header (update216)
  const NOTIF_DURATION = 4;
  const NOTIF_QUEUE = 6;
  /** Where the notice sits: in the header strip every full screen has,
   *  between its title and its numbers — on no card, button or counter. */
  const NOTIF_BOX = { x: 480, y: 4, w: 520, h: 42 };

  /* ── THE SHIP'S LOG (update88) ──────────────────────────────
   *
   * The player: "przestaw logi w prawy dolny róg i zrób, abym zawsze je
   * widział, kilka ostatnich, aby nie znikały — na przycisk, abym mógł
   * włączyć i wyłączyć to okno". Every notice is kept (the last LOG_KEEP)
   * whatever else happens to it; in a fight, with the window open, they
   * are read in a panel in the bottom-right corner and the pop-ups in
   * the middle of the screen — which covered the player's own hull —
   * are not drawn at all. Closed, the pop-ups come back, so nothing is
   * ever said to nobody.
   */
  const _log = [];
  const LOG_KEEP = 60;
  const LOG_FRESH = 2.0;        // seconds a new line stays lit
  let _logOpen = true;
  let _logShown = false;        // the panel was drawn this frame

  const LOG_RECT = { x: 866, y: 492, w: 406, h: 196 };
  /* ON THE SECTOR MAP THE WINDOW IS SHORTER (update90a): the map panel
     ends at y 600 and its right-hand lanes run under the full-height log.
     Below the panel there is room for five lines. */
  const LOG_RECT_COMPACT = { x: 866, y: 606, w: 406, h: 82 };
  let _logCompact = false;
  let _unread = 0;              // notices while the window was shut
  function logRect() {
    if (_logCompact) return LOG_RECT_COMPACT;
    /* Below the enemy's module strip, whatever height their hull is
       (update91) — the window gives up lines rather than cover it. */
    const strip = (typeof Renderer !== 'undefined' && Renderer.enemyStripBottom)
      ? Renderer.enemyStripBottom() : 0;
    const top = Math.max(LOG_RECT.y, strip + 22);
    const bottom = LOG_RECT.y + LOG_RECT.h;
    return { x: LOG_RECT.x, y: Math.min(top, bottom - 60), w: LOG_RECT.w, h: Math.max(60, bottom - top) };
  }
  /** The toggle: a tab on the panel's top edge, or a button when closed. */
  function logButtonRect() {
    const R = _logOpen ? _logFitRect() : logRect();
    return _logOpen
      ? { x: R.x + R.w - 78, y: R.y - 18, w: 78, h: 18 }
      : { x: R.x + R.w - 78, y: R.y + R.h - 18, w: 78, h: 18 };
  }
  function toggleLog() { _logOpen = !_logOpen; if (_logOpen) _unread = 0; return _logOpen; }
  function isLogOpen() { return _logOpen; }
  function logEntries() { return _log.slice(); }
  /** Empty the log (update235: for the suite — the log-height test measured a log the fight before had filled). */
  function clearLog() { _log.length = 0; }
  /** A click on the toggle, from the game's click chain. True = used. */
  function logClick(mx, my) {
    const b = logButtonRect();
    if (!Utils.pointInRect(mx, my, b.x, b.y, b.w, b.h)) return false;
    toggleLog();
    Audio.sfx?.uiClick?.();
    return true;
  }

  function notify(message, type = 'info') {
    // type: info | warn | alert | good
    _notifs.push({ message, type, life: NOTIF_DURATION });
    _log.push({ message: String(message ?? ''), type, fresh: LOG_FRESH });
    if (!_logOpen) _unread++;
    if (_log.length > LOG_KEEP) _log.splice(0, _log.length - LOG_KEEP);
  }

  /** A line for the log only — no toast in the header (update173): the
   *  crew's chatter and the streaks are read in the log, not shouted. */
  function logLine(message, type = 'info') {
    const toasts = _notifs.length;
    notify(message, type);          // the log's one way in…
    _notifs.length = toasts;        // …without the toast
  }

  const _typeCol = (t) => ({ info: '#1a8cff', warn: '#ff7c20', alert: '#ff2d44', good: '#1aff8c' }[t] ?? '#1a8cff');

  /**
   * The log window. Newest at the bottom; as many of the last lines as
   * fit, each wrapped; a new line lit for a moment so the eye finds it.
   */
  /* AS TALL AS WHAT IT SAYS (update234, przegląd dema 2: „mapa: duże puste okno logu po prawej, gdy jest mało
     wpisów"). The window keeps its bottom edge and grows upward with its lines, up to the full `logRect`;
     `_logNeed` is what the last frame's lines took, measured where they are wrapped. */
  let _logNeed = 0;
  const LOG_MIN_H = 44;
  function _logFitRect() {
    const R = logRect();
    const h = Math.max(LOG_MIN_H, Math.min(R.h, _logNeed));
    return { x: R.x, y: R.y + R.h - h, w: R.w, h };
  }
  function _measureLog(ctx, R, PAD, LINE) {
    ctx.save();
    ctx.font = '11px Share Tech Mono, monospace';
    let need = PAD * 2;
    for (let i = _log.length - 1; i >= 0; i--) {
      const h = _wrapNotif(ctx, _log[i].message, R.w - PAD * 2 - 8, LOG_ICONS).length * LINE + 4;
      if (need + h > R.h) { need = R.h; break; }
      need += h;
    }
    ctx.restore();
    return need;
  }

  /* THE LOG IN HER YARD'S FRAME (update356, stage three of jj's GPT battle screen: „LOG w ramce”): the window a plate
     like the console's, LOG on its tab; the button over it a small plate of the same metal. Set by draw() from the
     ship; null (the old look, a screen with no ship) keeps the window as it was. */
  let _logYard = null;
  /** The same plate in the windows' finish (update395): the log, its key, a man's file. False: the yard's frame as before. */
  const _kitFrame = (ctx, r, Y, o) => !!Renderer.flightKit?.()?.frame(ctx, r.x, r.y, r.w, r.h, Y, o);
  function drawLogPanel(ctx) {
    if (_logOpen) _logNeed = _measureLog(ctx, logRect(), 8, 13);
    const b = logButtonRect();
    const hover = typeof Input !== 'undefined' &&
      Utils.pointInRect(Input.mouse.x, Input.mouse.y, b.x, b.y, b.w, b.h);
    const Yl = _logYard;
    const tab = () => {
      if (Yl) {
        if (_kitFrame(ctx, b, Yl, { label: false })) { /* a key in the windows' finish (update395) */ } else
        ShipConsole.drawFrame(ctx, b.x, b.y, b.w, b.h, { ...Yl, screws: false, rivets: null, stripe: null, hazard: false }, { label: false, alpha: hover ? 1 : 0.94 });
        if (hover) { ctx.fillStyle = 'rgba(120,180,255,0.12)'; ctx.fillRect(b.x + 2, b.y + 2, b.w - 4, b.h - 4); }
        ctx.fillStyle = Renderer.flightKit?.()?.ink() ?? Yl.dial?.ink ?? '#8fb4dc';
        ctx.font = '10px Share Tech Mono, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(_logOpen ? 'LOG ▾  [L]' : (_unread ? `LOG ▴ ${Math.min(_unread, 99)} new` : 'LOG ▴  [L]'),
                     b.x + b.w / 2, b.y + 12);
        return;
      }
      ctx.fillStyle = hover ? 'rgba(26,60,100,0.95)' : 'rgba(13,17,32,0.95)';
      ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 3); ctx.fill();
      ctx.strokeStyle = '#2a4a70'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1, 3); ctx.stroke();
      ctx.fillStyle = '#8fb4dc';
      ctx.font = '10px Share Tech Mono, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(_logOpen ? 'LOG ▾  [L]' : (_unread ? `LOG ▴ ${Math.min(_unread, 99)} new` : 'LOG ▴  [L]'),
                   b.x + b.w / 2, b.y + 12);
    };
    if (!_logOpen) { tab(); return; }
    _logShown = true;
    const R = _logFitRect(), PAD = 8, LINE = 13;
    if (Yl) {
      if (!_kitFrame(ctx, R, { ...Yl, label: 'LOG' })) {
      ShipConsole.drawFrame(ctx, R.x, R.y, R.w, R.h, { ...Yl, screws: false, label: 'LOG' }, { alpha: 0.9 });
      ctx.fillStyle = 'rgba(4,7,14,0.45)'; ctx.fillRect(R.x + 4, R.y + 6, R.w - 8, R.h - 12);   // the glass a shade darker, for the words
      }
    } else {
    ctx.fillStyle = 'rgba(7,9,18,0.86)';
    ctx.beginPath(); ctx.roundRect(R.x, R.y, R.w, R.h, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(42,74,112,0.9)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(R.x + 0.5, R.y + 0.5, R.w - 1, R.h - 1, 4); ctx.stroke();
    }
    tab();

    ctx.font = '11px Share Tech Mono, monospace';
    ctx.textAlign = 'left';
    let y = R.y + R.h - PAD;
    for (let i = _log.length - 1; i >= 0; i--) {
      const e = _log[i];
      const lines = _wrapNotif(ctx, e.message, R.w - PAD * 2 - 8, LOG_ICONS);
      const h = lines.length * LINE;
      if (y - h < R.y + PAD) break;
      const top = y - h;
      if (e.fresh > 0) {
        ctx.fillStyle = `rgba(80,140,220,${0.18 * (e.fresh / LOG_FRESH)})`;
        ctx.fillRect(R.x + 3, top - 1, R.w - 6, h + 2);
      }
      ctx.fillStyle = _typeCol(e.type);
      ctx.fillRect(R.x + PAD - 2, top + 1, 2, h - 2);
      const base = e.fresh > 0 ? '#e6f0ff' : '#9fb3cc';
      ctx.fillStyle = base;
      lines.forEach((ln, k) => (typeof RichText !== 'undefined')                       // update277: in colour
        ? RichText.drawPlain(ctx, ln, R.x + PAD + 5, top + 10 + k * LINE, base, LOG_ICONS)
        : ctx.fillText(ln, R.x + PAD + 5, top + 10 + k * LINE));
      y = top - 4;
    }
  }

  function _updateNotifs(dt) {
    _log.forEach(e => { if (e.fresh > 0) e.fresh = Math.max(0, e.fresh - dt); });
    /* ONE AT A TIME, IN THE HEADER (update164, jj: "toasty zasłaniają
       karty"): only the notice on show runs its clock — the newest; when
       it is done, the next newest gets its turn. The queue is short: a
       notice nobody had time to read is in the log anyway. */
    if (_notifs.length > NOTIF_QUEUE) _notifs.splice(0, _notifs.length - NOTIF_QUEUE);
    const n = _notifs[_notifs.length - 1];
    if (n) { n.life -= dt; if (n.life <= 0) _notifs.pop(); }
  }

  function _drawNotifs(ctx, W) {
    /* IN THE HEADER (update164, jj: „toasty zasłaniają karty … w pasku
       nagłówka, na górze, między tytułem a liczbami”). They used to stack
       up from the bottom centre — onto DISPATCH's cards, the loading bay,
       the port's counters. Now: the newest, alone, in the strip at the top
       every full screen has; "+N" says how many wait behind it. Two lines
       at most, the box always the same size, so nothing under it moves. */
    const n = _notifs[_notifs.length - 1];
    if (!n) return;
    const B = _notifAt ?? NOTIF_BOX, PAD = 12, LINE = 15;   // a screen may move it (update216)
    const life = Utils.clamp(n.life, 0, NOTIF_DURATION);
    const alpha = Math.min(1, life / 0.4, (NOTIF_DURATION - life) / 0.15 + 0.2);
    ctx.save();
    ctx.globalAlpha = Utils.clamp(alpha, 0, 1);
    ctx.font = '12px Share Tech Mono, monospace';
    const more = _notifs.length - 1;
    let lines = _wrapNotif(ctx, String(n.message ?? ''), B.w - PAD - 14 - (more ? 22 : 0), NOTIF_ICONS);
    if (lines.length > 2) { lines = lines.slice(0, 2); lines[1] = lines[1].replace(/.?.?$/, '…'); }
    ctx.fillStyle = 'rgba(13,17,32,0.96)';
    ctx.beginPath(); ctx.roundRect(B.x, B.y, B.w, B.h, 4); ctx.fill();
    ctx.fillStyle = _typeCol(n.type);
    ctx.fillRect(B.x, B.y, 3, B.h);
    ctx.strokeStyle = 'rgba(30,45,74,0.9)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(B.x + 0.5, B.y + 0.5, B.w - 1, B.h - 1, 4); ctx.stroke();
    ctx.fillStyle = '#c8d8f0';
    ctx.textAlign = 'left';
    const y0 = lines.length > 1 ? B.y + 17 : B.y + 25;
    /* the words that matter in colour (update277, C18): the same spans as every description */
    lines.forEach((ln, li) => (typeof RichText !== 'undefined')
      ? RichText.drawPlain(ctx, ln, B.x + PAD, y0 + li * LINE, '#c8d8f0', NOTIF_ICONS)
      : ctx.fillText(ln, B.x + PAD, y0 + li * LINE));
    if (more) {
      ctx.fillStyle = '#5f7893'; ctx.font = '10px Share Tech Mono, monospace'; ctx.textAlign = 'right';
      ctx.fillText(`+${more}`, B.x + B.w - 8, B.y + 15);
    }
    ctx.restore();
  }

  /**
   * Break a notification into lines that fit `maxW`.
   *
   * Word-wraps, and hard-breaks a single word that is wider than the
   * box on its own (a very long ship or item name) rather than letting
   * it bleed out of the panel. Capped at four lines: a notice is a
   * glance, not a document.
   */
  /** The icons in front of what a notice names (update287): the toast's 12 px, the log's 11 px. */
  const NOTIF_ICONS = { icons: true, size: 12 }, LOG_ICONS = { icons: true, size: 11 };
  function _wrapNotif(ctx, text, maxW, icons = null) {
    const out = [];
    let line = '';
    const push = () => { if (line) { out.push(line); line = ''; } };
    /* with the icons in front of the words they name, measured as drawn (update287) */
    const width = (t) => (icons && typeof RichText !== 'undefined' && RichText.plainWidth) ? RichText.plainWidth(ctx, t, icons) : ctx.measureText(t).width;
    for (const word of text.split(/\s+/)) {
      if (!word) continue;
      const test = line ? line + ' ' + word : word;
      if (width(test) <= maxW) { line = test; continue; }
      push();
      // A single word too wide for the box: chop it.
      let w = word;
      while (ctx.measureText(w).width > maxW && w.length > 1) {
        let cut = w.length - 1;
        while (cut > 1 && ctx.measureText(w.slice(0, cut)).width > maxW) cut--;
        out.push(w.slice(0, cut));
        w = w.slice(cut);
      }
      line = w;
    }
    push();
    if (out.length > 4) { out.length = 4; out[3] = out[3].slice(0, -1) + '…'; }
    return out.length ? out : [''];
  }

  // ── Tooltip ───────────────────────────────────────────────

  let _tooltip = null;

  function showTooltip(title, lines, mx, my) {
    _tooltip = { title, lines, x: mx, y: my };
  }

  function hideTooltip() { _tooltip = null; }

  function _drawTooltip(ctx, W, H) {
    if (!_tooltip) return;
    const { title, lines, x, y } = _tooltip;
    const TW = 180, lineH = 14;
    const TH = 24 + lines.length * lineH;

    let tx = x + 14;
    let ty = y - 8;
    if (tx + TW > W) tx = x - TW - 6;
    if (ty + TH > H) ty = H - TH - 6;

    ctx.fillStyle = 'rgba(13,17,32,0.96)';
    ctx.beginPath(); ctx.roundRect(tx, ty, TW, TH, 6); ctx.fill();
    ctx.strokeStyle = '#1e2d4a'; ctx.lineWidth = 1; ctx.stroke();

    ctx.fillStyle = '#4db8ff';
    ctx.font      = '14px Orbitron, monospace';
    ctx.textAlign = 'left';
    ctx.fillText(title, tx + 8, ty + 16);

    lines.forEach((l, i) => {
      ctx.fillStyle = '#c8d8f0';
      ctx.font      = '11px Share Tech Mono, monospace';
      ctx.fillText(l, tx + 8, ty + 28 + i * lineH);
    });
  }

  // ── Crew panel ────────────────────────────────────────────

  // Station blueprint-shop selection state
  let _shopPick    = null;   // {kind:'new'|'wpn', idx?} — new module chosen
  let _shopRoomSel = null;   // room id clicked on the blueprint

  // Multi-selection (FTL / Windows style): an ARRAY of crew members.
  let _selected = [];

  function selectCrew(member, additive = false) {
    if (!member || member.isPassenger) return;      // a passenger takes no orders (update162)
    if (additive) {
      const i = _selected.indexOf(member);
      if (i === -1) _selected.push(member);
      else _selected.splice(i, 1);          // shift-click toggles
    } else {
      _selected = [member];
    }
    Audio.sfx.uiClick();
  }

  /** Replace the selection with a whole group (rubber-band select) */
  function selectCrewGroup(list, additive = false) {
    list = (list ?? []).filter(m => m && !m.isPassenger);
    if (additive) {
      list.forEach(m => { if (!_selected.includes(m)) _selected.push(m); });
    } else {
      _selected = [...list];
    }
    if (list.length) Audio.sfx.uiClick();
  }

  function deselectCrew() { _selected = []; }

  function _pruneSelection() {
    /* …and nobody sitting in a fighter (update268, jj 27.11: „przy BOARD w miejscu, gdzie stał załogant, zostaje
       zielona otoczka zaznaczenia — powinna znikać") */
    _selected = _selected.filter(c => c && !c.dead && !c.dying && !c._inFighter);
  }
  /** One hand off the selection (update268: he climbed into a fighter). */
  function unselect(c) { _selected = _selected.filter(k => k !== c); }

  /** First selected member (legacy single-crew callers) */
  function getSelectedCrew() { _pruneSelection(); return _selected[0] ?? null; }

  /** Everyone currently selected */
  function getSelectedCrewAll() { _pruneSelection(); return [..._selected]; }

  /** Crew member under the mouse: ship sprite first, then list rows */
  function _hoveredCrew(ship) {
    if (!ship || typeof Input === 'undefined') return null;
    const mx = Input.mouse.x, my = Input.mouse.y;
    // ONLY the roster rows on the left open the skill panel. Hovering a
    // crew member ON THE SHIP used to open it too, which meant the panel
    // popped up over the ship exactly when you were trying to fight.
    if (typeof Renderer !== 'undefined') {
      const z = Renderer.getPowerClickZones().find(z =>
        z.crewIndex !== undefined &&
        Utils.pointInRect(mx, my, z.x, z.y, z.w, z.h));
      if (z) return z.crewRef ?? ship.crew[z.crewIndex] ?? null;
    }
    return null;
  }

  function drawCrewPanel(ctx, ship, W, H) {
    if (!ship) return;
    const crew = ship.crew;
    if (!crew.length) return;

    const PAD = 10;
    const PW  = 150;    // update54: was 180 — it covered the hull
    const PX  = W - PW - PAD;
    const PY  = H - 200;

    ctx.fillStyle = 'rgba(13,17,32,0.88)';
    ctx.beginPath(); ctx.roundRect(PX, PY, PW, 190, 6); ctx.fill();
    ctx.strokeStyle = '#1e2d4a'; ctx.lineWidth = 1; ctx.stroke();

    ctx.fillStyle = '#4a6080';
    ctx.font      = '11px Share Tech Mono, monospace';
    ctx.textAlign = 'left';
    ctx.fillText('CREW', PX + 8, PY + 14);

    crew.forEach((c, i) => {
      const cy  = PY + 22 + i * 30;
      const sel = _selected.includes(c);

      // Row bg
      ctx.fillStyle = sel ? 'rgba(26,140,255,0.2)' : 'rgba(20,30,50,0.4)';
      ctx.fillRect(PX + 4, cy, PW - 8, 26);
      if (sel) {
        ctx.strokeStyle = '#4db8ff';
        ctx.lineWidth   = 1;
        ctx.strokeRect(PX + 4, cy, PW - 8, 26);
      }

      // Name
      ctx.fillStyle = sel ? '#4db8ff' : '#c8d8f0';
      ctx.font      = '12px Share Tech Mono, monospace';
      ctx.textAlign = 'left';
      ctx.fillText(c.name, PX + 8, cy + 12);

      // Task indicator
      const taskColor = {
        [TASK.IDLE]:    '#4a6080',
        [TASK.REPAIR]:  '#1aff8c',
        [TASK.FIRE]:    '#ff7c20',
        [TASK.FIGHT]:   '#ff2d44',
        [TASK.BREACH]:  '#cc44ff',
        [TASK.OPERATE]: '#4db8ff',
      }[c.task] ?? '#4a6080';

      ctx.fillStyle = taskColor;
      ctx.font      = '12px Share Tech Mono, monospace';
      ctx.fillText(c.task.toUpperCase(), PX + 8, cy + 23);

      // HP — boxes, not a bar (update54). One drawer for every crew
      // readout in the game; see Renderer.drawPips.
      Renderer.drawPips(ctx, PX + PW - 36, cy + 4, 28, 6, c.hp, c.maxHp,
                        c.hp / c.maxHp > 0.5 ? '#1aff8c' : '#ff2d44');

      // His rank insignia (update96 — it was one star for 25 ranks).
      if (!c.isRobot) Renderer.drawRankInsignia(ctx, c.rankLevel ? c.rankLevel() : 0, PX + PW - 64, cy + 4, 10);   // no rank for a robot (update285)

      // Selection handled by checkCrewClick() called from game update
    });
  }

  /* THE SECOND SKILL PANEL WAS DELETED HERE (update47).

     `drawSkillPanel` drew the same readout as _drawSkillPanelLeft, in
     a different box, with a different layout — and NOTHING called it.
     It had been dead since the roster hover panel replaced it, which
     is why it never grew the air and food bars: a second copy of a
     screen drifts exactly like a second copy of a number, and this
     one had already drifted all the way to showing a different set of
     facts about the same man. Deletion is part of the fix. */

  // ── Power click handling ──────────────────────────────────

  /**
   * Handle a click on the power bar area for a system.
   * Increases/decreases power by 1 bar.
   */
  function handlePowerClick(ship, systemType, barIndex) {
    const sys = ship.getSystem(systemType);
    if (!sys) return;

    if (barIndex < sys.power) {
      // Click on lit bar — decrease
      ship.setPower(systemType, sys.power - 1);
    } else {
      // Click on unlit bar — increase
      ship.setPower(systemType, sys.power + 1);
    }
    Audio.sfx.uiClick();
  }

  // ── Station screen (DOM) ──────────────────────────────────

  let _stationEl     = null;
  let _currentStation = null;
  let _stationShip   = null;
  let _stationRun    = null;
  let _activeTab     = 'repair';
  /* A STALL, NOT THE WHOLE PORT (update143). Opened from the promenade,
     the panel shows only that stall's trade: `tabs` it may show, the
     `section` of DOCK SERVICES that is his, a `title` for the header and
     `back` — the button returns to the promenade instead of departing. */
  let _stallOpts     = {};
  const STALL_SECTIONS = { drydock: ['hull'], clinic: ['clinic', 'quarantine', 'fumigation'] };
  function _showPart(part) {
    const sec = _stallOpts.section;
    return !sec || (STALL_SECTIONS[sec] ?? [part]).includes(part);
  }

  function openStation(station, ship, opts = {}) {
    _currentStation = station;
    _stationShip    = ship;
    _stationRun     = Save.getRun();
    _stallOpts      = opts || {};
    if (_stallOpts.tabs && !_stallOpts.tabs.includes(_activeTab)) _activeTab = _stallOpts.tabs[0];

    Audio.playMusic('station');

    _stationEl = document.getElementById('station-screen');
    if (!_stationEl) {
      _stationEl = _buildStationDOM();
      document.getElementById('ui-overlay').appendChild(_stationEl);
    }
    _renderStation();
    _stationEl.classList.add('visible');
  }

  function closeStation() {
    if (_stationEl) _stationEl.classList.remove('visible');
    _currentStation = null;
    Audio.playMusic('explore');
  }

  function _buildStationDOM() {
    const el  = document.createElement('div');
    el.id     = 'station-screen';
    return el;
  }

  function _renderStation() {
    if (!_stationEl || !_currentStation) return;
    const s   = _currentStation;
    const run = Save.getRun();

    // Each kind of port gets its own accent + one line telling you what
    // it is good for — otherwise every station reads identically and
    // the type badge is just decoration.
    const PORT = {
      military: { col: '#ff5566', line: 'Fleet yard — heavier guns, plating on tap.' },
      science:  { col: '#4dd8ff', line: 'Research post — modules and odd tech.' },
      general:  { col: '#1aff8c', line: 'Trade hub — a bit of everything, fair prices.' },
      outpost:  { col: '#ffb020', line: 'Frontier outpost — thin stock, cheap fuel.' },
    };
    const port = PORT[s.type] || PORT.general;

    _stationEl.style.setProperty('--port-accent', port.col);
    _stationEl.innerHTML = `
      <div class="station-header">
        <div class="station-sigil" style="--sig:${port.col}"></div>
        <div>
          <div class="station-name">${s.name}${_stallOpts.title ? ' — ' + _stallOpts.title : ''}</div>
          <div class="station-sub">${port.line}</div>
        </div>
        <div class="station-type-badge" style="border-color:${port.col};color:${port.col}">
          ${s.type.toUpperCase()}</div>
        <div class="station-scrap">${run?.scrap ?? 0} CC</div>
      </div>
      <div class="station-tabs">
        ${(_stallOpts.tabs || ['repair','weapons','modules','crew','cargo'])
            .map(t => `<div class="station-tab${_activeTab===t?' active':''}"
                          data-tab="${t}">${t.toUpperCase()}</div>`).join('')}
      </div>
      <div class="station-content" id="station-content">
      </div>
      <button class="station-close" id="station-close-btn">${_stallOpts.back ? '◀ BACK TO THE PROMENADE' : 'DEPART'}</button>
    `;

    // Tab clicks
    _stationEl.querySelectorAll('.station-tab').forEach(tab => {
      tab.addEventListener('click', () => {
        _activeTab = tab.dataset.tab;
        Audio.sfx.uiClick();
        _renderStation();
      });
    });

    document.getElementById('station-close-btn').addEventListener('click', () => {
      Audio.sfx.uiClick();
      closeStation();
    });

    /* THE PORT SAYS WHY (update61). A dock that refuses to serve you
       and shows a normal, empty shop reads as a bug — so a refusal
       replaces the tabs entirely with the reason, and the only thing
       left to click is DEPART. A surcharge is milder and keeps the
       shop open, but it still gets said out loud above the goods. */
    const refused = s.refusal ? s.refusal() : null;
    const label   = (typeof Commander !== 'undefined' && Commander.reputationLabel)
      ? Commander.reputationLabel() : null;
    if (refused || label) {
      const banner = document.createElement('div');
      banner.id = 'station-karma-banner';
      const col = refused ? '#ff2d44' : '#ffb020';
      banner.style.cssText = `margin:8px 12px;padding:8px 12px;border:1px solid ${col};
        border-left-width:4px;border-radius:4px;background:${col}14;
        color:${col};font-size:12px;line-height:1.6`;
      banner.textContent = refused
        ? `DOCK CLOSED — ${refused}`
        : `${label} — every price at this port carries a `
          + `+${Math.round(Commander.priceSurcharge() * 100)}% surcharge.`;
      const tabs = _stationEl.querySelector('.station-tabs');
      _stationEl.insertBefore(banner, tabs);
      if (refused) { tabs.remove(); document.getElementById('station-content').remove(); return; }
    }

    _renderStationTab(_activeTab);
  }

  function _renderStationTab(tab) {
    const container = document.getElementById('station-content');
    if (!container) return;
    container.innerHTML = '';

    const s   = _currentStation;
    const run = Save.getRun();

    switch (tab) {

      case 'repair': {
        // ══ DOCK SERVICES ═════════════════════════════════════
        // Left: what state the SHIP is actually in (you cannot decide
        // how much repair to buy without seeing the damage). Right:
        // the services, each with a quantity you control.
        const ship = _stationShip;
        const wrap = document.createElement('div');
        wrap.style.cssText = 'grid-column:1/-1;display:flex;gap:14px;align-items:flex-start;padding:6px';
        container.appendChild(wrap);

        const card = (parent, accent = '#1e2d4a') => {
          const d = document.createElement('div');
          d.style.cssText = `background:rgba(20,30,50,0.7);border:1px solid ${accent};
            border-radius:5px;padding:10px 12px;margin:0 0 8px`;
          parent.appendChild(d);
          return d;
        };
        const head = (parent, txt) => {
          const d = document.createElement('div');
          d.style.cssText = 'color:#4db8ff;font:13px Orbitron,monospace;letter-spacing:1px;margin:2px 0 8px';
          d.textContent = txt;
          parent.appendChild(d);
        };
        const line = (parent, label, value, col = '#c8d8f0') => {
          const d = document.createElement('div');
          d.style.cssText = 'display:flex;justify-content:space-between;gap:10px;font-size:11px;margin:3px 0';
          d.innerHTML = `<span style="color:#7a90a8">${label}</span><span style="color:${col}">${value}</span>`;
          parent.appendChild(d);
          return d;
        };
        const meter = (parent, val, max, col) => {
          const bar = document.createElement('div');
          bar.style.cssText = 'height:7px;background:#0a1018;border:1px solid #1e2d4a;border-radius:2px;margin:2px 0 6px;overflow:hidden';
          const fill = document.createElement('div');
          const pct = max ? Math.max(0, Math.min(1, val / max)) * 100 : 0;
          fill.style.cssText = `height:100%;width:${pct}%;background:${col}`;
          bar.appendChild(fill);
          parent.appendChild(bar);
        };
        const btn = (parent, label, enabled, fn, color = '#4db8ff') => {
          const b = document.createElement('span');
          b.textContent = label;
          b.style.cssText = `display:inline-block;margin:6px 6px 0 0;padding:5px 12px;
            border:1px solid ${enabled ? color : '#333c50'};border-radius:3px;font-size:11px;
            color:${enabled ? color : '#4a6080'};cursor:${enabled ? 'pointer' : 'default'};
            user-select:none;background:${enabled ? color + '14' : 'transparent'}`;
          if (enabled) b.addEventListener('click', fn);
          parent.appendChild(b);
          return b;
        };

        // ── LEFT: ship status ────────────────────────────────
        const left = document.createElement('div');
        left.style.cssText = 'width:290px;flex:0 0 290px';
        wrap.appendChild(left);
        head(left, 'SHIP STATUS');

        const st = card(left, ship.hull < ship.hullMax * 0.5 ? '#5a2a2a' : '#1e3a5c');
        const hullCol = ship.hull < ship.hullMax * 0.34 ? '#ff2d44'
                      : ship.hull < ship.hullMax * 0.67 ? '#ffd700' : '#1aff8c';
        line(st, 'HULL', `${ship.hull} / ${ship.hullMax}`, hullCol);
        meter(st, ship.hull, ship.hullMax, hullCol);
        // He2 lives in CELLS in the hold now — read the hold, not the mirror.
        const he2 = ship.cargo ? ship.cargo.countOf('fuel') : run.fuel;
        line(st, 'He2', ship.cargo ? `${he2} in the cells` : he2,
             he2 <= 2 ? '#ff2d44' : '#ff5566');
        line(st, 'MISSILES', ship.cargo ? `${ship.missileCount()} in the racks` : run.missiles, '#ff7c20');
        const sick = ship.crew.filter(c => !c.dead && c.virus).length;
        /* RED, like everywhere else the virus is drawn (update69) —
           this line used the plague's green and said VIRUS. */
        if (sick) line(st, 'INFECTED', `${sick} carrying the virus`, _virusCol());
        if (ship.cargo) line(st, 'HOLD', `${ship.cargo.usedCells()} / ${ship.cargo.capacity} cells`, '#4db8ff');
        line(st, 'CC',       run.scrap,    '#1aff8c');

        const broken = ship.systems.filter(sy => sy.damagedLevels > 0);
        line(st, 'DAMAGED MODULES', broken.length || '—',
             broken.length ? '#ffd700' : '#7a90a8');
        if (broken.length) {
          const d = document.createElement('div');
          d.style.cssText = 'color:#ffd700;font-size:10px;margin-top:2px';
          d.textContent = broken.map(sy => sy.label).join(', ') +
            ' — your crew repair these for free, in flight.';
          st.appendChild(d);
        }

        // Crew condition, so the clinic price makes sense
        const patients = s.clinicPatients ? s.clinicPatients(ship) : ship.crew.filter(c =>
          !c.dead && (c.hp < c.maxHp || c.state === 'injured' || c.infected));
        const crewCard = card(left, patients.length ? '#5a4a1a' : '#1e2d4a');
        line(crewCard, 'CREW', `${ship.crew.filter(c => !c.dead).length} aboard`);
        ship.crew.filter(c => !c.dead).forEach(c => {
          const tag = c.state === 'injured' ? 'DOWN'
                    : c.infected ? 'SICK'
                    : c.hp < c.maxHp ? 'HURT' : 'ok';
          const col = tag === 'DOWN' ? '#ff2d44' : tag === 'SICK' ? '#3aff6a'
                    : tag === 'HURT' ? '#ffd700' : '#7a90a8';
          line(crewCard, c.name, `${Math.ceil(c.hp)}/${c.maxHp}  ${tag}`, col);
        });

        // ── RIGHT: services ──────────────────────────────────
        const right = document.createElement('div');
        right.style.cssText = 'flex:1;min-width:0';
        wrap.appendChild(right);
        head(right, `DOCK SERVICES — ${s.type.toUpperCase()} PORT`);

        // Hull repair, with a quantity you choose
        if (_showPart('hull')) {
          const missing = ship.hullMax - ship.hull;
          const canDo   = Math.min(missing, s.stock.hullRepair,
                                   Math.floor(run.scrap / s.hullRepairCost()));
          const d = card(right, missing ? '#1e3a5c' : '#1e2d4a');
          const t = document.createElement('div');
          t.style.cssText = 'color:#e8f4ff;font-size:13px;font-weight:bold';
          t.textContent = 'HULL REPAIR';
          d.appendChild(t);
          line(d, 'damage to fix', missing ? `${missing} HP` : 'none — hull is sound',
               missing ? '#ffd700' : '#1aff8c');
          line(d, 'yard can supply', `${s.stock.hullRepair} HP`);
          line(d, 'price', `${s.hullRepairCost()} CC per HP`, '#ffd700');
          if (missing && canDo > 0) {
            [1, 5, canDo].filter((v, i, a) => v > 0 && a.indexOf(v) === i).forEach(n => {
              btn(d, n === canDo && canDo > 5 ? `ALL ${canDo} HP — ${s.hullRepairCost(n)} CC`
                                              : `+${n} HP — ${s.hullRepairCost(n)} CC`,
                  true, () => {
                    const r = s.buyHullRepair(n, ship);
                    notify(r.message, r.ok ? 'good' : 'warn');
                    _renderStation();
                  }, '#1aff8c');
            });
          } else if (!missing) {
            line(d, '', 'Nothing to repair.', '#7a90a8');
          } else {
            line(d, '', s.stock.hullRepair <= 0 ? 'This yard has no plating left.'
                                                : `You cannot afford a single HP (${s.hullRepairCost()} CC).`,
                 '#ff5566');
          }
        }

        // Clinic — the ONLY cure for the corpse plague
        if (_showPart('clinic')) {
          const cost = s.clinicCost ? s.clinicCost(ship) : patients.length * 12;
          const d = card(right, patients.length ? '#5a4a1a' : '#1e2d4a');
          const t = document.createElement('div');
          t.style.cssText = 'color:#e8f4ff;font-size:13px;font-weight:bold';
          t.textContent = '⚕ MEDICAL CLINIC';
          d.appendChild(t);
          if (!patients.length) {
            line(d, '', 'Every hand is fit — nothing to treat here.', '#1aff8c');
          } else {
            line(d, 'patients', `${patients.length}`, '#ffd700');
            line(d, 'price', `${Station.CLINIC_EACH} CC each — ${cost} CC total`, '#ffd700');
            line(d, 'includes', 'full heal · wounded back on their feet · plague cured', '#7a90a8');
            btn(d, `TREAT ALL — ${cost} CC`, run.scrap >= cost, () => {
              const r = s.healCrew(ship, run);
              notify(r.message, r.ok ? 'good' : 'warn');
              _renderStation();
            }, run.scrap >= cost ? '#1aff8c' : '#ff5566');
            if (run.scrap < cost) {
              line(d, '', `You have ${run.scrap} CC — ${cost - run.scrap} short.`, '#ff5566');
            }
          }
        }

        // ── QUARANTINE WARD — research posts only ──
        if (_showPart('quarantine')) {
          const carriers = ship.crew.filter(c => !c.dead && c.virus);
          if (carriers.length) {
            const isSci = s.type === 'science';
            const cost  = s.quarantineCost ? s.quarantineCost(ship) : carriers.length * 45;
            const d = card(right, isSci ? '#1a4a3a' : '#5a2a2a');
            const t = document.createElement('div');
            t.style.cssText = `color:${_virusCol()};font-size:13px;font-weight:bold`;
            t.textContent = '☣ QUARANTINE WARD';
            d.appendChild(t);
            line(d, 'carriers', carriers.map(c => c.name).join(', '), _virusCol());
            if (!isSci) {
              line(d, '', 'No ward here. Only a RESEARCH POST can treat the void-spider '
                        + 'virus — the clinic cannot touch it.', '#ff5566');
              line(d, '', 'Untreated, a carrier turns before the contract is out and leaves '
                        + 'an egg case in your hold.', '#ffb020');
            } else {
              line(d, 'price', `45 CC each — ${cost} CC total`, '#ffd700');
              btn(d, `TREAT — ${cost} CC`, run.scrap >= cost, () => {
                const r = s.cureVirus(ship, run);
                notify(r.message, r.ok ? 'good' : 'warn');
                _renderStation();
              }, run.scrap >= cost ? '#9fff7a' : '#ff5566');
              if (run.scrap < cost) {
                line(d, '', `You have ${run.scrap} CC — ${cost - run.scrap} short.`, '#ff5566');
              }
            }
          }
        }

        // ── FUMIGATION — general and research ports (update90b) ──
        if (_showPart('fumigation')) {
          const vermin = (ship.pests ?? []).filter(p => p.alive);
          if (vermin.length) {
            const here = s.offersFumigation;
            const cost = s.fumigationCost(ship);
            const rats = vermin.filter(p => p.isRat).length, spiders = vermin.length - rats;
            const d = card(right, here ? '#3a4a1a' : '#5a2a2a');
            const t = document.createElement('div');
            t.style.cssText = 'color:#e8f4ff;font-size:13px;font-weight:bold';
            t.textContent = '🐹 DUCT FUMIGATION';
            d.appendChild(t);
            line(d, 'in the ducts', [rats ? `${rats} dust hopper${rats > 1 ? 's' : ''}` : '',
                                     spiders ? `${spiders} spider${spiders > 1 ? 's' : ''}` : '']
                                     .filter(Boolean).join(', '), '#ffb020');
            if (!here) {
              line(d, '', 'Not done here — a general or research port will clear them.', '#ff5566');
            } else {
              line(d, 'price', `40 CC + 5 CC a head — ${cost} CC total`, '#ffd700');
              line(d, '', 'Egg cases stay: they are cargo.', '#7a90a8');
              btn(d, `CLEAR THE DUCTS — ${cost} CC`, run.scrap >= cost, () => {
                const r = s.fumigate(ship, run);
                notify(r.message, r.ok ? 'good' : 'warn');
                _renderStation();
              }, run.scrap >= cost ? '#9fff7a' : '#ff5566');
              if (run.scrap < cost) {
                line(d, '', `You have ${run.scrap} CC — ${cost - run.scrap} short.`, '#ff5566');
              }
            }
          }
        }

        // Consumables, bought in useful amounts — at a port they are the
        // quartermaster's now, dragged off his counter (update143)
        if (_showPart('goods')) [
          { key: 'fuel', title: 'He2 FUEL', stock: s.stock.fuel, unit: s.fuelCost(),
            have: _stationShip?.cargo ? _stationShip.cargo.countOf('fuel') : run.fuel,
            col: '#ff5566',
            note: 'Canisters into the hold — a port or a base pours them into the tank for free. Running dry strands you.',
            buy: (n) => s.buyFuel(n, run, _stationShip) },
          /* He-3 ORE (update56) — a mineral, not a tank. It says so on
             the card, because a row sitting under "He2 FUEL" that the
             ship does not burn is exactly the sort of thing a player
             finds out the hard way. */
          { key: 'he3', title: 'He-3 ORE', stock: s.stock.he3 ?? 0, unit: s.he3Cost(),
            have: _stationShip?.cargo ? _stationShip.cargo.countOfTag('he3') : 0,
            col: '#cfe4ff',
            note: 'A mineral, NOT fuel — your engines cannot burn it. Sells well, '
                + 'and the Moon Gate will need it.',
            buy: (n) => s.buyHe3(n, run, _stationShip) },
          { key: 'missiles', title: 'MISSILES', stock: s.stock.missiles, unit: s.missileCost(),
            have: run.missiles, col: '#ff7c20',
            note: 'Missile launchers bypass shields but eat these.',
            buy: (n) => s.buyMissiles(n, run, _stationShip) },
          /* TORPEDOES (update94) — only where a port carries them. */
          ...((s.stock.torpedoes ?? 0) > 0 ? [{ key: 'torpedoes', title: 'TORPEDOES', stock: s.stock.torpedoes,
            unit: s.torpedoCost(),
            have: _stationShip?.cargo ? _stationShip.cargo.countOf('torpedoes') : 0, col: '#4dd8c0',
            note: 'Torpedo tubes eat these — not missiles. They go through armour.',
            buy: (n) => s.buyTorpedoes(n, run, _stationShip) }] : []),
          /* MEDICAL SUPPLIES (update87): a kit is five doses since 93a. */
          { key: 'medkits', title: 'MEDICAL SUPPLIES', stock: s.stock.medkits ?? 0,
            unit: s.medkitCost(),
            have: _stationShip?.cargo ? _stationShip.cargo.countOf('heal') : 0,
            col: '#1aff8c',
            note: 'Five doses a kit: patch a wound, stand a man up, cure the corpse plague.',
            buy: (n) => s.buyMedkits(n, run, _stationShip) },
          /* RATIONS (update66) — one card per kind the port carries.
             Built from the stock rather than a fixed list of four, so a
             port that has no greens shows no greens instead of a row
             saying "sold out" for something it never stocked. */
          ...Object.entries(s.stock.rations || {}).map(([key, qty]) => {
            const def = CARGO_ITEMS[key];
            return {
              key, title: def.label.toUpperCase(), stock: qty,
              unit: s.rationCost(key),
              have: _stationShip?.cargo ? _stationShip.cargo.countOf('food') : 0,
              col: def.col,
              note: `${def.hunger} hunger · ${def.w * def.h} cell`
                  + `${def.w * def.h > 1 ? 's' : ''}`
                  + (def.meat === false ? ' · no meat — every mouth aboard eats it'
                                        : ''),
              buy: (n) => s.buyRations(key, n, run, _stationShip),
            };
          }),
        ].forEach(item => {
          const d = card(right);
          const t = document.createElement('div');
          t.style.cssText = `color:${item.col};font-size:13px;font-weight:bold`;
          t.textContent = item.title;
          d.appendChild(t);
          line(d, 'you carry', item.have, item.col);
          line(d, 'in stock',  item.stock);
          line(d, 'price', `${item.unit} CC each`, '#ffd700');
          line(d, '', item.note, '#7a90a8');
          const most = Math.min(item.stock, Math.floor(run.scrap / item.unit));
          if (most <= 0) {
            line(d, '', item.stock <= 0 ? 'Sold out at this port.'
                                        : `Not enough CC (${item.unit} each).`, '#ff5566');
          } else {
            [1, 5, most].filter((v, i, a) => v > 0 && v <= most && a.indexOf(v) === i)
              .forEach(n => {
                btn(d, n === most && most > 5 ? `ALL ${most} — ${n * item.unit} CC`
                                              : `+${n} — ${n * item.unit} CC`,
                    true, () => {
                      const r = item.buy(n);
                      notify(r.message, r.ok ? 'good' : 'warn');
                      _renderStation();
                    }, '#1aff8c');
              });
          }
        });
        break;
      }

      case 'weapons': {
        // ══ WEAPONS BAY ═══════════════════════════════════════
        // Two columns: what is BOLTED TO YOUR SHIP on the left (with
        // the cargo rack under it), what the STATION SELLS on the
        // right. Every gun shows the same four numbers in the same
        // place, so two guns can actually be compared at a glance.
        const ship = _stationShip;

        const wrap = document.createElement('div');
        wrap.style.cssText = 'grid-column:1/-1;display:flex;gap:14px;align-items:flex-start;padding:6px';
        container.appendChild(wrap);

        const column = (title, hint) => {
          const col = document.createElement('div');
          col.style.cssText = 'flex:1;min-width:0';
          const h = document.createElement('div');
          h.style.cssText = 'color:#4db8ff;font:13px Orbitron,monospace;letter-spacing:1px;margin:2px 0 2px';
          h.textContent = title;
          col.appendChild(h);
          if (hint) {
            const t = document.createElement('div');
            t.style.cssText = 'color:#7a90a8;font-size:10px;margin-bottom:8px';
            t.textContent = hint;
            col.appendChild(t);
          }
          wrap.appendChild(col);
          return col;
        };

        /* (The chip row that was here is the weapon card's now — one
           drawer on canvas for the station, the base and the fight; update112.) */

        const card = (parent, accent = '#1e2d4a') => {
          const d = document.createElement('div');
          d.style.cssText = `background:rgba(20,30,50,0.7);border:1px solid ${accent};
            border-radius:5px;padding:9px 11px;margin:0 0 8px`;
          parent.appendChild(d);
          return d;
        };

        const title = (parent, txt, col = '#e8f4ff', size = 13) => {
          const d = document.createElement('div');
          d.style.cssText = `color:${col};font-size:${size}px;font-weight:bold`;
          d.textContent = txt;
          parent.appendChild(d);
          return d;
        };

        const sub = (parent, txt, col = '#7a90a8') => {
          const d = document.createElement('div');
          d.style.cssText = `color:${col};font-size:10px;margin-top:3px`;
          d.textContent = txt;
          parent.appendChild(d);
          return d;
        };

        const btn = (parent, label, enabled, fn, color = '#4db8ff') => {
          const b = document.createElement('span');
          b.textContent = label;
          b.style.cssText = `display:inline-block;margin:6px 6px 0 0;padding:5px 12px;
            border:1px solid ${enabled ? color : '#333c50'};border-radius:3px;font-size:11px;
            color:${enabled ? color : '#4a6080'};cursor:${enabled ? 'pointer' : 'default'};
            user-select:none;background:${enabled ? color + '14' : 'transparent'}`;
          if (enabled) b.addEventListener('click', fn);
          parent.appendChild(b);
          return b;
        };

        // ── LEFT: the ship ────────────────────────────────────
        const left = column(`YOUR SHIP — ${ship.weaponRooms.length} weapon bay(s)`,
          'One gun per bay. A bay needs a crew member aboard it to charge its gun.');

        if (!ship.weaponRooms.length) {
          const d = card(left, '#5a2a2a');
          title(d, 'No weapon bay on this hull', '#ff5566');
          sub(d, 'Buy a Weapons module in the MODULES tab — it converts an empty compartment.');
        }

        ship.weaponRooms.forEach((room, slot) => {
          const w   = ship.weapons[slot];
          const lvl = room.system?.level ?? 1;
          const d   = card(left, w ? '#ffb020' : '#2a3346');
          if (!w) title(d, `BAY ${slot + 1} · empty`, '#7a90a8');

          if (w) {
            const def = WEAPON_DEFS[w.defKey] || {};
            // THE ONE WEAPON CARD (update112), as on the base rack and the mounts.
            d.appendChild(_weaponCardCanvas(w.defKey, { on: true, corner: `BAY ${slot + 1}` }));
            // The single most confusing rule in the shop, spelled out:
            if ((def.powerCost ?? 1) > lvl) {
              sub(d, `⚠ This bay is level ${lvl} — it cannot feed a ⚡${def.powerCost} gun. ` +
                     `Upgrade the bay in MODULES or the gun will never fire.`, '#ff5566');
            } else {
              sub(d, `Bay level ${lvl} — enough for this gun.`, '#1aff8c');
            }
            // "→ HOLD", not "→ CARGO": CARGO was the rack's name for
            // itself, and the screenshot for this package still had the
            // button pointing at a place that no longer exists.
            btn(d, 'UNINSTALL → HOLD', true, () => {
              const r = s.uninstallWeapon(ship, slot);
              notify(r.message, r.ok ? 'good' : 'warn');
              _renderStation();
            }, '#ffb020');
          } else {
            sub(d, `Bay level ${lvl}. Fit a gun out of the hold, or buy one.`);
            /* ONE LIST, NOT TWO (update75). This drew the loose rack AND
               the boxed crates, one FIT button per list, so the same gun
               could appear twice under two different verbs. There is
               only the hold now. */
            const boxed = (ship.cargo?.items ?? [])
              .filter(it => it.def.kind === 'weapon' && it.meta);
            boxed.forEach(it => {
              const wdef = WEAPON_DEFS[it.meta] || {};
              btn(d, `FIT ${wdef.label ?? it.meta}  (${it.w}x${it.h} crate)`, true, () => {
                const r = s.installFromCargo(ship, it, slot);
                notify(r.message, r.ok ? 'good' : 'warn');
                _renderStation();
              }, '#1aff8c');
            });
            if (!boxed.length) sub(d, 'No gun crates in the hold.', '#4a6080');
          }
        });

        /* ── GUNS IN THE HOLD ────────────────────────────────
         *
         * One section, one truth. Before update75 this screen had a
         * CARGO RACK list and a boxed-crate list side by side, with
         * BOX INTO HOLD and UNBOX ONTO THE RACK to shuffle a gun
         * between them — two homes for one object, and a player who
         * had to know which one he was looking at. The rack is gone;
         * every spare gun is a crate that occupies real cells. */
        const crates = (ship.cargo?.items ?? [])
          .filter(it => it.def.kind === 'weapon' && it.meta);

        const rackHead = document.createElement('div');
        rackHead.style.cssText = 'color:#4db8ff;font:12px Orbitron,monospace;margin:14px 0 6px';
        rackHead.textContent = `GUNS IN THE HOLD (${crates.length})`
          + (ship.cargo ? `  ·  ${ship.cargo.usedCells()}/${ship.cargo.capacity} cells used` : '');
        left.appendChild(rackHead);

        if (!crates.length) {
          const d = card(left);
          sub(d, 'No spare guns aboard. A gun is either bolted on or boxed in the hold — '
               + 'and a crate takes up real cells, so a gun you keep is a gun you are '
               + 'carrying instead of cargo.', '#4a6080');
        }

        crates.forEach(it => {
          const def = WEAPON_DEFS[it.meta] || {};
          const d = card(left, '#3a4a2a');
          d.appendChild(_weaponCardCanvas(it.meta, { corner: `BOXED ${it.w}x${it.h}` }));
          const freeMount = ship.freeBayFor(it.meta);
          btn(d, freeMount !== -1 ? `FIT → BAY ${freeMount + 1}` : 'NO FREE MOUNT',
              freeMount !== -1, () => {
                const r = s.installFromCargo(ship, it, freeMount);
                notify(r.message, r.ok ? 'good' : 'warn');
                _renderStation();
              }, '#1aff8c');
          btn(d, `SELL — ${Math.floor((def.cost ?? 20) * 0.5)} CC`, true, () => {
            const r = s.sellCargoWeapon(ship, run, it);
            notify(r.message, r.ok ? 'good' : 'warn');
            _renderStation();
          }, '#ff7c20');
          if (freeMount === -1) {
            sub(d, 'Every bay is full. Free one above, or sell this.', '#7a90a8');
          }
        });

        // ── RIGHT: the store ──────────────────────────────────
        const freeBay = ship.weaponRooms.findIndex((r, i) => !ship.weapons[i]);
        const right = column('STATION STOCK',
          freeBay !== -1
            ? `A gun you buy is fitted straight into bay ${freeBay + 1}.`
            : 'All bays are full — a purchase is boxed into the hold, and needs the room.');

        if (!s.stock.weapons.length) {
          const d = card(right);
          sub(d, 'No weapons in stock at this station.', '#4a6080');
        }

        s.stock.weapons.forEach((item, i) => {
          const def  = item.def;
          /* THE COUNTER QUOTES THE PRICE (update70). This read
             `def.cost` and so did `buyWeapon`, which is two copies of
             one number — and the black market's cut only ever reached
             one of them. */
          const cost = s.weaponCost(item);
          const afford = run.scrap >= cost;
          const d = card(right, item.sold ? '#2a3346' : (afford ? '#1e3a5c' : '#3a2020'));
          d.appendChild(_weaponCardCanvas(item.key, { dim: !!item.sold, corner: item.sold ? 'SOLD' : 'FOR SALE' }));
          sub(d, def.description);
          /* WHAT IT COSTS IN SPACE, not just in CC (update75). With no
             free bay the gun arrives as a crate, and the player has to
             be able to see how big it is BEFORE he pays. */
          if (freeBay === -1 && typeof cargoCrateForWeapon === 'function'
              && typeof CargoItem !== 'undefined') {
            const probe = new CargoItem(cargoCrateForWeapon(item.key));
            sub(d, `Arrives boxed: ${probe.w}x${probe.h} cells in the hold.`, '#4db8ff');
          }
          if (item.sold) {
            sub(d, 'SOLD OUT', '#4a6080');
          } else {
            btn(d, `BUY — ${cost} CC`, afford, () => {
              const r = s.buyWeapon(i, _stationShip, run);
              notify(r.message, r.ok ? 'good' : 'warn');
              _renderStation();
            }, afford ? '#1aff8c' : '#ff5566');
            if (!afford) sub(d, `You have ${run.scrap} CC — ${cost - run.scrap} short.`, '#ff5566');
          }
        });
        break;
      }

      case 'modules': {
        // ══ SHIP DIAGRAM SHOP ══════════════════════════════════
        // Left: new modules to buy. Right: a micro blueprint of the
        // ship — click an installed module to upgrade it in place,
        // or pick a new module and click an EMPTY compartment to
        // choose where it goes.
        const ship = _stationShip;
        const wrap = document.createElement('div');
        wrap.style.cssText = 'grid-column:1/-1;display:flex;gap:12px;align-items:flex-start;padding:6px';
        container.appendChild(wrap);

        const left  = document.createElement('div');
        left.style.cssText = 'width:225px;flex:none';
        const right = document.createElement('div');
        right.style.cssText = 'flex:1';
        wrap.appendChild(left); wrap.appendChild(right);

        const hdr = (parent, txt, color) => {
          const h = document.createElement('div');
          h.style.cssText = `color:${color};font-size:10px;letter-spacing:2px;margin:2px 0 6px;border-bottom:1px solid #1e2d4a;padding-bottom:3px`;
          h.textContent = txt;
          parent.appendChild(h);
        };

        // ── LEFT: purchasable new modules (select → click a room) ──
        hdr(left, '◆ NEW MODULES', '#1aff8c');
        const offers = [];
        (s.stock.newModules ?? []).forEach((item, i) => {
          if (!item.sold && !ship.getSystem(item.type) && !(item.type === 'artillery' && ship.roofHasRoom && !ship.roofHasRoom())) {   // update262
            offers.push({ kind: 'new', idx: i, label: SYSTEM_DEFS[item.type].label,
              desc: SYSTEM_DEFS[item.type].description, cost: s.moduleCost(item) });
          }
        });
        if (ship.roofHasRoom ? ship.roofHasRoom() : ship.weaponModuleCount < 3) {   // one per socket on her roof (update262)
          offers.push({ kind: 'wpn', label: `Weapon Module ${ship.weaponModuleCount + 1}`,
            desc: 'A fresh gun mount — one weapon per module.',
            cost: s.weaponModuleCost(ship) });
        }
        if (!offers.length) {
          const e = document.createElement('div');
          e.style.cssText = 'color:#4a6080;font-size:11px;padding:4px';
          e.textContent = 'Nothing new in stock here.';
          left.appendChild(e);
        }
        offers.forEach(off => {
          const sel = _shopPick &&
            _shopPick.kind === off.kind && _shopPick.idx === off.idx;
          const card = document.createElement('div');
          card.style.cssText = `background:${sel ? 'rgba(26,255,140,0.12)' : 'rgba(20,30,50,0.7)'};
            border:1px solid ${sel ? '#1aff8c' : '#1e2d4a'};border-radius:4px;
            padding:7px 9px;margin-bottom:6px;cursor:pointer`;
          const afford = run.scrap >= off.cost;
          card.innerHTML =
            `<div style="color:${afford ? '#e8f4ff' : '#5a7090'};font-size:12px">${off.label}</div>` +
            `<div style="color:#7a90a8;font-size:10px;margin:2px 0">${off.desc}</div>` +
            `<div style="color:#ffd700;font-size:11px">${off.cost} CC${sel ? '  — click a room ▶' : ''}</div>`;
          card.addEventListener('click', () => {
            if (!afford) { notify('Insufficient CC.', 'warn'); return; }
            _shopPick = sel ? null : { kind: off.kind, idx: off.idx };
            _shopRoomSel = null;
            _renderStation();
          });
          left.appendChild(card);
        });
        if (_shopPick) {
          const tip = document.createElement('div');
          tip.style.cssText = 'color:#1aff8c;font-size:10px;padding:4px;border:1px dashed #1aff8c;border-radius:4px';
          tip.textContent = '▶ Click an EMPTY compartment on the blueprint to install.';
          left.appendChild(tip);
        }

        // ── RIGHT: the ship blueprint ──
        hdr(right, '◆ SHIP BLUEPRINT — CLICK A MODULE TO UPGRADE', '#ffd700');
        const minX = Math.min(...ship.rooms.map(r => r.x));
        const minY = Math.min(...ship.rooms.map(r => r.y));
        const maxX = Math.max(...ship.rooms.map(r => r.x + r.w));
        const maxY = Math.max(...ship.rooms.map(r => r.y + r.h));
        const S = Math.min(420 / (maxX - minX), 250 / (maxY - minY));
        const bp = document.createElement('div');
        bp.style.cssText = `position:relative;width:${(maxX-minX)*S}px;height:${(maxY-minY)*S}px;
          background:rgba(7,9,16,0.8);border:1px solid #1e2d4a;border-radius:6px;margin-bottom:8px`;
        right.appendChild(bp);

        // elevator shafts (decorative)
        ship.elevators.shafts.forEach(sh => {
          const d = document.createElement('div');
          d.style.cssText = `position:absolute;left:${(sh.x - sh.width/2 - minX)*S}px;top:0;
            width:${sh.width*S}px;height:100%;background:rgba(20,28,48,0.7);border-left:1px solid #16233d;border-right:1px solid #16233d`;
          bp.appendChild(d);
        });

        const SHORT = { engines:'ENG', weapons:'WPN', shields:'SHD', piloting:'PIL',
          oxygen:'O₂', medbay:'MED', reactor:'RCT', cloaking:'CLK', autorepair:'RPR' };
        const COLORS = { engines:'#1aff8c', weapons:'#ff7c20', shields:'#4db8ff',
          piloting:'#ffd700', oxygen:'#8fd4ff', medbay:'#f2f6fa', reactor:'#ffb020',
          cloaking:'#cc44ff', autorepair:'#7dff9a' };

        ship.rooms.forEach(room => {
          const sys   = room.system;
          const empty = room.type === 'empty';
          const selR  = _shopRoomSel === room.id;
          const col   = empty ? '#3a4a63' : (COLORS[room.type] ?? '#4db8ff');
          const d = document.createElement('div');
          d.style.cssText = `position:absolute;box-sizing:border-box;
            left:${(room.x - minX)*S}px;top:${(room.y - minY)*S}px;
            width:${room.w*S}px;height:${room.h*S}px;
            border:${selR ? 2 : 1}px ${empty ? 'dashed' : 'solid'} ${selR ? '#ffffff' : col};
            background:${empty ? (_shopPick ? 'rgba(26,255,140,0.10)' : 'rgba(12,17,30,0.5)') : col + '22'};
            color:${col};font:9px "Share Tech Mono",monospace;
            display:flex;flex-direction:column;align-items:center;justify-content:center;
            cursor:pointer;user-select:none`;
          let wTag = '';
          if (room.type === 'weapons') {
            const wi = ship.weaponRooms.findIndex(r => r === room);
            wTag = ` ${wi + 1}`;
          }
          d.innerHTML = empty
            ? `<div>EMPTY</div>${_shopPick ? '<div style="font-size:8px">▶ install</div>' : ''}`
            : `<div>${SHORT[room.type] ?? '?'}${wTag}</div>` +
              `<div style="font-size:8px">L${room.type === 'shields' ? (sys.level/2)+'/3' :
                 room.type === 'reactor' ? ship.reactor.level + '/' + ship.reactor.maxLevel :
                 sys.level + '/' + (sys.def?.maxLevel ?? 8)}</div>`;
          d.addEventListener('click', () => {
            if (empty && _shopPick) {
              const r = _shopPick.kind === 'wpn'
                ? s.buyWeaponModuleAt(ship, run, room.id)
                : s.buyNewModuleAt(_shopPick.idx, ship, run, room.id);
              notify(r.message, r.ok ? 'good' : 'warn');
              _shopPick = null; _shopRoomSel = null;
              _renderStation();
              return;
            }
            _shopRoomSel = selR ? null : room.id;
            _renderStation();
          });
          bp.appendChild(d);
        });

        // ── detail / upgrade panel for the selected module ──
        const selRoom = _shopRoomSel ? ship.getRoomById(_shopRoomSel) : null;
        if (selRoom) {
          const det = document.createElement('div');
          det.style.cssText = 'background:rgba(20,30,50,0.8);border:1px solid #1e2d4a;border-radius:5px;padding:9px 11px';
          right.appendChild(det);
          if (selRoom.type === 'empty') {
            det.innerHTML = '<div style="color:#7a90a8;font-size:11px">Empty compartment — pick a NEW module on the left, then click here to install it.</div>';
          } else if (selRoom.type === 'reactor') {
            // THE PRICE MUST COME FROM THE SELLER, NOT THE REACTOR.
            // This line used to call ship.reactor.upgradeCost(), a LINEAR
            // 10+lvl*8 left over from before update30 made station prices
            // exponential. From reactor level 6 up the shop quoted less
            // than the till charged, so the button lit up, the player
            // clicked, and got "Insufficient CC." with the money in hand —
            // and it "fixed itself" at the next port only because they had
            // looted enough to clear the REAL price by then.
            const cost = s.reactorCost(ship);
            const max  = ship.reactor.level >= ship.reactor.maxLevel;
            det.innerHTML =
              `<div style="color:#ffb020;font-size:13px">Reactor — level ${ship.reactor.level}/${ship.reactor.maxLevel}</div>` +
              `<div style="color:#7a90a8;font-size:10px;margin:3px 0">1 power per level. Hits knock out power until repaired.</div>`;
            const b = document.createElement('span');
            b.textContent = max ? 'MAX LEVEL' : `UPGRADE  ${cost} CC  (+1 power)`;
            b.style.cssText = `display:inline-block;margin-top:4px;padding:4px 10px;border:1px solid ${max||run.scrap<cost?'#333c50':'#ffb020'};border-radius:3px;font-size:11px;color:${max||run.scrap<cost?'#4a6080':'#ffb020'};cursor:${max||run.scrap<cost?'default':'pointer'}`;
            if (!max && run.scrap >= cost) b.addEventListener('click', () => {
              const r = s.buyReactorUpgrade(ship, run);
              notify(r.message, r.ok ? 'good' : 'warn');
              _renderStation();
            });
            det.appendChild(b);
          } else {
            const sys   = selRoom.system;
            const idx   = ship.systems.indexOf(sys);
            const step  = (sys.type === 'shields' || sys.type === 'hangar') ? 2 : 1;
            const max   = sys.level + step > (sys.def?.maxLevel ?? 8);
            const cost  = s.systemUpgradeCost(sys);
            const lvlTxt = sys.type === 'shields'
              ? `level ${sys.level/2}/3 (${Math.floor(sys.level/2)} layers)`
              : `level ${sys.level}/${sys.def?.maxLevel ?? 8}`;
            let extra = '';
            if (sys.type === 'weapons') {
              const wi = ship.weaponRooms.findIndex(r => r === selRoom);
              const gun = ship.weapons[wi];
              extra = gun ? `<div style="color:#ff7c20;font-size:10px">Mounted: ${gun.label} ⚡${gun.powerCost}</div>`
                          : '<div style="color:#4a6080;font-size:10px">Empty mount — buy a gun in the Weapons tab.</div>';
            }
            det.innerHTML =
              `<div style="color:#e8f4ff;font-size:13px">${sys.label} — ${lvlTxt}</div>` +
              `<div style="color:#7a90a8;font-size:10px;margin:3px 0">${sys.def?.description ?? ''}</div>` + extra;
            const b = document.createElement('span');
            b.textContent = max ? 'MAX LEVEL' : `UPGRADE  ${cost} CC`;
            b.style.cssText = `display:inline-block;margin-top:4px;padding:4px 10px;border:1px solid ${max||run.scrap<cost?'#333c50':'#ffd700'};border-radius:3px;font-size:11px;color:${max||run.scrap<cost?'#4a6080':'#ffd700'};cursor:${max||run.scrap<cost?'default':'pointer'}`;
            if (!max && run.scrap >= cost) b.addEventListener('click', () => {
              const r = s.upgradeSystemAt(ship, run, idx);
              notify(r.message, r.ok ? 'good' : 'warn');
              _renderStation();
            });
            det.appendChild(b);
          }
        } else {
          const hint = document.createElement('div');
          hint.style.cssText = 'color:#4a6080;font-size:10px;padding:4px';
          hint.textContent = 'Click any module on the blueprint for details & upgrades.';
          right.appendChild(hint);
        }
        break;
      }

      case 'cargo': {
        // ══ CARGO MARKET ══════════════════════════════════════
        // Selling is a list, not a grid — you are not repacking here,
        // you are picking what leaves the ship. The grid itself lives
        // on the loot screen (C on the map).
        const ship = _stationShip;
        const wrap = document.createElement('div');
        wrap.style.cssText = 'grid-column:1/-1;padding:6px';
        container.appendChild(wrap);

        const hold = ship?.cargo;
        if (!hold) {
          const d = document.createElement('div');
          d.style.cssText = 'color:#4a6080;font-size:11px;padding:10px';
          d.textContent = 'This hull has no cargo hold.';
          wrap.appendChild(d);
          break;
        }

        const hdr = document.createElement('div');
        hdr.style.cssText = 'display:flex;justify-content:space-between;align-items:baseline;margin:2px 0 10px';
        const portNote = s.blackMarket
            ? '<span style="color:#ff8adf">His hold — he buys and sells what no port will '
              + 'put on a manifest.</span>'
          : s.type === 'military'
            ? '<span style="color:#ff5566">Fleet yard — contraband is SEIZED here, not bought.</span>'
          : s.type === 'science'
            ? '<span style="color:#4dd8ff">Research post — data cores and relics fetch a premium.</span>'
          : s.type === 'outpost'
            ? '<span style="color:#ffb020">Frontier outpost — low prices, but nobody asks about contraband.</span>'
            : '<span style="color:#1aff8c">Trade hub — fair prices across the board.</span>';
        hdr.innerHTML = `<div style="color:#4db8ff;font:13px Orbitron,monospace">CARGO HOLD
            <span style="color:#7a90a8;font:11px Share Tech Mono,monospace">
            &nbsp;${hold.usedCells()}/${hold.capacity} cells used</span></div>
          <div style="font-size:11px">${portNote}</div>`;
        wrap.appendChild(hdr);

        /* ── WHAT HE HAS FOR SALE (update70) ───────────────────
         *
         * Ports have no such list: this is the one thing the black
         * market ADDS to the shop rather than reprices. Drawn above
         * the hold, and BEFORE the "your hold is empty" line, because
         * an empty hold is exactly the state you arrive in when you
         * have come to buy. */
        if ((s.stock.goods ?? []).length) {
          const gh = document.createElement('div');
          gh.style.cssText = 'color:#ff8adf;font:12px Orbitron,monospace;margin:0 0 8px';
          gh.textContent = 'FOR SALE OUT OF HIS HOLD';
          wrap.appendChild(gh);
          const gg = document.createElement('div');
          gg.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));'
                           + 'gap:8px;margin-bottom:14px';
          wrap.appendChild(gg);
          s.stock.goods.forEach((item, i) => {
            const def = (typeof CARGO_ITEMS !== 'undefined') ? CARGO_ITEMS[item.key] : null;
            if (!def) return;
            const cost = s.goodsCost(item);
            const afford = (run?.scrap ?? 0) >= cost;
            const c = document.createElement('div');
            c.style.cssText = `background:rgba(20,30,50,0.7);border:1px solid ${item.sold ? '#2a3346' : '#5a2a4a'};
              border-radius:5px;padding:9px 11px;display:flex;flex-direction:column;gap:4px`;
            c.innerHTML = `
              <div style="display:flex;justify-content:space-between;align-items:baseline">
                <span style="color:${def.col};font:12px Orbitron,monospace">${def.label}</span>
                <span style="color:#7a90a8;font-size:10px">${def.w ?? 1}x${def.h ?? 1}</span>
              </div>
              <div style="color:#7a90a8;font-size:10px;line-height:1.35">${def.desc || ''}</div>`;
            /* Local button, deliberately: `btn` above lives inside the
               repair tab's own block and is out of scope here. */
            const bb = document.createElement('span');
            const col = item.sold ? '#4a6080' : (afford ? '#1aff8c' : '#ff5566');
            bb.textContent = item.sold ? 'SOLD'
                           : afford ? `BUY — ${cost} CC`
                           : `${cost} CC — ${cost - (run?.scrap ?? 0)} short`;
            bb.style.cssText = `align-self:flex-start;margin-top:4px;padding:5px 12px;
              border:1px solid ${col};border-radius:3px;font-size:11px;color:${col};
              cursor:${(!item.sold && afford) ? 'pointer' : 'default'};user-select:none;
              background:${col}14`;
            if (!item.sold && afford) {
              bb.addEventListener('click', () => {
                const r = s.buyGoods(i, Save.getRun(), _stationShip);
                notify(r.message, r.ok ? 'good' : 'warn');
                _renderStation();
              });
            }
            c.appendChild(bb);
            gg.appendChild(c);
          });
        }

        if (!hold.items.length) {
          const d = document.createElement('div');
          d.style.cssText = 'color:#4a6080;font-size:11px;padding:10px';
          d.textContent = s.blackMarket
            ? 'Your hold is empty — nothing of yours to sell him.'
            : 'The hold is empty. Board a derelict after a fight to fill it.';
          wrap.appendChild(d);
          break;
        }

        const grid = document.createElement('div');
        grid.style.cssText = 'display:grid;grid-template-columns:repeat(auto-fill,minmax(240px,1fr));gap:8px';
        wrap.appendChild(grid);

        /* ONE SET OF RULES FOR SELLING (update144): the broker's counter
           and this list both go through Station.sellToBroker — refusals,
           seizure and price live there. SELL EVERYTHING skips refusals. */
        const sellOne = (it) => {
          if (it.sellRefusal?.(s.type)) return;
          const r = s.sellToBroker(it);
          if (!r.ok) { notify(r.message, 'warn'); return; }
          hold.remove(it);
          notify(r.message, r.seized ? 'alert' : 'good');
          Audio.sfx.uiClick?.();
          _renderStation();
        };

        [...hold.items].forEach(it => {
          const price = s.brokerPrice(it) ?? 0;
          const seized = s.brokerSeizes(it);
          const c = document.createElement('div');
          c.style.cssText = `background:rgba(20,30,50,0.7);border:1px solid ${seized ? '#5a2a2a' : '#1e3a5c'};
            border-radius:5px;padding:9px 11px;display:flex;flex-direction:column;gap:4px`;
          c.innerHTML = `
            <div style="display:flex;justify-content:space-between;align-items:baseline">
              <span style="color:${it.def.col};font:12px Orbitron,monospace">${it.label}</span>
              <span style="color:#7a90a8;font-size:10px">${it.w}x${it.h}</span>
            </div>
            <div style="color:#7a90a8;font-size:10px;line-height:1.35">${it.def.desc || ''}</div>
            ${it.damaged ? '<div style="color:#ff5566;font-size:10px">SPOILED — worth a fraction</div>' : ''}
            ${seized ? '<div style="color:#ff5566;font-size:10px">CONTRABAND — they will take it and fine you</div>' : ''}`;
          const refused = it.sellRefusal?.(s.type);
          if (refused) {
            const n = document.createElement('div');
            n.style.cssText = 'color:#8a7a52;font-size:10px;margin-top:4px';
            n.textContent = `NOT FOR SALE — ${refused}`;
            c.appendChild(n);
            grid.appendChild(c);
            return;
          }
          const b = document.createElement('span');
          b.textContent = seized ? 'HAND IT OVER' : `SELL  ${price} CC`;
          const col = seized ? '#ff5566' : '#1aff8c';
          b.style.cssText = `align-self:flex-start;margin-top:4px;padding:5px 12px;border:1px solid ${col};
            border-radius:3px;font-size:11px;color:${col};cursor:pointer;user-select:none;background:${col}14`;
          b.addEventListener('click', () => sellOne(it));
          c.appendChild(b);
          grid.appendChild(c);
        });

        const sellAll = document.createElement('span');
        const total = hold.items.reduce((n, it) =>
          n + (s.brokerPrice(it) ?? 0), 0);
        sellAll.textContent = `SELL EVERYTHING  →  ${total} CC`;
        sellAll.style.cssText = `display:inline-block;margin:12px 0 0;padding:7px 16px;border:1px solid #1aff8c;
          border-radius:3px;font-size:11px;color:#1aff8c;cursor:pointer;user-select:none;background:#1aff8c14`;
        sellAll.addEventListener('click', () => {
          [...hold.items].forEach(sellOne);
        });
        wrap.appendChild(sellAll);
        break;
      }

      case 'crew': {
        // ══ HIRING HALL ═══════════════════════════════════════
        // A recruit is a long-term investment, so the card shows what
        // you are actually buying: every skill, the corporation's real
        // perk (not just an XP list) and whether you have room aboard.
        const ship = _stationShip;
        const wrap = document.createElement('div');
        wrap.style.cssText = 'grid-column:1/-1;padding:6px';
        container.appendChild(wrap);

        const aboard = ship.crew.filter(c => !c.dead).length;
        const ROOM   = Station.CREW_ROOM;

        const bar = document.createElement('div');
        bar.style.cssText = `display:flex;justify-content:space-between;align-items:center;
          background:rgba(20,30,50,0.7);border:1px solid #1e2d4a;border-radius:5px;
          padding:8px 12px;margin-bottom:10px`;
        bar.innerHTML =
          `<span style="color:#4db8ff;font:13px Orbitron,monospace">HIRING HALL</span>` +
          `<span style="font-size:11px;color:${aboard >= ROOM ? '#ff5566' : '#7a90a8'}">` +
          `crew aboard: <b style="color:#c8d8f0">${aboard}/${ROOM}</b>` +
          `${aboard >= ROOM ? ' — no bunk free' : ''}</span>`;
        wrap.appendChild(bar);

        if (!s.stock.crew.length) {
          const e = document.createElement('div');
          e.style.cssText = 'color:#4a6080;padding:16px;font-size:12px';
          e.textContent = 'Nobody is looking for a berth at this port.';
          wrap.appendChild(e);
          break;
        }

        /** What the corporation ACTUALLY does for you, in plain words. */
        const CORP_PERK = CORP_PERK_TEXT;

        const grid = document.createElement('div');
        grid.style.cssText = 'display:flex;flex-wrap:wrap;gap:10px';
        wrap.appendChild(grid);

        s.stock.crew.forEach((item, i) => {
          const m    = item.member;
          const corp = CORP_DEFS[m.race] || {};
          const fee    = s.crewCost();
          const afford = run.scrap >= fee;
          const canHire = !item.sold && afford && aboard < ROOM;

          const c = document.createElement('div');
          c.style.cssText = `width:364px;box-sizing:content-box;background:rgba(20,30,50,0.7);
            border:1px solid ${item.sold ? '#2a3346' : (corp.color || '#1e2d4a')}66;
            border-radius:5px;padding:10px 12px;opacity:${item.sold ? 0.45 : 1}`;
          grid.appendChild(c);

          /* THE ONE CREW CARD (update112) — the recruit is drawn exactly as
             he will look in the barracks and on the roster: his face, his
             rank, his HP and every skill, on a small canvas inside the
             station card. The corporation's perk stays under it in words. */
          c.appendChild(_crewCardCanvas(m, 364, 66));

          // The perk that actually matters
          const perk = document.createElement('div');
          perk.style.cssText = 'color:#9fb4cc;font-size:10px;line-height:1.5;margin:8px 0 6px';
          perk.textContent = `${corp.label || m.race}: ${CORP_PERK[m.race] || 'Steady hand, no special training.'}`;
          c.appendChild(perk);

          // Price + hire
          const foot = document.createElement('div');
          foot.style.cssText = 'display:flex;align-items:center;justify-content:space-between;margin-top:8px';
          const price = document.createElement('span');
          price.style.cssText = 'color:#ffd700;font-size:13px';
          price.textContent = `${fee} CC`;
          foot.appendChild(price);

          const b = document.createElement('span');
          b.textContent = item.sold ? 'HIRED'
                        : aboard >= ROOM ? 'NO BUNK FREE'
                        : !afford ? `NEED ${fee - run.scrap} MORE CC`
                        : 'SIGN THEM ON';
          b.style.cssText = `padding:5px 12px;border-radius:3px;font-size:11px;user-select:none;
            border:1px solid ${canHire ? '#1aff8c' : '#333c50'};
            color:${canHire ? '#1aff8c' : '#4a6080'};
            background:${canHire ? '#1aff8c14' : 'transparent'};
            cursor:${canHire ? 'pointer' : 'default'}`;
          if (canHire) b.addEventListener('click', () => {
            const r = s.buyCrew(i, ship, run);
            notify(r.message, r.ok ? 'good' : 'warn');
            _renderStation();
          });
          foot.appendChild(b);
          c.appendChild(foot);
        });
        break;
      }

      // ('reactor' tab retired — the reactor is upgraded by clicking
      //  its room on the Modules blueprint, like every other module)
    }
  }

  /** A crew card (Renderer.drawCrewCard, size M with skills) on a canvas
   *  element, for the DOM screens — twice the pixels, drawn once. */
  function _crewCardCanvas(rec, w, h) {
    const cv = document.createElement('canvas');
    const k = 2;
    cv.width = w * k; cv.height = h * k;
    cv.style.cssText = `width:${w}px;height:${h}px;display:block`;
    try {
      const g = cv.getContext && cv.getContext('2d');
      if (g && Renderer.drawCrewCard) {
        g.scale?.(k, k);
        Renderer.drawCrewCard(g, rec, 0, 0, 'M', { w, h, skills: true });
      }
    } catch (e) { /* a picture never breaks the station */ }
    return cv;
  }

  /** A weapon card (Renderer.drawWeaponCard, size M) on a canvas element
   *  for the station screens — scales down with its column, never stretches. */
  function _weaponCardCanvas(key, opts = {}) {
    const w = 400, h = 64, k = 2;
    const cv = document.createElement('canvas');
    cv.width = w * k; cv.height = h * k;
    cv.style.cssText = `width:100%;max-width:${w}px;height:auto;display:block;margin:2px 0 4px`;
    try {
      const g = cv.getContext && cv.getContext('2d');
      if (g && Renderer.drawWeaponCard) {
        g.scale?.(k, k);
        Renderer.drawWeaponCard(g, key, 0, 0, 'M', { w, h, ...opts });
      }
    } catch (e) { /* a picture never breaks the station */ }
    return cv;
  }

  function _addCard(container, name, desc, price, canBuy, onBuy, extraClass = '') {
    const card = document.createElement('div');
    card.className = `shop-card ${extraClass}`;
    card.innerHTML = `
      <div class="shop-card-name">${name}</div>
      <div class="shop-card-desc">${desc}</div>
      <div class="shop-card-price">${price}</div>
      ${canBuy
        ? `<div class="shop-card-buy">BUY</div>`
        : `<div class="shop-card-buy disabled">${extraClass === 'sold-out' ? 'SOLD OUT' : 'CANNOT AFFORD'}</div>`
      }
    `;
    if (canBuy) {
      card.querySelector('.shop-card-buy').addEventListener('click', e => {
        e.stopPropagation();
        onBuy();
      });
    }
    container.appendChild(card);
  }

  // ── Graveyard screen — RETIRED ────────────────────────────
  //  The fallen live on THE HILL now (BaseScreen's MEMORIAL tab), which
  //  is drawn on the canvas beside the barracks it is the other half of.
  //  This DOM modal and the main-menu entry that opened it are gone.

  // ── Update ───────────────────────────────────────────────

  function update(dt) {
    _updateNotifs(dt);
    /* …after the big word, not over it (update387): a FATALITY's or a MERCY's banner stands where the scale comes up */
    if (_maat && !_maatWaits()) { _maat.t += Math.max(0, dt || 0); if (_maat.t >= MAAT_SHOW) _maat = null; }
  }

  /* ── MA'AT MOVES (update288, jj 2.12: „karma… pasek jak w Red Dead Redemption 2, jak jest progres lub w drugą
     stronę") ── Every time his Ma'at moves (Commander.shift) the scale comes up under the header for MAAT_SHOW seconds:
     the feather slides from where he stood to where he stands now, the gain in green or the loss in red beside it. */
  const MAAT_SHOW = 3.8, MAAT_SLIDE = 0.9;
  let _maat = null;
  function showMaat(from, to) {
    if (from == null || to == null || Math.round(from) === Math.round(to)) return;
    _maat = { from, to, t: 0 };
  }
  function _maatWaits() { return _maat?.t === 0 && typeof Finish !== 'undefined' && !!Finish.banner?.(); }
  function maatShown() { return _maat ? { ..._maat } : null; }
  /* …where nothing else stands (update391): it came up under the notices' place, which in a fight is the jobs' line, on the
     chart its buttons and on the report the title itself. The game says where on each of them (`maatY`). */
  function _drawMaat(ctx, W, at = null) {
    if (!_maat || _maatWaits() || typeof Renderer === 'undefined' || !Renderer.drawMaatBar) return;
    const m = _maat, k = Math.min(1, m.t / MAAT_SLIDE), e = 1 - Math.pow(1 - k, 3);
    const now = m.from + (m.to - m.from) * e, d = Math.round(m.to - m.from);
    const a = Math.min(1, m.t / 0.25, (MAAT_SHOW - m.t) / 0.5);
    const B = { w: 300, h: 48 }; B.x = Math.round(W / 2 - B.w / 2); B.y = at ?? (_notifAt ?? NOTIF_BOX).y + (_notifAt ?? NOTIF_BOX).h + 6;
    ctx.save();
    ctx.globalAlpha = Utils.clamp(a, 0, 1);
    ctx.fillStyle = 'rgba(13,17,32,0.94)';
    ctx.beginPath(); ctx.roundRect(B.x, B.y, B.w, B.h, 4); ctx.fill();
    ctx.strokeStyle = d > 0 ? 'rgba(61,220,132,0.6)' : 'rgba(255,85,102,0.6)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(B.x + 0.5, B.y + 0.5, B.w - 1, B.h - 1, 4); ctx.stroke();
    Renderer.drawStatIcon?.(ctx, 'maat', B.x + 8, B.y + 6, 12, '#fff0c8');
    ctx.font = '10px Orbitron, monospace'; ctx.textAlign = 'left'; ctx.fillStyle = '#e8c46a';
    ctx.fillText('KARMA', B.x + 24, B.y + 16);
    ctx.font = 'bold 12px Share Tech Mono, monospace'; ctx.textAlign = 'right';
    ctx.fillStyle = d > 0 ? '#3ddc84' : '#ff5566';
    const pulse = m.t < MAAT_SLIDE ? 1 + 0.25 * Math.sin(m.t * 18) : 1;
    ctx.save(); ctx.translate(B.x + B.w - 10, B.y + 16); ctx.scale(pulse, pulse);
    ctx.fillText(`${d > 0 ? '▲ +' : '▼ −'}${Math.abs(d)}`, 0, 0); ctx.restore();
    ctx.font = '9px Share Tech Mono, monospace'; ctx.textAlign = 'left'; ctx.fillStyle = '#7a90a8';
    ctx.fillText(Renderer.maatWord ? Renderer.maatWord(Math.round(m.to)) : '', B.x + 72, B.y + 16);
    Renderer.drawMaatBar(ctx, B.x + 26, B.y + 33, B.w - 52, now, { h: 7, from: m.from, ends: true });
    ctx.restore();
  }

  // ── Draw ─────────────────────────────────────────────────

  function draw(ctx, state) {
    const W = Renderer.getWidth(), H = Renderer.getHeight();
    /* WHERE THE LOG WINDOW IS, NOTHING POPS UP IN THE MIDDLE (update90a).
       update88 put the notices in a window in a fight and left them in
       the middle of the screen on the map and whenever the window was
       shut. The player: "zlikwiduj logi na środku ekranu, mamy je teraz
       w oknie". On the map and in a fight they go to the window only —
       shut, its tab counts what came in. Screens without the window
       (base, menus) still get the pop-ups, or a notice there would be
       said to nobody. */
    _logCompact = !!state?.logCompact;
    _notifAt = state?.notifBox ?? null;
    _logYard = (Renderer.HUD_LOOK?.on && typeof ShipConsole !== 'undefined' && state?.playerShip) ? ShipConsole.yard(state.playerShip) : null;   // update356
    if (state?.logPanel) {
      drawLogPanel(ctx);
      _notifs.length = 0;             // already in the log — not queued up for later
    } else {
      _drawNotifs(ctx, W);
    }
    _drawMaat(ctx, W, state?.maatY);                // the scale, when his Ma'at has just moved (update288)
    _drawTooltip(ctx, W, H);

    // Skill panel — LEFT side, below crew roster (crew roster drawn by Renderer HUD)
    // Skill panel shows ONLY while HOVERING a crew member (sprite or
    // list row) — a selected crew no longer permanently covers the ship.
    const hovered = _hoveredCrew(state.playerShip);
    if (state.playerShip && hovered && Renderer.RADIAL?.on && Renderer.RADIAL.open) { /* the wheel is up: nothing over it (update381) */ }
    else if (state.playerShip && hovered) {
      _drawCrewFile(ctx, hovered, _drawSkillPanelLeft(ctx, hovered, state.playerShip));
    } else if (state?.moduleTips && state.playerShip && _weaponUnderMouse(state.playerShip)) {
      _drawWeaponTip(ctx, state.playerShip);                         // the gun card under the pointer (update277)
    } else if (state?.moduleTips && state.playerShip) {
      /* THEIR MODULES TOO (update242): the badge of an enemy module answers the same way — unless she is cloaked */
      const foe = state.enemyShip && !state.enemyShip.getSystem?.('cloaking')?.cloakActive ? state.enemyShip : null;
      drawModuleTip(ctx, moduleUnderMouse(state.playerShip) || !foe ? state.playerShip : foe);
    }
  }

  /** The module of OUR ship whose BADGE is under the cursor, or null.
   *  Only the badge (update90a): the whole room used to answer, so the
   *  card opened over the crew every time the mouse crossed a module on
   *  its way to giving an order — "przeszkadza". */
  function moduleUnderMouse(ship) {
    if (!ship || typeof Input === 'undefined') return null;
    if (typeof Iso !== 'undefined' && Iso.on() && Iso.has(ship)) return Iso.moduleAt(ship, Input.mouse.x, Input.mouse.y, Iso.aiming ? 9e9 : _selected?.length ? 0.8 : 0.35);      // in 3D: her screen on the wall, or the machine under a pointer at rest (update400)
    const { x: mx, y: my } = typeof Lens !== 'undefined' ? Lens.mouse() : Input.mouse;      // the badge is on the hull (update391)
    const room = ship.rooms.find(r => {
      const b = r.system?.badgeRect?.();
      return b && mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h;
    });
    return room ? room.system : null;
  }

  /**
   * WHAT A MODULE DOES, ON HOVER (update88). Built by Ship.moduleInfo from
   * the real rules; a row the module already delivers is lit, a row it
   * would need more levels or power for is grey — so "why is my medbay
   * not curing the plague" answers itself.
   */
  /* THE MODULE TIP IN RICH TEXT (update274, C18 stage 2): one look with every other tip — the module's name in its
     colour with its picture; "level 3 · powered 2 · 1 shot out" with the power and the damage marked; a row the module
     already delivers lit (● and its numbers and words coloured), a row it would need more for grey (○). L locks it. */
  let _modLockShip = null;
  function moduleTipSpec(ship, sys) {
    const info = sys && ship?.moduleInfo ? ship.moduleInfo(sys) : null;
    if (!info) return null;
    const theirs = ship.isPlayer === false;          // update242: an enemy module's card, in red
    const lvl = sys.level, dmg = sys.damagedLevels ?? 0;
    const pw = sys.type === 'reactor' ? (ship.reactor?.totalPower ?? 0) : sys.effectivePower();
    const sub = [`level ${lvl}`, `{power:${sys.type === 'reactor' ? 'output' : 'powered'} ${pw}}`];
    if (dmg) sub.push(`[-]${dmg} shot out[/]`);
    const body = info.rows.filter(r => r.text).map(r => r.on ? `[+]●[/] ${RichText.auto(r.text)}` : `[.]○ ${r.text}[/]`).join('\n');
    const col = theirs ? '#ff6b7d' : '#4db8ff';
    return {
      title: theirs ? `ENEMY · ${info.title}` : info.title, col, w: 360,
      drawIcon: Renderer.drawSystemIcon ? (c, x, y, sz) => Renderer.drawSystemIcon(c, sys.type, x, y, sz, theirs ? '#ffc8d0' : '#c8e8ff') : null,
      sub: sub.join('  ·  '), body,
    };
  }
  function drawModuleTip(ctx, ship) {
    const hot = moduleUnderMouse(ship);
    if (typeof RichText !== 'undefined') {
      if (Input.isPressed?.('KeyL')) {
        if (RichText.locked()) { RichText.unlock(); _modLockShip = null; }
        else if (hot) {
          const r = RichText.drawTip(ctx, moduleTipSpec(ship, hot), Input.mouse.x, Input.mouse.y, hot);
          if (r) { RichText.toggleLock(hot, r.x, r.y); _modLockShip = ship; }
          return;
        }
      }
      let sys = hot, sh = ship;
      const L = RichText.locked();
      if (L && _modLockShip && _modLockShip.systems?.includes(L)) { sys = L; sh = _modLockShip; }
      else if (L && _modLockShip) { RichText.unlock(); _modLockShip = null; }
      if (!sys) return;
      RichText.drawTip(ctx, moduleTipSpec(sh, sys), Input.mouse.x, Input.mouse.y, sys);
      return;
    }
  }

  /* ── THE GUN'S TIP (update277, C18): over a weapon card in the fight — what it does, in the game's colours ── */
  function weaponTipSpec(def, w = null) {
    if (!def) return null;
    const pct = (x) => `${Math.round(x * 100)}%`;
    const col = Renderer.weaponCol ? Renderer.weaponCol(w?.defKey ?? Object.keys(WEAPON_DEFS).find(k => WEAPON_DEFS[k] === def)) : (Renderer.weaponColor?.(def.type) ?? '#4db8ff');
    const stats = [];
    const hull = def.hull_damage ?? def.damage ?? 0;
    if (hull > 0) stats.push(['damage', `{dmg:${hull}}${(def.shots ?? 1) > 1 ? ` × ${def.shots} shots` : ''}`]);
    const pierces = def.pierceShields ?? (def.type === 'missile' || def.type === 'cannon');
    const sd = def.shieldDamage ?? def.shield_damage ?? 1;
    stats.push(['shields', pierces ? '[+]{shield:goes straight through}[/]' : sd > 0 ? `{shield:takes ${sd} bar${sd > 1 ? 's' : ''}}` : '[.]does not touch them[/]']);
    if ((def.moduleDamage ?? 0) > 0) stats.push(['module', `{repair:−${def.moduleDamage} level${def.moduleDamage > 1 ? 's' : ''}}`]);
    if (def.crewDamage?.[1] > 0) stats.push(['crew', `{hp:${def.crewDamage[0]}–${def.crewDamage[1]} HP}`]);
    if (def.stunTime > 0) stats.push(['stun', `{power:${def.stunTime} s without power}`]);
    stats.push(['charge', `{charge:${w?.chargeSeconds ? w.chargeSeconds() : def.chargeTime} s}`], ['power', `{power:${def.powerCost ?? 0}}`]);
    if (def.missileUse) stats.push(['ammo', `{missile:${def.missileUse} missile a shot}`]);
    if (def.torpedoUse) stats.push(['ammo', `{missile:${def.torpedoUse} torpedo a shot}`]);
    if (def.fireChance > 0) stats.push(['fire', `${def.fireChance > 0.12 ? '[!]' : '[.]'}{fire:${pct(def.fireChance)}}[/]`]);
    if (def.breachChance > 0) stats.push(['breach', `${def.breachChance > 0.12 ? '[!]' : '[.]'}{breach:${pct(def.breachChance)}}[/]`]);
    return { title: def.label, col, icon: 'dmg', w: 300, sub: `${def.type ?? ''}${def.role ? ' · ' + def.role : ''}`,
             body: RichText.auto(def.description ?? ''), stats };
  }
  function _weaponUnderMouse(ship) {
    if (typeof RichText === 'undefined' || !Renderer.weaponCards) return null;
    const c = Renderer.weaponCards().find(r => Utils.pointInRect(Input.mouse.x, Input.mouse.y, r.x, r.y, r.w, r.h));
    return c ? ship.weapons?.[c.i] ?? null : null;
  }
  function _drawWeaponTip(ctx, ship) {
    const w = _weaponUnderMouse(ship);
    if (!w || (typeof Iso !== 'undefined' && Iso.on() && Iso.aiming)) return;      // she is being aimed: nothing over their ship (update406)
    /* over the gun's own card, never on it: its bar and READY stay in sight (update406, jj 30.12: „przy broni źle pokazane info") */
    const c = Renderer.weaponCards().find(r => Utils.pointInRect(Input.mouse.x, Input.mouse.y, r.x, r.y, r.w, r.h)), spec = weaponTipSpec(w.def ?? WEAPON_DEFS[w.defKey], w), B = RichText.tipBox?.(ctx, spec);
    if (B && RichText.drawTipAt && c.y - B.h - 8 > 60) RichText.drawTipAt(ctx, spec, Math.min(c.x, Renderer.getWidth() - B.w - 4), c.y - B.h - 8, B); else RichText.drawTip(ctx, spec, Input.mouse.x, Input.mouse.y);
  }

  /** HIS CARD IN THE CONSOLE'S DRESS (update354, jj's GPT battle screen, stage one). Beside the list's plate, level
   *  with its top, in her yard's frame: his face big, his house, his rank; HP in pips; AIR and FOOD (a robot: ENERGY)
   *  each with its icon; SKILLS, every one with its icon, its name and its three squares, the next one filling as a
   *  thin line under them; his weapon at the foot. Returns where the file goes under it, as the old card does. */
  function _drawCrewCardKit(ctx, crew, ship) {
    const kit = !!Renderer.flightKit?.(), IN = kit ? { x: 8, y: 12, foot: 6 } : { x: 0, y: 0, foot: 0 };      // the windows' frame is thicker: the file lies in it, not on it (update395)
    const L = Renderer.CREW_LOOK, PX = Renderer.crewPanelX() + IN.x, PW = L.cardW;
    const PY = (Renderer.crewListRect?.()?.y ?? 108) + IN.y;
    const Y = (typeof ShipConsole !== 'undefined' && ship) ? ShipConsole.yard(ship) : null;
    const skills = Object.entries(crew.skills ?? {}).filter(([k]) => SKILL_DEFS[k]);
    const ranked = !crew.isPet && !crew.isRobot;
    const lvl = (typeof rankLevelOf !== 'undefined') ? rankLevelOf(crew) : 0;
    const arm = (typeof CrewArms !== 'undefined') ? CrewArms.def(crew.sidearm) : null;
    const ARM_H = arm && !crew.isPet ? 24 : 0;
    const hasAir = crew.isRobot || (typeof SUIT_AIR !== 'undefined' && crew.airMax && crew.airMax() > 0);
    const hasFood = typeof HUNGER !== 'undefined' && !crew.isRobot;
    const nBars = (hasAir ? 1 : 0) + (hasFood ? 1 : 0);
    const HEAD = 52, ROW = 20, SKH = 16, SKR = 17;
    const PH = 10 + HEAD + ROW + nBars * ROW + 4 + (skills.length ? SKH + skills.length * SKR : 0) + ARM_H + 8;
    const F = (sz, b = false) => `${b ? 'bold ' : ''}${sz}px Share Tech Mono, monospace`;
    const txt = (t, x, y, col, sz = 10, al = 'left', b = false) => { ctx.font = F(sz, b); ctx.fillStyle = col; ctx.textAlign = al; ctx.fillText(t, x, y); ctx.textAlign = 'left'; };
    ctx.save();
    const FR = { x: PX - IN.x, y: PY - IN.y, w: PW + 2 * IN.x, h: PH + IN.y + IN.foot };
    if (Y && _kitFrame(ctx, FR, { ...Y, label: 'CREW FILE' })) { /* in the windows' finish */ } else
    if (Y) ShipConsole.drawFrame(ctx, PX, PY, PW, PH, { ...Y, label: 'CREW FILE' }, { alpha: 0.97 });
    else { ctx.fillStyle = 'rgba(13,17,32,0.96)'; ctx.fillRect(PX, PY, PW, PH); ctx.strokeStyle = '#1a8cff'; ctx.strokeRect(PX + 0.5, PY + 0.5, PW - 1, PH - 1); }
    const edge = Y?.edge ?? '#2a3d5c';

    // ── his face, his name, his house, his rank ──
    const fs = 44, fx = PX + 8, fy = PY + 10;
    ctx.fillStyle = '#05080e'; ctx.fillRect(fx - 2, fy - 2, fs + 4, fs + 4);
    ctx.strokeStyle = edge; ctx.lineWidth = 1; ctx.strokeRect(fx - 1.5, fy - 1.5, fs + 3, fs + 3);
    Renderer.drawCrewPortrait?.(ctx, crew, fx, fy, fs);
    const tx = fx + fs + 8;
    const gx = Renderer.drawCorpGlyph?.(ctx, crew, tx, PY + 11, 10) ? 13 : 0;
    txt(String(crew.name ?? '').slice(0, 13), tx + gx, PY + 20, crew.dead ? '#7a8298' : '#f2f6fa', 12, 'left', true);
    txt(crew.corpLabel || '', tx, PY + 32, crewColor(crew), 9);
    if (ranked) {
      Renderer.drawRankInsignia(ctx, lvl, tx, PY + 37, 9);
      Renderer.drawSpecialties(ctx, crew, tx + 22, PY + 37, 9, 3);
      txt(`${(typeof rankName !== 'undefined') ? rankName(lvl) : ''} (${lvl})`, tx, PY + 57, '#c8d0dc', 9);
    } else if (crew.isRobot) txt('ROBOT', tx, PY + 45, '#9fb4d0', 9);
    let sy = PY + 10 + HEAD;

    // ── his hit points, in pips ──
    const f = crew.hp / Math.max(1, crew.maxHp);
    const hpCol = Renderer.hpCol(f);
    if (typeof ShipConsole !== 'undefined' && !crew.isRobot) ShipConsole.drawHeart(ctx, PX + 13, sy + 6, 2.6, crew.dead ? '#3a4252' : '#ff5a6e');
    txt(crew.isRobot ? 'FRAME' : 'HP', PX + 22, sy + 9, '#8ba0b8', 10);
    txt(`${Math.ceil(crew.hp)}/${crew.maxHp}`, PX + PW - 8, sy + 9, hpCol, 10, 'right');
    const nP = Renderer.crewPips(crew), pips = (frac, col) => Renderer.drawPipRow(ctx, PX + 8, sy + 12, PW - 16, 6, frac, nP, col);      // every row of his has as many boxes (update391)
    pips(f, hpCol);
    sy += ROW;

    // ── AIR and FOOD (a robot: its ENERGY), each with its icon ──
    const icon = (k, col) => (typeof UIKit !== 'undefined') ? UIKit.icon(ctx, k, PX + 13, sy + 5, 12, col) : null;
    if (crew.isRobot && typeof Robots !== 'undefined') {
      const e = Robots.energyFrac(crew), col = e < 0.2 ? '#ff2d44' : e < 0.5 ? '#ffb020' : '#ffd84a';
      icon('power', col); txt('ENERGY', PX + 22, sy + 9, '#8ba0b8');
      txt(`${Math.round(e * 100)}%`, PX + PW - 8, sy + 9, col, 10, 'right');
      pips(e, col);
      sy += ROW;
    } else if (hasAir) {
      const a = crew.airFrac(), col = a < SUIT_AIR.LOW_FRACTION ? '#ff2d44' : '#4db8ff';
      icon('air', col); txt('AIR', PX + 22, sy + 9, '#8ba0b8');
      txt(`${Math.ceil(crew.air ?? 0)}s / ${Math.round(crew.airMax())}s`, PX + PW - 8, sy + 9, col, 10, 'right');
      pips(a, col);                                  // the seconds are written over it; the row counts like his hit points (update391)
      sy += ROW;
    }
    if (hasFood) {
      const h = crew.hunger ?? 100;
      const col = h <= HUNGER.STARVING ? '#ff2d44' : h < HUNGER.HUNGRY ? '#ffb020' : '#1aff8c';
      icon('ration', col); txt('FOOD', PX + 22, sy + 9, '#8ba0b8');
      txt(h <= HUNGER.STARVING ? 'STARVING' : h < HUNGER.HUNGRY ? 'hungry' : 'fed', PX + PW - 8, sy + 9, col, 10, 'right');
      pips(Utils.clamp(h, 0, 100) / 100, col);
      sy += ROW;
    }
    sy += 4;

    // ── SKILLS: an icon, a name, three squares ──
    if (skills.length) {
      txt('SKILLS', PX + 8, sy + 9, '#4db8ff', 9, 'left', true);
      /* what the star means, on the heading's line — only when one of his is full (update392) */
      const spec = !!Renderer.isMaxed && skills.some(([, s]) => Renderer.isMaxed(s.level)), sw = spec ? 72 : 0;
      ctx.fillStyle = Utils.rgba('#4db8ff', 0.35); ctx.fillRect(PX + 48, sy + 5, PW - 56 - sw, 1);
      if (spec) { txt('SPECIALIST', PX + PW - 8, sy + 9, Renderer.SPEC.gold, 9, 'right', true); Renderer.drawSpecStar(ctx, PX + PW - 8 - (ctx.measureText?.('SPECIALIST')?.width ?? 52) - 14, sy - 1, 11); }
      sy += SKH;
      const SQ = { w: 14, h: 9, gap: 3 }, n = MAX_SKILL_LEVEL, sqW = n * SQ.w + (n - 1) * SQ.gap, qx = PX + PW - 8 - sqW;
      skills.forEach(([key, sk]) => {
        const def = SKILL_DEFS[key], lv = sk.level ?? 0, col = lv > 0 ? def.color : '#4a5a70';
        const ik = Renderer.SKILL_ICON?.[key];
        if (ik) Renderer.drawStatIcon(ctx, ik, PX + 8, sy + 1, 10, col);
        /* A FULL SKILL IS A SPECIALISATION (update392, jj: „między ikoną i tekstem umiejętności a 3 paipami … ikonka
           specjalności”): the gold star before the three squares, the gold line round them, the row a little lit */
        const top = !!Renderer.isMaxed?.(lv);
        if (top) { ctx.fillStyle = 'rgba(255,210,74,0.10)'; ctx.fillRect(PX + 5, sy - 3, PW - 10, SQ.h + 6); }
        txt(def.label.slice(0, 10), PX + 22, sy + 9, lv > 0 ? def.color : '#5a6a84', 10);
        if (top) { Renderer.drawSpecStar(ctx, qx - 18, sy - 2, 13); Renderer.drawSpecRing(ctx, qx - 2, sy - 2, sqW + 4, SQ.h + 4); }
        for (let l = 0; l < n; l++) {
          const x = qx + l * (SQ.w + SQ.gap);
          if (l < lv) {
            ctx.fillStyle = def.color; ctx.fillRect(x, sy, SQ.w, SQ.h);
            ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(x, sy, SQ.w, 1);
            ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x, sy + SQ.h - 1, SQ.w, 1);
          } else {
            ctx.fillStyle = '#0c121e'; ctx.fillRect(x, sy, SQ.w, SQ.h);
            ctx.strokeStyle = '#2a3a52'; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, sy + 0.5, SQ.w - 1, SQ.h - 1);
          }
        }
        if (lv < n) {                                   // the next square filling, as a line under the three
          const xpMax = def.xpPerLevel?.[lv] ?? 150;
          ctx.fillStyle = '#0a1010'; ctx.fillRect(qx, sy + SQ.h + 2, sqW, 2);
          ctx.fillStyle = def.color; ctx.fillRect(qx, sy + SQ.h + 2, sqW * Utils.clamp((sk.xp ?? 0) / xpMax, 0, 1), 2);
        }
        sy += SKR;
      });
    }
    // ── his weapon ──
    if (ARM_H) {
      ctx.fillStyle = Utils.rgba(arm.col, 0.14);
      ctx.fillRect(PX + 6, sy - 2, PW - 12, 20);
      CrewArms.icon(ctx, crew.sidearm, PX + 22, sy + 8, crew.sidearm === 'laser_rifle' ? 1 : 2);
      txt(arm.label, PX + 44, sy + 7, arm.col, 10);
      const nAm = arm.kind === 'ranged' ? `${CrewArms.ammo(crew)}/${arm.ammo}${crew._reloadT > 0 ? ' reload' : ''}` : `×${arm.mult}`;
      txt(nAm, PX + 44, sy + 16, '#8ba0b8', 10);
    }
    ctx.restore();
    _crewCardKitRect = FR;
    return { x: FR.x, y: FR.y + FR.h };
  }
  let _crewCardKitRect = null;

  /** Compact skill readout under the crew list on the left */
  function _drawSkillPanelLeft(ctx, crew, ship = null) {
    if (Renderer.CREW_LOOK?.on) return _drawCrewCardKit(ctx, crew, ship);   // in the console's dress (update354)
    // Read, not repeated: the roster's mark strip fills the gutter up
    // to exactly this edge (see Renderer.crewPanelX).
    const PX = Renderer.crewPanelX ? Renderer.crewPanelX() : 142;
    const PY = 108;
    const PW = 150;

    /* THE PANEL IS AS TALL AS WHAT IS IN IT (update47).
       PH was a hard-coded 210 that exactly fitted eight skill rows —
       so the moment update47 put an air bar and a food bar above
       them, the last two skills were drawn below the border. And a
       cat, which has ONE skill now, would have had 150 pixels of
       empty box under it. Count the rows and size the box. */
    const nSkills = Object.keys(crew.skills).filter(k => SKILL_DEFS[k]).length;
    /* A ROBOT (update291, jj 3.12: „roboty nie używają O2, nie mają głodu"): no AIR, no FOOD — its ENERGY instead. */
    const nBars   = crew.isRobot ? 1
                  : ((typeof SUIT_AIR !== 'undefined' && crew.airMax && crew.airMax() > 0) ? 1 : 0)
                  + ((typeof HUNGER !== 'undefined') ? 1 : 0);
    /* HIS RANK, IN HIS FILE (update97). The insignia on the roster row
       used to carry a tooltip of its own, and it opened ON TOP of this
       panel (jj). The rank and what he is a specialist in live here now,
       with everything else about him: insignia and specialisation icons
       on one line, the rank by name under them. */
    const lvl   = (typeof rankLevelOf !== 'undefined') ? rankLevelOf(crew) : 0;
    const RANK_H = crew.isPet || crew.isRobot ? 0 : 32;     // a robot wears no rank (update285)
    const HEAD = 14;     // the crew card on top is 14 taller than the old name line (update112)
    /* HIS WEAPON (update174): one row under the skills, when he carries one. */
    const arm = (typeof CrewArms !== 'undefined') ? CrewArms.def(crew.sidearm) : null;
    const ARM_H = arm && !crew.isPet ? 24 : 0;
    const PH = 50 + HEAD + RANK_H + nBars * 22 + nSkills * 20 + ARM_H;

    ctx.fillStyle = 'rgba(13,17,32,0.94)';
    ctx.beginPath(); ctx.roundRect(PX, PY, PW, PH, 5); ctx.fill();
    ctx.strokeStyle = '#1a8cff'; ctx.lineWidth = 1; ctx.stroke();

    /* HIS CARD ON TOP (update112) — the same S card the roster, the deck
       and the loadout draw: his face, his name, his insignia, his HP. */
    Renderer.drawCrewCard?.(ctx, crew, PX + 4, PY + 4, 'S', { w: PW - 8, h: 34 });

    ctx.textAlign = 'left';
    ctx.fillStyle = crewColor(crew);
    ctx.font = '10px Share Tech Mono, monospace';
    ctx.fillText(crew.corpLabel || '', PX + 8, PY + 31 + HEAD);
    ctx.fillStyle = '#8ba0b8';
    ctx.fillText(`${crew.isRobot ? 'FRAME' : 'HP'} ${Math.ceil(crew.hp)}/${crew.maxHp}`, PX + 78, PY + 31 + HEAD);   // a robot has a frame, not a body (update291)

    /* ── LIFE SUPPORT (update47) ────────────────────────────
       Two meters that kill slowly, above the skills, because they are
       what you check when you are deciding whether to send this man
       through a vented compartment or whether he can wait for the
       next contract to eat.

       AIR is in seconds and says so. "0.34 of a tank" is not a
       decision; "9s" is — that is either enough to cross the room or
       it is not. */
    let sy = PY + 42 + HEAD;
    if (RANK_H) {
      Renderer.drawRankInsignia(ctx, lvl, PX + 8, sy + 1, 10);
      Renderer.drawSpecialties(ctx, crew, PX + 36, sy + 1, 10, 3);
      ctx.font = '9px Share Tech Mono, monospace';
      ctx.fillStyle = '#c8d0dc';
      ctx.textAlign = 'left';
      const name = (typeof rankName !== 'undefined') ? rankName(lvl) : '';
      ctx.fillText(`${name} (${lvl})`, PX + 8, sy + 24);
      sy += RANK_H;
    }
    const bar = (label, frac, col, right, pips = false) => {
      ctx.font = '10px Share Tech Mono, monospace';
      ctx.fillStyle = '#8ba0b8';
      ctx.fillText(label, PX + 8, sy + 9);
      ctx.textAlign = 'right';
      ctx.fillStyle = col;
      ctx.fillText(right, PX + PW - 8, sy + 9);
      ctx.textAlign = 'left';
      /* Boxes for anything counted out of a hundred (update54) — HP and
         the stomach. AIR keeps its bar: it is SECONDS draining, not a
         tally, and a countdown reads better as a line than as steps. */
      if (pips) {
        Renderer.drawPips(ctx, PX + 8, sy + 11, PW - 16, 6,
                          Utils.clamp(frac, 0, 1) * 100, 100, col);
      } else {
        ctx.fillStyle = '#0a1010';
        ctx.fillRect(PX + 8, sy + 12, PW - 16, 4);
        ctx.fillStyle = col;
        ctx.fillRect(PX + 8, sy + 12, (PW - 16) * Utils.clamp(frac, 0, 1), 4);
      }
      sy += 22;
    };

    if (crew.isRobot && typeof Robots !== 'undefined') {
      const e = Robots.energyFrac(crew);
      bar('ENERGY', e, e < 0.2 ? '#ff2d44' : e < 0.5 ? '#ffb020' : '#ffd84a', `${Math.round(e * 100)}%`, true);
    } else if (typeof SUIT_AIR !== 'undefined' && crew.airMax && crew.airMax() > 0) {
      const f = crew.airFrac();
      bar('AIR', f, f < SUIT_AIR.LOW_FRACTION ? '#ff2d44' : '#4db8ff',
          `${Math.ceil(crew.air ?? 0)}s / ${Math.round(crew.airMax())}s`);   // seconds — stays a bar
    }
    if (typeof HUNGER !== 'undefined' && !crew.isRobot) {
      const h = Utils.clamp((crew.hunger ?? 100) / 100, 0, 1);
      bar('FOOD', h,
          crew.hunger <= HUNGER.STARVING ? '#ff2d44'
            : crew.hunger < HUNGER.HUNGRY ? '#ffb020' : '#1aff8c',
          crew.hunger <= HUNGER.STARVING ? 'STARVING'
            : crew.hunger < HUNGER.HUNGRY ? 'hungry' : 'fed', true);
    }
    sy += 4;

    Object.entries(crew.skills).forEach(([key, sk]) => {
      const def = SKILL_DEFS[key];
      if (!def) return;

      ctx.fillStyle = sk.level > 0 ? def.color : '#3a4a5e';
      ctx.font = '10px Share Tech Mono, monospace';
      ctx.fillText(def.label.slice(0, 9), PX + 8, sy + 9);

      for (let l = 0; l < MAX_SKILL_LEVEL; l++) {
        ctx.fillStyle = l < sk.level ? def.color : '#1a2030';
        ctx.fillRect(PX + 92 + l * 15, sy, 11, 10);
      }
      // XP progress toward next level
      if (sk.level < MAX_SKILL_LEVEL) {
        const xpMax = (SKILL_DEFS[key].xpPerLevel[sk.level] ?? 150);
        ctx.fillStyle = '#0a1010';
        ctx.fillRect(PX + 8, sy + 12, PW - 16, 3);
        ctx.fillStyle = def.color;
        ctx.fillRect(PX + 8, sy + 12, (PW - 16) * Utils.clamp(sk.xp / xpMax, 0, 1), 3);
      }
      sy += 20;
    });
    if (ARM_H) {
      ctx.fillStyle = Utils.rgba(arm.col, 0.14);
      ctx.fillRect(PX + 6, sy - 2, PW - 12, 20);
      CrewArms.icon(ctx, crew.sidearm, PX + 22, sy + 8, crew.sidearm === 'laser_rifle' ? 1 : 2);
      ctx.font = '10px Share Tech Mono, monospace'; ctx.textAlign = 'left';
      ctx.fillStyle = arm.col;
      ctx.fillText(arm.label, PX + 44, sy + 7);
      ctx.fillStyle = '#8ba0b8';
      const n = arm.kind === 'ranged' ? `${CrewArms.ammo(crew)}/${arm.ammo}${crew._reloadT > 0 ? ' reload' : ''}` : `×${arm.mult}`;
      ctx.fillText(n, PX + 44, sy + 16);
      sy += ARM_H;
    }
    /* HIS FILE IN RICH TEXT (update274b → 275, C18 stage 3): under the card, what the bars do not say — his build and
       what it does to him, what he last ate and what that does, how he is (sick, frozen, starving), his weapon in its
       rarity's colour. */
    return { x: PX, y: PY + PH };                                    // the file goes under it (update275)
  }
  function _drawCrewFile(ctx, crew, at) {
    if (typeof RichText === 'undefined' || !at) return;
    const spec = crewFileSpec(crew);
    if (spec) RichText.drawTipAt(ctx, spec, at.x, at.y + 6, RichText.tipBox(ctx, spec));
  }

  /** What the file under his card says (update275). Null for a cat with nothing to tell. */
  function crewFileSpec(crew) {
    if (!crew) return null;
    const pct = (m) => Math.round(Math.abs(m - 1) * 100);
    const stats = [];
    /* the build — not a cat, not a robot (update260) */
    if (!crew.isPet && !crew.isRobot && typeof WEIGHT !== 'undefined' && Number.isFinite(crew.weight)) {
      const b = crew.build(), w = Math.round(crew.weight);
      if (b === 'average') stats.push(['build', `[*]average[/] (${w}) — no change`]);     // always there (update279)
      else {
        const W = WEIGHT, g = (k) => W[k][b];
        const fx = b === 'heavy'
          ? [`[-]${pct(g('PACE'))}% slower on foot[/]`, `[+]${pct(g('ZERO_G'))}% more way adrift[/]`, `[+]knocked down ${pct(g('KNOCK'))}% shorter[/]`, `[!]eats ${pct(g('APPETITE'))}% more[/]`]
          : [`[+]${pct(g('PACE'))}% quicker on foot[/]`, `[-]${pct(g('ZERO_G'))}% slower adrift[/]`, `[-]knocked down ${pct(g('KNOCK'))}% longer[/]`, `[+]eats ${pct(g('APPETITE'))}% less[/]`];
        stats.push(['build', `[*]${b}[/] (${w}) — ${fx.join(', ')}`]);
      }
      /* the diet (update272) */
      if (crew._diet) {
        const d = W_DIET_NOTE[crew._diet] ?? '';
        stats.push(['last meal', `{${crew._diet}:${crew._diet[0].toUpperCase() + crew._diet.slice(1)}}${d ? ' — ' + d : ''}`]);
      }
    }
    /* what he is a specialist in, and what that is good for (update392) */
    if (Renderer.SPEC?.on && !crew.isPet) {
      const top = Renderer.specialtiesOf(crew).filter(k => SKILL_DEFS[k]);
      if (top.length) stats.unshift(['specialist', top.map(k => `[*]${SKILL_DEFS[k].label}[/] — ${SKILL_DEFS[k].tip ?? ''}`).join('\n')]);
    }
    /* how he is */
    const how = [];
    if (crew.infected) how.push('[-]{plague:corpse plague}[/] — the medbay at level 3 cures it');
    if (crew.virus) how.push('[-]{plague:spider virus}[/] — the medbay at level 5, or antiviral serum');
    if (crew.frozen) how.push('[!]frozen in carbonite[/]');
    /* HIS STOMACH, ALWAYS (update279, jj 30.11: „his file jest ok, ale jak jest broń, to jest info tylko o broni, nie ma
       reszty o głodzie itd."): the file showed hunger only once he was hungry — a fed man with a knife had nothing but
       the knife. Now every man has his build and his stomach in it: how full, and what that does to his hands. */
    if (typeof HUNGER !== 'undefined' && !crew.isRobot && !crew.isPet && Number.isFinite(crew.hunger)) {
      const H = HUNGER, n = Math.round(crew.hunger), E = H.EFFORT, eff = (k) => Math.round((E[k] - 1) * 100);
      const row = crew.hunger <= H.STARVING ? `[-]{food:starving ${n}%}[/] — losing HP and weight, hands ${eff('starving')}%`
                : crew.hunger < H.HUNGRY   ? `[!]{food:hungry ${n}%}[/] — losing weight, hands ${eff('hungry')}%`
                : crew.hunger > H.FED      ? `[+]{food:well fed ${n}%}[/] — hands +${eff('fed')}%`
                :                            `{food:fed ${n}%} — hands as usual`;
      stats.push(['stomach', row]);
    } else if (typeof HUNGER !== 'undefined' && !crew.isRobot) {
      if (crew.hunger <= HUNGER.STARVING) how.push('[-]{food:starving}[/] — losing HP and weight');
      else if (crew.hunger < HUNGER.HUNGRY) how.push('[!]{food:hungry}[/] — losing weight');
    }
    if (crew.state === 'injured') how.push('[-]{hp:down}[/] — carry him to the medbay');
    if (how.length) stats.push(['state', how.join('\n')]);
    /* his weapon */
    const arm = (typeof CrewArms !== 'undefined') ? CrewArms.def(crew.sidearm) : null;
    if (arm && !crew.isPet) {
      const rar = CrewArms.rarityOf?.(crew) ?? 'metal', R = (typeof CREW_RARITY !== 'undefined') ? CREW_RARITY[rar] : null;
      const lab = CrewArms.labelOf?.(crew.sidearm, rar) ?? arm.label;
      const what = arm.kind === 'ranged' ? `${CrewArms.ammo(crew)}/${arm.ammo} shots` : `{dmg:×${(arm.mult * (R?.mult ?? 1)).toFixed(2)}} in a brawl`;
      stats.push(['weapon', `{${rar}:${lab}} · ${what}`]);
    }
    if (!stats.length) return null;                                   // a cat with nothing to tell
    return { title: crew.isPet ? 'HIS NATURE' : 'HIS FILE', col: '#4db8ff', icon: crew.isPet ? null : 'fight', w: 240, stats };
  }
  const W_DIET_NOTE = { metal: '[+]slims him[/]', jadeite: 'no weight', silver: 'no weight', gold: '[!]fattens him while fed[/]', helium: 'no weight' };

  // ── Public API ───────────────────────────────────────────

  return {
    /** The header notice (update164): its box, and the queue behind it. */
    NOTIF_BOX, notices: () => _notifs.map(n => ({ ...n })),
    showMaat, maatShown, MAAT_SHOW,
    notify, logLine, drawLogPanel, logRect, logButtonRect, logClick, toggleLog, isLogOpen, logEntries, clearLog,
    moduleUnderMouse, drawModuleTip, moduleTipSpec, crewFileSpec, weaponTipSpec,
    update,
    draw,
    showTooltip,
    hideTooltip,
    selectCrew,
    selectCrewGroup,
    getSelectedCrewAll,
    deselectCrew, unselect,
    getSelectedCrew,
    handlePowerClick,
    openStation,
    /* Render one tab of the open shop. The game switches tabs by
       clicking them; this is the same door, opened by name, so the
       counter can be checked from a test — a price that is right in
       `Station` and wrong on the button is a bug nobody would see
       until a player paid it (update70). */
    stationTab(tab) { _activeTab = tab; _renderStationTab(tab); },
    closeStation,
    drawCrewPanel,
    /* The hover readout, exposed so the draw suite can assert on what
       is actually IN it. It used to be reachable only by faking a
       mouse over a roster row, which is why nobody ever checked that
       every row fitted inside the box — and the moment update47 put
       two bars above the skills, the last two ran out of it. */
    _skillPanel: _drawSkillPanelLeft,
    crewCardKitRect: () => _crewCardKitRect,          // update354
    logYard: () => _logYard,                          // update356
  };

})();
