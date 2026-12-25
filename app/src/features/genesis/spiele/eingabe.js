// Lenken mit einem Daumen: Wo man auch hinfasst, ziehen lenkt. Zieht man weit und bleibt dort, driftet das Gefährt; geht der Finger
// zurück oder hebt er ab, endet der Drift mit einem Schub. Kurzes Tippen setzt das Extra ein, ein zweiter Finger ebenso.
//
// Unter dem Daumen erscheint eine kleine Waage: die Mitte, der eigene Ausschlag und die Marke, ab der es rutscht. Mehr braucht es nicht.
// Tastatur: Pfeile oder A und D lenken, Umschalt oder Pfeil ab driftet, Leertaste, Eingabe oder Pfeil auf setzt ein, Escape hält an.

import { klemm } from './bahn.js';

const WEIT = 76, AB = 0.86, HALTEN = 0.11, el = (cls) => { const e = document.createElement('div'); e.className = cls; return e; };

export class Eingabe {
  /** o: { tipp(), pause() } */
  constructor({ tipp, pause }) {
    this.tipp = tipp; this.pause = pause; this.lenk = 0; this.halten = false; this.an = false; this.T = new Set(); this.kl = 0; this.p = null; this.weitT = 0; this.el = el('mg-lenk'); this.wippe = el('mg-wippe'); this.wippe.append(el('mg-w-links'), el('mg-w-rechts'), el('mg-w-knopf')); this.el.append(this.wippe); const E = this.el, ab = (e) => { e.preventDefault(); if (this.p) { this.tipp(); return; } this.p = { id: e.pointerId, x0: e.clientX, x: e.clientX, y: e.clientY, t: performance.now(), weg: 0 }; try { E.setPointerCapture(e.pointerId); } catch { /* Prüfung ohne echten Finger */ } this._zeig(true); };
    const zug = (e) => { const p = this.p; if (!p || e.pointerId !== p.id) return; p.weg = Math.max(p.weg, Math.abs(e.clientX - p.x0)); p.x = e.clientX; const d = p.x - p.x0; if (Math.abs(d) > WEIT * 1.12) p.x0 = p.x - Math.sign(d) * WEIT * 1.12; };       // die Mitte wandert mit, so bleibt der Rückweg kurz
    const los = (e) => { const p = this.p; if (!p || e.pointerId !== p.id) return; if (p.weg < 11 && performance.now() - p.t < 260) this.tipp(); this.p = null; this._zeig(false); }; E.addEventListener('pointerdown', ab); E.addEventListener('pointermove', zug); E.addEventListener('pointerup', los); E.addEventListener('pointercancel', los); E.addEventListener('contextmenu', (e) => e.preventDefault()); E.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    this._ab = (e) => { if (!this.an) return; const k = e.code; if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'KeyA', 'KeyD', 'KeyS', 'KeyW', 'ShiftLeft', 'ShiftRight', 'Space', 'Enter'].includes(k)) { e.preventDefault(); e.stopPropagation(); if (!e.repeat && (k === 'Space' || k === 'Enter' || k === 'ArrowUp' || k === 'KeyW')) this.tipp(); this.T.add(k); } if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); this.pause(); } }; this._auf = (e) => { this.T.delete(e.code); if (this.an) e.stopPropagation(); }; addEventListener('keydown', this._ab, true); addEventListener('keyup', this._auf, true); this._weg = () => { this.T.clear(); if (this.an && document.visibilityState !== 'visible') this.pause(); }; document.addEventListener('visibilitychange', this._weg);
  }
  schalte(an) { this.an = an; this.el.classList.toggle('is-on', an); if (!an) { this.p = null; this.T.clear(); this.lenk = 0; this.halten = false; this._zeig(false); } }
  _zeig(an) { const p = this.p, w = this.wippe; w.classList.toggle('is-on', !!an && !!p); if (p) { w.style.left = `${klemm(p.x0, 104, innerWidth - 104)}px`; w.style.top = `${Math.min(p.y - 58, innerHeight - 74)}px`; } }
  /** Einmal je Bild: rechnet Finger und Tasten in lenk (−1 … 1) und halten um */
  frame(dt) {
    const T = this.T, L = (T.has('ArrowRight') || T.has('KeyD') ? 1 : 0) - (T.has('ArrowLeft') || T.has('KeyA') ? 1 : 0), dr = T.has('ShiftLeft') || T.has('ShiftRight') || T.has('ArrowDown') || T.has('KeyS'); this.kl += (L * (dr ? 1 : 0.86) - this.kl) * (1 - Math.exp(-dt * (L ? 9 : 14))); let l = 0; if (this.p) { const d = klemm((this.p.x - this.p.x0) / WEIT, -1, 1), a = Math.abs(d), s = Math.sign(d); l = s * (a < 0.06 ? 0 : (a - 0.06) / 0.94) ** 1.15; if (a > AB) { this.weitT = s === this.weitS ? this.weitT + dt : 0; this.weitS = s; if (this.weitT > HALTEN && !this.halten) { this.halten = true; this.haltS = s; } } else this.weitT = 0; if (this.halten && (a < 0.4 || s !== this.haltS)) this.halten = false; this._knopf(d); } else if (L || Math.abs(this.kl) > 0.02) { l = this.kl; this.halten = dr && !!L; } else { this.halten = false; this.weitT = 0; }
    this.lenk = klemm(l, -1, 1);
  }
  _knopf(d) { const w = this.wippe; w.style.setProperty('--d', d.toFixed(3)); w.classList.toggle('ist-drift', this.halten); w.classList.toggle('ist-links', d < -AB); w.classList.toggle('ist-rechts', d > AB); }
  weg() { this.schalte(false); removeEventListener('keydown', this._ab, true); removeEventListener('keyup', this._auf, true); document.removeEventListener('visibilitychange', this._weg); this.el.remove(); }
}

