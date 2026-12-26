// Was im Meer schwimmt: Fischschwärme, die vor dem Taucher aufreißen und sich hinter ihm schließen, Rochen, Schildkröten und Wale, die Riesen, die GENESIS für
// die Tiefe erfunden hat, und Quallen, die im Dunkeln leuchten.
//
// Ein Schwarm ist hier kein Bild, sondern lauter einzelne Fische: Jeder hat seinen Platz in einer Wolke, die durch das Riff zieht, und strebt mit eigener
// Trägheit dorthin. Kommt ihm jemand nah, weicht er aus – daraus entsteht von selbst, was man an Schwärmen liebt. Vierhundert davon kosten den Prozessor weniger als
// eine Zehntelmillisekunde und die Grafikkarte einen Zeichenbefehl. Wer außer Sicht gerät, zieht dorthin um, wohin man gerade unterwegs ist; darum
// ist das Meer überall belebt, ohne dass mehr gerechnet würde.

import * as THREE from '../../../../vendor/three.min.js';
import { krank } from '../../../render/leid.js';
import { zug } from '../../../render/stroemung.js';
import { quallenStoff, tierStoff } from './stoffe.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), glatt = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, { sin, cos, sqrt, min, max, abs, hypot, random, floor } = Math, TAU = 6.283185307;
// Arten der Schwärme: Zahl, Länge [m], Höhe des Leibs, Streifen, Leuchten, Töne (Nummern aus acht), Weite der Wolke, Tempo [m/s], Tiefe von … bis [m], art 0 lose, 1 Kugel, 2 Zug
const SCHWARM = [
  { n: 96, l: 0.3, hoch: 0.8, st: 0, gl: 0.1, ton: [7], weit: [3.2, 1.4, 3.2], v: 1.25, T: [2, 40], art: 1 }, { n: 64, l: 0.42, hoch: 1.35, st: 0.75, gl: 0.12, ton: [0, 4], weit: [4.2, 1.2, 4.2], v: 0.75, T: [1.8, 20], art: 0 }, { n: 60, l: 0.52, hoch: 1.05, st: 0.4, gl: 0.15, ton: [1], weit: [2.2, 1.2, 5.4], v: 1.5, T: [3, 34], art: 2 }, { n: 44, l: 0.26, hoch: 1.15, st: 0, gl: 0.2, ton: [2, 3, 5], weit: [2.2, 0.8, 2.2], v: 0.6, T: [1.6, 16], art: 0 },
  { n: 40, l: 0.78, hoch: 1.5, st: 0.9, gl: 0.1, ton: [4, 6], weit: [3.4, 1.7, 4.4], v: 0.9, T: [5, 30], art: 2 }, { n: 56, l: 0.28, hoch: 0.95, st: 0, gl: 1, ton: [6, 2], weit: [4.6, 2.4, 4.6], v: 0.55, T: [18, 90], art: 0 }, { n: 60, l: 0.34, hoch: 0.75, st: 0, gl: 0.5, ton: [7, 5], weit: [2.4, 1.6, 3.4], v: 1.4, T: [9, 60], art: 1 },
];
/** Große Tiere: Zahl, Länge [m], Gang (stoffe.js · uGang), Tempo, Halbmesser der Runde, Tiefe von … bis, Schlag je Sekunde, wie hoch über dem Grund (Anteil) */
const GROSS = {
  rochen: { n: 2, l: [1.7, 2.5], gang: [0, 0.012, 0.2, 0], v: 1.35, r: [13, 22], T: [5, 70], f: 1.5, hoch: 0.45 }, schildkroete: { n: 2, l: [1.3, 1.8], gang: [0, 0, 0, 0.2], v: 0.62, r: [7, 14], T: [2.6, 26], f: 1.7, hoch: 0.5 },
  wal: { n: 1, l: [14, 17], gang: [0, 0.075, 0, 0.05], v: 1.9, r: [34, 44], T: [27, 300], f: 0.75, hoch: 0.5 }, riese: { n: 2, l: [4.5, 9], gang: [0.07, 0.03, 0, 0], v: 0.8, r: [12, 22], T: [15, 300], f: 1.1, hoch: 0.42 },
};

