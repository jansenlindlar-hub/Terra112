// Wer hier unten lebt.
//
//   Horcher      drei Stelzen, darauf eine leere Schneckenmuschel. Sie sehen nichts. Was sie wissen, haben sie gehört: Schritte, je nach Tempo, Boden und Gestalt; Dinge, die fallen; die Glocke.
//                Weiter weg hören sie ungenauer. Was einer selbst gehört hat, klopft er den anderen zu, und das ist dann noch ungenauer. Nach einer Weile vergessen sie
//   Glimmlinge   meiden jedes Licht. Sind meine Augen zu, sammeln sie sich dort, wo zuletzt etwas bewegt wurde
//
// Zwei Seiten: Die Horcher gehen zu jedem Geräusch, die Glimmlinge zu dem, was still geworden ist. Vesa zählt für die einen, Odda horcht mit den anderen. Keiner weiß alles.

import * as THREE from '../../../vendor/three.min.js';
import { bus } from '../../core/events.js';
import { patchMaterial } from '../../render/atmosphere.js';
import { extendStrings, t } from '../../ui/i18n.js';
import { veil } from '../../ui/feedback.js';
import { Gestalt } from '../gestalt.js';

extendStrings({ de: { iwTraegt: 'Jemand hat dich zur Leiter getragen.' }, en: { iwTraegt: 'Somebody has carried you to the ladder.' } });
const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), HOCH = 2.12, BEIN = 1.62, warte = (ms) => new Promise((r) => setTimeout(r, ms)), V = Array.from({ length: 5 }, () => new THREE.Vector3()), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), OBEN = new THREE.Vector3(0, 1, 0), S1 = new THREE.Vector3();
class Horcher {
  constructor(wo, i, H) { this.i = i; this.H = H; this.x = this.hx = wo.x; this.z = this.hz = wo.z; this.w = i * 2.1; this.phase = 'wandert'; this.weiss = null; this.t = 3 + i * 2; this.v = 0; this.neig = 0; this.F = [0, 1, 2].map((k) => { const a = this.w + (k * 2 * Math.PI) / 3; return { x: this.x + Math.sin(a) * 0.95, z: this.z + Math.cos(a) * 0.95, y: null, u: 1, vx: 0, vz: 0, nx: 0, nz: 0 }; }); this.satt = 0; }
  /** Erfahren: selbst gehört oder zugeklopft bekommen */
  hoere(x, z, von) { if (this.satt > 0) return; const neu = !this.weiss || this.weiss.t > 2.5; this.weiss = { x, z, t: 0, von }; if (this.phase !== 'kommt') { this.phase = 'horcht'; this.t = von === 'klopfen' ? 1.4 : 0.8; } if (neu && von === 'gehoert') this.H.klopfe(this); }
}
export class Dunkelwesen {
  constructor(dw) { this.dw = dw; this.L = []; this.an = false; this.P = []; bus.on('ding:schlag', (e) => { if (this.an) this.geraeusch(e.x, e.z, 5 + 15 * Math.min(1, e.laut), 'ding'); }); }
  get I() { return this.dw.I; }
  betritt() {
    this.raeume(); const dw = this.dw, S = dw.app.engine.scene, G = dw.s.ort.G; this.an = true; this.L = [[-19.5, 6.5], [-13.2, 17.5], [-24, 25]].slice(0, dw.stufe === 0 ? 2 : 3).map(([x, z], i) => new Horcher(dw.am(G, x, z), i, this)); for (const h of this.L) h.g = new Gestalt(dw.spiel, S, { r: 'horcher_' }); const g = new THREE.CylinderGeometry(0.75, 1, 1, 7, 1); g.translate(0, 0.5, 0); this.stoff = patchMaterial(new THREE.MeshStandardMaterial({ color: 0x4a4438, roughness: 0.85 }), { key: 'inf-stelze' }); this.netz = new THREE.InstancedMesh(g, this.stoff, 18); this.netz.count = this.L.length * 6; this.netz.frustumCulled = false; this.netz.castShadow = true; this.netz.receiveShadow = true; S.add(this.netz); this.P = Array.from({ length: 22 }, (_, i) => ({ x: 0, y: 0, z: 0, a: i * 2.4, k: 0, f: 0.6 + 0.8 * ((i * 7) % 5) / 5 })); this.ziel = null;
  }
  raeume() { for (const h of this.L) h.g?.weg(); this.L = []; if (this.netz) { this.netz.removeFromParent(); this.netz.geometry.dispose(); this.stoff.dispose(); this.netz.dispose(); this.netz = null; } this.an = false; }
  /** Ein Geräusch: r ist die Weite, in der es ein ruhiger Horcher noch hört */
  geraeusch(x, z, r, was) { const e = [0.75, 1, 1.25][this.dw.stufe]; for (const h of this.L) { const d = Math.hypot(h.x - x, h.z - z); if (d > r * e) continue; const f = 0.06 * d; h.hoere(x + (Math.random() - 0.5) * 2 * f, z + (Math.random() - 0.5) * 2 * f, 'gehoert'); } void was; }
  /** Zweimal klopfen: Die anderen in Hörweite erfahren ungefähr, wo */
  klopfe(von) { const w = von.weiss, y = this.dw.boden(von.x, von.z); if (this.L.length < 2) return; setTimeout(() => { if (!this.an) return; this.dw.klang.stelze(von.x, y, von.z, 1.4); setTimeout(() => this.an && this.dw.klang.stelze(von.x, y, von.z, 1.4), 260); for (const h of this.L) if (h !== von && Math.hypot(h.x - von.x, h.z - von.z) < 26 && (!h.weiss || h.weiss.von === 'klopfen')) h.hoere(w.x + (Math.random() - 0.5) * 9, w.z + (Math.random() - 0.5) * 9, 'klopfen'); }, 700); }
  /** Lauscht gerade einer in der Nähe? */
  lauscht(x, z) { return this.L.find((h) => h.phase === 'horcht' && Math.hypot(h.x - x, h.z - z) < 13) || null; }
  /** Wie laut bin ich? */
  _ich() { const P = this.dw.app.player, H = P.hoehe / 1.72, v = P.speed || 0; if (P.mode && P.mode !== 'walk') return 0; if (v < 0.25) return 0; const imHaus = this.dw.imHaus || this.dw.saal.drin || this.dw.saal.kueche; let r = v < 1.1 ? 1.6 : v < 2.6 ? 4.4 : v < 4.5 ? 8 : 12.5; if (this.dw.app.world.own && !this.I.mensch) r *= 0.6; if (P.duck > 0.2) r *= 0.6; return r * (imHaus ? 0.55 : 1) * Math.sqrt(H); }

