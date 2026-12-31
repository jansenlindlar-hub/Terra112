// An Bord: auf einem Wesen stehen und gehen, das selbst geht.
//
// Trägt ein Wesen eine Stadt, hat es Böden, Treppen und Wände wie ein Bauwerk (K.fest), nur dass sie sich mitbewegen. Wer darauf
// steht, wird jedes Bild genau so mitgenommen, wie sich das Tier seit dem letzten bewegt und gedreht hat, samt Blickrichtung.
// Beim Wenden bleibt man darum sicher auf dem Steg, und niemand rutscht.
//
// Dazu, was große Tiere an ihrem Weg hinterlassen: Abdrücke im weichen Boden, ein Zittern bei jedem Schritt, Wasser, das nach dem
// Regen vom Rand läuft.

import * as THREE from '../../../../vendor/three.min.js';
import { atmo } from '../../../render/atmosphere.js';
import { deck, massiv, schieb } from '../bauhuette/werkzeug.js';
import { t } from '../../../ui/i18n.js';
import { abstandN, deckeN, strahlN } from '../../../infinity/formen.js';
import { anschluss } from '../../../infinity/anschluss.js';

const PI = Math.PI, NIE = -Infinity, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), glatt = (x) => { const q = klemm(x, 0, 1); return q * q * (3 - 2 * q); };

export class Anbord {
  /** @param {object} W alle Wesen (wesen.js) */
  constructor(W) { this.W = W; this.tritt = null; this.weg = null; this.spur = null; this.L = []; }
  get S() { return this.W.S; }
  /** Schaltet sich vor die Böden der Welt */
  betritt(place) {
    this.raeume(); const C = place.collision; if (C.anbord) return; C.anbord = true; const a = { d: C.deckAt, r: C.roofAt, i: C.insideBuilding, p: C.pushOut, v: C.resolve };
    C.deckAt = (x, z, m) => Math.max(a.d(x, z, m), this.deck(x, z, m)); C.roofAt = (x, z, m) => Math.max(a.r(x, z, m), this.deck(x, z, m)); C.insideBuilding = (x, z, y) => a.i(x, z, y) || this._bei(x, z, (w, F, lx, lz) => massiv(F, lx, lz, y - w.y));
    C.pushOut = (p, r, f = p.y ?? -1e9, h = f + 1.7) => { const u = a.p(p, r, f, h), v = this.schieb(p, r, f, h); return u || v; }; C.resolve = (p, r, f, h) => { const u = a.v(p, r, f, h), v = this.schieb(p, r, f, h ?? f + 1.7); return u || v; }; anschluss(C, this);
  }
  /** Tiere mit Boden darauf, in der Nähe von (x, z). tu(w, fest, lx, lz) */
  _bei(x, z, tu) { let da = false; for (const w of this.L) { if (w === this.ohne) continue; const F = w.obj?.M.fest || w.leib?.nah?.fest; if (!F) continue; const dx = x - w.x, dz = z - w.z, r = (w.leib.nah?.radius || w.h) + 3; if (dx * dx + dz * dz > r * r) continue; const c = Math.cos(w.yaw), s = Math.sin(w.yaw); if (tu(w, F, dx * c - dz * s, dx * s + dz * c)) da = true; } return da; }
  deck(x, z, max) { if (!this.L.length || this.W.ritt || this.weg) return NIE; let y = NIE; this._bei(x, z, (w, F, lx, lz) => { const h = deck(F, lx, lz, max - w.y); if (h > NIE && w.y + h > y) { y = w.y + h; const P = this.S.app.player.pos; if (Math.abs(P.x - x) < 0.5 && Math.abs(P.z - z) < 0.5 && y > P.y - 1.4) this.tritt = { w, y, t: this.W.t }; } }); return y; }
  schieb(p, r, fuss, kopf) { if (!this.L.length || this.W.ritt || this.weg) return false; return this._bei(p.x, p.z, (w, F, lx, lz) => { const q = { x: lx, z: lz }; if (!schieb(F, q, r, fuss - w.y, kopf - w.y)) return false; const c = Math.cos(w.yaw), s = Math.sin(w.yaw); p.x = w.x + q.x * c + q.z * s; p.z = w.z - q.x * s + q.z * c; return true; }); }
  decke(x, z, min, r) { let y = Infinity; if (this.W.ritt || this.weg) return y; this._bei(x, z, (w, F, lx, lz) => { if (F.neu) y = Math.min(y, w.y + deckeN(F.neu, lx, lz, min - w.y, r)); }); return y; }
  abstand(x, y, z, weit) { this._bei(x, z, (w, F, lx, lz) => { if (F.neu && weit > 0) weit = abstandN(F.neu, lx, y - w.y, lz, weit); }); return weit; }
  strahl(a, e) { let t = 1; this._bei((a.x + e.x) / 2, (a.z + e.z) / 2, (w, F) => { if (!F.neu) return; const c = Math.cos(w.yaw), s = Math.sin(w.yaw), d = (p) => { const dx = p.x - w.x, dz = p.z - w.z; return [dx * c - dz * s, p.y - w.y, dx * s + dz * c]; }; t = Math.min(t, strahlN(F.neu, ...d(a), ...d(e))); }); return t; }
  /** Steht der Spieler gerade auf diesem Tier? */
  auf(w = null) { const T = this.tritt; if (!T || this.W.t - T.t > 0.35 || (w && T.w !== w)) return false; const y = this.S.app.player.pos.y; return y < T.y + 1.2 && y > T.y - 1; }