/** Netz je Sorte mit den Feldern der einzelnen Tiere; wer nicht schwimmt, hat die Länge 0 */
function gruppe(roh, n, stoff, felder = ['aO', 'aV', 'aF']) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(roh.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(roh.n, roh.n instanceof Int8Array ? 4 : 3, roh.n instanceof Int8Array)); g.setAttribute('color', new THREE.BufferAttribute(roh.c, 4, true)); g.setAttribute('aW', new THREE.BufferAttribute(roh.w, 4, true)); g.setIndex(new THREE.BufferAttribute(roh.i, 1)); g.instanceCount = 0;
  const F = {}; for (const k of felder) { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); F[k] = a; } const m = new THREE.Mesh(g, stoff); m.frustumCulled = false; m.receiveShadow = true; m.visible = false; return { m, g, F, n };
}

export class Tiere {
  /** @param {object} o { engine, gruppe, h, sea, orte: Meeresorte, ton: uniform mit acht Farben } */
  constructor({ engine, gruppe: G, h, sea, orte, ton }) {
    this.engine = engine; this.G = G; this.h = h; this.sea = sea; this.orte = orte; this.ton = ton; this.t = 0; this.zahl = engine.level === 'low' ? 0.4 : engine.level === 'high' ? 1.1 : 0.9; this.S = []; this.gross = {}; this.qualle = null; this.fische = null; this._r = 7;
    let n = 0; for (const a of SCHWARM) { const z = Math.round(a.n * this.zahl); this.S.push({ a, n0: n, n1: n + z, x: 0, y: -1e3, z: 0, ux: 1, uz: 0, zx: 0, zy: 0, zz: 0, bis: 0, k: 0, da: false, w: random() * TAU, schreck: 0, viel: 1 }); n += z; } this.n = n;
    const f = (k) => new Float32Array(n * k); this.p = f(3); this.v = f(3); this.o = f(3); this.e = f(4); for (let i = 0; i < n; i++) { const a = i * 2.399963, c = 1 - 2 * ((i * 0.618034) % 1), s = sqrt(1 - c * c), q = 0.35 + 0.65 * ((i * 0.754877) % 1) ** 0.5; this.o.set([cos(a) * s * q, c * q, sin(a) * s * q], i * 3); this.e.set([(i * 0.5698) % 1, (i * 0.3247) % 1, i * 1.7, 1], i * 4); }
  }
  /** Ein Netz ist fertig (werk.js) */
  netz(name, roh) {
    if (name === 'fisch') { const F = gruppe(roh, this.n, tierStoff(this.ton, [0.15, 0, 0, 0])), A = F.F.aF.array; for (const s of this.S) for (let i = s.n0; i < s.n1; i++) A.set([s.a.hoch * (0.92 + 0.16 * this.e[i * 4]), s.a.st, s.a.gl, s.a.ton[floor(this.e[i * 4 + 1] * s.a.ton.length)]], i * 4); F.F.aF.setUsage(THREE.StaticDrawUsage); this._weg(this.fische); this.fische = F; this.G.add(F.m); return; }
    if (name === 'qualle') { const n = Math.round(26 * this.zahl), Q = gruppe(roh, n, quallenStoff(this.ton), ['aO', 'aV']); Q.m.renderOrder = 1; Q.D = Array.from({ length: n }, (_, i) => ({ x: 0, y: -1e3, z: 0, k: 0, g: 0.22 + 0.5 * ((i * 0.618) % 1) ** 2, ph: i * 2.1, ton: (i * 0.383) % 1, w: i * 1.9 })); this._weg(this.qualle); this.qualle = Q; this.G.add(Q.m); return; }
    const a = GROSS[name]; if (!a) return; const n = this.engine.level === 'low' ? 1 : a.n, T = gruppe(roh, n, tierStoff(this.ton, a.gang)); T.a = a; T.D = Array.from({ length: n }, (_, i) => ({ da: false, k: 0, l: a.l[0] + (a.l[1] - a.l[0]) * this._z(), ph: i * 2, w: i * 3, r: a.r[0] + (a.r[1] - a.r[0]) * this._z(), sinn: i % 2 ? 1 : -1, y: 0, ton: i })); for (let i = 0; i < n; i++) T.F.aF.array.set([1, 0, 0.0, 0], i * 4); this._weg(this.gross[name]); this.gross[name] = T; this.G.add(T.m);
  }
  _weg(T) { if (!T) return; this.G.remove(T.m); T.g.dispose(); T.m.material.dispose(); }
  _z() { this._r = (this._r * 16807) % 2147483647; return this._r / 2147483647; }

