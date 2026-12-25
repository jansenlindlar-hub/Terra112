// Eingabe: Touch, Maus und Tastatur münden in einen gemeinsamen Zustand.
// In der Welt: linker Daumen = Bewegungs-Stick (entsteht, wo man aufsetzt),
// übrige Fläche = umsehen, zwei Finger = zoomen, Höhenleiste = steigen/sinken.
// Im Orbit: ziehen dreht den Globus, tippen wählt einen Ort.

const STICK_RADIUS = 58;
const RAIL_RANGE = 72;

export class Input {
  constructor({ surface, stick, rail }) {
    this.surface = surface;
    this.stickEl = stick;
    this.railEl = rail;
    this.mode = 'none';
    this.pointers = new Map();
    this.keys = new Set();
    this.move = { x: 0, y: 0 };
    this.lift = 0;
    this.tilt = null;
    this._look = { x: 0, y: 0 };
    this._zoom = 1;
    this._jump = false;
    this._pinch = 0;
    this.orbit = { drag: null, zoom: null, tap: null };
    this.onFirstGesture = null;
    this._gestured = false;

    surface.addEventListener('pointerdown', (e) => this._down(e));
    surface.addEventListener('pointermove', (e) => this._moveEvt(e));
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) surface.addEventListener(t, (e) => this._up(e));
    surface.addEventListener('wheel', (e) => { e.preventDefault(); this._wheel(e); }, { passive: false });
    surface.addEventListener('contextmenu', (e) => e.preventDefault());

    if (rail) {
      let start = null;
      const knob = rail.querySelector('[data-knob]');
      const set = (v) => { this.lift = v; rail.classList.toggle('is-active', start !== null); if (knob) knob.style.transform = `translateY(${-v * 26}px)`; };
      rail.addEventListener('pointerdown', (e) => { start = e.clientY; try { rail.setPointerCapture(e.pointerId); } catch { /* ältere Browser */ } this._gesture(); set(0); e.preventDefault(); });
      rail.addEventListener('pointermove', (e) => { if (start !== null) set(Math.max(-1, Math.min(1, (start - e.clientY) / RAIL_RANGE))); });
      const end = () => { start = null; set(0); };
      rail.addEventListener('pointerup', end);
      rail.addEventListener('pointercancel', end);
    }

    addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') { if (!e.repeat) this._jump = true; e.preventDefault(); }
      this.keys.add(e.code);
      this._gesture();
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.pointers.clear(); this._resetStick(); });
  }

  setMode(mode) {
    this.mode = mode;
    this.pointers.clear();
    this._resetStick();
    this._look.x = this._look.y = 0;
  }

  /** Vom HUD-Knopf ausgelöst. */
  pressJump() { this._jump = true; }

  _gesture() {
    if (this._gestured) return;
    this._gestured = true;
    this.onFirstGesture?.();
  }

  _resetStick() {
    this.move.x = this.move.y = 0;
    if (this.stickEl) this.stickEl.hidden = true;
  }

  _down(e) {
    if (this.mode === 'none') return;
    this._gesture();
    try { this.surface.setPointerCapture(e.pointerId); } catch { /* ältere Browser */ }
    const p = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), role: 'look', moved: 0 };
    if (this.mode === 'world' && e.pointerType !== 'mouse') {
      const r = this.surface.getBoundingClientRect();
      const hasStick = [...this.pointers.values()].some((q) => q.role === 'stick');
      if (!hasStick && e.clientX - r.left < r.width * 0.5 && e.clientY - r.top > r.height * 0.3) {
        p.role = 'stick';
        if (this.stickEl) {
          this.stickEl.hidden = false;
          this.stickEl.style.left = `${e.clientX - r.left}px`;
          this.stickEl.style.top = `${e.clientY - r.top}px`;
          this.stickEl.style.setProperty('--kx', '0px');
          this.stickEl.style.setProperty('--ky', '0px');
        }
      }
    }
    this.pointers.set(e.pointerId, p);
    this._pinch = 0;
  }

  _moveEvt(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    p.moved += Math.abs(dx) + Math.abs(dy);

    if (p.role === 'stick') {
      let vx = (p.x - p.sx) / STICK_RADIUS, vy = (p.y - p.sy) / STICK_RADIUS;
      const m = Math.hypot(vx, vy);
      if (m > 1) { vx /= m; vy /= m; }
      this.move.x = vx; this.move.y = -vy;
      if (this.stickEl) {
        this.stickEl.style.setProperty('--kx', `${vx * STICK_RADIUS * 0.62}px`);
        this.stickEl.style.setProperty('--ky', `${vy * STICK_RADIUS * 0.62}px`);
      }
      return;
    }
    const looks = [...this.pointers.values()].filter((q) => q.role === 'look');
    if (looks.length >= 2) {
      const d = Math.hypot(looks[0].x - looks[1].x, looks[0].y - looks[1].y);
      if (this._pinch > 0 && d > 0) {
        const f = this._pinch / d;
        if (this.mode === 'orbit') this.orbit.zoom?.(f); else this._zoom *= f;
      }
      this._pinch = d;
      return;
    }
    if (this.mode === 'orbit') this.orbit.drag?.(dx, dy);
    else { this._look.x += dx; this._look.y += dy; }
  }

  _up(e) {
    const p = this.pointers.get(e.pointerId);
    if (!p) return;
    this.pointers.delete(e.pointerId);
    this._pinch = 0;
    if (p.role === 'stick') { this._resetStick(); if (this.onTap && e.type === 'pointerup' && p.moved < 8 && performance.now() - p.t < 300) this.onTap(e.clientX, e.clientY); return; }
    if (this.mode === 'world' && this.onTap && e.type === 'pointerup' && p.moved < 10 && performance.now() - p.t < 350) this.onTap(e.clientX, e.clientY);
    if (this.mode === 'orbit' && e.type === 'pointerup' && p.moved < 10 && performance.now() - p.t < 450) this.orbit.tap?.(e.clientX, e.clientY);
  }

  _wheel(e) {
    const f = Math.exp(Math.max(-1, Math.min(1, e.deltaY * 0.0022)));
    if (this.mode === 'orbit') this.orbit.zoom?.(f); else this._zoom *= f;
  }

  /** Liest den Zustand für dieses Bild und setzt Einmal-Werte zurück. */
  consume() {
    const k = this.keys;
    let mx = this.move.x, my = this.move.y;
    if (k.has('KeyW') || k.has('ArrowUp')) my += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) my -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) mx += 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) mx -= 1;
    if (this.tilt) { mx += this.tilt.x; my += this.tilt.y; }     // geneigtes Gerät (features/motion)
    let lift = this.lift;
    if (k.has('KeyE') || k.has('PageUp')) lift += 1;
    if (k.has('KeyQ') || k.has('PageDown') || k.has('KeyC')) lift -= 1;
    const out = {
      moveX: Math.max(-1, Math.min(1, mx)), moveY: Math.max(-1, Math.min(1, my)),
      lift: Math.max(-1, Math.min(1, lift)),
      run: k.has('ShiftLeft') || k.has('ShiftRight') || Math.hypot(this.move.x, this.move.y) > 0.92,
      jump: this._jump, lookX: this._look.x, lookY: this._look.y, zoom: this._zoom,
    };
    this._jump = false; this._look.x = this._look.y = 0; this._zoom = 1;
    return out;
  }
}
