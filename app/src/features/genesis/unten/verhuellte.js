// Die Verhüllte. Eine Statue, die in jedem Herrenhaus steht, meist in der Halle, und die niemand dort aufgestellt hat.
//
// Sie bewegt sich nur, wenn niemand hinsieht. Man hört dann Stein über Dielen schleifen. Dreht man sich um, steht sie still –
// näher als vorhin. Türen halten sie nicht auf, aber sie braucht dafür, und Zimmer, in denen jemand wohnt, meidet sie.

import { hausweg, zimmer } from './haus.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x);
export class Verhuellte {
  /** H: das Haus aus bau.js; q: { m, aB } ihr Stück; ton: Klänge der Tiefe */
  constructor({ bau, H, q, ton }) { this.bau = bau; this.H = H; this.q = q; this.ton = ton; const h = H.h, hal = h.raeume.find((r) => r.art === 'halle') || h.raeume[1]; this.r = hal; this.x = hal.x0 + 1.1; this.z = hal.z0 + 1.1; const e = h.eingang; this.dir = e.d; this.x = (hal.x0 + hal.x1) / 2 - Math.sin(e.d) * 0 + Math.cos(e.d) * (Math.min(hal.x1 - hal.x0, hal.z1 - hal.z0) / 2 - 0.9); this.z = (hal.z0 + hal.z1) / 2 - Math.sin(e.d) * (Math.min(hal.x1 - hal.x0, hal.z1 - hal.z0) / 2 - 0.9); this.wach = 0; this.wut = 0; this.t = 0; this.weg = 0; this.still = 0; this._setz(); }
  _setz() { const { m, aB } = this.q, c = Math.cos(this.dir), s = Math.sin(this.dir), A = m.instanceMatrix.array; A.set([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, this.x, this.H.y, this.z, 1]); m.instanceMatrix.needsUpdate = true; m.count = 1; if (this.q.sch) this.q.sch.count = 1; aB.setX(0, 0); aB.needsUpdate = true; }
  /**
   * @param {object} S { x, z: der Spieler, sieht: (x, y, z) => boolean ist die Stelle im Bild?, dunkel: hat er kein Licht?, sicher }
   * @returns {boolean} hat sie ihn berührt?
   */
  update(dt, S) {
    this.t += dt; const { H, bau } = this, h = H.h, P = zimmer(h, S.x, S.z), da = P && Math.abs(S.x - h.ox) < h.X && Math.abs(S.z - h.oz) < h.Z, r = zimmer(h, this.x, this.z); this.q.m.visible = !!r && (H.da?.has(r.id) ?? true); if (this.q.sch) this.q.sch.visible = this.q.m.visible; if (!da) { this.wach = Math.max(0, this.wach - dt); return false; }
    const dx = S.x - this.x, dz = S.z - this.z, d = Math.hypot(dx, dz); this.d = d; this.wach += dt; const sichtbar = this.q.m.visible && !S.dunkel && S.sieht(this.x, H.y + 1.2, this.z) && bau.sicht(S.x, S.z, this.x, this.z); this.gesehen = sichtbar; if (sichtbar) { if (this.starr) this.starr = Math.max(0, this.starr - dt); this.still += dt; this.wut = klemm(this.wut + dt * 0.012, 0, 1); return false; } this.still = 0;
    if ((this.starr || 0) > 0) { this.starr = Math.max(0, this.starr - dt); return false; }
    if (this.wach < 55 || S.sicher || P.art === 'zuflucht') return false; if (d < 1.15) return true;
    // Unterwegs: durch die Türen, die auf dem Weg liegen
    let zx = S.x, zz = S.z; if (r && P && r.id !== P.id) { const W = hausweg(h, r.id, P.id); if (!W?.length) return false; const t = W[0], T = H.tueren[t.id]; zx = t.x; zz = t.z; if (Math.hypot(t.x - this.x, t.z - this.z) < 1.1) { if (T.w < 0.8) { if (T.zu) return false; if (T.soll === null || T.soll < 1.2) { T.dir = 1; T.soll = 1.5; T.v = 0.45; this.ton.tuer(t.x, H.y, t.z); } return false; } const R = h.raeume[t.r[0] === r.id ? t.r[1] : t.r[0]]; if (!R) return false; zx = t.x + (t.achse ? Math.sign((R.x0 + R.x1) / 2 - t.x) * 1.2 : 0); zz = t.z + (t.achse ? 0 : Math.sign((R.z0 + R.z1) / 2 - t.z) * 1.2); if (Math.hypot(t.x - this.x, t.z - this.z) < 0.35 || this._durch === t.id) { this._durch = t.id; } } }
    const ex = zx - this.x, ez = zz - this.z, l = Math.hypot(ex, ez) || 1, v = (0.55 + 1.5 * this.wut) * (d > 9 ? 1.5 : 1) * dt; this.x += (ex / l) * Math.min(v, l); this.z += (ez / l) * Math.min(v, l); this.dir = Math.atan2(dx, dz); this.weg += v; this._setz();
    if ((this._s = (this._s || 0) - v) < 0) { this._s = 0.75; this.ton.schleifen(this.x, H.y + 0.1, this.z, klemm(1.3 - d / 16, 0.25, 1)); } const z = zimmer(h, this.x, this.z); if (z && z.id !== this.r?.id) { this.r = z; if (z.id === P?.id) for (const p of H.leuchten) if (p.L.raum === z.id) { p.stoss = 0.12; p.L.flackern = 0.7; setTimeout(() => { p.L.flackern = 0; }, 2600); } } return false;
  }
}
