// Ringflug: durch eine Kette von Lichtringen über einem Ort, gegen die Uhr und gegen den eigenen besten Flug, der als Schatten aus Licht mitfliegt.
// Beim ersten Mal fliegt GENESIS vor. Die Bahnen entwirft ringbahn.js, geflogen wird in flugspiel.js.
//
// Drei Zeichenbefehle: die Ringe samt Schatten (teile.js), das Leuchten in den Ringen, und die Leuchten des Spiels für Faden und Funken.

import * as THREE from '../../../../vendor/three.min.js';
import { t } from '../../../ui/i18n.js';
import { TAU, glatt, klemm } from './bahn.js';
import { BILDER, spielfarben } from './bilder.js';
import { durchflug } from './flug.js';
import { Flugspiel, klareLuft } from './flugspiel.js';
import { Form } from './form.js';
import { Geist, STRAFE, Schreiber } from './ringbahn.js';
import { zeit } from './rahmen.js';
import { Teile } from './teile.js';
import { fuell } from './texte.js';

const FUNKEN = 110; void BILDER;

/** Ein Ring vom Halbmesser 1: geflochten aus zwei Bändern, mit Knospen aus Licht */
function ring(F, f) { for (const s of [0, 1]) F.flaeche(56, 6, (u, v) => { const a = u * TAU, b = v * TAU, w = a * 7 + s * Math.PI, R = 1.02 + 0.026 * Math.cos(w), z = 0.03 * Math.sin(w), q = 0.024; return [Math.cos(a) * (R + Math.cos(b) * q), Math.sin(a) * (R + Math.cos(b) * q), z + Math.sin(b) * q]; }, (u) => (s ? [...f.ort.slice(0, 3), 1] : [...f.creme.slice(0, 3), 0.35 + 0.3 * Math.sin(u * TAU * 7)]), { ring: true }); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; F.kugel(Math.cos(a) * 1.07, Math.sin(a) * 1.07, 0, 0.045, 0.045, 0.045, 4, 7, () => [...f.gold.slice(0, 3), 1.2]); } }
/** Der Schatten des besten Flugs: eine Krake aus Licht, vorn ist +z */
function schatten(F, c) { const l = [...c.slice(0, 3), 2.4]; F.flaeche(9, 14, (u, v) => { const a = v * TAU, r = 0.34 * Math.sin(Math.PI * klemm(u * 0.86 + 0.06, 0, 1)) ** 0.7; return [Math.cos(a) * r, Math.sin(a) * r * 0.9, 0.25 + 1.05 * u]; }, () => l, { ring: true }); for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU + 0.2, Q = []; for (let k = 0; k <= 7; k++) { const e = k / 7; Q.push([Math.cos(a) * (0.17 + 0.1 * Math.sin(e * 3)), Math.sin(a) * (0.15 + 0.1 * Math.sin(e * 3)), 0.3 - 1.7 * e]); } F.rohr(Q, (e) => 0.055 * (1 - 0.85 * e), 5, () => l, { w: (e) => -0.16 * e * e }); } }

export class Ringflug extends Flugspiel {
  /** @param {object} o wie Flugspiel, dazu bahn: { ringe, lang, start, bei }, geist: aufgeschriebener Flug oder null, geistVon: 'du' | 'genesis', farbton */
  constructor(o) { super(o, { v0: 17, wende: 1.6, steig: 0.84 }); this.f = spielfarben(o.farbton); this.R = o.bahn.ringe; const s = o.bahn.start; this.geistF = o.geist ? new Geist(o.geist, s.x, s.y, s.z) : null; this.geistZ = this.geistF?.zeiten(this.R) || []; this.fk = Array.from({ length: FUNKEN }, () => ({ l: 0 })); this.fn = 0; }