  /** Eine Stelle voraus (Blickrichtung b) mit passender Tiefe. @returns {number[]|null} [x, z, Tiefe] */
  _platz(P, b, nah, fern, [t0, t1], weit = 1.25) { for (let k = 0; k < 7; k++) { const w = b + (this._z() - 0.5) * 2 * weit, q = nah + (fern - nah) * this._z(), x = P.x + sin(w) * q, z = P.z - cos(w) * q, T = this.sea - this.h(x, z); if (T > t0 && T < t1) return [x, z, T]; } return null; }

  /**
   * @param {object} o { P: Taucher (Ort), H: seine Größe, V: seine Geschwindigkeit, cam, blick: Richtung, unten: ist das Auge im Wasser?, dunkel 0…1 }
   */
  update(dt, o) {
    this.t += dt; const { P, cam } = o, nah = o.unten || cam.position.y - this.sea < 34; this._fische(dt, o, nah); this._grosse(dt, o, nah); this._quallen(dt, o, nah);
  }

  _fische(dt, { P, H, V, cam, blick, unten }, nah) {
    const F = this.fische; if (!F) return; if (!nah) { F.m.visible = false; return; } const { p, v, o, e, t, h, sea } = this, A = F.F.aO.array, B = F.F.aV.array, R = 2 + 0.42 * H, eile = hypot(V.x, V.y, V.z), cx = cam.position.x, cy = cam.position.y, cz = cam.position.z, dts = min(dt, 0.05), sicht = unten ? 46 : 30; let da = 0;
    for (const s of this.S) {
      const a = s.a, d = hypot(s.x - cx, s.z - cz); if (s.da && d > sicht + 8) s.weg = true;
      if (!s.da || (s.weg && s.k < 0.02)) { s.weg = false; s.da = false; if ((s.warte = (s.warte ?? random() * 1.5) - dt) > 0) continue; s.warte = 0.7; const q = this._platz(P, blick, s.erst === undefined ? 7 : 14, unten ? 34 : 24, [a.T[0], unten ? a.T[1] : min(a.T[1], 9)]); if (!q) continue; s.erst = 1; s.da = true; s.x = q[0]; s.z = q[1]; s.y = sea - q[2] * (0.35 + 0.45 * random()); s.zx = s.x; s.zy = s.y; s.zz = s.z; s.bis = 0; for (let i = s.n0; i < s.n1; i++) { p[i * 3] = s.x + o[i * 3] * a.weit[0]; p[i * 3 + 1] = s.y + o[i * 3 + 1] * a.weit[1]; p[i * 3 + 2] = s.z + o[i * 3 + 2] * a.weit[2]; v[i * 3] = v[i * 3 + 1] = v[i * 3 + 2] = 0.01; } }
      s.k += ((s.weg ? 0 : 1) - s.k) * (1 - Math.exp(-dts * 1.6)); { const v = 1 - 0.88 * krank(s.x, s.z); s.viel = abs(v - s.viel) < 0.004 ? v : s.viel + (v - s.viel) * (1 - Math.exp(-dts * 0.5)); }          // über einem kranken Riff bleiben die Schwärme klein
      // Ziel der Wolke: hier und da verweilen, dann weiter, immer im freien Wasser
      if ((s.bis -= dt) < 0 || hypot(s.zx - s.x, s.zz - s.z) < 1) { s.bis = 4 + 7 * random(); const w = Math.atan2(s.ux, s.uz) + (random() - 0.5) * 2.6, q = 5 + 9 * random(), x = s.x + sin(w) * q, z = s.z + cos(w) * q, T = sea - h(x, z); if (T > a.T[0]) { s.zx = x; s.zz = z; s.zy = sea - klemm(T * (0.3 + 0.55 * random()), 0.7 + a.weit[1], max(0.75, T - 0.7 - a.weit[1] * 0.6)); } else { s.zx = s.x - (x - s.x) * 0.6; s.zz = s.z - (z - s.z) * 0.6; } }
      { const dx = s.zx - s.x, dy = s.zy - s.y, dz = s.zz - s.z, l = hypot(dx, dy, dz) || 1, q = a.v * (0.55 + 0.45 * sin(t * 0.3 + s.w)) * dts * (1 + s.schreck); s.x += dx / l * q; s.y += dy / l * q; s.z += dz / l * q; const m = hypot(dx, dz) || 1, g = 1 - Math.exp(-dts * 1.1); s.ux += (dx / m - s.ux) * g; s.uz += (dz / m - s.uz) * g; } const m = hypot(s.ux, s.uz) || 1, ux = s.ux / m, uz = s.uz / m; s.w += dts * (a.art === 1 ? 0.55 : 0.12); const cw = a.art === 2 ? 1 : cos(s.w), sw = a.art === 2 ? 0 : sin(s.w);
      const boden = h(s.x, s.z) + 0.35, vm = a.v * 1.5 + 2.4 * s.schreck; let furcht = 0; s.schreck *= Math.exp(-dts * 0.8);
      for (let i = s.n0; i < s.n1; i++) {
        const j = i * 3, k = i * 4, puls = 1 + 0.12 * sin(t * 0.7 + e[k + 2]), ox = (o[j] * cw + o[j + 2] * sw) * a.weit[0] * puls, oz = (o[j + 2] * cw - o[j] * sw) * a.weit[2] * puls, tx = s.x + uz * ox + ux * oz + 0.25 * sin(t * 0.9 + e[k + 2] * 3), ty = max(boden, s.y + o[j + 1] * a.weit[1] * puls + 0.14 * sin(t * 1.1 + e[k + 2])), tz = s.z - ux * ox + uz * oz + 0.25 * cos(t * 0.8 + e[k + 2] * 2);
        let ax = (tx - p[j]) * 2.4 - v[j] * 1.7, ay = (ty - p[j + 1]) * 2.2 - v[j + 1] * 2, az = (tz - p[j + 2]) * 2.4 - v[j + 2] * 1.7;
        // Ausweichen: vom Körper weg und zur Seite, umso heftiger, je schneller er kommt
        let dx = p[j] - P.x, dy = p[j + 1] - P.y - 0.4 * H, dz = p[j + 2] - P.z, l = sqrt(dx * dx + dy * dy + dz * dz) + 1e-4; if (l < R) { const q = (1 - l / R) ** 1.5 * (26 + 7 * eile); ax += dx / l * q; ay += dy / l * q * 0.6; az += dz / l * q; furcht++; }
        dx = p[j] - cx; dy = p[j + 1] - cy; dz = p[j + 2] - cz; l = sqrt(dx * dx + dy * dy + dz * dz) + 1e-4; if (l < 1.4) { const q = (1.4 - l) * 30; ax += dx / l * q; ay += dy / l * q; az += dz / l * q; }
        v[j] += ax * dts; v[j + 1] += ay * dts; v[j + 2] += az * dts; const sp = sqrt(v[j] ** 2 + v[j + 1] ** 2 + v[j + 2] ** 2) + 1e-5, g = l < R || sp < vm ? 1 : 1 - (1 - vm / sp) * min(1, dts * 6); v[j] *= g; v[j + 1] *= g; v[j + 2] *= g; p[j] += v[j] * dts; p[j + 1] = min(sea - 0.25, max(boden - 0.2, p[j + 1] + v[j + 1] * dts)); p[j + 2] += v[j + 2] * dts;
        e[k + 3] += dts * (5 + 7.5 * min(sp, 3.2)); A[k] = p[j]; A[k + 1] = p[j + 1]; A[k + 2] = p[j + 2]; A[k + 3] = a.l * (0.78 + 0.44 * e[k]) * s.k * (s.viel === 1 ? 1 : klemm((s.viel - (i - s.n0) / (s.n1 - s.n0)) * 12, 0, 1)); const iv = 1 / (sp + 0.18); B[k] = v[j] * iv + ux * 0.3; B[k + 1] = v[j + 1] * iv * 0.55; B[k + 2] = v[j + 2] * iv + uz * 0.3; B[k + 3] = e[k + 3];
      }
      if (furcht > 2) s.schreck = min(1.4, s.schreck + dts * 5); da++;
    }
    F.g.instanceCount = this.n; for (const s of this.S) if (!s.da) for (let i = s.n0; i < s.n1; i++) A[i * 4 + 3] = 0; F.m.visible = da > 0; if (da) F.F.aO.needsUpdate = F.F.aV.needsUpdate = true;
  }

