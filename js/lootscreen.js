/* ============================================================
   MOON WARS — lootscreen.js
   Two holds side by side and a cursor: the salvage screen.

   Used two ways:
     LootScreen.openLoot(wreckGrid, holdGrid, opts)  — boarding a wreck,
         left grid is the derelict's hold, and a clock is running.
     LootScreen.openHold(holdGrid, opts)             — just looking at
         your own cargo between jumps. No clock, no left grid.

   game.js drives it exactly like BaseScreen:
       LootScreen.update(dt)  → 'done' | null
       LootScreen.draw(ctx)
   ============================================================ */

'use strict';

const LootScreen = (() => {

  /* ── ONE CELL, EVERYWHERE (update112) ─────────────────────
   * jj: "kratki wszystkich cargo tego samego rozmiaru — teraz kratki bazy
   * są mniejsze niż statku; weź pod uwagę rozbudowę magazynu, aby zawsze
   * było miejsce". The cell used to SHRINK to make the tallest grid fit,
   * so a crate was a different size on the shelf than in the hold. It is
   * one size now, on every grid in the game, and a grid bigger than the
   * space it has (a warehouse that has been extended, column by column)
   * SCROLLS inside a window instead of shrinking. */
  const CELL       = 36;
  const GAP        = 4;
  const PITCH      = CELL + GAP;
  const GRID_TOP   = 208;
  const GRID_BOT   = 452;   // the detail panel starts at 470
  const VIEW_ROWS  = Math.floor((GRID_BOT - GRID_TOP + GAP) / PITCH);   // 6
  const VIEW_COLS  = 13;    // two windows of 13 and the gap still fit 1280

  function _cell() { return CELL; }

  /* How far each window is scrolled, in cells. */
  let _scroll = { wreck: { x: 0, y: 0 }, hold: { x: 0, y: 0 } };
  function _view(which) {
    const g = which === 'wreck' ? _wreck : _hold;
    if (!g) return null;
    const vc = Math.min(g.cols, VIEW_COLS), vr = Math.min(g.rows, VIEW_ROWS);
    const sc = _scroll[which];
    sc.x = Utils.clamp(sc.x, 0, g.cols - vc);
    sc.y = Utils.clamp(sc.y, 0, g.rows - vr);
    return { g, vc, vr, sx: sc.x, sy: sc.y };
  }
  function _scrollBy(which, dx, dy) {
    const v = _view(which);
    if (!v) return;
    _scroll[which].x += dx; _scroll[which].y += dy;
    _view(which);
  }

  let _wreck   = null;      // CargoGrid | null
  let _hold    = null;      // CargoGrid
  let _opts    = {};
  let _carry   = null;      // { item, from, homeX, homeY, homeRot } — in hand
  let _sel     = null;      // the CLICKED item the detail panel and buttons act on
  let _clock   = 0;         // seconds this screen has been open — for the double click
  let _lastPick = null;     // { item, t } — the last crate taken into the hand
  let _rightWas = false;    // right button last frame, for an edge
  let _timer   = 0;         // seconds left (loot mode)
  let _timed   = false;
  let _zones   = [];
  let _flash   = '';
  let _flashT  = 0;
  let _done    = false;
  let _log     = [];        // recent one-liners
  let _armPick = null;      // update174: the sidearm crate ARM ▸ is handing out

  /* ── Open / close ─────────────────────────────────────── */

  function openLoot(wreckGrid, holdGrid, opts = {}) {
    _wreck = wreckGrid; _hold = holdGrid; _opts = opts;
    _timed = opts.seconds != null;
    _timer = opts.seconds ?? 0;
    _carry = null; _sel = null; _done = false; _log = []; _rightWas = false;
    _lastPick = null; _clock = 0; _armPick = null;
    if (typeof RichText !== 'undefined') RichText.unlock();          // a locked tip does not outlive its screen (update273)
    _scroll = { wreck: { x: 0, y: 0 }, hold: { x: 0, y: 0 } };
    _flash = opts.intro || ''; _flashT = _flash ? 4 : 0;
  }

  function openHold(holdGrid, opts = {}) {
    _wreck = null; _hold = holdGrid; _opts = opts;
    _timed = false; _timer = 0;
    _carry = null; _sel = null; _done = false; _log = []; _rightWas = false;
    _lastPick = null; _clock = 0; _armPick = null;
    if (typeof RichText !== 'undefined') RichText.unlock();          // a locked tip does not outlive its screen (update273)
    _scroll = { wreck: { x: 0, y: 0 }, hold: { x: 0, y: 0 } };
    _flash = ''; _flashT = 0;
  }

  function isOpen() { return !!_hold && !_done; }

  function _say(msg, good = true) {
    _flash = msg; _flashT = 3;
    _log.unshift(msg);
    if (_log.length > 4) _log.pop();
    if (typeof UI !== 'undefined') UI.notify?.(msg, good ? 'good' : 'warn');
  }

  /* ── Geometry ─────────────────────────────────────────── */

  const SPAN = 150;   // clear space between the two holds

  /** The WINDOW a grid is seen through: its on-screen rectangle (only the
   *  visible cells), and which cell is in its top-left corner (sx, sy). */
  function _gridRect(which) {
    const v = _view(which);
    if (!v) return null;
    const g = v.g;
    const w = v.vc * PITCH - GAP;
    const h = v.vr * PITCH - GAP;
    // Hold alone → centred. Both → the PAIR is centred, so two small
    // grids sit next to each other instead of hugging opposite walls.
    let x;
    if (!_wreck) {
      x = (1280 - w) / 2;
    } else {
      const wW = _view('wreck').vc * PITCH - GAP;
      const hW = _view('hold').vc  * PITCH - GAP;
      const span = SPAN - (_opts.leftPanel && _tidy() ? 18 : 0);         // a trader's window stands beside them: a step away from it (update392)
      const left = (1280 - (wW + span + hW)) / 2;
      x = which === 'wreck' ? left : left + wW + span;
    }
    const y = GRID_TOP;
    return { x, y, w, h, grid: g, sx: v.sx, sy: v.sy, vc: v.vc, vr: v.vr,
             scrolls: g.cols > v.vc || g.rows > v.vr };
  }

  /** Grid cell under a point, or null. */
  function _cellAt(which, mx, my) {
    const CELL = _cell();
    const r = _gridRect(which);
    if (!r) return null;
    if (!Utils.pointInRect(mx, my, r.x, r.y, r.w, r.h)) return null;
    const cx = Math.floor((mx - r.x) / (CELL + GAP)) + r.sx;
    const cy = Math.floor((my - r.y) / (CELL + GAP)) + r.sy;
    if (cx < r.sx || cy < r.sy || cx >= r.sx + r.vc || cy >= r.sy + r.vr) return null;
    if (cx < 0 || cy < 0 || cx >= r.grid.cols || cy >= r.grid.rows) return null;
    return { cx, cy, grid: r.grid, which };
  }

  /* ── Update ───────────────────────────────────────────── */

  function update(dt) {
    if (!_hold) return null;
    const CELL = _cell();
    if (_flashT > 0) _flashT -= dt;

    if (_timed && !_done) {
      _timer -= dt;
      if (_timer <= 0) {
        _timer = 0;
        _say(_opts.timeoutText || 'Out of time — casting off!', false);
        return _finish();
      }
    }

    const mx = Input.mouse.x, my = Input.mouse.y;
    _clock += dt;

    // Rotate the carried item (or the selected one) with R.
    if (Input.isPressed?.('KeyR')) _rotate();

    /* THE WHEEL SCROLLS THE WINDOW UNDER THE CURSOR (update112): down the
       rows when the grid is taller than its window, along the columns when
       it is wider. A crate in the hand stays in the hand. */
    {
      const wheel = Input.mouse.scrollDelta || 0;
      if (wheel) {
        for (const which of ['wreck', 'hold']) {
          const r = _gridRect(which);
          if (!r || !r.scrolls) continue;
          if (!Utils.pointInRect(mx, my, r.x - 4, r.y - 4, r.w + 24, r.h + 24)) continue;
          const step = wheel > 0 ? 1 : -1;
          if (r.grid.rows > r.vr) _scrollBy(which, 0, step); else _scrollBy(which, step, 0);
          break;
        }
      }
    }

    /* ── CLICK TO PICK UP, CLICK TO PUT DOWN (update48) ──────
     *
     * This screen used to work two ways at once and both of them were
     * wrong.
     *
     * Carrying was HOLD-THE-BUTTON: press on a crate, keep the button
     * down, release over a cell. On a full grid that is a long drag
     * with a heavy crate under the cursor, and letting go a pixel wide
     * of the mark sent it back where it came from.
     *
     * Selection was HOVER: whatever the mouse last passed over became
     * the selected crate. So you clicked the He2 at the top, walked
     * the cursor down to SELL, and sold whatever happened to lie under
     * the path. The player's report is exactly that: "I select
     * something at the top, move the mouse down or sideways, and it
     * selects the last thing instead of the one I need."
     *
     * ONE MODEL NOW, and the mouse only ever means what was clicked:
     *   left click on a crate  → it comes into the hand and is selected
     *   left click again       → it goes down where the cursor is
     *   right click / ESC      → it goes back where it came from
     * Passing the cursor over anything changes NOTHING.
     */
    const rightNow = !!Input.mouse.rightDown;
    const rightPressed = rightNow && !_rightWas;
    _rightWas = rightNow;

    if ((rightPressed || Input.isPressed?.('Escape')) && _carry) {
      _returnCarried();
      _say('Put it back');
      return null;
    }
    /* ESC SHUTS THE HOLD (update220, jj: "cargo hold, jak jesteśmy, powinno wyjść na Esc"): the ship's own hold,
       opened from the map — nothing in the hand, nothing left to sell */
    if (Input.isPressed?.('Escape') && _opts.escCloses && !_armPick) return _finish();

    if (Input.mouse.leftPressed) {
      // Buttons win over the grid.
      for (const z of _zones) {
        if (Utils.pointInRect(mx, my, z.x, z.y, z.w, z.h)) {
          Audio.sfx.uiClick?.();
          return _act(z.act, z.arg);
        }
      }
      /* DOUBLE CLICK SENDS IT ACROSS (update88). The player: "jak
         klikniesz 2× na dany przedmiot, to przechodzi do obok inwentory
         bez przeciągania, w obie strony, jak jest wolne miejsce". The
         first click has already taken it into the hand; a second one
         inside DOUBLE_CLICK, still on the spot it came from, sends it to
         the other grid instead of putting it back down. */
      /* The ARM ▸ list is open and the click missed every name on it:
         it closes, and the click does nothing else (update174). */
      if (_armPick) { _armPick = null; return null; }
      if (_carry && _lastPick && _lastPick.item === _carry.item &&
          _clock - _lastPick.t <= DOUBLE_CLICK && _onHome(mx, my)) {
        _lastPick = null;
        _quickMove();
      } else if (_carry) _putDown(mx, my, CELL);
      else if (_pickUp(mx, my)) _lastPick = { item: _carry.item, t: _clock };
    }

    /* The selection can still go stale WITHOUT the cursor moving: it
       was used up, sold, dumped or merged away. Only that clears it. */
    if (!_carry && _sel && !_hold.items.includes(_sel) &&
        !(_wreck && _wreck.items.includes(_sel))) {
      _sel = null;
    }

    return null;
  }

  const DOUBLE_CLICK = 0.35;     // seconds

  /**
   * A CRATE CROSSING A COUNTER (update143).
   *
   * A screen that passes `transfer` is a SHOP: the left grid is the
   * trader's counter, and a crate that goes from one side to the other
   * is a sale — `transfer(item, qty, from, to)` says yes (and moves the
   * money) or no (and why). This is the ONE place that asks: every way
   * a crate can land on the other side — put down, poured into a stack,
   * double-clicked across, LOAD ALL — goes through here first. Moving
   * a crate about on its own side is free and never asks.
   */
  function _cross(it, qty, from, to) {
    if (!_opts.transfer || from === to || qty <= 0) return true;
    const r = _opts.transfer(it, qty, from, to) || { ok: false };
    if (r.message) _say(r.message, !!r.ok);
    return !!r.ok;
  }

  /** Is the cursor over the cells the carried crate was lifted from? */
  function _onHome(mx, my) {
    if (!_carry) return false;
    const which = _carry.from === _hold ? 'hold' : 'wreck';
    const c = _cellAt(which, mx, my);
    if (!c) return false;
    const it = _carry.item;
    return c.cx >= _carry.homeX && c.cx < _carry.homeX + it.w &&
           c.cy >= _carry.homeY && c.cy < _carry.homeY + it.h;
  }

  /**
   * The carried crate goes to the OTHER grid: poured into a container of
   * its own kind there first, then into the first place it fits. Nowhere
   * to go and it goes back where it was, and says so. The same `locked`
   * rule the hand obeys: what the yard will not take cannot be sent to it.
   */
  function _quickMove() {
    const it = _carry.item, from = _carry.from;
    const to = from === _hold ? _wreck : _hold;
    if (!to) { _returnCarried(); return false; }
    if (_opts.locked?.(it) && to !== _hold) {
      _returnCarried();
      _say(_opts.lockedWhy || 'they will not take that one', false);
      return false;
    }
    for (const target of to.items) {
      if (!CargoGrid.canMerge(it, target)) continue;
      if (!_cross(it, Math.min(it.qty, target.room), from, to)) { _returnCarried(); return false; }
      CargoGrid.merge(it, target);
      if (it.qty <= 0) { _carry = null; _sel = target; if (!_opts.transfer) _say(`Merged across — ${target.qty} in it now`); return true; }
    }
    if (to.autoPlace(it)) {
      /* Placed first, paid for second: a crate that does not fit is
         never charged for. Refused → it comes straight back off. */
      if (!_cross(it, it.qty, from, to)) { to.remove(it); _returnCarried(); return false; }
      _carry = null; _sel = it;
      Audio.sfx.uiClick?.();
      if (!_opts.transfer) _say(to === _hold ? 'Into the hold' : 'Across');
      return true;
    }
    _returnCarried();
    _say('No room on the other side', false);
    return false;
  }

  /** Take the crate under the cursor into the hand. */
  function _pickUp(mx, my) {
    for (const which of ['wreck', 'hold']) {
      const c = _cellAt(which, mx, my);
      if (!c) continue;
      const it = c.grid.at(c.cx, c.cy);
      if (!it) continue;
      c.grid.remove(it);
      _carry = { item: it, from: c.grid,
                 homeX: it.x, homeY: it.y, homeRot: it.rot };
      _sel = it;
      Audio.sfx.uiClick?.();
      return true;
    }
    return false;
  }

  /**
   * Put the carried crate down at the cursor.
   *
   * IT NEVER GOES BACK BY ITSELF. A click on a spot it does not fit
   * leaves it in the hand and says why — under the old model a missed
   * drop threw the crate home and you started the whole drag again.
   */
  function _putDown(mx, my, CELL) {
    const it = _carry.item;

    // Dropped ON another container of the same kind? Pour it in.
    // Two half-empty medkits should become one, not fight for cells.
    for (const which of ['wreck', 'hold']) {
      const c = _cellAt(which, mx, my);
      if (!c) continue;
      const target = c.grid.at(c.cx, c.cy);
      /* …or one gas container into another (update201): what fits goes
         across, and an emptied one is gone. */
      if (CargoGrid.canPour?.(it, target) && _carry.from === c.grid) {
        const moved = CargoGrid.pour(it, target);
        const L = (q) => Math.round(q * (it.def.kind === 'fuel' ? (typeof TANKS !== 'undefined' ? TANKS.HE2_L : 10) : 1));
        if (it.qty > 0) _say(`Poured ${L(moved)} L — it is full; ${L(it.qty)} L still in hand`);
        else { _say(`Poured ${L(moved)} L across — the empty one is thrown out`); _carry = null; _sel = target; }
        return true;
      }
      if (!CargoGrid.canMerge(it, target)) continue;
      if (!_cross(it, Math.min(it.qty, target.room), _carry.from, c.grid)) return false;
      CargoGrid.merge(it, target);
      if (it.qty > 0) {
        _say(`Topped it up to ${target.qty} — ${it.qty} still in hand`);
      } else {
        _say(`Merged — ${target.qty} in one container now`);
        _carry = null;
        _sel = target;
      }
      return true;
    }

    for (const which of ['wreck', 'hold']) {
      const r = _gridRect(which);
      if (!r) continue;
      // Snap by the item's TOP-LEFT, taken from where the cursor is,
      // so a big crate does not jump under the mouse when you let go.
      const gx = Math.round((mx - CELL / 2 - r.x) / (CELL + GAP)) + r.sx;
      const gy = Math.round((my - CELL / 2 - r.y) / (CELL + GAP)) + r.sy;
      if (!Utils.pointInRect(mx, my, r.x - CELL, r.y - CELL,
                             r.w + CELL * 2, r.h + CELL * 2)) continue;
      if (!r.grid.fits(it, gx, gy)) continue;
      /* AND IT MAY NOT BE PUT DOWN ON THEIR SIDE EITHER. Blocking the
         till and leaving the shelf open would just be a slower way of
         handing the same crate over. */
      if (_opts.locked?.(it) && r.grid !== _hold) {
        _say(_opts.lockedWhy || 'they will not take that one', false);
        continue;
      }
      if (!_cross(it, it.qty, _carry.from, r.grid)) return false;
      r.grid.place(it, gx, gy);
      _carry = null;
      Audio.sfx.uiClick?.();
      return true;
    }
    _say('It will not go there — right-click to put it back', false);
    return false;
  }

  /**
   * Whatever is in the hand goes back exactly where it was picked up.
   *
   * Returns FALSE if there is nowhere to put it — and then it stays in
   * the hand. Nothing here may ever end with an item belonging to no
   * grid and to no hand: that is precisely how cargo used to evaporate.
   */
  function _returnCarried() {
    if (!_carry) return true;
    const it = _carry.item;
    const rot = it.rot;
    it.rot = _carry.homeRot;
    if (_carry.from.place(it, _carry.homeX, _carry.homeY) || _carry.from.autoPlace(it)) {
      _carry = null;
      return true;
    }
    // A SPLIT half has no home cell to go back to — its parent is still
    // sitting in it. Try the other grid before giving up.
    const other = _carry.from === _hold ? _wreck : _hold;
    if (other && !_opts.transfer && other.autoPlace(it)) { _carry = null; return true; }
    it.rot = rot;
    return false;
  }

  /**
   * The hand must be empty before a BUTTON touches a crate.
   *
   * USE, SELL, DUMP and SPLIT all reason about an item that is IN a
   * grid — `_hold.items.includes(it)` is the guard on half of them.
   * Under the old hold-to-drag model the buttons were unreachable
   * while carrying, so it never came up; now that a click frees the
   * mouse, a carried crate has to land first.
   */
  function _settle() {
    if (!_carry) return true;
    if (_returnCarried()) return true;
    _say('Put what you are carrying down first — nowhere to stow it', false);
    return false;
  }

  function _rotate() {
    const it = _carry?.item || _sel;
    if (!it) return;
    /* NO TURNING A CHIP (spec §6.2). The board sets noRotate, and the
       ban has to live here as well as in autoPlace — R is the other
       way a bar could be stood on end. */
    if (_hold?.noRotate && (_carry ? _carry.from === _hold : _hold.items.includes(it))) {
      _say('A tablet is never turned on the board', false);
      return;
    }
    const owner = _carry ? null
      : (_hold.items.includes(it) ? _hold : (_wreck?.items.includes(it) ? _wreck : null));
    const old = it.rot;
    it.rot = (it.rot + 1) % 4;
    if (owner) {
      // In place: only allow it if the rotated shape still fits there.
      if (!owner.fits(it, it.x, it.y, it)) { it.rot = old; _say('No room to turn it', false); return; }
    }
    Audio.sfx.uiClick?.();
  }

  function _act(act, arg) {
    // Everything below reasons about a crate that is IN a grid.
    if (act !== 'rotate' && act !== 'done' && act !== 'scroll' && !_settle()) return null;
    switch (act) {
      case 'scroll':  _scrollBy(arg.which, arg.dx, arg.dy); return null;
      case 'rotate':  _rotate(); return null;
      /* ── SPLIT A STACK (update48) ──────────────────────────
         A stack was all-or-nothing: sixteen He2 moved as sixteen, so
         you could not leave four behind for the base and take twelve,
         and you could not fill the one-cell gap a full hold leaves.
         SPLIT halves the pile into a second container of the same
         kind — click it again for four, again for two.

         The new half goes into the SAME grid if there is a cell for
         it and INTO THE HAND if there is not. It is never dropped:
         that is the whole rule this package is about. */
      case 'split': {
        const it = arg;
        if (!it || !it.isStack || it.isVessel || it.qty < 2) return null;     // a container is not split (update195)
        const owner = _hold.items.includes(it) ? _hold
                    : (_wreck?.items.includes(it) ? _wreck : null);
        if (!owner) return null;
        const take = Math.floor(it.qty / 2);
        const half = new CargoItem(it.defKey, it.meta);
        half.qty = take;
        half.damaged = it.damaged;
        /* The new container needs a REAL cell before the units leave
           the old one. Take the units out only once it has landed —
           split into nowhere and half the pile is gone. */
        const other = owner === _hold ? _wreck : _hold;
        if (owner.autoPlace(half)) {
          it.qty -= take;
          _say(`Split into ${it.qty} and ${take}`);
        } else if (other && !_opts.transfer && other.autoPlace(half)) {
          it.qty -= take;
          _say(`Split ${take} off — no cell here, it went to the other hold`);
        } else {
          _say('No free cell to split into — make room first', false);
        }
        return null;
      }
      case 'takeAll': {
        if (!_wreck) return null;
        let n = 0;
        for (const it of [..._wreck.items]) {
          const x0 = it.x, y0 = it.y;
          _wreck.remove(it);
          if (_hold.autoPlace(it)) {
            if (_cross(it, it.qty, _wreck, _hold)) { n++; continue; }
            _hold.remove(it);
          }
          if (!_wreck.place(it, x0, y0)) _wreck.autoPlace(it);   // no room, or refused — put it back
        }
        if (_opts.board) _say(n ? `${n} tablet${n > 1 ? 's' : ''} on the board` : 'No free cell takes any of them', !!n);
        else _say(n ? `Hauled ${n} crate${n > 1 ? 's' : ''} aboard` : 'Hold is full', !!n);
        return null;
      }
      case 'tidy': {
        const moved = _hold.consolidate() + (_wreck?.consolidate() ?? 0);
        _say(moved ? `Repacked — ${moved} units merged into fewer containers`
                   : 'Nothing left to merge', !!moved);
        return null;
      }
      case 'unpack':  return _unpack(arg);
      /* ARM ▸ (update174): the list of who can carry it is open; this
         is the man picked. His old weapon goes into the same hold. */
      case 'arm': {
        const it = _armPick;
        _armPick = null;
        if (!it || !arg) return null;
        const r = _opts.onArm ? _opts.onArm(it, arg, _hold)
                : (typeof CrewArms !== 'undefined' ? CrewArms.armFromGrid(_hold, it, arg) : null);
        if (!r) return null;
        if (r.ok) { _sel = null; Audio.sfx?.powerUp?.(); }
        _say(r.message, r.ok);
        return null;
      }
      /* A SCREEN'S OWN WAY ON (update145): e.g. the gunsmith's MOUNTS —
         this screen closes the normal way first, then the button acts. */
      case 'extra': {
        const b = _opts.extraButtons?.[arg];
        const r = _finish();
        b?.fn?.();
        return r;
      }
      case 'dump': {
        const it = arg;
        if (_opts.transfer && !_hold.items.includes(it)) { _say('Not yours to throw out — it is still on his counter', false); return null; }
        if (_hold.remove(it) || _wreck?.remove(it))
          _say(`${it.label} thrown out of the airlock — gone for good`, false);
        _sel = null;
        return null;
      }
      case 'sell': {
        // Opt-in: only screens that pass onSell get this button at all
        // (the warehouse), so wreck/pack/hold screens are untouched.
        const it = arg;
        if (!it || !_opts.onSell) return null;
        /* SOME CRATES THE OTHER SIDE WILL NOT SIGN FOR (update69) —
           the home yard and a sealed egg case, for one. Refused with
           the reason on screen rather than greyed out in silence. */
        if (_opts.locked?.(it)) {
          _say(_opts.lockedWhy || 'they will not take that one', false);
          return null;
        }
        if (_hold.remove(it) || _wreck?.remove(it)) {
          const paid = _opts.onSell(it) ?? 0;
          _say(`Sold ${it.label} for ${paid} CC`, true);
        }
        _sel = null;
        return null;
      }
      /* THE LAST CRATES ARE SOLD OUT LOUD (update48).
         The docking screen passes sellRestOnDone, and the button then
         reads SELL THE REST — n CC instead of DONE. The base used to
         do exactly this silently, before the player ever saw the
         screen; the difference is that now the price is written on
         the button he presses. */
      case 'done': {
        if (_opts.sellRestOnDone && _opts.onSell && _hold.items.length) {
          let paid = 0, n = 0;
          for (const it of [..._hold.items]) {
            // A locked crate is not part of "the rest": it stays aboard.
            if (_opts.locked?.(it)) continue;
            _hold.remove(it);
            paid += _opts.onSell(it) ?? 0;
            n++;
          }
          _sel = null;
          _say(`Sold ${n} crate${n > 1 ? 's' : ''} off the ship for ${paid} CC`);
        }
        return _finish();
      }
      default:        return null;
    }
  }

  function _unpack(it) {
    if (!it || !_hold.items.includes(it)) return null;
    /* A crewman's weapon is not opened, it is HANDED to somebody: the
       list of who (update174). Only a screen that knows the crew can. */
    if (it.def.kind === 'sidearm') {
      if (it.damaged) { _say('Too damaged to use — sell it as scrap', false); return null; }
      if (_opts.armCrew) _armPick = it;
      return null;
    }
    if (it.damaged) { _say('Too damaged to open — sell it as scrap', false); return null; }
    const res = _opts.onUnpack?.(it);
    if (!res) return null;
    // A dose out of a medkit leaves the rest of the medkit: the handler
    // says whether the item is spent, we do not assume it.
    if (res.ok && res.consumed !== false && it.qty <= 0) { _hold.remove(it); _sel = null; }
    if (res.ok && res.consumed === true) { _hold.remove(it); _sel = null; }
    _say(res.message, res.ok);
    return null;
  }

  function _finish() {
    /* THE HAND IS NOT A CONTAINER. A crate still being carried belongs
       to no grid, and `onClose` is handed the grids — so closing with
       something in hand used to be a way to delete it, including when
       the wreck clock ran out on its own. It lands first, always. */
    _returnCarried();
    _done = true;
    _opts.onClose?.({ hold: _hold, wreck: _wreck });
    return 'done';
  }

  /* ── Draw ─────────────────────────────────────────────── */

  function draw(ctx) {
    if (!_hold) return;
    const CELL = _cell();
    _zones = [];
    Renderer.drawBackground?.(0);

    ctx.save();
    /* update368: a stall's own painted room (`opts.bg`, GPT v62) before the cargo bay */
    const bgName = _kitOn() && typeof Assets !== 'undefined'
      ? [_opts?.bg, 'room_bg_hold_v61'].find(n => n && Assets.has?.(n)) : null;
    const bay = bgName ? Assets.get(bgName) : null;
    if (bay && bay.width > 0) {                               // update366: jj's v61 cargo bay behind the grids
      ctx.drawImage(bay, 0, 0, 1280, 720);
      ctx.fillStyle = 'rgba(5,7,14,0.35)'; ctx.fillRect(0, 0, 1280, 720);
      ctx.font = '12px Share Tech Mono, monospace';
      const band = Math.min(1240, Math.max(760, Math.ceil(ctx.measureText(String(_opts.subtitle ?? '')).width) + 40));      // as wide as its line (update391)
      if (_tidy() && ctx.createLinearGradient) {                 // no hard box over the crane (update392): the dark runs out to both sides, a gold line over and under it
        const w = Math.min(1280, band + 260), x = 640 - w / 2, fade = (c, a) => { const g = ctx.createLinearGradient(x, 0, x + w, 0); g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(0.18, `rgba(${c},${a})`); g.addColorStop(0.82, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`); return g; };
        ctx.fillStyle = fade('5,7,14', 0.86); ctx.fillRect(x, 26, w, 70);
        ctx.fillStyle = fade('199,154,63', 0.9); ctx.fillRect(x, 26, w, 1.2); ctx.fillRect(x, 95, w, 1.2);
      } else {
      ctx.fillStyle = 'rgba(5,7,14,0.75)'; ctx.fillRect(640 - band / 2, 28, band, 66);   // the title and its line, readable over the crane
      }
    } else { ctx.fillStyle = 'rgba(5,7,14,0.82)'; ctx.fillRect(0, 0, 1280, 720); }

    // ── header ──
    ctx.textAlign = 'center';
    ctx.fillStyle = _tidy() ? '#f6d88f' : '#4db8ff';
    ctx.font = '26px Orbitron, monospace';
    ctx.fillText(_opts.title || 'CARGO HOLD', 640, 62);
    ctx.fillStyle = _tidy() ? '#a9bdd4' : '#5f7893';
    ctx.font = '12px Share Tech Mono, monospace';
    ctx.fillText(_opts.subtitle || 'click to pick up · click again to put down · double-click sends it across · right-click puts it back', 640, 84);

    if (_timed) _drawTimer(ctx);

    // ── grids ──
    if (_kitOn()) [['wreck', '#ff9a6b'], ['hold', '#4db8ff']].forEach(([wh, acc]) => {   // update365: each on the kit's glass
      if (wh === 'wreck' && !_wreck) return;
      const r = _gridRect(wh);
      /* his Ma'at's scale stands under the tablets: inside the panel, not across its frame (update391) */
      const foot = wh === 'hold' && _opts?.board ? 58 : 16;
      const bar = _tidy() && r && r.grid.rows > r.vr ? 10 : 0;           // the scroll bar inside the window, not on its frame (update392)
      if (r) UIKit.panel(ctx, r.x - 16, r.y - 48, r.w + 32 + bar, r.h + 48 + foot, { accent: acc, glass: 0.88 });
    });
    if (_wreck) _drawGrid(ctx, 'wreck', _opts.leftLabel || 'DERELICT HOLD', '#ff9a6b');
    _drawGrid(ctx, 'hold', _opts.holdLabel || 'YOUR HOLD', '#4db8ff');

    /* BESIDE THE GRIDS (update144): a trader's counter puts the man
       behind it on the left and the receipt on the right — in whatever
       room the two grids leave, and not at all when there is none. */
    const sides = sidePanels();
    if (sides.left && _opts.leftPanel) _opts.leftPanel(ctx, sides.left);
    if (sides.right && _opts.rightPanel) _opts.rightPanel(ctx, sides.right);

    // ── carried item follows the cursor ──
    if (_carry) {
      const mx = Input.mouse.x, my = Input.mouse.y;
      _drawItem(ctx, _carry.item, mx - CELL / 2, my - CELL / 2, 0.85, true);
    }

    _drawDetail(ctx);
    _drawButtons(ctx);
    _drawArmPick(ctx);
    if (!_carry) _drawHoverTip(ctx);
    ctx.restore();
  }

  /* WHAT IT IS, UNDER THE MOUSE (update253, jj 22.11: „info itemów powinno się wyświetlać jako hover, jak najedziemy
     na przedmiot, aby gracz mógł zawsze przeczytać info o przedmiocie"). Reading only: the cursor still selects
     nothing (update48) — a click does. */
  function hoverItem(mx = Input.mouse.x, my = Input.mouse.y) {
    for (const which of ['wreck', 'hold']) {
      if (which === 'wreck' && !_wreck) continue;
      const c = _cellAt(which, mx, my);
      if (!c) continue;
      const it = c.grid.at?.(c.cx, c.cy);
      if (it) return it;
    }
    return null;
  }
  function tipLines(it) {
    const gun = (it.def.kind === 'weapon' && typeof WEAPON_DEFS !== 'undefined') ? WEAPON_DEFS[it.meta] : null;
    const out = [it.label + (gun && gun.label !== it.label ? ` — ${gun.label}` : '') + (it.damaged ? '  (spoiled)' : '')];
    const desc = gun ? `${gun.role || ''} ${it.def.desc || ''}`.trim() : (it.def.desc || '');
    if (desc) out.push(desc);
    const bits = [`${it.w}×${it.h}`];
    if (gun) bits.push(`${gun.damage} dmg × ${gun.shots ?? 1}`, `charge ${gun.chargeTime}s`, `${gun.powerCost} power`);
    if (it.isVessel) bits.push(`${Math.round(it.litres)} / ${Math.round(it.litresMax)} L`);
    else if (it.isStack) bits.push(`${it.qty} / ${it.stackMax}`);
    out.push(bits.join('  ·  '));
    return out;
  }
  function _drawHoverTip(ctx) {
    drawTip(ctx, hoverItem(), Input.mouse.x, Input.mouse.y);
  }
  /* THE TIP IN RICH TEXT (update273, jj list C18 — Dune: Spice Wars as the model): the name in its colour with its
     icon, the size and how many under it, the description with its numbers and words coloured, the stats with their
     icons; L locks it where it is. */
  const KIND_ICON = { food: 'eating', weapon: 'dmg', missiles: 'ammo', torpedoes: 'ammo', heal: 'medical', cure: 'plague', fuel: 'fuel', air: 'air',
                      trade: 'credits', tablet: 'charge', sidearm: 'fight', scan: 'shield', job: 'credits', record: 'credits' };
  function tipSpec(it) {
    const d = it.def ?? {};
    const gun = (d.kind === 'weapon' && typeof WEAPON_DEFS !== 'undefined') ? WEAPON_DEFS[it.meta] : null;
    const col = d.col || RichText.COL.title;
    const title = it.label + (gun && gun.label !== it.label ? ` — ${gun.label}` : '');
    const sub = [`${it.w}×${it.h}`];
    if (it.isVessel) sub.push(`${Math.round(it.litres)} / ${Math.round(it.litresMax)} L`);
    else if (it.isStack) sub.push(`${it.qty} / ${it.stackMax}`);
    if (d.rarity) sub.push(`{${d.rarity}:${d.rarity[0].toUpperCase() + d.rarity.slice(1)}}`);
    if (it.damaged) sub.push('[-]spoiled[/]');
    const stats = [];
    if (gun) {
      stats.push(['damage', `{dmg:${gun.damage}} × ${gun.shots ?? 1}`], ['charge', `{charge:${gun.chargeTime} s}`], ['power', `{power:${gun.powerCost}}`]);
    }
    if (d.kind === 'food' && d.hunger) {
      stats.push(['a meal', `{food:+${d.hunger} fullness}` + (d.healFull ? '  {hp:+100% HP}' : '')]);
      const wt = (typeof WEIGHT !== 'undefined' && WEIGHT.DIET) ? WEIGHT.DIET[d.rarity] ?? 0 : 0;
      stats.push(['his weight', wt < 0 ? '[+]slims him[/]' : wt > 0 ? '[!]puts it on[/]' : 'no change']);
      if (d.meat === false) stats.push(['the cat', '[!]will not touch it[/]']);
    }
    /* A PAPYRUS OR A SEAL, A TABLET: WHICH SIDE OF THE WALL (update291, jj 3.12: „jak mamy papirusy i pieczątki, to powinno
       być info, że to Sumer lub Egipt, aby gracz od razu wiedział, o co chodzi"): the eye of Egypt or the star of Sumer
       in the title and a row that says it — the colours and icons of the Ma'at bar. */
    const fam = (d.kind === 'record' || d.kind === 'tablet') ? (d.chipFamily ?? null) : null;
    if (fam === 'egypt' || fam === 'sumer') {
      stats.push(['side', fam === 'egypt' ? "{egypt:Egypt} — the dark side of the wall, a low karma"
                                          : "{sumer:Sumer} — the light side of the wall, a high karma"]);
    }
    /* THE RULES, TICKED (update320): a tablet or a record says which of its rules this captain meets and which not */
    if ((d.kind === 'tablet' || d.kind === 'record') && typeof Chips !== 'undefined' && Chips.rulesRich) {
      const cap = typeof Commander !== 'undefined' ? Commander.active?.() : null;
      const onBoard = cap && Chips.board?.(cap)?.items?.includes?.(it) ? it : null;
      Chips.rulesRich(cap, d, onBoard).forEach((ln, i) => stats.push([i === 0 ? 'rules' : '', ln]));
    }
    const body = gun ? `${gun.role || ''} ${d.desc || ''}`.trim() : (d.desc || '');
    return { title, col, icon: fam === 'egypt' || fam === 'sumer' ? fam : (KIND_ICON[d.kind] ?? null), sub: sub.join('  ·  '), body: RichText.auto(body), stats };
  }
  let _tipItem = null;                                               // the item a locked tip is about
  /** The tip box of an item at the mouse — here, and on the base's loadout and SUPPLY (update254). */
  function drawTip(ctx, it, mx, my) {
    if (typeof RichText !== 'undefined') {
      /* L over an item locks its tip where it is; L again (anywhere) lets it go */
      let lockedIt = RichText.locked();
      if (lockedIt && !(lockedIt.qty > 0 || !lockedIt.isStack)) { RichText.unlock(); lockedIt = null; }   // eaten, sold, gone
      if (Input.isPressed?.('KeyL')) {
        if (lockedIt) { RichText.unlock(); }
        else if (it) { const r = RichText.drawTip(ctx, tipSpec(it), mx, my, it); RichText.toggleLock(it, r.x, r.y); return; }
      }
      const show = RichText.locked() ?? it;
      if (!show) return;
      RichText.drawTip(ctx, tipSpec(show), mx, my, show);
      return;
    }
    if (!it) return;
    const lines = tipLines(it);
    ctx.save();
    ctx.font = '11px Share Tech Mono, monospace';
    /* a long description wraps at 300 px */
    const wrap = [];
    lines.forEach((ln, i) => {
      if (i === 0) { wrap.push({ t: ln, head: true }); return; }
      let cur = '';
      ln.split(' ').forEach(wd => { const t = cur ? cur + ' ' + wd : wd; if (ctx.measureText(t).width > 300 && cur) { wrap.push({ t: cur }); cur = wd; } else cur = t; });
      if (cur) wrap.push({ t: cur });
    });
    ctx.font = '13px Orbitron, monospace';
    const headW = ctx.measureText(wrap[0].t).width;
    ctx.font = '11px Share Tech Mono, monospace';
    const w = Math.min(340, Math.max(headW, ...wrap.slice(1).map(l => ctx.measureText(l.t).width)) + 20);
    const h = 14 + wrap.length * 15;
    let x = mx + 16, y = my + 18;
    if (x + w > 1276) x = mx - w - 12;
    if (y + h > 716) y = my - h - 10;
    ctx.fillStyle = 'rgba(8,12,22,0.96)'; ctx.beginPath(); ctx.roundRect(x, y, w, h, 5); ctx.fill();
    ctx.strokeStyle = it.def.col || '#4db8ff'; ctx.lineWidth = 1; ctx.beginPath(); ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, 5); ctx.stroke();
    ctx.textAlign = 'left';
    wrap.forEach((l, i) => {
      ctx.fillStyle = l.head ? (it.def.col || '#4db8ff') : i === wrap.length - 1 ? '#9fb4cc' : '#7a90a8';
      ctx.font = l.head ? '13px Orbitron, monospace' : '11px Share Tech Mono, monospace';
      ctx.fillText(l.t, x + 10, y + 18 + i * 15);
    });
    ctx.restore();
  }

  /* ── ARM WHO? (update174, mock-up mk_174_rusznikarz) ──────────
     One row a man: his card, his COMBAT, what he carries now. Click a
     row and he takes it; click anywhere else and the list closes. */
  function armRows() {
    if (!_armPick || !_opts.armCrew) return null;
    const men = (_opts.armCrew() ?? []).filter(m => m && !m.isPet && !m.isRobot && !m.dead && m.state !== 'dead').slice(0, 8);
    const w = 300, rowH = 44, h = 46 + men.length * rowH;
    const x = 862, y = Math.max(60, 452 - h);
    return { x, y, w, h, rows: men.map((m, i) => ({ man: m, x: x + 6, y: y + 42 + i * rowH, w: w - 12, h: rowH - 4 })) };
  }
  function _drawArmPick(ctx) {
    if (_armPick && !_hold.items.includes(_armPick)) _armPick = null;
    const K = armRows();
    if (!K) return;
    const d = (typeof CrewArms !== 'undefined') ? CrewArms.def(CrewArms.keyOfCrate(_armPick.defKey)) : null;
    const col = _armPick.def?.col ?? d?.col ?? '#c06bff';        // the crate's colour: its rarity (update178)
    ctx.save();
    ctx.fillStyle = 'rgba(8,12,20,0.98)';
    ctx.beginPath(); ctx.roundRect(K.x, K.y, K.w, K.h, 6); ctx.fill();
    ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = 'bold 12px Share Tech Mono, monospace'; ctx.fillStyle = col;
    ctx.fillText(`ARM WHO? — ${_armPick.def?.label ?? d?.label ?? 'sidearm'}`, K.x + 12, K.y + 18);
    ctx.font = '10px Share Tech Mono, monospace'; ctx.fillStyle = '#8ba0b8';
    ctx.fillText('his old weapon goes back to the hold', K.x + 12, K.y + 33);
    if (!K.rows.length) { ctx.fillStyle = '#ffb020'; ctx.fillText('nobody aboard to carry it', K.x + 12, K.y + 52); }
    for (const r of K.rows) {
      const m = r.man, hot = Utils.pointInRect(Input.mouse.x, Input.mouse.y, r.x, r.y, r.w, r.h);
      if (hot) { ctx.fillStyle = Utils.rgba(col, 0.16); ctx.fillRect(r.x, r.y, r.w, r.h); ctx.strokeStyle = col; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1); }
      Renderer.drawCrewCard?.(ctx, m, r.x + 4, r.y + 3, 'S', { w: 168, h: 34 });
      const lvl = m.skills?.combat?.level ?? 0, max = (typeof MAX_SKILL_LEVEL !== 'undefined') ? MAX_SKILL_LEVEL : 3;
      ctx.font = '10px Share Tech Mono, monospace'; ctx.textAlign = 'left';
      ctx.fillStyle = lvl ? '#ff4444' : '#4a6080';
      ctx.fillText(`COMBAT ${'■'.repeat(lvl)}${'□'.repeat(Math.max(0, max - lvl))}`, r.x + 180, r.y + 14);
      const now = (typeof CrewArms !== 'undefined') ? CrewArms.def(m.sidearm) : null;
      const nr = now ? CrewArms.rarityOf?.(m) ?? 'metal' : 'metal';
      ctx.fillStyle = now ? (nr !== 'metal' ? CrewArms.RARITY[nr].col : now.col) : '#4a6080';
      ctx.fillText(now ? (CrewArms.labelOf?.(m.sidearm, nr) ?? now.label) : 'bare hands', r.x + 180, r.y + 30);
      _zones.push({ x: r.x, y: r.y, w: r.w, h: r.h, act: 'arm', arg: m });
    }
    ctx.restore();
  }

  /** The room left beside the two grids, as rectangles (or null where
   *  there is less than SIDE_MIN of it). */
  const SIDE_MIN = 170;
  function sidePanels() {
    const l = _wreck ? _gridRect('wreck') : null, r = _gridRect('hold');
    const y = 104, h = 452 - y, off = _tidy() ? 34 : 28;                // the grid's window reaches 16 out of its cells: 18 px of air between them (update392)
    const left = l ? { x: 16, y, w: l.x - off - 16, h } : null;
    const rx = r ? r.x + r.w + off : 1280;
    const right = { x: rx, y, w: 1264 - rx, h };
    return { left: left && left.w >= SIDE_MIN ? left : null, right: right.w >= SIDE_MIN ? right : null };
  }

  function _drawTimer(ctx) {
    const frac = Utils.clamp(_timer / (_opts.seconds || 1), 0, 1);
    const w = 420, x = 640 - w / 2, y = 104;
    const col = frac > 0.4 ? '#1aff8c' : frac > 0.18 ? '#ffb020' : '#ff5566';
    if (typeof UIKit !== 'undefined' && UIKit.V57?.hold) UIKit.bar(ctx, x, y - 4, w, 20, frac, { col, icon: 'air', segments: Math.max(8, Math.min(40, Math.round(_opts.seconds || 20))) });
    else {
    ctx.fillStyle = '#0a1018';
    ctx.beginPath(); ctx.roundRect(x, y, w, 12, 6); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.roundRect(x, y, w * frac, 12, 6); ctx.fill();
    }
    ctx.fillStyle = col;
    ctx.font = '11px Share Tech Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${_opts.timerLabel || 'PATROL ETA'}  ${_timer.toFixed(0)}s`, 640, y + 28);
  }

  function _drawGrid(ctx, which, label, accent) {
    const CELL = _cell();
    const r = _gridRect(which);
    if (!r) return;
    const g = r.grid;

    ctx.textAlign = 'left';
    ctx.fillStyle = accent;
    ctx.font = '13px Orbitron, monospace';
    ctx.fillText(label, r.x, r.y - 26);
    // Cells used AND what the pile is worth — the two numbers you weigh
    // against each other when deciding what to leave behind.
    const port  = _opts.portType || 'general';
    const worth = (g === _wreck && _opts.priceOf)
      ? g.items.reduce((n, it) => n + (_opts.priceOf(it) ?? 0), 0)
      : g.items.reduce((n, it) => n + it.value(port), 0);
    ctx.fillStyle = _tidy() ? '#8aa0ba' : '#5f7893';
    ctx.font = '11px Share Tech Mono, monospace';
    ctx.fillText(`${g.usedCells()}/${g.capacity} cells`, r.x, r.y - 10);
    if (worth > 0) {
      ctx.fillStyle = '#1aff8c';
      ctx.textAlign = 'right';
      ctx.fillText(`~${worth} CC`, r.x + r.w, r.y - 10);
      ctx.textAlign = 'left';
    }

    // Where would the carried item land?
    let ghost = null;
    if (_carry) {
      const mx = Input.mouse.x, my = Input.mouse.y;
      const gx = Math.round((mx - CELL / 2 - r.x) / (CELL + GAP)) + r.sx;
      const gy = Math.round((my - CELL / 2 - r.y) / (CELL + GAP)) + r.sy;
      if (Utils.pointInRect(mx, my, r.x - CELL, r.y - CELL,
                            r.w + CELL * 2, r.h + CELL * 2)) {
        ghost = { gx, gy, ok: g.fits(_carry.item, gx, gy) };
      }
    }

    /* A CELL CAN BE OFF LIMITS (update49). On the CPU board the karma
       wall is one whole column and the rows above the commander's level
       are not his yet — both are drawn as walls rather than as empty
       cells, because "nothing fits here" and "nothing is here" are
       very different things to a player holding a chip. */
    const cap = _opts.board;
    for (let y = r.sy; y < r.sy + r.vr; y++) {
      for (let x = r.sx; x < r.sx + r.vc; x++) {
        const px = r.x + (x - r.sx) * (CELL + GAP), py = r.y + (y - r.sy) * (CELL + GAP);
        const blocked = g.blockedAt?.(x, y);
        /* TWO KINDS OF CLOSED (update52). A cell his level has not
           reached yet is grey stone: it opens by itself as he grows,
           and the board says at which level. The karma WALL is orange:
           it opens only by changing what kind of man he is. Drawing
           both the same colour told the player to wait for something
           that waiting will not fix. */
        const unlit = blocked && cap && typeof Chips !== 'undefined'
                   && g === _hold && !Chips.cellOpen(cap, x, y);
        ctx.fillStyle = blocked
          ? (unlit ? 'rgba(26,28,34,0.95)' : 'rgba(40,26,20,0.9)')
          : 'rgba(13,17,32,0.85)';
        ctx.beginPath(); ctx.roundRect(px, py, CELL, CELL, 3); ctx.fill();
        ctx.strokeStyle = blocked ? (unlit ? '#39404e' : '#4a3324') : '#1c2740';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(px, py, CELL, CELL, 3); ctx.stroke();
        if (!blocked) continue;

        /* An unlit cell wears the LEVEL that opens it. Twenty-five
           cells opening one at a time is only legible if each one
           says when its turn comes. */
        if (unlit) {
          ctx.fillStyle = 'rgba(150,158,175,0.55)';
          ctx.font = '9px Share Tech Mono, monospace';
          ctx.textAlign = 'center';
          ctx.fillText(String(Chips.cellOpensAt(x, y)), px + CELL / 2, py + CELL / 2 + 3);
          ctx.textAlign = 'left';
          continue;
        }

        // Hatching, so the karma wall never reads as a dark empty cell.
        ctx.save();
        ctx.strokeStyle = 'rgba(255,150,90,0.30)';
        for (let k = -CELL; k < CELL; k += 7) {
          ctx.beginPath();
          ctx.moveTo(px + Math.max(0, k), py + Math.max(0, -k));
          ctx.lineTo(px + Math.min(CELL, k + CELL), py + Math.min(CELL, CELL - k));
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    /* THE TWO SIDES, NAMED. Without this the wall is just a dark
       stripe and the player has to work out from failed placements
       which half takes which family. */
    if (cap && typeof Chips !== 'undefined' && g === _hold) {
      /* HIS MA'AT UNDER THE SQUARES IT RULES (update318, jj 8.12: „pod DESTINY, na równo z kwadratami, Sumer po lewej,
         Egipt po prawej"): the scale laid column for column under the board (Renderer.drawMaatBoardBar) — Sumer's colour
         under the Sumerian columns, Egypt's under the Egyptian, his feather under the wall. It names the two sides now. */
      if (typeof Renderer !== 'undefined' && Renderer.drawMaatBoardBar && r.vc === Chips.COLS) {
        Renderer.drawMaatBoardBar(ctx, r.x, r.y + r.h + 20, CELL, GAP, cap.karma ?? 50, { labels: true });
      } else {
        const wall = Chips.wallColumn(cap.karma ?? 50);
        ctx.font = '9px Share Tech Mono, monospace';
        ctx.textAlign = 'center';
        if (wall - 1 > 0) {
          ctx.fillStyle = Chips.FAMILIES.sumer.col;
          ctx.fillText('SUMERIAN ◄', r.x + (wall - 1) * (CELL + GAP) / 2, r.y + r.h + 14);
        }
        if (Chips.COLS - wall > 0) {
          ctx.fillStyle = Chips.FAMILIES.egypt.col;
          const x0 = r.x + wall * (CELL + GAP);
          ctx.fillText('► EGYPTIAN', (x0 + r.x + r.w) / 2, r.y + r.h + 14);
        }
      }
      ctx.textAlign = 'left';

      /* WHY THE CROSSED-OUT ONES ARE CROSSED OUT, without having to
         touch them. And touching them is exactly what the player must
         NOT have to do: a chip goes inert precisely when there is no
         legal square left for it, so picking it up to read the panel
         would exile it to the shelf. The reason belongs on the board. */
      /* update99: "dead" is any tablet that works at NOTHING — the wall,
         a closed cell, but also an INT of 0 or a karma past its family's
         threshold. Neutral ones never go dark by karma. */
      const dead = g.items.filter(it => Chips.itemLevel(cap, it) <= 0);
      if (dead.length) {
        ctx.fillStyle = '#ff5566';
        ctx.font = '10px Share Tech Mono, monospace';
        /* over the panel, by its name: under the scale there is no room for it (update391) */
        ctx.fillText(`DARK: ${dead.length} — ${dead[0].label}: `
                   + Chips.darkReason(cap, dead[0]), r.x - 16, r.y - 56);
      }
      /* WHAT IS STILL SHUT, AND WHY (update52): one cell per level, the count and the next step — in the line under the
         title since update391 (game.js `_openCpuBoard`); here it lay on the scale's own number */
    }

    if (ghost) {
      const m = _carry.item.mask;
      for (let y = 0; y < m.length; y++) {
        for (let x = 0; x < m[y].length; x++) {
          if (!m[y][x]) continue;
          const cx = ghost.gx + x, cy = ghost.gy + y;
          if (cx < 0 || cy < 0 || cx >= g.cols || cy >= g.rows) continue;
          if (cx < r.sx || cy < r.sy || cx >= r.sx + r.vc || cy >= r.sy + r.vr) continue;
          const px = r.x + (cx - r.sx) * (CELL + GAP), py = r.y + (cy - r.sy) * (CELL + GAP);
          ctx.fillStyle = ghost.ok ? 'rgba(26,255,140,0.18)' : 'rgba(255,85,102,0.20)';
          ctx.beginPath(); ctx.roundRect(px, py, CELL, CELL, 3); ctx.fill();
        }
      }
    }

    // Items are clipped to the window: one half off the edge is still drawn half.
    ctx.save();
    ctx.beginPath(); ctx.rect(r.x - 2, r.y - 2, r.w + 4, r.h + 4); ctx.clip();
    for (const it of g.items) {
      /* A CHIP THAT IS OUT OF FAVOUR (update49). It has not moved and
         it has not been taken away — it simply does nothing where the
         wall now stands, so it is drawn dimmed and crossed through.
         Deleting it, or shoving it into the hold, is exactly what the
         spec forbids: the player's own past decisions turned it off
         and his next ones can turn it back on. */
      const dead = !!cap && typeof Chips !== 'undefined'
                 && g === _hold && Chips.itemLevel(cap, it) <= 0;   // dark (update99)
      /* the shelf beside a captain's board (update392): what is not a tablet steps back, the tablets stand out */
      const aside = !!cap && _tidy() && g === _wreck && !it.def.chipFamily;
      _drawItem(ctx, it, r.x + (it.x - r.sx) * (CELL + GAP), r.y + (it.y - r.sy) * (CELL + GAP),
                dead ? 0.42 : aside ? 0.26 : 1, false, it === _sel);
      /* THE PRICE ON THE CRATE (update143): on a trader's counter every
         crate wears what it costs, bottom left, where the count is not. */
      if (g === _wreck && _opts.priceOf) {
        const p = _opts.priceOf(it);
        if (p != null) {
          const tx = r.x + (it.x - r.sx) * (CELL + GAP), ty = r.y + (it.y - r.sy) * (CELL + GAP) + it.h * (CELL + GAP) - GAP;
          const txt = `${p}`;
          ctx.font = '9px Share Tech Mono, monospace';
          const tw = txt.length * 6 + 6;
          ctx.fillStyle = 'rgba(5,8,14,0.9)'; ctx.fillRect(tx + 2, ty - 13, tw, 11);
          ctx.fillStyle = '#ffd700'; ctx.textAlign = 'left';
          ctx.fillText(txt, tx + 5, ty - 4);
        }
      }
      if (!dead) continue;
      ctx.save();
      ctx.strokeStyle = '#ff5566';
      ctx.lineWidth = 2;
      const x0 = r.x + (it.x - r.sx) * (CELL + GAP), y0 = r.y + (it.y - r.sy) * (CELL + GAP);
      const w0 = it.w * (CELL + GAP) - GAP, h0 = it.h * (CELL + GAP) - GAP;
      ctx.beginPath();
      ctx.moveTo(x0 + 3, y0 + 3); ctx.lineTo(x0 + w0 - 3, y0 + h0 - 3);
      ctx.moveTo(x0 + w0 - 3, y0 + 3); ctx.lineTo(x0 + 3, y0 + h0 - 3);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    if (r.scrolls) _drawScroll(ctx, which, r);

    // A live core deserves a warning right on the hold.
    if (g.hasLiveHazard()) {
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ff5566';
      ctx.font = '11px Share Tech Mono, monospace';
      // Under the grid — or above its title when a scroll bar is under it.
      ctx.fillText('⚠ UNCOOLED CORE — will spoil what it touches on the next jump',
                   r.x, g.cols > r.vc ? r.y - 42 : r.y + r.h + 18);
    }
  }

  /**
   * A GRID, DRAWN FOR SOMEBODY ELSE (update113) — the loadout lays the
   * shelf and the hold out round a ship, but they are the same cells and
   * the same crates as here: one drawer for both. `v` is the window
   * ({ sx, sy, vc, vr }), `opts.sel` the selected item, `opts.dim(it)` a
   * filter that greys a crate out, `opts.skip` an item in the hand.
   */
  function drawCargoGrid(ctx, g, x, y, v, opts = {}) {
    for (let cy = v.sy; cy < v.sy + v.vr; cy++) {
      for (let cx = v.sx; cx < v.sx + v.vc; cx++) {
        const px = x + (cx - v.sx) * PITCH, py = y + (cy - v.sy) * PITCH;
        ctx.fillStyle = 'rgba(13,17,32,0.85)';
        ctx.beginPath(); ctx.roundRect(px, py, CELL, CELL, 3); ctx.fill();
        ctx.strokeStyle = '#1c2740'; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.roundRect(px, py, CELL, CELL, 3); ctx.stroke();
      }
    }
    ctx.save();
    ctx.beginPath(); ctx.rect(x - 2, y - 2, v.vc * PITCH + 2, v.vr * PITCH + 2); ctx.clip();
    for (const it of g.items) {
      if (it === opts.skip) continue;
      const dim = opts.dim ? opts.dim(it) : false;
      _drawItem(ctx, it, x + (it.x - v.sx) * PITCH, y + (it.y - v.sy) * PITCH,
                dim ? 0.28 : 1, false, it === opts.sel);
    }
    ctx.restore();
  }

  /** Arrows and a thumb for a window onto a grid bigger than it. */
  function _drawScroll(ctx, which, r) {
    const g = r.grid;
    const arrow = (x, y, w, h, glyph, on, dx, dy) => {
      ctx.fillStyle = on ? 'rgba(26,140,255,0.18)' : 'rgba(13,17,32,0.85)';
      ctx.beginPath(); ctx.roundRect(x, y, w, h, 3); ctx.fill();
      ctx.strokeStyle = on ? '#4db8ff' : '#2a3346'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.roundRect(x + 0.5, y + 0.5, w - 1, h - 1, 3); ctx.stroke();
      ctx.fillStyle = on ? '#9fdcff' : '#3d4a63';
      ctx.font = '9px Share Tech Mono, monospace'; ctx.textAlign = 'center';
      ctx.fillText(glyph, x + w / 2, y + h / 2 + 3);
      ctx.textAlign = 'left';
      if (on) _zones.push({ x, y, w, h, act: 'scroll', arg: { which, dx, dy } });
    };
    if (g.rows > r.vr) {
      const x = r.x + r.w + 6;
      arrow(x, r.y, 14, 16, '▲', r.sy > 0, 0, -1);
      arrow(x, r.y + r.h - 16, 14, 16, '▼', r.sy + r.vr < g.rows, 0, 1);
      const th = r.h - 38, tY = r.y + 19;
      ctx.fillStyle = 'rgba(6,9,16,0.9)'; ctx.fillRect(x + 4, tY, 6, th);
      const hh = Math.max(12, th * r.vr / g.rows);
      ctx.fillStyle = 'rgba(77,184,255,0.65)';
      ctx.fillRect(x + 4, tY + (th - hh) * (r.sy / Math.max(1, g.rows - r.vr)), 6, hh);
    }
    if (g.cols > r.vc) {
      const y = r.y + r.h + 6;
      arrow(r.x, y, 16, 14, '◄', r.sx > 0, -1, 0);
      arrow(r.x + r.w - 16, y, 16, 14, '►', r.sx + r.vc < g.cols, 1, 0);
      const tw = r.w - 38, tX = r.x + 19;
      ctx.fillStyle = 'rgba(6,9,16,0.9)'; ctx.fillRect(tX, y + 4, tw, 6);
      const ww = Math.max(12, tw * r.vc / g.cols);
      ctx.fillStyle = 'rgba(77,184,255,0.65)';
      ctx.fillRect(tX + (tw - ww) * (r.sx / Math.max(1, g.cols - r.vc)), y + 4, ww, 6);
    }
  }

  function _drawItem(ctx, it, px, py, alpha = 1, floating = false, selected = false) {
    const CELL = _cell();
    const m = it.mask;
    ctx.save();
    ctx.globalAlpha = alpha;
    const col = it.damaged ? '#6b7280' : (it.def.col || '#4db8ff');
    const on = (x, y) => !!(m[y] && m[y][x]);

    // ONE silhouette, not a pile of tiles: cells of the same crate are
    // bridged across the grid gap and only the OUTER edge is stroked.
    // Two same-coloured crates side by side used to read as one blob.
    ctx.fillStyle = Utils.rgba(col, floating ? 0.55 : 0.30);
    for (let y = 0; y < m.length; y++) {
      for (let x = 0; x < m[y].length; x++) {
        if (!on(x, y)) continue;
        const cx = px + x * (CELL + GAP), cy = py + y * (CELL + GAP);
        const w = CELL + (on(x + 1, y) ? GAP : 0);
        const h = CELL + (on(x, y + 1) ? GAP : 0);
        ctx.fillRect(cx, cy, w, h);
      }
    }

    ctx.strokeStyle = selected ? '#ffffff' : col;
    ctx.lineWidth = selected ? 2 : 1.4;
    ctx.beginPath();
    for (let y = 0; y < m.length; y++) {
      for (let x = 0; x < m[y].length; x++) {
        if (!on(x, y)) continue;
        const cx = px + x * (CELL + GAP), cy = py + y * (CELL + GAP);
        const r = cx + CELL, b = cy + CELL;
        if (!on(x, y - 1)) { ctx.moveTo(cx, cy); ctx.lineTo(r, cy); }
        if (!on(x, y + 1)) { ctx.moveTo(cx, b);  ctx.lineTo(r, b); }
        if (!on(x - 1, y)) { ctx.moveTo(cx, cy); ctx.lineTo(cx, b); }
        if (!on(x + 1, y)) { ctx.moveTo(r, cy);  ctx.lineTo(r, b); }
      }
    }
    ctx.stroke();
    /* THE THING ITSELF, not just its three letters (update112): a gun
       crate shows the gun inside it, a He2 tank a tank, a rack its
       warheads, a medkit a cross — drawn by the same pictograms on every
       grid. The short name stays, small, in the corner. */
    const w = m[0].length * (CELL + GAP) - GAP;
    const h = m.length * (CELL + GAP) - GAP;
    const lbl = it.def.short || '?';
    const gun = (it.def.kind === 'weapon' && it.meta && typeof WEAPON_DEFS !== 'undefined')
      ? WEAPON_DEFS[it.meta] : null;
    if (gun && Renderer.drawWeaponIcon) {
      const iw = Math.min(w - 8, 56), ih = Math.max(10, Math.round(iw * 0.36));
      Renderer.drawWeaponIcon(ctx, it.meta, px + w / 2 - iw / 2, py + h / 2 - ih / 2, iw, ih,
                              { dim: !!it.damaged });
    } else if (it.def.kind === 'sidearm' && typeof CrewArms !== 'undefined') {
      /* A crewman's weapon: the gun itself, the one he will hold (update174). */
      const key = CrewArms.keyOfCrate(it.defKey);
      ctx.save(); ctx.globalAlpha = it.damaged ? alpha * 0.5 : alpha;
      CrewArms.icon(ctx, key, px + w / 2, py + h / 2, CrewArms.iconScale(key, w - 8, h - 10), { w: w - 8, h: h - 10 },
                    CrewArms.rarityOfCrate?.(it.defKey) ?? 'metal');
      ctx.restore();
    } else if (typeof itemBox === 'function' && itemBox(it.defKey)
               && Renderer.drawItemArt?.(ctx, itemBox(it.defKey).box, px + 2, py + 2, w - 4, h - 4,
                                         { dim: !!it.damaged, fill: itemBox(it.defKey), qty: it.qty })) {
      /* the open case with as many pieces in it as there are (update212) */
    } else if (typeof itemArtName === 'function' && itemArtName(it.defKey)
               && Renderer.drawItemArt?.(ctx, itemArtName(it.defKey), px + (it.isVessel ? 7 : 2), py + 2, w - (it.isVessel ? 9 : 4), h - 4, { dim: !!it.damaged, rot: it.def.cells ? it.rot : null })) {
      /* its own picture — a He2 or air container by its size, or any item the
         painters drew (update199; update177: jj's canister for every He2) */
    } else if (Renderer.drawCargoPict && ['fuel', 'missiles', 'heal', 'food'].includes(it.def.kind)) {
      Renderer.drawCargoPict(ctx, it.def.kind, px + w / 2, py + h / 2 - 1, Math.min(w, h) * 0.78, col);
    } else {
      // Anything without a pictogram keeps its name, plated, in the middle.
      ctx.font = `${CELL < 34 ? 10 : 12}px Share Tech Mono, monospace`;
      ctx.textAlign = 'center';
      const tw = Math.max(26, (ctx.measureText?.(lbl)?.width ?? 24) + 8);
      const ly = py + h / 2 + 4;
      ctx.fillStyle = 'rgba(6,9,16,0.72)';
      ctx.beginPath(); ctx.roundRect(px + w / 2 - tw / 2, ly - 11, tw, 15, 3); ctx.fill();
      ctx.fillStyle = it.damaged ? '#9aa4b2' : col;
      ctx.fillText(lbl, px + w / 2, ly);
    }
    /* NO LETTERS ON A PICTURE (update202, jj: "litery, tekst zlikwiduj — nie jest
       potrzebny na przedmiocie"): the short name lives only on the plate of a
       thing that has no picture; the detail panel names everything. */
    ctx.textAlign = 'center';
    if (it.damaged) {
      ctx.fillStyle = '#ff5566';
      ctx.font = '8px Share Tech Mono, monospace';
      ctx.fillText('SPOILED', px + w / 2, py + h / 2 + 10);
    }
    // How many are in there — the number IS the item, so it gets its own
    // corner rather than hiding in the detail panel.
    if (it.isStack) {
      // a container shows what is in it, in litres, and how full (update195)
      const q = it.isVessel ? `${Math.round(it.litres)}L` : `×${it.qty}`;
      if (it.isVessel) {
        const f = Math.max(0, Math.min(1, it.qty / it.stackMax));
        ctx.fillStyle = 'rgba(6,9,16,0.7)'; ctx.fillRect(px + 3, py + 3, 3, h - 6);
        ctx.fillStyle = it.def.kind === 'fuel' ? '#ff6b7a' : '#8fd4ff';
        ctx.fillRect(px + 3, py + 3 + (h - 6) * (1 - f), 3, (h - 6) * f);
      }
      /* small, in the top right corner (update202, jj: "ilość cyfrę zmniejsz i
         przenieś w górę, prawy róg") — the picture keeps the cell */
      ctx.font = `${CELL < 34 ? 7 : 8}px Share Tech Mono, monospace`;
      ctx.textAlign = 'right';
      const qw = (ctx.measureText?.(q)?.width ?? 12) + 4;
      ctx.fillStyle = 'rgba(6,9,16,0.72)';
      ctx.beginPath();
      ctx.roundRect(px + w - qw - 1, py + 1, qw, 10, 2);
      ctx.fill();
      ctx.fillStyle = it.qty >= it.stackMax ? '#c8e8ff' : '#8fa8c0';
      ctx.fillText(q, px + w - 3, py + 9);
    }
    ctx.restore();
  }

  /** WHAT TO DO WITH A CAPTAIN'S BOARD (update392): it told him about crates, stacks and throwing overboard. */
  function _boardHelp(ctx, x, y) {
    const n = _wreck ? _wreck.items.filter(q => q.def.chipFamily).length : 0, F = Chips.FAMILIES, w = (t) => ctx.measureText?.(t)?.width ?? t.length * 7;
    ctx.fillText(n ? 'Click a tablet on the shelf, then a cell of his board. A double click sends it across.'
                   : 'No tablets on the shelf yet. They turn up in wrecks; a word with Mei in the MESS can bring a papyrus or a seal.', x + 16, y + 26);
    let tx = x + 16;
    const say = (t, col) => { ctx.fillStyle = col; ctx.fillText(t, tx, y + 44); tx += w(t); };
    say('SUMER', F.sumer.col); say(' goes left of the wall, ', '#a8b8cc'); say('EGYPT', F.egypt.col); say(' right of it; the plain ones on either side.', '#a8b8cc');
    ctx.fillStyle = '#a8b8cc';
    ctx.fillText('The wall moves with his karma. A tablet on the wrong side sleeps until the wall lets it work again.', x + 16, y + 62);
    if (_flashT > 0 && _flash) { ctx.fillStyle = '#4db8ff'; ctx.fillText(_flash, x + 16, y + 80); }
  }

  function _drawDetail(ctx) {
    const x = 120, y = _tidy() ? 477 : 470, w = 1040, h = 92;           // clear of the grids' own frame (update392)
    const kit = typeof UIKit !== 'undefined' && !!UIKit.V57?.hold;                          // update375: the help was dark on dark
    if (kit) UIKit.panel(ctx, x, y, w, h, { accent: '#4db8ff', glass: 0.92 });
    else {
    ctx.fillStyle = 'rgba(10,14,26,0.92)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.fill();
    ctx.strokeStyle = '#1e2d4a'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 6); ctx.stroke();
    }

    ctx.textAlign = 'left';
    const it = _carry?.item || _sel;
    /* MARCUS AT THE COUNTER (update367): chapter 1's school port says what to do here, step by step */
    const coach = !it && typeof _opts?.coach === 'function' ? _opts.coach() : null;
    if (coach) {
      ctx.fillStyle = '#c8a860'; ctx.font = '10px Share Tech Mono, monospace'; ctx.fillText('MARCUS', x + 16, y + 20);
      ctx.fillStyle = '#ffd27a'; ctx.font = 'bold 13px Orbitron, monospace'; ctx.fillText(coach[0], x + 80, y + 20);
      ctx.fillStyle = '#d8e2f0'; ctx.font = '12px Share Tech Mono, monospace';
      String(coach[1]).split('\n').forEach((l, i) => { if (typeof UIKit !== 'undefined' && UIKit.rich) UIKit.rich(ctx, l, x + 16, y + 42 + i * 18, { col: '#d8e2f0' }); else ctx.fillText(l, x + 16, y + 42 + i * 18); });   // update369: icons
      return;
    }
    if (!it) {
      ctx.fillStyle = kit ? '#a8b8cc' : '#3d4a63';
      ctx.font = '12px Share Tech Mono, monospace';
      // The old text still described dragging, which update48 removed.
      // Three short lines — the long two ran off the panel's right edge.
      if (_opts.board && _tidy()) { _boardHelp(ctx, x, y); return; }
      ctx.fillText('Click a crate — you pick it up and it stays selected. '
                 + 'Click a cell to put it down; right-click puts it back where it was.',
                 x + 16, y + 26);
      ctx.fillText('Double-click sends it to the other side. R rotates, SPLIT halves a stack.',
                 x + 16, y + 44);
      ctx.fillText('A container dropped on its own kind pours in. THROW OVERBOARD is forever.',
                 x + 16, y + 62);
      if (_flashT > 0 && _flash) {
        ctx.fillStyle = '#4db8ff';
        ctx.fillText(_flash, x + 16, y + 80);
      }
      return;
    }

    const gunIn = (it.def.kind === 'weapon' && typeof WEAPON_DEFS !== 'undefined')
      ? WEAPON_DEFS[it.meta] : null;
    /* A GUN IN THE BOX GETS ITS CARD (update112) — the weapon card the
       rack, the mounts and the station draw, on the right of the panel;
       the words on the left stop short of it. */
    if (gunIn && Renderer.drawWeaponCard) {
      Renderer.drawWeaponCard(ctx, it.meta, x + w - 412, y + 14, 'M', { w: 400, h: 64, dim: !!it.damaged });
      ctx.save();
      ctx.beginPath(); ctx.rect(x, y, w - 424, h); ctx.clip();
    }
    ctx.fillStyle = it.def.col || '#4db8ff';
    ctx.font = '15px Orbitron, monospace';
    ctx.fillText(it.label + (gunIn && gunIn.label !== it.label ? ` — ${gunIn.label}` : '')
               + (it.damaged ? '  (spoiled)' : ''), x + 16, y + 28);

    /* WHAT GUN IS IN THE BOX (update88). The panel said "a salvaged
       weapon" and nothing about it — the player had to fit it to find
       out what it was. Its role, and the numbers that decide whether it
       is worth a mount, on the two lines this panel already has. (The
       old "unpack to the weapon rack" text went too: there is no rack
       since update75 — UNBOX & FIT bolts it on.) */
    const gun = (it.def.kind === 'weapon' && typeof WEAPON_DEFS !== 'undefined')
      ? WEAPON_DEFS[it.meta] : null;
    ctx.fillStyle = '#7a90a8';
    ctx.font = '11px Share Tech Mono, monospace';
    ctx.fillText(gun ? `${gun.role || ''}  ${it.def.desc || ''}` : (it.def.desc || ''), x + 16, y + 50);

    const port = _opts.portType || 'general';
    const bits = [`${it.w}×${it.h}`];
    if (gun) {
      bits.push(`${gun.damage} dmg × ${gun.shots ?? 1}`);
      bits.push(`charge ${gun.chargeTime}s`);
      bits.push(`needs ${gun.powerCost} power`);
      if (gun.missileUse) bits.push(`${gun.missileUse} missile a shot`);
      if (gun.torpedoUse) bits.push(`${gun.torpedoUse} torpedo a shot`);
    }
    if (it.isVessel) bits.push(`${Math.round(it.litres)} / ${Math.round(it.litresMax)} L inside — drop it on another of the same gas to pour it across`);
    else if (it.isStack) bits.push(`${it.qty} / ${it.stackMax} inside`);
    /* AT A COUNTER (update143): what it costs him, or what he pays. */
    const onCounter = _wreck && (_wreck.items.includes(it) || (_carry?.item === it && _carry.from === _wreck));
    if (_opts.priceOf && onCounter) {
      const p = _opts.priceOf(it);
      // first on the line: a gun's card takes the right of the panel and would cut it off
      bits.unshift(p != null ? `PRICE ${p} CC — put it in your hold to buy` : 'not for sale');
    } else if (_opts.sellOf) {
      const p = _opts.sellOf(it);
      const why = p == null ? (_opts.noSaleText?.(it) || 'he does not buy this — try the BROKER') : null;
      bits.unshift(p != null ? (p === 0 && _opts.zeroSaleText ? _opts.zeroSaleText : `he pays ${p} CC — put it on his counter to sell`) : why);
    } else bits.push(`worth ~${it.value(port)} CC`);

    /* WHY IS IT CROSSED OUT? A dead chip that does not say what is
       wrong with it is a bug report waiting to happen — the player
       can see it is off and has no way to learn that his karma moved
       the wall under it. */
    if (_opts.board && typeof Chips !== 'undefined' && it.def.chipFamily) {
      const fam = Chips.FAMILIES[it.def.chipFamily];
      bits.push(fam ? fam.label : '');
      if (_hold.items.includes(it) && Chips.itemLevel(_opts.board, it) <= 0) {
        ctx.fillStyle = '#ff5566';
        ctx.font = '12px Share Tech Mono, monospace';
        ctx.fillText('DARK — ' + Chips.darkReason(_opts.board, it),
                     x + 380, y + 28);
        ctx.font = '11px Share Tech Mono, monospace';
      }
    }
    if (it.def.contraband) bits.push('CONTRABAND — seized at any port but an outpost (+100 CC fine)');
    if (it.def.tag === 'rad') bits.push('RADIOACTIVE');
    ctx.fillStyle = '#5f7893';
    ctx.fillText(bits.join('   ·   '), x + 16, y + 70);
    if (gunIn && Renderer.drawWeaponCard) ctx.restore();

    if (_flashT > 0 && _flash) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#4db8ff';
      ctx.font = '11px Share Tech Mono, monospace';
      ctx.fillText(_flash, x + w - 16, y + 70);
      ctx.textAlign = 'left';
    }
  }

  /* THE HOLD IN THE KIT (update365, jj 17.12: „pack the hold potrzebuje grafiki, żeby dobrze wyglądał, i ładnych buttonów z
     ikonami”): each grid on a glass panel of the kit, the buttons the kit's plates, each with its icon. Off in the old
     suites (the harness); its own tests switch it on. */
  const KIT = { on: true };
  const _kitOn = () => KIT.on && typeof UIKit !== 'undefined' && !!UIKit.button && !!UIKit.panel;
  const BTN_ICON = { rotate: 'h_rotate', tidy: 'h_tidy', split: 'h_split', takeAll: 'h_loadall', unpack: 'h_use', sell: 'h_sell',
                     dump: 'h_overboard', done: 'h_done', extra: 'pin' };   // update366: jj's v61 sheet
  function _btn(ctx, x, y, w, h, label, opts = {}) {
    const { col = '#4db8ff', act = null, arg = null, enabled = true, main = act === 'done' || act === 'takeAll' } = opts;
    if (_kitOn()) {
      const hot = enabled && Utils.pointInRect(Input.mouse.x, Input.mouse.y, x, y, w, h);
      UIKit.button(ctx, x, y, w, h, label, { accent: col, state: !enabled ? 'disabled' : hot ? 'hover' : 'normal',
                                            icon: BTN_ICON[act] ?? null, main });
      if (hot) Audio.hoverCue?.(`l:${act}:${x},${y}`);
      if (act && enabled) _zones.push({ x, y, w, h, act, arg });
      return;
    }
    ctx.save();
    const hot = enabled && Utils.pointInRect(Input.mouse.x, Input.mouse.y, x, y, w, h);
    ctx.fillStyle = hot ? 'rgba(26,140,255,0.16)' : 'rgba(13,17,32,0.9)';
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.fill();
    ctx.strokeStyle = enabled ? col : '#2a3346';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.stroke();
    ctx.fillStyle = enabled ? col : '#3d4a63';
    ctx.font = '12px Share Tech Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + 4);
    ctx.restore();
    if (hot && enabled) Audio.hoverCue?.(`l:${act}:${x},${y}`);
    if (act && enabled) _zones.push({ x, y, w, h, act, arg });
  }

  /** The base's windows as they were gone over in update392 (UIKit.V57.tidy)? */
  const _tidy = () => _kitOn() && !!UIKit.SKIN?.on && !!UIKit.V57?.tidy;
  /** THE ROW OF KEYS UNDER THE GRIDS (update392): one width of gap, the whole row between the edges of the window over it —
   *  the first key on its left edge, DONE on its right. It began 33 px outside it and the gaps ran 8 to 92 px. */
  function _drawButtons(ctx) {
    if (!_tidy()) return _drawButtonsOld(ctx);
    const y = 590, H = 36, G = 8, L = 116, R = 1164, sel = _carry?.item || _sel, row = [], add = (w, label, o) => row.push({ w, label, o });
    add(96, 'ROTATE  R', { act: 'rotate', enabled: !!sel });
    add(78, 'TIDY', { act: 'tidy', col: '#4dd8ff', enabled: !!_hold.items.some(a => _hold.items.some(b => CargoGrid.canMerge(a, b))) });
    const canSplit = !!sel && sel.isStack && !sel.isVessel && sel.qty > 1;
    add(104, canSplit ? `SPLIT — ${Math.floor(sel.qty / 2)}` : 'SPLIT', { act: 'split', arg: sel, col: '#4dd8ff', enabled: canSplit });
    const cap = _opts.board, tabs = !!cap && !!_wreck?.items.some(q => q.def.chipFamily);
    if (_wreck && !(_opts.transfer && !_opts.takeAllLabel)) add(118, _opts.takeAllLabel || (cap ? 'PUT ALL ON' : 'TAKE ALL'), { act: 'takeAll', col: '#1aff8c', main: !cap && !_opts.takeAllLabel, enabled: !cap || tabs });      // the bright one after a fight; packing at home it is a help
    const inGrid = (g) => !!sel && (g?.items.includes(sel) || (_carry?.item === sel && _carry.from === g));
    const usable = sel && inGrid(_hold) && !sel.damaged
                 && (['heal', 'cure', 'weapon', 'scan'].includes(sel.def.kind) || (sel.def.kind === 'sidearm' && !!_opts.armCrew)) && (!sel.isStack || sel.qty > 0);
    const use = { heal: 'USE A DOSE', cure: 'INJECT THE SERUM', weapon: 'UNBOX & FIT', scan: 'RUN THE SURVEY', sidearm: 'ARM ▸' };
    add(150, (sel && use[sel.def.kind]) || 'USE', { act: 'unpack', arg: sel, col: '#ffd780', enabled: !!usable });
    if (_opts.onSell) {
      const inHold = inGrid(_hold) || inGrid(_wreck), price = sel ? sel.value(_opts.portType || 'general') : 0;
      add(130, sel ? `SELL — ${price} CC` : 'SELL', { act: 'sell', arg: sel, col: '#1aff8c', enabled: !!inHold });
    }
    add(152, 'THROW OVERBOARD', { act: 'dump', arg: sel, col: '#ff5566', enabled: !!sel && (!_opts.transfer || inGrid(_hold)) });
    const port2 = _opts.portType || 'general', rest = (_opts.sellRestOnDone && _opts.onSell) ? _hold.items : [];
    const end = rest.length ? { w: 214, label: `SELL THE REST — ${rest.reduce((n, it) => n + it.value(port2), 0)} CC`, o: { act: 'done', col: '#ffb020' } }
                            : { w: 136, label: _opts.doneLabel || 'DONE', o: { act: 'done', col: '#1aff8c' } };
    const tail = [...(_opts.extraButtons ?? []).map((b, i) => ({ w: 120, label: b.label, o: { act: 'extra', arg: i, col: b.col || '#4dd8ff' } })).reverse(), end];
    const wide = (a) => a.reduce((n, b) => n + b.w + G, -G);
    /* more keys than the window is wide (the dock's SELL THE REST): the row runs out to both sides evenly, inside the screen */
    const over = Math.max(0, wide(row) + 14 + wide(tail) - (R - L)), put = (a, x) => a.forEach(b => { _btn(ctx, x, y, b.w, H, b.label, b.o); x += b.w + G; });
    put(row, L - over / 2); put(tail, R + over / 2 - wide(tail));
  }
  function _drawButtonsOld(ctx) {
    const y = 588;
    // The row starts further left than it used to: SPLIT joined it and
    // the old x=120 ran the last button under DONE.
    let x = 58;
    const sel = _carry?.item || _sel;

    _btn(ctx, x, y, 96, 34, 'ROTATE  R', { act: 'rotate', enabled: !!sel }); x += 104;

    // Merging by hand is putting one container down on another; TIDY does
    // the whole hold in one click.
    const canTidy = !!_hold.items.some(a => _hold.items.some(b => CargoGrid.canMerge(a, b)));
    _btn(ctx, x, y, 84, 34, 'TIDY',
         { act: 'tidy', col: '#4dd8ff', enabled: canTidy }); x += 92;

    // SPLIT is the other half of TIDY: one takes piles apart, the other
    // puts them together. Half off the top, so two clicks give quarters.
    const canSplit = !!sel && sel.isStack && !sel.isVessel && sel.qty > 1;
    _btn(ctx, x, y, 116, 34, canSplit ? `SPLIT — ${Math.floor(sel.qty / 2)}` : 'SPLIT',
         { act: 'split', arg: sel, col: '#4dd8ff', enabled: canSplit }); x += 124;

    if (_wreck && !(_opts.transfer && !_opts.takeAllLabel)) {
      _btn(ctx, x, y, 120, 34, _opts.takeAllLabel || 'TAKE ALL',
           { act: 'takeAll', col: '#1aff8c' });
      x += 132;
    }

    /* Missiles feed the launchers straight from the rack, and since
       update39 He2 feeds the drive straight from the cell — there is
       nothing to "open" in either case. The button reads USE only when
       using does something: take a dose, unbox a gun, run a survey. */
    /* A crate IN THE HAND still counts as belonging to the grid it came
       out of: _act settles it before doing anything, so USE/SELL/DUMP
       would work — greying them out while you hold the very crate you
       clicked on is just confusing. */
    const inGrid = (g) => !!sel && (g?.items.includes(sel)
                                 || (_carry?.item === sel && _carry.from === g));
    const usable = sel && inGrid(_hold) && !sel.damaged
                 && (['heal', 'cure', 'weapon', 'scan'].includes(sel.def.kind)
                     || (sel.def.kind === 'sidearm' && !!_opts.armCrew))
                 && (!sel.isStack || sel.qty > 0);
    const label = !sel ? 'USE'
                : sel.def.kind === 'heal'   ? 'USE A DOSE'
                : sel.def.kind === 'cure'   ? 'INJECT THE SERUM'
                : sel.def.kind === 'weapon' ? 'UNBOX & FIT'
                : sel.def.kind === 'scan'   ? 'RUN THE SURVEY'
                : sel.def.kind === 'sidearm' ? 'ARM ▸'
                : 'USE';
    _btn(ctx, x, y, 150, 34, label,
         { act: 'unpack', arg: sel, col: '#ffd780', enabled: !!usable }); x += 162;

    // Only screens that pass onSell (the warehouse) get a SELL button —
    // a wreck or the ship's own hold has no shop to sell into.
    if (_opts.onSell) {
      const inHold = inGrid(_hold) || inGrid(_wreck);
      const price = sel ? sel.value(_opts.portType || 'general') : 0;
      _btn(ctx, x, y, 150, 34, sel ? `SELL — ${price} CC` : 'SELL',
           { act: 'sell', arg: sel, col: '#1aff8c', enabled: !!inHold }); x += 162;
    }

    _btn(ctx, x, y, 150, 34, 'THROW OVERBOARD',
         { act: 'dump', arg: sel, col: '#ff5566', enabled: !!sel && (!_opts.transfer || inGrid(_hold)) });

    /* When the screen is the one that empties the ship, DONE has to
       say what it is about to do — and how much it pays. */
    (_opts.extraButtons ?? []).forEach((b, i) => {
      _btn(ctx, 1040 - 132 * (i + 1), y, 120, 34, b.label, { act: 'extra', arg: i, col: b.col || '#4dd8ff' });
    });
    const port2 = _opts.portType || 'general';
    const rest = (_opts.sellRestOnDone && _opts.onSell) ? _hold.items : [];
    const restCC = rest.reduce((n, it) => n + it.value(port2), 0);
    if (rest.length) {
      _btn(ctx, 1004, y, 236, 34, `SELL THE REST — ${restCC} CC`,
           { act: 'done', col: '#ffb020' });
    } else {
      _btn(ctx, 1040, y, 120, 34, _opts.doneLabel || 'DONE',
           { act: 'done', col: '#1aff8c' });
    }
  }

  return { openLoot, openHold, isOpen, update, draw, KIT,
           /** ONE cell size for every grid (update112). */
           CELL, GAP, VIEW_ROWS, VIEW_COLS,
           /** The same cells and crates, drawn anywhere (update113). */
           drawCargoGrid,
           /** The ARM ▸ list, as rectangles — null when it is shut (update174). */
           armRows, armPick: () => _armPick,
           drawCargoItem: (ctx, it, px, py, alpha = 1, floating = false, selected = false) =>
             _drawItem(ctx, it, px, py, alpha, floating, selected),
           /** Seconds left on the salvage clock, or null when untimed.
            *  Read-only, and exposed so a test can ask the SCREEN how
            *  long the player has rather than re-deriving it. */
           secondsLeft: () => (_timed ? _timer : null),
           /** Shut it from outside (update107: the man holding the crate
            *  open died out there). The same close as DONE. */
           forceClose: () => (_hold && !_done ? _finish() : null),
           // exposed for tests — button positions shift as buttons are
           // added, so tests ask for them by name instead of guessing.
           _cellAt, _gridRect, sidePanels, _act, hoverItem, tipLines, tipSpec, drawTip,
           /** The two grids this screen is editing, BY IDENTITY.
            *  A test that only compares contents cannot tell one shelf
            *  from a copy of it — and a copy of the shelf was exactly
            *  the CPU-chip duplication bug (update79). */
           _grids: () => ({ wreck: _wreck, hold: _hold }),
           _zoneFor: (act) => _zones.find(z => z.act === act) || null };
})();

if (typeof window !== 'undefined') window.LootScreen = LootScreen;