  baue() { this.uebernimm(); this._bild(); this._neu(); this.rahmen.anzeige({ titel: this.name, halt: () => this.pause() }); this.klang.musik(116 + (this.bahn.seed % 12)); this.klang.schicht(0, 0, 1); }
  _neu() { const s = this.bahn.start, C = this.cam; this.F.setze(s.x, s.y, s.z, s.psi); this.i = 0; this.zeitF = 0; this.strafe = 0; this.mitte = 0; this.fehlt = 0; this.folge = 0; this.auf = new Schreiber(s.x, s.y, s.z); this.zust = this.R.map(() => 0); this.phase = 'auf'; this.pt = 0; this.zahl = -1; this.karte = false; this.E = null; C.yaw = s.psi + 0.9; C.nick = -0.1; C.d = 9; this.krake?.gefuehl?.('ruhig', 0); this.dicht = 0; this.tipptT = -9; }

  _bild() {
    const f = this.f, F = new Form(), n = this.R.length; for (let i = 0; i < n; i++) { F.teil = i; ring(F, f); } F.teil = n; schatten(F, this.geistVon === 'du' ? [0.55, 0.85, 1] : f.ort); this.teile = new Teile({ scene: this.app.engine.scene, form: F, n: n + 1 }); this.teile.weg(n); this.Q = this.R.map((r) => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(r.nx, r.ny, r.nz)));
    const g = new THREE.InstancedBufferGeometry(), k = new THREE.CircleGeometry(1, 40); g.setAttribute('position', k.attributes.position); g.setIndex(k.index); const O = new Float32Array(n * 4), D = new Float32Array(n * 4); this.R.forEach((r, i) => { O.set([r.x, r.y, r.z, r.r], i * 4); this.Q[i].toArray(D, i * 4); }); g.setAttribute('aO', new THREE.InstancedBufferAttribute(O, 4)); g.setAttribute('aD', new THREE.InstancedBufferAttribute(D, 4)); this.aZ = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); g.setAttribute('aZ', this.aZ); g.instanceCount = n; this.U = { uT: { value: 0 }, uC: { value: new THREE.Vector3(...f.ort.slice(0, 3)) }, uG: { value: new THREE.Vector3(...f.gold.slice(0, 3)) } };
    this.haut = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: this.U, vertexShader: 'attribute vec4 aO, aD; attribute vec2 aZ; varying vec2 vP, vZ; varying float vD; vec3 dreh(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); } void main() { vP = position.xy; vZ = aZ; vec4 m = viewMatrix * vec4(aO.xyz + dreh(aD, position * aO.w * 1.02), 1.0); vD = -m.z; gl_Position = projectionMatrix * m; }', fragmentShader: 'precision highp float; varying vec2 vP, vZ; varying float vD; uniform float uT; uniform vec3 uC, uG; void main() { float r = length(vP), w = atan(vP.y, vP.x), s = 0.5 + 0.5 * sin(w * 3.0 + r * 9.0 - uT * 3.0), k = 0.5 + 0.5 * sin(w * 5.0 - r * 14.0 + uT * 2.0); float a = (0.1 + 0.9 * pow(r, 5.0)) * (0.35 + 0.65 * s * k) + smoothstep(0.05, 0.0, abs(r - 0.4)) * 0.5 * vZ.x; vec3 c = mix(uC, uG, vZ.x); float wel = vZ.y > 0.0 ? smoothstep(0.12, 0.0, abs(r - (1.0 - vZ.y) * 1.1)) * vZ.y * 3.0 : 0.0; gl_FragColor = vec4(c * (a * (0.12 + 0.62 * vZ.x) + wel) * exp(-vD * 0.0045), 1.0); }' })); this.haut.frustumCulled = false; this.haut.renderOrder = 6; this.app.engine.scene.add(this.haut); k.dispose(); this.dreiecke = this.teile.dreiecke + n * 40;
  }
  bildWeg() { this.teile?.dispose(); if (this.haut) { this.app.engine.scene.remove(this.haut); this.haut.geometry.dispose(); this.haut.material.dispose(); } }
  tipp() { if (this.phase === 'auf') this.tipptT = this.pt; }
  get haltbar() { return ['auf', 'spiel'].includes(this.phase); }

  frame(dt, L, nah) {
    nah.length = 0; if (this.phase === 'bau' || this.tot) return; dt = this.halt ? 0 : Math.min(dt, 0.05); L.np = 0; this.t += dt; this.pt += dt; const { F, R, rahmen: H, klang: K, bahn: B } = this, app = this.app; klareLuft(this.place); this.griff.frame(dt);
    if (this.phase === 'auf') { F.y = B.start.y + 0.12 * Math.sin(this.t * 1.8); const n = Math.floor((this.pt - 1.3) / 0.85); if (n > this.zahl) { this.zahl = n; if (n < 3) { K.ampel(n); H.wort(String(3 - n), 600); if (!n && !this.merk.gesehen.griff) { this.merk.gesehen.griff = 1; H.tipp(t(matchMedia('(pointer: coarse)').matches ? 'mgRingLenk' : 'mgRingTasten'), 5200); } } else { K.ampel(3); H.wort(t('mgLos'), 800); this.phase = 'spiel'; this.pt = 0; F.v = 9; app.haptic?.(16); this.dicht = 2; K.schicht(2, 0, 1); if (this.tipptT > 1.3 + 0.85 * 3 - 0.3) F.schwung(1); } } }
    if (this.phase === 'spiel') {
      const G = this.griff, n = Math.max(1, Math.ceil(dt / 0.02)); this.zeitF += dt; for (let k = 0; k < n && this.i < R.length; k++) { const x = F.x, y = F.y, z = F.z; F.schritt(dt / n, G.lenk, G.hoch); const g = Math.max(this.boden(F.x, F.z), this.meer) + 1.3; if (F.y < g) { if (F.vy < -4) { this.cam.wackel = Math.max(this.cam.wackel, 0.5); F.v *= 0.86; } F.y = g; } const e = durchflug(R[this.i], x, y, z, F); if (e) this._ring(e); } this.auf.nimm(dt, F.x, F.y, F.z); if (this.i >= R.length) this._imZiel();
    }
    if (this.phase === 'ende') { F.schritt(dt, 0.35, 0.25, 0.5); if (this.pt > 2.6 && !this.karte) { this.karte = true; this._karte(); } } this._malen(dt, L); this._figur(); if ((this.hT = (this.hT || 0) - dt) < 0) { this.hT = 0.08; H.text('zeit', this.phase === 'auf' ? '' : zeit(this.zeitF + this.strafe, 1)); H.text('werte', `${Math.min(this.i, R.length)} / ${R.length}`); if (H.H.balken) H.H.balken.firstChild.style.width = `${((100 * this.i) / R.length).toFixed(1)}%`; } K.frame(dt, [], this.cam.yaw);
  }

  _ring(e) {
    const i = this.i++, r = this.R[i], K = this.klang, H = this.rahmen, vorbei = e === 'vorbei'; this.zust[i] = vorbei ? -1 : 1; if (vorbei) { this.strafe += STRAFE; this.fehlt++; this.folge = 0; K.schlecht(); H.wort(fuell('mgVorbeiS', STRAFE), 900, 'ist-warn'); return; } this.folge++; const m = e === 'mitte'; if (m) { this.mitte++; this.F.schwung(1.15); K.schub(1 + Math.min(2, this.folge / 4)); this.krake?.welle?.(this.f.gold, 0.7); } K.punkt(1 + (i % 7), m ? 4 : 1); this.app.haptic?.(m ? 14 : 7); for (let k = 0; k < (m ? 22 : 12); k++) { const a = Math.random() * TAU, q = r.r * (0.7 + 0.3 * Math.random()), s = this._s ||= new THREE.Vector3(); s.set(Math.cos(a) * q, Math.sin(a) * q, 0).applyQuaternion(this.Q[i]); this._funke(r.x + s.x, r.y + s.y, r.z + s.z, r.nx * 9 + s.x * 0.6, r.ny * 9 + s.y * 0.6, r.nz * 9 + s.z * 0.6, 0.9, 0.3, m ? this.f.gold : this.f.ort); }
    const g = this.geistZ[i]; if (g) { const d = this.zeitF + this.strafe - g; H.wort(`${d > 0 ? '+' : '−'}${Math.abs(d).toFixed(1)}`, 800, d > 0 ? 'ist-zahl ist-hinten' : 'ist-zahl'); } if (i === this.R.length - 4) { this.dicht = 3; K.schicht(3, 2, 1.1); }
  }
  _funke(x, y, z, vx, vy, vz, l, g, c) { const f = this.fk[(this.fn = (this.fn + 1) % FUNKEN)]; Object.assign(f, { x, y, z, vx, vy, vz, l, l0: l, g, c }); }

  _malen(dt, L) {
    const { R, teile: T, F, i: j, f } = this, t0 = this.t, Z = this.aZ.array; R.forEach((r, i) => { const s = this.zust[i], ziel = i === j ? 1 : i === j + 1 ? 0.45 : 0.12; Z[i * 2] += ((s ? 0 : ziel) - Z[i * 2]) * Math.min(1, dt * 7); Z[i * 2 + 1] = s === 1 ? Math.max(1e-3, (r._w = (r._w ?? 1) - dt * 1.6)) : 0; if (!s) r._w = 1; const k = s ? Math.max(0, r._w ?? 0) : 1, p = i === j ? 1 + 0.025 * Math.sin(t0 * 6) : 1, l = s ? 1.5 : i === j ? 1.5 + 0.4 * Math.sin(t0 * 6) : i === j + 1 ? 0.8 : 0.45; if (s && k <= 0.01) { T.weg(i); return; }
      // Was erst später dran ist, zeigt sich nur aus der Ferne. Aus der Nähe hielte man es für den nächsten Ring
      const da = s || i < j + 3 || Math.hypot(r.x - F.x, r.y - F.y, r.z - F.z) > 70 ? 1 : 0, sicht = (r._da = (r._da ?? da) + (da - (r._da ?? da)) * Math.min(1, dt * 3)); if (sicht < 0.03) { T.weg(i); Z[i * 2] = 0; return; } T.stell(i, r.x, r.y, r.z, { q: this.Q[i], gross: r.r * sicht * p * (s === 1 ? 1 + 0.35 * (1 - k) : s ? k : 1) }, i === j ? [l * 1.2, l, l * 0.7] : [l, l, l]); }); this.aZ.needsUpdate = true; this.U.uT.value = t0 % 1000;
    // Der Faden: Er führt vom letzten Ring zum nächsten
    if (this.phase === 'spiel' || this.phase === 'auf') { const n = R.length, s0 = (j / n) * this.bahn.lang, s1 = ((j + 1) / n) * this.bahn.lang; for (let s = s0 + ((t0 * 9) % 5); s < s1 + this.bahn.lang / n; s += 5) { const p = this.bahn.bei(s), d = Math.hypot(p[0] - F.x, p[1] - F.y, p[2] - F.z); L.punkt(p[0], p[1], p[2], 0.42, s < s1 ? f.gold : f.ort, 0.75 * glatt(3, 9, d) * (s < s1 ? 1 : 0.45)); } }
    // Der Schatten
    const n = R.length, g = this.phase === 'spiel' && this.geistF ? this.geistF.bei(this.zeitF, (this._g ||= {})) : this.phase === 'auf' && this.geistF ? Object.assign((this._g ||= {}), { x: this.bahn.start.x + Math.cos(this.bahn.start.psi) * 2.6, y: this.bahn.start.y, z: this.bahn.start.z + Math.sin(this.bahn.start.psi) * 2.6, psi: this.bahn.start.psi }) : null; if (g) { const d = Math.hypot(g.x - F.x, g.y - F.y, g.z - F.z), l = 0.5 + 0.7 * glatt(1.5, 7, d), ny = this._gy === undefined ? 0 : klemm((g.y - this._gy) / Math.max(dt, 0.01) / 18, -1, 1); this._gy = g.y; T.stell(n, g.x, g.y, g.z, { dreh: Math.PI - g.psi, nick: -ny, gross: 1.15 }, [l, l, l], 9); L.punkt(g.x, g.y, g.z, 2.6, [0.5, 0.8, 1], 0.16); } else T.weg(n);
    for (const q of this.fk) { if (q.l <= 0) continue; q.l -= dt; q.vx *= 1 - dt * 1.5; q.vy *= 1 - dt * 1.5; q.vz *= 1 - dt * 1.5; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; const k = klemm(q.l / q.l0, 0, 1); L.punkt(q.x, q.y, q.z, q.g * k, q.c, k); } if (this.phase === 'spiel' && F.v > 18 && Math.random() < dt * 30) { const a = Math.random() * TAU, C = this.cam; this._funke(C.x + Math.sin(C.yaw) * 14 + Math.cos(C.yaw) * Math.cos(a) * 4, C.y + Math.sin(a) * 3, C.z - Math.cos(C.yaw) * 14 + Math.sin(C.yaw) * Math.cos(a) * 4, 0, 0, 0, 0.5, 0.07, [0.85, 0.92, 1]); } T.frame(t0);
  }
  _blick(dt) { const b = super._blick(dt); if (this.phase === 'auf') { const k = glatt(0.2, 3.4, this.pt); b.yaw = this.bahn.start.psi + 0.95 * (1 - k); b.d = 6.3 + 4.5 * (1 - k); b.folge = 6; } else if (this.phase === 'ende') { b.yaw = this.F.psi + 2.5; b.d = 6; b.folge = 1.6; b.nick = -0.14; b.hoch = 0.8; } return b; }

  _imZiel() {
    const zeitA = this.zeitF + this.strafe, neu = (this.neu = this.merk.flug({ ort: this.ort, zeit: zeitA, mitte: this.mitte, fehlt: this.fehlt, geist: this.auf.L })); this.phase = 'ende'; this.pt = 0; this.E = { ort: this.ort, zeit: zeitA, mitte: this.mitte, fehlt: this.fehlt, best: neu.best, neu }; const g = this.geistZ.at(-1), schneller = this.geistZ.length === this.R.length ? zeitA < g : neu.best; this.E.sieg = schneller; this.klang.ziel(schneller ? 1 : 3); this.klang.schicht(1, 0, 0.94); this.krake?.gefuehl?.(schneller ? 'froh' : 'ruhig', 5); this.app.haptic?.(30); this.rahmen.wort(schneller ? t('mgNeuBest') : t('mgZiel'), 2200, 'ist-klein'); this.ergebnis?.(this.E, neu); this.diff = g ? zeitA - g : null;
  }
  _karte() {
    if (this.tot) return; this.griff.schalte(false); const { E, neu, R } = this, O = this.merk.kennt(this.ort), d = this.diff, text = d === null ? t('mgRG_erst') : d < 0 ? fuell(this.geistVon === 'du' ? 'mgVorGeist' : 'mgVorGenesis', Math.abs(d).toFixed(1)) : fuell(this.geistVon === 'du' ? 'mgHinterGeist' : 'mgHinterGenesis', d.toFixed(1)), satz = t(E.fehlt === 0 && E.mitte >= R.length * 0.7 ? 'mgRG_mitte' : E.fehlt > 2 ? 'mgRG_fehlt' : E.sieg ? 'mgRG_sieg' : 'mgRG_ruhig'); this.rahmen.ergebnis({ unter: this.name, titel: zeit(E.zeit, 1) + ' s', marken: [...(neu.best && !neu.erste ? [t('mgNeuBest')] : []), text], geschichte: satz, werte: [['uhr', t('mgBest'), `${zeit(O.best, 1)} s`], ['auge', t('mgMitte'), `${E.mitte} / ${R.length}`], ['pokal', t('mgVerpasstN'), String(E.fehlt)]],
      nochmal: () => { this.rahmen.zu(); this.rahmen.wechsel(() => { if (this.tot) return; if (neu.best) { const s = this.bahn.start; this.geistF = new Geist(this.auf.L, s.x, s.y, s.z); this.geistZ = this.geistF.zeiten(R); this.geistVon = 'du'; } for (const r of R) { r._w = 1; r._da = undefined; } this._neu(); this.griff.schalte(true); }); }, fertig: () => { this.rahmen.zu(); this.weg(); } });
  }
}