  /** Große Tiere ziehen Runden um einen Ort, der zu ihnen passt; gerät er außer Sicht, suchen sie sich einen neuen voraus */
  _grosse(dt, { P, blick }, nah) {
    const wo = { rochen: ['wrack', 'bogen'], schildkroete: ['riff', 'tang'], wal: ['wal'], riese: ['glut', 'grotte'] }; for (const n in this.gross) {
      const T = this.gross[n], a = T.a, O = T.F.aO.array, V = T.F.aV.array, F = T.F.aF.array, weit = n === 'wal' ? 82 : 52; let da = 0;
      T.D.forEach((q, i) => {
        if (q.da && (!nah || hypot(q.mx - P.x, q.mz - P.z) > weit + q.r)) q.geht = true; if (!q.da || (q.geht && q.k < 0.02)) { q.geht = q.da = false; if (!nah || (q.warte = (q.warte ?? 1 + 3 * random()) - dt) > 0) return; q.warte = 1.5; const N = this.orte?.nah(P.x, P.z, wo[n]), s = N && N.d < weit * 0.9 && i === 0 ? [N.o.x, N.o.z, this.sea - this.h(N.o.x, N.o.z)] : this._platz(P, blick, 12, weit * 0.7, a.T, 1.5); if (!s || s[2] < a.T[0]) return; q.da = true; q.mx = s[0]; q.mz = s[1]; q.y = this.sea - s[2] * (1 - a.hoch); q.w = Math.atan2(P.x - s[0], P.z - s[1]) + q.sinn * 1.9; }
        q.k += ((q.geht ? 0 : 1) - q.k) * (1 - Math.exp(-dt * 0.9)); const v = a.v * (0.85 + 0.15 * sin(this.t * 0.4 + i)); q.w += (q.sinn * v * dt) / q.r; const r = q.r * (1 + 0.18 * sin(q.w * 2.3 + i)), x = q.mx + sin(q.w) * r, z = q.mz + cos(q.w) * r, g = this.h(x + (x - (q.x ?? x)) * 40, z + (z - (q.z ?? z)) * 40), T0 = this.sea - max(g, this.h(x, z)), dick = q.l * (n === 'wal' ? 0.14 : 0.2), y = this.sea - klemm(T0 * (1 - a.hoch) + sin(this.t * 0.17 + i * 2) * min(3, T0 * 0.14), dick + 0.35, max(dick + 0.4, T0 - dick - 0.5));
        q.y += (y - q.y) * (1 - Math.exp(-dt * 0.55)); const vx = (x - (q.x ?? x)) / max(dt, 1e-3), vy = (q.y - (q.yy ?? q.y)) / max(dt, 1e-3), vz = (z - (q.z ?? z)) / max(dt, 1e-3), l = hypot(vx, vy, vz) || 1; if (l > 0.02) { const s = 1 - Math.exp(-dt * 2); q.dx = (q.dx ?? vx / l) + (vx / l - (q.dx ?? vx / l)) * s; q.dy = (q.dy ?? 0) + (vy / l - (q.dy ?? 0)) * s; q.dz = (q.dz ?? vz / l) + (vz / l - (q.dz ?? vz / l)) * s; } q.x = x; q.z = z; q.yy = q.y; q.ph += dt * a.f * (0.8 + 0.4 * abs(sin(this.t * 0.21 + i * 1.3))) * 2;
        O.set([x, q.y, z, q.l * q.k], i * 4); V.set([q.dx || 0, (q.dy || 0) * 0.8, q.dz || 1, q.ph], i * 4); F[i * 4 + 3] = (i * 3) % 7; da = max(da, i + 1);
      });
      T.D.forEach((q, i) => { if (!q.da) O[i * 4 + 3] = 0; }); T.g.instanceCount = da; T.m.visible = da > 0; if (da) for (const k in T.F) T.F[k].needsUpdate = true;
    }
  }

