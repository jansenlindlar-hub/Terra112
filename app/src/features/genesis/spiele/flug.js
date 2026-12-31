// Fliegen und Tauchen mit einem Finger, nur gerechnet: Die Krake schwimmt von selbst voran, durch Luft wie durch Wasser; man lenkt sie nach links,
// rechts, oben und unten. Wer genau durch die Mitte eines Rings kommt, bekommt Schwung.
//
// Kompasskurs ψ: vorn ist (sin ψ, −cos ψ). Meter, Sekunden. Kein three.js, kein DOM; dieselbe Rechnung prüft beim Entwerfen, ob eine Bahn taugt.

import { klemm, winkel, wuerfel } from './bahn.js';

export class Flieger {
  /** v0: Reisetempo, wende: Drehung (rad/s), steig: steilster Winkel, zug: wie schnell sich das Tempo ändert; frei: Tempo hängt daran, wie weit man zieht (Tauchen) */
  constructor({ v0 = 17, wende = 1.55, steig = 0.82, zug = 1.7, frei = false } = {}) { Object.assign(this, { v0, wende, steig, zug, frei }); this.setze(0, 0, 0, 0); }
  setze(x, y, z, psi) { this.x = x; this.y = y; this.z = z; this.psi = psi; this.nick = 0; this.lx = this.hx = 0; this.v = 0; this.schub = 0; this.vx = this.vy = this.vz = 0; this.dreh = 0; return this; }
  schwung(s = 1.1) { this.schub = Math.max(this.schub, s); }
  schritt(dt, lenk, hoch, gas = 1) {
    const a = 1 - Math.exp(-dt * 6), b = 1 - Math.exp(-dt * 5.2); this.lx += (klemm(lenk, -1, 1) - this.lx) * a; this.hx += (klemm(hoch, -1, 1) - this.hx) * b; const p0 = this.psi; this.psi = winkel(this.psi + this.lx * this.wende * dt); this.dreh = dt > 0 ? winkel(this.psi - p0) / dt : 0; this.nick = this.hx * this.steig; this.schub = Math.max(0, this.schub - dt);
    const ziel = this.v0 * gas * (1 + 0.55 * Math.min(1, this.schub * 2.2)) * (1 - 0.1 * Math.abs(this.lx)) * (1 - 0.16 * Math.sin(this.nick)); this.v += (ziel - this.v) * (1 - Math.exp(-dt * (ziel > this.v ? this.zug * (this.schub > 0 ? 2.6 : 1) : this.zug * 0.8))); const c = Math.cos(this.nick) * this.v; this.vx = Math.sin(this.psi) * c; this.vz = -Math.cos(this.psi) * c; this.vy = Math.sin(this.nick) * this.v; this.x += this.vx * dt; this.y += this.vy * dt; this.z += this.vz * dt; return this;
  }
}

/** Ein gerechneter Pilot. koennen 0 … 1: Wer es nicht kann, sieht spät hin und zielt daneben */
export class Lotse {
  constructor(koennen = 1, seed = 1) { this.k = koennen; this.r = wuerfel(seed * 97 + 3); this.T = 0; this.lenk = 0; this.hoch = 0; this.ab = [0, 0, 0]; }
  /** Z: Ziel { x, y, z, r }, N: das danach (oder null) */
  denke(F, Z, N, dt) {
    if ((this.T -= dt) > 0) return this; const k = this.k, r = this.r; this.T = 0.05 + 0.3 * (1 - k) * (0.6 + 0.8 * r()); if (this.fuer !== Z) { this.fuer = Z; const s = (1 - k) * 0.85 * (Z.r || 3); this.ab = [(r() * 2 - 1) * s, (r() * 2 - 1) * s, (r() * 2 - 1) * s]; } let x = Z.x + this.ab[0], y = Z.y + this.ab[1], z = Z.z + this.ab[2]; const d = Math.hypot(x - F.x, z - F.z); if (N && k > 0.6 && d < 16) { const q = klemm(1 - d / 16, 0, 1) * 0.5 * (Z.r || 0) * 0.55, l = Math.hypot(N.x - Z.x, N.y - Z.y, N.z - Z.z) || 1; x += ((N.x - Z.x) / l) * q; y += ((N.y - Z.y) / l) * q; z += ((N.z - Z.z) / l) * q; }
    const e = winkel(Math.atan2(x - F.x, -(z - F.z)) - F.psi), n = Math.atan2(y - F.y, Math.max(d, 1)); this.lenk = klemm(e * (1.6 + 1.6 * k), -1, 1); this.hoch = klemm(n / F.steig, -1, 1); return this;
  }
}

/** Ist der Weg von (x0, y0, z0) nach F durch den Ring q gegangen? → 'durch' | 'mitte' | 'vorbei' | null. q: { x, y, z, nx, ny, nz, r } */
export function durchflug(q, x0, y0, z0, F) {
  const a = (x0 - q.x) * q.nx + (y0 - q.y) * q.ny + (z0 - q.z) * q.nz, b = (F.x - q.x) * q.nx + (F.y - q.y) * q.ny + (F.z - q.z) * q.nz; if (a <= 0 && b > 0) { const t = a / (a - b), dx = x0 + (F.x - x0) * t - q.x, dy = y0 + (F.y - y0) * t - q.y, dz = z0 + (F.z - z0) * t - q.z, l = Math.hypot(dx, dy, dz); if (l < q.r) return l < q.r * 0.4 ? 'mitte' : 'durch'; if (l < q.r + 14) return 'vorbei'; } if (b > 9 && b < 40 && Math.hypot(F.x - q.x, F.y - q.y, F.z - q.z) < 46) return 'vorbei'; return null;
}