  frame(dt) {
    if (!this.an) return; const dw = this.dw, P = dw.app.player.pos; if ((this._gT = (this._gT || 0) + dt) > 0.45) { this._gT = 0; const r = this._ich(); if (r > 0) this.geraeusch(P.x, P.z, r, 'schritt'); } for (const h of this.L) this._lauf(h, dt, P); this._male(); this._glimm(dt, P);
  }
  _frei(x, z) { const G = this.dw.s.ort.G, [u, v] = this.dw.innen(G, x, z); if (u < -34 || u > 14 || v < -4 || v > 40) return false; const y = this.dw.boden(x, z); return (this.dw.app.world.collision.abstand?.(x, y + 1.1, z, 1.2) ?? 9) > 0.75; }
  _lauf(h, dt, P) {
    const st = this.dw.stufe; h.satt = Math.max(0, h.satt - dt); if (h.weiss) { h.weiss.t += dt; if (h.weiss.t > [9, 14, 20][st]) h.weiss = null; } let ziel = null, tempo = 0; const dP = Math.hypot(P.x - h.x, P.z - h.z);
    if (h.phase === 'wandert') { h.t -= dt; if (!h.z0 || h.t < 0) { h.t = 7 + 6 * Math.random(); const a = Math.random() * 6.28, r = 3 + 6 * Math.random(); h.z0 = { x: h.hx + Math.sin(a) * r, z: h.hz + Math.cos(a) * r }; if (!this._frei(h.z0.x, h.z0.z)) h.z0 = { x: h.hx, z: h.hz }; } ziel = h.z0; tempo = 0.55; if (h.t < 2.2) { ziel = null; h.w += Math.sin(this.dw.t * 0.9 + h.i) * dt * 0.7; } }
    else if (h.phase === 'horcht') { h.t -= dt; if (h.weiss) h.w = this._dreh(h.w, Math.atan2(h.weiss.x - h.x, h.weiss.z - h.z), dt * 2.4); h.neig += (0.35 - h.neig) * Math.min(1, dt * 3); if (h.t < 0) h.phase = h.weiss ? 'kommt' : 'wandert'; }
    else if (h.phase === 'kommt') { h.neig += (0.12 - h.neig) * Math.min(1, dt * 3); if (!h.weiss) { h.phase = 'wandert'; h.t = 0; } else { ziel = h.weiss; tempo = [1.0, 1.5, 2.1][st]; if (Math.hypot(ziel.x - h.x, ziel.z - h.z) < 0.9) { h.phase = 'sucht'; h.t = 5; } if (dP < 1.55 && h.weiss.t < 5 && Math.abs(P.y - this.dw.boden(h.x, h.z)) < 1.4) this._da(h, P); } }
    else if (h.phase === 'sucht') { h.t -= dt; h.w += dt * 0.9 * Math.sin(this.dw.t * 1.3); h.neig += (0.5 - h.neig) * Math.min(1, dt * 2); if (h.t < 0) { h.phase = 'wandert'; h.weiss = null; h.t = 0; h.z0 = null; } }
    else if (h.phase === 'beugt') { h.t -= dt; h.neig += (1.05 - h.neig) * Math.min(1, dt * 1.6); h.w = this._dreh(h.w, Math.atan2(P.x - h.x, P.z - h.z), dt * 2); if (h.t < 0) { h.phase = 'wandert'; h.weiss = null; h.satt = 12; h.z0 = null; h.t = 0; } }
    if (h.phase === 'wandert') h.neig += (0.05 - h.neig) * Math.min(1, dt * 2); let v = 0; if (ziel) { let dx = ziel.x - h.x, dz = ziel.z - h.z; const l = Math.hypot(dx, dz); if (l > 0.25) { dx /= l; dz /= l; let gut = false; for (const a of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) { const c = Math.cos(a), s = Math.sin(a), ux = dx * c + dz * s, uz = -dx * s + dz * c; if (this._frei(h.x + ux * 0.7, h.z + uz * 0.7)) { h.x += ux * tempo * dt; h.z += uz * tempo * dt; h.w = this._dreh(h.w, Math.atan2(ux, uz), dt * 2.6); v = tempo; gut = true; break; } } if (!gut) { h.phase = 'wandert'; h.weiss = null; h.z0 = null; h.t = 0; } } }
    h.v += (v - h.v) * Math.min(1, dt * 5);
    // Beine: Immer nur eines hebt sich, und nur, wenn es zu weit zurückbleibt
    const frei = h.F.every((f) => f.u >= 1); let b = null, bd = 0.62; h.F.forEach((f, k) => { const a = h.w + (k * 2 * Math.PI) / 3 + 0.5, sx = h.x + Math.sin(a) * 0.98 + Math.sin(h.w) * h.v * 0.32, sz = h.z + Math.cos(a) * 0.98 + Math.cos(h.w) * h.v * 0.32; f.sx = sx; f.sz = sz; if (f.y === null) f.y = this.dw.boden(f.x, f.z); if (f.u < 1) { f.u = Math.min(1, f.u + dt / 0.3); const q = f.u * f.u * (3 - 2 * f.u); f.x = f.vx + (f.nx - f.vx) * q; f.z = f.vz + (f.nz - f.vz) * q; f.y = f.vy + (f.ny - f.vy) * q + 0.34 * Math.sin(Math.PI * f.u); if (f.u >= 1) this.dw.klang.stelze(f.x, f.y, f.z, 0.85); } else { const d = Math.hypot(sx - f.x, sz - f.z); if (d > bd) { bd = d; b = f; } } }); if (frei && b) { b.u = 0; b.vx = b.x; b.vz = b.z; b.vy = b.y; b.nx = b.sx; b.nz = b.sz; b.ny = this.dw.boden(b.sx, b.sz); }
  }
  _dreh(a, b, k) { return a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * Math.min(1, k); }
  /** Er steht vor mir. Was dann geschieht, hängt an der gewählten Stärke; verloren geht nie etwas */
  _da(h, P) {
    const dw = this.dw, st = dw.stufe; h.phase = 'beugt'; h.t = 3.4; bus.emit('dunkel:horcher', { stufe: st }); dw.schreib('horcher', 'Etwas auf drei Stelzen beugte sich zu mir herab und hörte mich an. Als ich still blieb, ging es.', 'Es hatte meine Schritte gehört.'); if (st >= 1) { this.I.augen.matt = 0.12; clearTimeout(this._mT); this._mT = setTimeout(() => { this.I.augen.matt = 1; }, 4200); if (this.I.dinge.hand) this.I.dinge.loslassen(); }
    if (st === 2 && !this._traegt) { this._traegt = true; setTimeout(async () => { if (!this.an) { this._traegt = false; return; } const F = dw.app.player; if (Math.hypot(F.pos.x - h.x, F.pos.z - h.z) > 2.6) { this._traegt = false; return; } await veil.show({ kicker: '', name: '', meta: '' }); const k = dw.klappe; F.spawn(k.x, k.z, dw.yF, dw.app.rig.bearing, 'walk'); F.pos.y = dw.yF; dw.app.rig.snap(F); h.phase = 'wandert'; h.weiss = null; h.satt = 25; await warte(900); veil.hide(); dw.spiel.sage?.(t('iwTraegt'), 6000); this._traegt = false; }, 2300); } void P;
  }
  _male() {
    let n = 0; const N = this.netz; for (const h of this.L) { const y = (h.F[0].y + h.F[1].y + h.F[2].y) / 3 - 0.11 + HOCH - 0.55 * Math.max(0, h.neig - 0.35) + 0.03 * Math.sin(this.dw.t * 1.1 + h.i); h.y = y; Q.setFromEuler(new THREE.Euler(h.neig * 0.9, h.w, 0.04 * Math.sin(this.dw.t * 0.8 + h.i), 'YXZ')); h.g.setze(h.x, y, h.z, [Q.x, Q.y, Q.z, Q.w], 0.92); h.F.forEach((f, k) => { const a = h.w + (k * 2 * Math.PI) / 3 + 0.5, A = V[0].set(h.x + Math.sin(a) * 0.15, y - 0.16, h.z + Math.cos(a) * 0.15), B = V[1].set(f.x, f.y, f.z), d = V[2].copy(B).sub(A), l = Math.min(d.length(), 2 * BEIN - 0.01), hoch = Math.sqrt(Math.max(0, BEIN * BEIN - (l * l) / 4)), K = V[3].copy(A).add(B).multiplyScalar(0.5), aus = V[4].set(Math.sin(a), 0.55, Math.cos(a)); d.normalize(); aus.addScaledVector(d, -aus.dot(d)).normalize(); K.addScaledVector(aus, hoch); this._stab(n++, A, K, 0.034); this._stab(n++, K, B, 0.024); }); } N.count = n; N.instanceMatrix.needsUpdate = true;
  }
  _stab(i, a, b, r) { const d = b.clone().sub(a), l = d.length(); Q.setFromUnitVectors(OBEN, d.divideScalar(l || 1)); M.compose(a, Q, S1.set(r, l, r)); this.netz.setMatrixAt(i, M); }