  /** Merkt sich die Lage, bevor sich das Tier bewegt … */
  vor(w) { w._vor = [w.x, w.y, w.z, w.yaw]; }
  /** … und nimmt den Spieler danach mit */
  nach(w) {
    const V = w._vor; if (!V || !this.auf(w)) return; const app = this.S.app, p = app.player, dx = p.pos.x - V[0], dz = p.pos.z - V[2], c = Math.cos(V[3]), s = Math.sin(V[3]), lx = dx * c - dz * s, lz = dx * s + dz * c, C = Math.cos(w.yaw), Z = Math.sin(w.yaw), d = Math.atan2(Math.sin(w.yaw - V[3]), Math.cos(w.yaw - V[3])); p.pos.x = w.x + lx * C + lz * Z; p.pos.z = w.z - lx * Z + lz * C; p.pos.y += w.y - V[1]; if (p.gut) { const gx = p.gut.x - V[0], gz = p.gut.z - V[2], ux = gx * c - gz * s, uz = gx * s + gz * c; p.gut.x = w.x + ux * C + uz * Z; p.gut.z = w.z - ux * Z + uz * C; p.gut.y += w.y - V[1]; } if (d) { app.rig.bearing -= d; if (Number.isFinite(p.heading)) p.heading -= d; }
  }

