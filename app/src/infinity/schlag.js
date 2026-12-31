// Wie Dinge klingen, wenn sie anstoßen, rutschen und rollen.
//
// Aus derselben Berührung, die auch bewegt (starr.js): Stoß und Größe bestimmen Höhe, Lautheit und Dauer, der Stoff die Obertöne. Leichte Stöße sind fast nur Geräusch,
// harte bringen den Körper zum Klingen. Je Ding höchstens ein Schlag alle 60 ms, zusammen höchstens zwölf je Sekunde: Eine rollende Kiste ist kein Trommelwirbel.

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x);
/** Eigentöne [Hz bei 0,5 m Größe, Stärke, Abklingzeit s], Klick [Hz, Stärke] */
export const KLANG = {
  holz: { f: [[182, 1, 0.09], [395, 0.6, 0.06], [710, 0.3, 0.035]], klick: [1500, 0.5], roll: [240, 0.8] }, stein: { f: [[140, 0.8, 0.05], [980, 0.25, 0.03]], klick: [2600, 1], roll: [420, 0.9] }, ton: { f: [[520, 0.7, 0.22], [1240, 0.55, 0.16], [2380, 0.3, 0.09]], klick: [3200, 0.6], roll: [900, 0.6] }, glas: { f: [[760, 0.6, 0.3], [2050, 0.6, 0.22], [3900, 0.35, 0.12]], klick: [5200, 0.5], roll: [1700, 0.4] }, metall: { f: [[310, 0.7, 0.6], [830, 0.6, 0.5], [1710, 0.4, 0.3]], klick: [3800, 0.6], roll: [700, 0.7] }, weich: { f: [[90, 0.8, 0.05]], klick: [500, 0.4], roll: [200, 0.4] },
};
export class Schlag {
  /** @param {object} app der Ton hängt an app.sound (audio/soundscape.js) */
  constructor(app) { this.app = app; this.wann = new Map(); this.n = 0; this.frei = 0; this.toene = 0; this.R = null; }
  _an() { const s = this.app.sound; return s?.ctx && s.ctx.state === 'running' && s.enabled && s.noise ? s : null; }
  /** Wo es klingt: links/rechts und leiser mit der Entfernung */
  _ort(s, x, y, z) { const c = this.app.engine.camera, e = c.matrixWorld.elements, dx = x - c.position.x, dy = y - c.position.y, dz = z - c.position.z, d = Math.hypot(dx, dy, dz) || 1e-3, g = s.ctx.createGain(), p = s.ctx.createStereoPanner(); g.gain.value = 1 / (1 + (d / 3.2) ** 1.6); p.pan.value = klemm(((dx * e[0] + dy * e[1] + dz * e[2]) / d) * 0.8, -1, 1); g.connect(p); p.connect(s.master); if (s._stepSend) p.connect(s._stepSend); return { g, p, d }; }
  /** Was ich selbst halte oder schiebe, höre ich auch dumpf im Arm, wenn dir das beim Fühlen gefallen hat (gespuer/tafel.js). Fremdes bekommt das nie */
  _eigen(k) { const I = this.app.infinity; return I?.dinge?.hand?.k === k ? I.gespuer?.koerperweg() || null : null; }
  /** Ein Stoß. k: Ding, J: Stoßkraft [Ns] */
  stoss(k, x, y, z, J) {
    const s = this._an(), t = performance.now(); if (!s || t < this.frei || t - (this.wann.get(k.id) || 0) < 60) return false; const v = J / k.masse, laut = klemm((v - 0.05) * 0.5, 0, 1) ** 1.1 * klemm(Math.cbrt(k.masse) * 0.42, 0.18, 1.3); if (laut < 0.004) return false; const o = this._ort(s, x, y, z); if (o.d > 60) return false; this.wann.set(k.id, t); this.frei = t + 80; this.toene++; const c = s.ctx, T = c.currentTime + 0.004, K = KLANG[k.stoff.klang] || KLANG.holz, gr = klemm(0.5 / Math.max(0.03, 2 * k.form.R * 0.7), 0.35, 6) ** 0.8, hart = klemm(laut * 1.6, 0.25, 1);
    for (const [f, a, d] of K.f) { const q = c.createOscillator(), g = c.createGain(), F = klemm(f * gr * (0.985 + 0.03 * Math.random()), 40, 9000), D = d * klemm(1 / Math.sqrt(gr), 0.5, 1.6); q.frequency.setValueAtTime(F * 1.02, T); q.frequency.exponentialRampToValueAtTime(F, T + 0.02); g.gain.setValueAtTime(0, T); g.gain.linearRampToValueAtTime(0.11 * laut * a, T + 0.0025); g.gain.exponentialRampToValueAtTime(0.00005, T + D * 4); q.connect(g); g.connect(o.g); q.start(T); q.stop(T + D * 4 + 0.02); }
    { const w = this._eigen(k); if (w) o.g.connect(w); }
    const b = c.createBufferSource(), h = c.createBiquadFilter(), g = c.createGain(); b.buffer = s.noise; h.type = 'bandpass'; h.Q.value = 0.8; h.frequency.value = klemm(K.klick[0] * Math.sqrt(gr) * (0.6 + 0.4 * hart), 200, 9000); g.gain.setValueAtTime(0.12 * laut * K.klick[1], T); g.gain.exponentialRampToValueAtTime(0.00005, T + 0.03 + 0.03 / Math.sqrt(gr)); b.connect(h); h.connect(g); g.connect(o.g); b.start(T, Math.random() * 1.5); b.stop(T + 0.12); setTimeout(() => { o.g.disconnect(); o.p.disconnect(); }, 3200); return laut;
  }
  /** Rollen und Rutschen: eine einzige Quelle für das, was gerade am lautesten unterwegs ist. gleit: Tempo mal Druck */
  rolle(dt, k, gleit) {
    const s = this._an(); if (!s) { this._still(); return; } const soll = k ? klemm(gleit * 0.02 * klemm(Math.cbrt(k.masse) * 0.4, 0.2, 1.2), 0, 0.05) : 0; if (soll < 0.0004 && !this.R) return; const c = s.ctx, t = c.currentTime;
    if (!this.R) { const b = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), o = this._ort(s, k.x, k.y, k.z); b.buffer = s.noise; b.loop = true; f.type = 'bandpass'; f.Q.value = 0.7; g.gain.value = 0; b.connect(f); f.connect(g); g.connect(o.g); b.start(); this.R = { b, f, g, o, aus: 0 }; const w = this._eigen(k); if (w) g.connect(w); } const R = this.R; if (k) { const K = KLANG[k.stoff.klang] || KLANG.holz, gr = klemm(0.5 / Math.max(0.03, 1.4 * k.form.R), 0.35, 5); R.f.frequency.setTargetAtTime(klemm(K.roll[0] * Math.sqrt(gr) * (0.7 + 0.25 * Math.min(3, gleit)), 80, 6000), t, 0.06); const d = Math.hypot(k.x - this.app.engine.camera.position.x, k.y - this.app.engine.camera.position.y, k.z - this.app.engine.camera.position.z); R.o.g.gain.setTargetAtTime(1 / (1 + (d / 3.2) ** 1.6), t, 0.1); } R.g.gain.setTargetAtTime(soll, t, 0.05); R.aus = soll > 0.0004 ? 0 : R.aus + dt; if (R.aus > 0.7) this._still();
  }
  _still() { const R = this.R; if (!R) return; this.R = null; try { R.b.stop(); } catch { /* war schon aus */ } R.g.disconnect(); R.o.g.disconnect(); R.o.p.disconnect(); }
}
