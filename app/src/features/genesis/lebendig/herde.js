// Herden und Hoftiere: Schafe auf der Wiese, Rehe am Waldrand, Enten am Ufer, Hühner zwischen den Häusern.
//
// Wo eine Herde steht, folgt aus dem Ort (fester Zufall je Feld von 128 m), wie bei allem, was in diesen Welten wächst: Man kann weggehen und wiederkommen, und sie ist noch da. Wohin sich ein Tier bewegt, ist eine Funktion der Zeit;
// nur wenn jemand zu nahe kommt, weicht es aus, die Scheuen weit und schnell. Gezeichnet wird mit schar.js.

import { rauschen } from '../stoff.js';
import { wald } from '../haine.js';
import { HERDEN, KREISER } from './liste.js';
import { rast } from './schar.js';

const C = 128, WEIT = 150, bruch = (x) => x - Math.floor(x), hash = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
/** Abstand, ab dem ein Tier ausweicht, und wie schnell */
const SCHEU = { spatz: [5.5, 6], taube: [4.5, 7], amsel: [6.5, 7], rabe: [9, 8], rotkehlchen: [5, 6], meise: [6, 6], moewe: [8, 8], hirsch: [19, 6.5], wildschwein: [9, 4.5], fuchs: [15, 6], dachs: [8, 3], steinbock: [12, 5], schwan: [3, 1.6], storch: [8, 3], pony: [3, 3], widder: [4, 2.6], katze: [2.5, 3.5], reh: [17, 6], schaf: [4.5, 2.6], ziege: [4, 2.6], ziegeweiss: [4, 2.6], huhn: [2.6, 2], huhnweiss: [2.6, 2], hahn: [1.6, 1.6], ente: [4.5, 1.8], erpel: [4.5, 1.8], gans: [3, 1.8], gansweiss: [3, 1.8], schwein: [2.4, 2], pferd: [3.4, 3], pferdhell: [3.4, 3], kuh: [2.4, 1.2], kuhschwarz: [2.4, 1.2] };

/** Wer bei Gefahr auffliegt, statt zu laufen */
const FLIEGER = new Set(['spatz', 'taube', 'amsel', 'rabe', 'rotkehlchen', 'meise', 'moewe']);