  // ── Glimmlinge ──
  _glimm(dt, P) { const A = this.I.augen, an = !A.leuchtet || (this.dw.auge[0] < 0.1 && this.dw.auge[1] < 0.1), v = this.I.dinge.verlauf?.at(-1), w = v && Date.now() - v.t < 600000 ? v : null; const Z = w && Math.hypot(w.x - P.x, w.z - P.z) < 30 ? w : { x: P.x + 3 * Math.sin(this.dw.t * 0.05), y: P.y + 0.6, z: P.z + 3 * Math.cos(this.dw.t * 0.05) }; this.P.forEach((p) => { p.k += ((an ? 1 : 0) - p.k) * Math.min(1, dt * (an ? 0.5 : 5)); p.a += dt * p.f; const r = 0.35 + 0.5 * p.f, zx = Z.x + Math.sin(p.a) * r, zz = Z.z + Math.cos(p.a * 1.3) * r, zy = (Z.y || P.y) + 0.35 + 0.3 * Math.sin(p.a * 0.7); if (p.k < 0.02) { p.x = zx + 5 * Math.sin(p.a * 5); p.z = zz + 5 * Math.cos(p.a * 3); p.y = zy + 1; } const q = Math.min(1, dt * 0.7); p.x += (zx - p.x) * q; p.y += (zy - p.y) * q; p.z += (zz - p.z) * q; }); this.glimmt = an; }
  nah() { const L = this.dw.spiel?.L; if (!this.an || !L?.punkt) return; for (const p of this.P) if (p.k > 0.05) L.punkt(p.x, p.y, p.z, 0.055, [0.35, 0.9, 0.75], 0.75 * p.k * (0.6 + 0.4 * Math.sin(p.a * 3))); }
}