  /** Quallen: tags nur im Tiefen, nachts überall */
  _quallen(dt, { P, blick, dunkel }, nah) {
    const Q = this.qualle; if (!Q) return; const O = Q.F.aO.array, V = Q.F.aV.array, ab = 15 - 11.5 * dunkel; let n = 0; for (const q of Q.D) {
      if (q.k > 0 && hypot(q.x - P.x, q.z - P.z) > 36) q.k = 0; if (q.k <= 0) { if (!nah || this._z() > dt * 2.2) continue; const s = this._platz(P, blick, 6, 28, [max(3, ab), 400], 1.9); if (!s) continue; q.x = s[0]; q.z = s[1]; const o = max(2, ab * 0.7), u = s[2] - 1.2; if (u < o) continue; q.y = this.sea - klemm((this.sea - P.y) + (this._z() - 0.5) * 16, o, u); q.k = 0.01; }
      q.k = min(1, q.k + dt * 0.5); q.w += dt * 0.12; const sx = sin(q.w) * 0.12, sz = cos(q.w * 0.83) * 0.12, pu = max(0, sin(this.t * 1.5 + q.ph)); q.x += (sx + zug.x) * dt; q.z += (sz + zug.z) * dt; q.y += (0.16 * pu - 0.075) * dt; if (q.y > this.sea - 1) q.y = this.sea - 1; O.set([q.x, q.y, q.z, q.g * glatt(0, 1, q.k)], n * 4); V.set([sx, sz, q.ph, q.ton], n * 4); n++;
    }
    Q.g.instanceCount = n; Q.m.visible = n > 0; if (n) Q.F.aO.needsUpdate = Q.F.aV.needsUpdate = true;
  }
  dispose() { this._weg(this.fische); this._weg(this.qualle); for (const n in this.gross) this._weg(this.gross[n]); }
}
/** Ein Wesen, das GENESIS für das Meer erfunden hat, als Riese der Tiefe: auf Länge 1 gebracht */
export function erfunden(a) { const m = a.mesh, n = m.position.length / 3, l = max(a.radius * 2, a.height * 0.9, 0.01), p = new Float32Array(n * 3), c = new Uint8Array(n * 4), w = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { p[i * 3] = m.position[i * 3] / l; p[i * 3 + 1] = (m.position[i * 3 + 1] - a.height * 0.5) / l; p[i * 3 + 2] = m.position[i * 3 + 2] / l; for (let k = 0; k < 3; k++) c[i * 4 + k] = min(255, m.color[i * 3 + k] * 1.35 + 6); c[i * 4 + 3] = 28 + 90 * min(1, a.glow || 0); w[i * 4 + 1] = 255; } return { p, n: m.normal, c, w, i: m.index }; }