/**
 * Dasselbe für Spiele im Raum: Wo der Daumen aufsetzt, ist die Mitte; von dort zieht man in die Richtung, in die es gehen soll. lenk: rechts (+), hoch: nach oben (+),
 * weit: wie weit gezogen ist (0 … 1), da: ein Finger oder eine Taste ist unten. Tasten: Pfeile oder WASD, Leertaste tippt, Escape hält an.
 */
export class Griff {
  constructor({ tipp = () => {}, pause = () => {} } = {}) {
    this.tipp = tipp; this.pause = pause; this.lenk = this.hoch = this.weit = 0; this.da = false; this.an = false; this.T = new Set(); this.kx = this.ky = 0; this.p = null; const E = (this.el = el('mg-lenk')), S = (this.scheibe = el('mg-scheibe')); this.knopf = el('mg-s-knopf'); S.append(this.knopf); E.append(S); const R = (this.R = 66);
    E.addEventListener('pointerdown', (e) => { e.preventDefault(); if (this.p) { this.tipp(); return; } this.p = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), weg: 0 }; try { E.setPointerCapture(e.pointerId); } catch { /* Prüfung ohne echten Finger */ } this._zeig(true); }); E.addEventListener('pointermove', (e) => { const p = this.p; if (!p || e.pointerId !== p.id) return; p.x = e.clientX; p.y = e.clientY; const dx = p.x - p.x0, dy = p.y - p.y0, l = Math.hypot(dx, dy); p.weg = Math.max(p.weg, l); if (l > R * 1.15) { p.x0 = p.x - (dx / l) * R * 1.15; p.y0 = p.y - (dy / l) * R * 1.15; } });
    const los = (e) => { const p = this.p; if (!p || e.pointerId !== p.id) return; if (p.weg < 11 && performance.now() - p.t < 260) this.tipp(); this.p = null; this._zeig(false); }; E.addEventListener('pointerup', los); E.addEventListener('pointercancel', los); E.addEventListener('contextmenu', (e) => e.preventDefault()); E.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    this._ab = (e) => { if (!this.an) return; const k = e.code; if (['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'KeyA', 'KeyD', 'KeyS', 'KeyW', 'Space', 'Enter'].includes(k)) { e.preventDefault(); e.stopPropagation(); if (!e.repeat && (k === 'Space' || k === 'Enter')) this.tipp(); this.T.add(k); } if (k === 'Escape') { e.preventDefault(); e.stopPropagation(); this.pause(); } }; this._auf = (e) => { this.T.delete(e.code); if (this.an) e.stopPropagation(); }; addEventListener('keydown', this._ab, true); addEventListener('keyup', this._auf, true); this._weg = () => { this.T.clear(); if (this.an && document.visibilityState !== 'visible') this.pause(); }; document.addEventListener('visibilitychange', this._weg);
  }
  schalte(an) { this.an = an; this.el.classList.toggle('is-on', an); if (!an) { this.p = null; this.T.clear(); this.lenk = this.hoch = this.weit = 0; this.da = false; this._zeig(false); } }
  _zeig(an) { const p = this.p, s = this.scheibe; s.classList.toggle('is-on', !!an && !!p); if (p) { s.style.left = `${p.x0}px`; s.style.top = `${p.y0}px`; } }
  frame(dt) {
    const T = this.T, X = (T.has('ArrowRight') || T.has('KeyD') ? 1 : 0) - (T.has('ArrowLeft') || T.has('KeyA') ? 1 : 0), Y = (T.has('ArrowUp') || T.has('KeyW') ? 1 : 0) - (T.has('ArrowDown') || T.has('KeyS') ? 1 : 0), f = 1 - Math.exp(-dt * 10); this.kx += (X - this.kx) * f; this.ky += (Y - this.ky) * f; const weich = (d) => { const a = Math.abs(d); return Math.sign(d) * (a < 0.07 ? 0 : (a - 0.07) / 0.93) ** 1.2; };
    if (this.p) { const p = this.p, x = klemm((p.x - p.x0) / this.R, -1, 1), y = klemm((p.y0 - p.y) / this.R, -1, 1); this.lenk = weich(x); this.hoch = weich(y); this.weit = Math.min(1, Math.hypot(x, y)); this.da = true; this.scheibe.style.left = `${p.x0}px`; this.scheibe.style.top = `${p.y0}px`; this.knopf.style.transform = `translate(${(x * 44).toFixed(1)}px, ${(-y * 44).toFixed(1)}px)`; } else { this.lenk = Math.abs(this.kx) < 0.02 ? 0 : this.kx; this.hoch = Math.abs(this.ky) < 0.02 ? 0 : this.ky; this.da = !!(X || Y); this.weit = Math.min(1, Math.hypot(this.kx, this.ky)); }
  }
  weg() { this.schalte(false); removeEventListener('keydown', this._ab, true); removeEventListener('keyup', this._auf, true); document.removeEventListener('visibilitychange', this._weg); this.el.remove(); }
}