  // ───────────────────────────────────────────────────────── Hinauf und hinunter ──
  /** Stelle des Anlegers in der Welt; aus: wie weit draußen vor dem Rand */
  _anleger(w, aus = 0, hoch = 0) { const A = (w.obj?.M.punkte || []).find((q) => q[0] === 'anleger'); if (!A) return null; const c = Math.cos(w.yaw), s = Math.sin(w.yaw), l = Math.hypot(A[1], A[3]) || 1, x = A[1] + (A[1] / l) * aus, z = A[3] + (A[3] / l) * aus; return { x: w.x + x * c + z * s, y: w.y + A[2] + hoch, z: w.z - x * s + z * c }; }
  greif(w, d, P, nah) {
    if (this.weg || !w.obj?.M.fest) return false; const U = this._anleger(w, 2.4), O = this._anleger(w, 0.8); if (!U) return false; const oben = this.auf(w), boden = this.W.place.h(U.x, U.z);
    if (oben) { if (Math.hypot(P.x - O.x, P.z - O.z) < 4.5) nah.push({ x: O.x, y: O.y + 1, z: O.z, r: 4.5, was: 'schVonBord', tu: () => this.klettere(w, false) }); return true; }
    if (Math.hypot(P.x - U.x, P.z - U.z) < 7 + w.h * 0.12 && Math.abs(P.y - boden) < 4) nah.push({ x: U.x, y: boden + 1, z: U.z, r: 7.5 + w.h * 0.12, was: 'schAnBord', tu: () => this.klettere(w, true) }); return true;
  }
  /** Die Strickleiter hinauf oder hinab, während das Tier weitergeht */
  klettere(w, hinauf) { const app = this.S.app, p = app.player; this.weg = { w, hinauf, t: 0, alt: app.guide, von: { ...p.pos } }; this.S.spiel._redeZu(); app.guide = { active: true, tick() {}, arrived() {}, shifted() {}, climbRate: 0, ascentSeconds: 0, loadAt: null, drive: (dt, inp) => { app.rig.look(inp.lookX, inp.lookY); if (inp.zoom !== 1) app.rig.dolly(inp.zoom); return true; }, shoot: (dt) => app.rig.update(dt, p) }; p.vel.x = p.vel.y = p.vel.z = 0; p.speed = 0; this.S.sound?.zeichen?.(hinauf ? 'neu' : 'gut'); }
  _klettern(dt) {
    const T = this.weg, w = T.w, app = this.S.app, p = app.player, U = this._anleger(w, 2.45), O = this._anleger(w, 0.9); if (!U || !this.W.place) { this._los(null); return; } T.t += dt; const yb = this.W.place.h(U.x, U.z), hoehe = Math.max(1, O.y - yb), dauer = 1.2 + hoehe * 0.3, k = klemm(T.t / 0.7, 0, 1), q = klemm((T.t - 0.7) / dauer, 0, 1), e = klemm((T.t - 0.7 - dauer) / 0.6, 0, 1), A = T.hinauf ? { x: U.x, y: yb, z: U.z } : { x: U.x, y: O.y, z: U.z }, B = T.hinauf ? { x: U.x, y: O.y, z: U.z } : { x: U.x, y: yb, z: U.z }, Z = T.hinauf ? O : { x: this._anleger(w, 4.4).x, y: yb, z: this._anleger(w, 4.4).z }, m = (a, b, u) => a + (b - a) * glatt(u), s = [0, 1, 2].map((i) => ['x', 'y', 'z'][i]);
    for (const a of s) p.pos[a] = e > 0 ? m(B[a], Z[a], e) : q > 0 ? m(A[a], B[a], a === 'y' ? q + 0.02 * Math.sin(q * hoehe * 9) : q) : m(T.von[a], A[a], k); p.vel.x = p.vel.y = p.vel.z = 0; if (e >= 1) this._los(T.hinauf ? { w, y: O.y } : null);
  }
  _los(auf) { const T = this.weg, app = this.S.app; this.weg = null; if (app.guide && app.guide !== T.alt) app.guide = T.alt; app.player._setMode('walk'); if (auf) { app.player.pos.y = auf.y + 0.05; this.tritt = { ...auf, t: this.W.t }; if (!this.gesagt) { this.gesagt = 1; this.S.spiel.sage(t('schAnBordDa'), 5600); } } }