export class Herden {
  /** @param {object} o { h: (x, z) → Höhe, level: Wasserspiegel, seed, frei: (x, z, r) → darf, dorf } */
  constructor(o) { Object.assign(this, o); this.felder = new Map(); this.nr = 0; this.weich = new Map(); }
  leere() { this.felder.clear(); this.weich.clear(); }
  _feld(cx, cz) {
    const L = [], h = this.h, s = this.seed, steil = (x, z, y) => Math.hypot(h(x + 3, z) - y, h(x, z + 3) - y) / 3; for (let k = 0; k < 3; k++) {
      const x = (cx + 0.12 + 0.76 * hash(cx, cz, s + k * 7 + 1)) * C, z = (cz + 0.12 + 0.76 * hash(cx, cz, s + k * 7 + 2)) * C, Y = h(x, z), y = Y - this.level, st = steil(x, z, Y), w = hash(cx, cz, s + k * 7 + 3), w2 = hash(cx, cz, s + k * 7 + 4), hof = this.dorf?.zu?.(x, z, 16, true); let wo = null;
      if (hof) wo = w < 0.75 ? 'hof' : null; else if (y > 0.35 && y < 2.6 && st < 0.3) wo = w < 0.7 ? 'ufer' : null; else if (y > 3 && st < 0.75) { const W = wald(x, z, y, st); wo = W > 0.25 ? (w < 0.35 ? 'wald' : null) : st > 0.34 ? (w < 0.4 ? 'berg' : null) : w < 0.3 ? 'wiese' : null; } if (!wo || (this.frei && !this.frei(x, z, 6))) continue;
      const A = HERDEN.filter((q) => q[1] === wo); if (!A.length) continue; const [id, , viele, v] = A[Math.floor(w2 * A.length)], n = Math.max(1, Math.round(viele * (0.55 + 0.6 * hash(cx, cz, s + k * 7 + 5)))), R = 2.2 + 1.7 * Math.sqrt(n) * (v > 0.5 ? 1.5 : 1); for (let i = 0; i < n; i++) { const a = i * 2.399963 + w * 6, r = R * Math.sqrt((i + 0.4) / n); L.push({ id, x: x + Math.cos(a) * r, z: z + Math.sin(a) * r, v, A: 2.5 + 5 * hash(i, cx, s + 9), a: 6.283 * hash(i, cz, s + 11), saat: hash(i, cx * 31 + cz, s + 13), nr: ++this.nr, gr: 0.9 + 0.2 * hash(i, cx + cz, s + 17) }); }
    }
    // Hoch oben kreist manchmal einer
    { const w = hash(cx, cz, s + 71), x = (cx + 0.5) * C, z = (cz + 0.5) * C, y = h(x, z) - this.level; if (w < 0.16) { const wo = y < 3 ? 'ufer' : steil(x, z, h(x, z)) > 0.4 ? 'berg' : hash(cx, cz, s + 73) < 0.4 ? 'wald' : 'wiese', A = KREISER.filter((q) => q[1] === wo); if (A.length) { const R = 16 + 26 * hash(cx, cz, s + 79); L.push({ id: A[0][0], luft: 1, x, z, R, H: 20 + 34 * hash(cx, cz, s + 83), w: (6 + 3 * hash(cx, cz, s + 89)) / R * (hash(cx, cz, s + 97) < 0.5 ? -1 : 1), saat: w * 6, nr: ++this.nr, gr: 1, boden: Math.max(h(x, z), this.level) }); } } }
    return L;
  }
  frame(dt, t, cam, schar, P) {
    const px = cam.position.x, py = cam.position.y, pz = cam.position.z, cx = Math.floor(px / C), cz = Math.floor(pz / C); for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const key = (cx + a) * 65536 + cz + b; let F = this.felder.get(key); if (!F) { if (this.neu === t) continue; this.neu = t; this.felder.set(key, (F = this._feld(cx + a, cz + b))); }
      for (const T of F) {
        if (T.luft) { const a = t * T.w + T.saat * 5, x = T.x + Math.cos(a) * T.R, z = T.z + Math.sin(a) * T.R, y = T.boden + T.H + 4 * Math.sin(t * 0.21 + T.saat), l = Math.hypot(x - px, y - py, z - pz); if (l > 260) continue; const f = schar.figur(`${T.id}+flug`); if (f) schar.stelle(f, -T.nr, dt, { x, y, z, yaw: Math.atan2(-Math.sin(a) * T.w, Math.cos(a) * T.w), roll: 0.42 * Math.sign(T.w), s: 1, v: 0, saat: T.saat % 1, weit: l * 0.5 }); continue; }
        if (Math.hypot(T.x - px, T.z - pz) > WEIT + 12) continue; const [u, geht] = rast(t, T.saat, 26, 0.36), w = T.v / T.A, x0 = T.x + T.A * Math.sin(u * w + T.a), z0 = T.z + T.A * Math.sin(u * w * 0.77 + T.a * 1.7), vx = T.A * w * Math.cos(u * w + T.a) * geht, vz = T.A * w * 0.77 * Math.cos(u * w * 0.77 + T.a * 1.7) * geht; let W = this.weich.get(T.nr); const s = SCHEU[T.id]; if (FLIEGER.has(T.id)) { this._vogel(T, W, x0, z0, vx, vz, dt, P, s, schar, px, py, pz); continue; }
        let ox = W?.x || 0, oz = W?.z || 0, fx = 0, fz = 0; if (P && s) { const dx = x0 + ox - P.x, dz = z0 + oz - P.z, l = Math.hypot(dx, dz) || 1, nah = l < s[0]; if (nah || W) { if (!W) this.weich.set(T.nr, (W = { x: 0, z: 0, vx: 0, vz: 0 })); const q = nah ? s[1] * Math.min(1, (s[0] - l) / (0.35 * s[0]) + 0.35) : 0, r = nah ? 0 : 0.35, zx = nah ? (dx / l) * q : -ox * 0.05, zz = nah ? (dz / l) * q : -oz * 0.05, k = 1 - Math.exp(-dt * 4); void r; W.vx += (zx - W.vx) * k; W.vz += (zz - W.vz) * k; W.x += W.vx * dt; W.z += W.vz * dt; fx = W.vx; fz = W.vz; if (!nah && Math.hypot(W.x, W.z) < 0.05) this.weich.delete(T.nr); } }
        const x = x0 + ox, z = z0 + oz, l = Math.hypot(x - px, z - pz); if (l > WEIT) continue; const Y = this.h(x, z), y = Y - this.level; if (y < 0.12 || Math.abs(Y - py) > WEIT) continue; const f = schar.figur(T.id); if (!f) continue; const wx = vx + fx, wz = vz + fz, v = Math.hypot(wx, wz); if (v > 0.03) { const z2 = Math.atan2(wx, wz); T.yaw = T.yaw === undefined ? z2 : T.yaw + Math.atan2(Math.sin(z2 - T.yaw), Math.cos(z2 - T.yaw)) * Math.min(1, dt * 4); } else T.yaw ??= T.a; schar.stelle(f, -T.nr, dt, { x, y: Y, z, yaw: T.yaw, s: T.gr, v, saat: T.saat, weit: l });
      } }
  }
  /** Ein Vogel am Boden pickt und hüpft; kommt jemand zu nahe, fliegt er auf, zieht einen Bogen und landet wieder, wo er war */
  _vogel(T, W, x0, z0, vx, vz, dt, P, s, schar, px, py, pz) {
    if (P && !W) { const dx = x0 - P.x, dz = z0 - P.z; if (Math.hypot(dx, dz) < s[0] * (0.8 + 0.4 * T.saat)) { const l = Math.hypot(dx, dz) || 1, a = Math.atan2(dx / l, dz / l) + (T.saat - 0.5) * 1.6; this.weich.set(T.nr, (W = { x: 0, z: 0, y: 0, vx: Math.sin(a) * 2, vz: Math.cos(a) * 2, vy: 3, zeit: 0 })); } }
    if (W) { W.zeit += dt; const X = x0 + W.x, Z = z0 + W.z, dx = P ? X - P.x : 99, dz = P ? Z - P.z : 99, l = Math.hypot(dx, dz) || 1, weg = P ? Math.hypot(x0 - P.x, z0 - P.z) > s[0] * 1.6 : true, heim = W.zeit > 5 && weg, v = s[1]; let zx, zz, zy; if (heim) { const d = Math.hypot(W.x, W.z) || 1, f = Math.min(1, d / 5); zx = (-W.x / d) * v * f; zz = (-W.z / d) * v * f; zy = Math.min(9, d * 0.35); } else { const q = l < 26 ? 1 : 0.2, r = 0.9; zx = v * ((dx / l) * q - (dz / l) * r); zz = v * ((dz / l) * q + (dx / l) * r); zy = 5 + 5 * T.saat; } const k = 1 - Math.exp(-dt * 1.8); W.vx += (zx - W.vx) * k; W.vz += (zz - W.vz) * k; W.vy += ((zy - W.y) * 0.9 - W.vy) * (1 - Math.exp(-dt * 3)); W.x += W.vx * dt; W.z += W.vz * dt; W.y = Math.max(0, W.y + W.vy * dt); if (heim && Math.hypot(W.x, W.z) < 0.4 && W.y < 0.35) { this.weich.delete(T.nr); W = null; } }
    const x = x0 + (W?.x || 0), z = z0 + (W?.z || 0), l = Math.hypot(x - px, z - pz); if (l > WEIT * 0.75) return; const Y = this.h(x, z); if (Y - this.level < 0.12 && !W) return; const oben = W && W.y > 0.12, f = schar.figur(oben ? `${T.id}+flug` : T.id); if (!f) return; const wx = oben ? W.vx : vx, wz = oben ? W.vz : vz, v = Math.hypot(wx, wz); if (v > 0.03) { const y2 = Math.atan2(wx, wz), d = Math.atan2(Math.sin(y2 - (T.yaw ?? y2)), Math.cos(y2 - (T.yaw ?? y2))); T.yaw = (T.yaw ?? y2) + d * Math.min(1, dt * 5); T.roll = (T.roll || 0) + ((oben ? Math.max(-0.7, Math.min(0.7, -d * 1.4)) : 0) - (T.roll || 0)) * Math.min(1, dt * 4); } else T.yaw ??= T.a;
    schar.stelle(f, -T.nr, dt, { x, y: Math.max(Y, this.level) + (W?.y || 0), z, yaw: T.yaw, roll: oben ? T.roll : 0, nick: oben ? -Math.atan2(W.vy, Math.max(1, v)) * 0.6 : 0, steigt: oben ? W.vy / 3 : 0, s: T.gr, v: oben ? 0 : v, saat: T.saat, weit: Math.hypot(l, Y + (W?.y || 0) - py) });
  }
}
void rauschen; void bruch;