  // ─────────────────────────────────────────────────────────────── Spuren ──
  /** Füße eines großen Tiers: Wo sie aufsetzen, bleibt ein Abdruck, und der Boden zittert */
  _schritte(w, d) {
    if (w.v < 0.05 || w.h < 1.6 || w.l.art !== 'geht' || d > 190) return; const F = (w.obj?.M.punkte || []).filter((q) => q[0] === 'fuss'); if (!F.length) return; w._fz ||= F.map(() => 0); F.forEach((q, i) => { const s = Math.sin(w.phase + (((q[1] > 0) === (q[3] > -0.02)) ? 0 : PI)), unten = s > -0.15 && s < 0.35 && Math.cos(w.phase + (((q[1] > 0) === (q[3] > -0.02)) ? 0 : PI)) > 0; if (!unten) { w._fz[i] = 0; return; } if (w._fz[i]) return; w._fz[i] = 1; const c = Math.cos(w.yaw), z = Math.sin(w.yaw), x = w.x + q[1] * c + q[3] * z, y = w.z - q[1] * z + q[3] * c; this._abdruck(x, y, q[4], w.yaw); if (d < 60 + w.h * 2) this.S.app.rig.shake?.(klemm((w.h * w.h * 0.0016) / (1 + d * 0.06), 0, 0.16)); if (d < 40 + w.h * 2) this.S.sound?.tier?.({ was: 'schritt', x, y: w.y, z: y, schwer: w.h }); });
  }
  _abdruck(x, z, r, dreh) {
    const p = this.W.place, h = (a, b) => p.h(a, b), y = h(x, z), sea = p.snap.land.sea || 0; if (y < sea - 0.3) return; if (!this.spur) { const N = 72, g = new THREE.CircleGeometry(1, 20); g.rotateX(-PI / 2); const m = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, color: 0x000000 }); m.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vK; attribute float aAlt; varying float vAlt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvK = position.xz; vAlt = aAlt;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vK; varying float vAlt;').replace('#include <color_fragment>', 'float r = length(vK * vec2(1.0, 0.92)), z = 0.0; for (int i = 0; i < 4; i++) { float a = (float(i) - 1.5) * 0.5; z = max(z, smoothstep(0.2, 0.1, length(vK - vec2(sin(a), cos(a)) * 0.82))); } diffuseColor.a = (0.42 * smoothstep(0.86, 0.6, r) + 0.2 * smoothstep(0.55, 0.8, r) * smoothstep(0.9, 0.8, r) + 0.3 * z) * vAlt;'); }; const M = new THREE.InstancedMesh(g, m, N); M.frustumCulled = false; M.renderOrder = 1; const A = new THREE.InstancedBufferAttribute(new Float32Array(N), 1); g.setAttribute('aAlt', A); M.count = 0; this.S.app.engine.scene.add(M); this.spur = { M, A, n: 0, N, Z: new Float32Array(N).fill(-1e9) }; }
    const S = this.spur, i = S.n++ % S.N, e = r * 0.8, nx = (h(x - e, z) - h(x + e, z)) / (2 * e), nz = (h(x, z - e) - h(x, z + e)) / (2 * e), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 1, nz).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), dreh)); S.M.setMatrixAt(i, new THREE.Matrix4().compose(new THREE.Vector3(x, y + 0.035, z), q, new THREE.Vector3(r, 1, r))); S.M.instanceMatrix.needsUpdate = true; S.M.count = Math.min(S.N, S.n); S.Z[i] = this.W.t;
  }
  frame(dt, L, da) {
    this.L = da.filter(([d, w]) => d < 260 && (w.d.siedl || w.obj?.M.fest)).map((q) => q[1]); if (this.weg) this._klettern(dt); for (const [d, w] of da) { this._schritte(w, d); if (w.d.siedl && d < 110 && (atmo.uWet?.value || 0) > 0.2) this._ablauf(w, L); }
    const S = this.spur; if (S && (S.z = (S.z || 0) - dt) < 0) { S.z = 0.5; let da2 = false; for (let i = 0; i < Math.min(S.N, S.n); i++) { const a = klemm(1.15 - (this.W.t - S.Z[i]) / 100, 0, 1); if (S.A.array[i] !== a) { S.A.array[i] = a; da2 = true; } } if (da2) S.A.needsUpdate = true; }
  }
  /** Nach dem Regen läuft es noch eine Weile vom Rand */
  _ablauf(w, L) { const n = Math.min(1, (atmo.uWet.value - 0.2) * 2), P = (w.obj?.M.punkte || []).filter((q) => q[0] === 'tropf'), c = Math.cos(w.yaw), s = Math.sin(w.yaw); for (let i = 0; i < P.length; i++) { if ((i * 0.618) % 1 > n) continue; const q = P[i], x = w.x + q[1] * c + q[3] * s, z = w.z - q[1] * s + q[3] * c, h = Math.max(0.5, w.y + q[2] - this.W.place.h(x, z)); for (let k = 0; k < 3; k++) { const u = (this.W.t * 0.85 + i * 0.37 + k * 0.33) % 1, y = w.y + q[2] - u * u * h; L.strahl(x, y, z, x, y - 0.3 - 1.1 * u, z, 0.035, [0.72, 0.82, 0.9], 0.4 * n, true); } } }
  raeume() { if (this.spur) { this.spur.M.removeFromParent(); this.spur.M.geometry.dispose(); this.spur.M.material.dispose(); this.spur = null; } this.L = []; this.tritt = null; if (this.weg) { const T = this.weg; this.weg = null; if (this.S.app.guide && this.S.app.guide !== T.alt) this.S.app.guide = T.alt; } }
}
