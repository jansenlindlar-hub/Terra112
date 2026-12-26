// Was GENESIS zum Leben erschafft, lebt: Es streift umher, frisst nicht nur Bildpunkte, sondern Zeit – es ruht, erschrickt,
// folgt, fliegt seine Kreise, lässt sich reiten. Und im Dunkeln kommt manches näher, solange man nicht hinsieht.
//
// Ein Wesen ist ein Gedanke (gedanke.js) an einem Ort. Sein Leib wird im Rechenfaden der Bauhütte gebaut und von allen seiner
// Art geteilt; gezeichnet wird er mit demselben Stoff wie die Bauwerke. Beine, Flügel und Schwanz bewegt die Grafikkarte, hier
// steht nur, wie schnell und wohin.

import * as THREE from '../../../../vendor/three.min.js';
import { getLanguage, t } from '../../../ui/i18n.js';
import { fahrbar, halb, lebt, loese, name, pruefe, schluessel } from './gedanke.js';
/** Wie es sich bewegt: von selbst, mit jemandem am Steuer, oder gar nicht */
const gang = (d) => lebt(d) || fahrbar(d);
import { REZEPTE } from './wissen.js';
import { Anbord } from './anbord.js';
import { bildgroesse } from '../bauhuette/fernsicht.js';

const PI = Math.PI, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), nahe = (a, b, k) => a + (b - a) * k, wink = (a) => Math.atan2(Math.sin(a), Math.cos(a)), R = Math.random;
const HOECHST = 48, NAH = 58, WEIT = 620;

/** Der Leib einer Art: Netz nah und fern, geteilt von allen, die so aussehen */
class Leib {
  constructor(W, d) { this.W = W; this.d = d; this.nah = this.fern = this.weit = null; this.da = {}; this.n = 0; }
  /** art: nah, fern oder weit (bauhuette/weite.js) */
  hol(art) { if (this.da[art]) return; this.da[art] = 1; this.W.S.bauh.leib(this.d, art === 'weit' ? 0.1 : art === 'fern', (r) => { if (!r || this.weg) return; this[art] = this._netz(r); }); }
  _netz(r) {
    const A = { position: new THREE.BufferAttribute(r.p, 3), normal: new THREE.BufferAttribute(r.n, 4, true), aC: new THREE.BufferAttribute(r.c, 4, true), aS: new THREE.BufferAttribute(r.s, 4), aM: new THREE.BufferAttribute(r.m, 4, true), aB: new THREE.BufferAttribute(r.b, 4) }, kugel = new THREE.Sphere(new THREE.Vector3(0, r.hoehe / 2, 0), Math.hypot(r.radius * 1.3 + 0.5, r.hoehe / 2)), G = (idx) => { if (!idx.length) return null; const g = new THREE.BufferGeometry(); for (const k of Object.keys(A)) g.setAttribute(k, A[k]); g.setIndex(new THREE.BufferAttribute(r.p.length / 3 > 65535 ? idx : Uint16Array.from(idx), 1)); g.boundingSphere = kugel; return g; };
    return { a: G(r.i), b: G(r.j), hoehe: r.hoehe, radius: r.radius, punkte: r.punkte, lichter: r.lichter, fest: r.fest?.length ? r.fest : null };
  }
  dispose() { this.weg = true; for (const m of [this.nah, this.fern, this.weit]) { m?.a?.dispose(); m?.b?.dispose(); } }
}

export class Wesen {
  /** @param {object} S die Schöpfung (index.js) */
  constructor(S) { this.S = S; this.L = []; this.nr = 1; this.A = new Map(); this.t = 0; this._v = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._e = new THREE.Euler(0, 0, 0, 'YXZ'); this.ritt = null; this.bord = new Anbord(this); }
  get place() { return this.S.place; }

  // ──────────────────────────────────────────────────────────────── Merken ──
  zustand() { return { nr: this.nr, L: this.L.filter((w) => !w.kurz).slice(-HOECHST).map((w) => ({ i: w.i, d: w.d, x: Number(w.x.toFixed(1)), z: Number(w.z.toFixed(1)), hx: Number(w.hx.toFixed(1)), hz: Number(w.hz.toFixed(1)), n: w.ruf || undefined, m: w.modus === 'folgt' ? 'folgt' : undefined, w: w.welt, f: w.fest })) }; }
  lies(j) { for (const w of [...this.L]) this._raus(w); this.L = []; if (!j || !Array.isArray(j.L)) return; const z = (x) => klemm(Number(x) || 0, -1e6, 1e6); this.nr = klemm(Number(j.nr) || 1, 1, 1e7) | 0; for (const q of j.L.slice(-HOECHST)) { const d = pruefe(q?.d); if (!d || !gang(d)) continue; const w = this._neu(d, z(q.x), z(q.z), Number.isInteger(q.w) ? klemm(q.w, 0, 2) : /^(o|w\d{1,5})$/.test(q.w) ? q.w : 'o'); w.i = klemm(Number(q.i) || this.nr++, 1, 1e7) | 0; w.hx = z(q.hx); w.hz = z(q.hz); if (typeof q.n === 'string') w.ruf = q.n.slice(0, 24); if (q.m === 'folgt') w.modus = 'folgt'; if (typeof q.f === 'string') w.fest = q.f.slice(0, 16); w.da = 1; this.L.push(w); } }
  verlasse() { this.absteigen(); this.bord.raeume(); for (const w of this.L) this._raus(w); for (const l of this.A.values()) l.dispose(); this.A.clear(); }

  // ─────────────────────────────────────────────────────────────── Erschaffen ──
  _neu(d, x, z, welt) { const l = gang(d), g = (d.gr || 1), h = halb({ ...d, an: undefined }); return { i: this.nr++, d, l, name: name(d), x, z, y: 0, hx: x, hz: z, yaw: R() * 6.28, v: 0, phase: R() * 9, uhr: R() * 50, modus: l.fahrzeug ? 'steht' : 'streift', t: R() * 4, zx: x, zz: z, hoch: 0, gr: g, h, welt, da: 0, mut: 0.5 + 0.5 * R() }; }
  /** Setzt ein neues Wesen in die Welt. @returns {object} */
  erschaffe(d, x, z, { kurz = false, yaw = null, rede = null, auftritt = true } = {}) {
    if (this.L.length >= HOECHST) { const P = this.S.app.player.pos, alt = this.L.filter((w) => !w.ruf && w.modus !== 'folgt' && w !== this.ritt?.w).sort((a, b) => Math.hypot(b.x - P.x, b.z - P.z) - Math.hypot(a.x - P.x, a.z - P.z))[0]; if (alt) this.weg(alt); } const w = this._neu(d, x, z, this.S.welt); if (yaw !== null) w.yaw = yaw; w.kurz = kurz; w.rede = rede; w.da = auftritt ? 0 : 1; w.y = this._boden(w); this.L.push(w); return w;
  }
  weg(w) { const i = this.L.indexOf(w); if (i < 0) return; if (this.ritt?.w === w) this.absteigen(); this._raus(w); this.L.splice(i, 1); }
  /** Anderer Leib, gleiches Leben („gib ihm Flügel“) */
  wandle(w, d) { this._raus(w); w.d = d; w.l = gang(d) || { art: 'steht', v: 0, c: 'friedlich' }; if (w.l.fahrzeug) w.modus = 'steht'; w.name = name(d); w.gr = d.gr || 1; w.h = halb({ ...d, an: undefined }); w.da = 0.15; }
  _raus(w) { if (w.obj) { for (const o of w.obj.netze) { o.removeFromParent(); } w.obj.stoff.stein.dispose(); w.obj.stoff.tuch.dispose(); w.obj = null; } if (w.leib) { w.leib.n--; w.leib = null; } }
  naechstes(x, z, r = 40, was = null) { let b = null, bl = r; for (const w of this.L) { if (w.welt !== this.S.welt || (was && w.d.r !== was && w.d.n !== was && w.ruf?.toLowerCase() !== was)) continue; const l = Math.hypot(w.x - x, w.z - z); if (l < bl) { bl = l; b = w; } } return b; }

  _boden(w) { const p = this.place, y = p.h(w.x, w.z), sea = p.snap.land.sea || 0, D = p.collision.deckAt?.(w.x, w.z, (w.y || y) + 1.2); const g = Number.isFinite(D) && D > y ? D : y; return w.l.wasser || w.l.art !== 'geht' ? Math.max(g, sea) : Math.max(g, sea - 0.35 * w.h); }
  _trocken(x, z) { const p = this.place; return p.h(x, z) > (p.snap.land.sea || 0) + 0.15; }

  // ───────────────────────────────────────────────────────────────── Jedes Bild ──
  frame(dt, L, nah) {
    const S = this.S, p = this.place; if (!p) return; this.t += dt; const P = S.app.player.pos, cam = S.app.engine.camera, dunkel = p.dunkel || 0; let voll = 0; const da = this.L.filter((w) => w.welt === S.welt).map((w) => [Math.hypot(w.x - P.x, w.z - P.z), w]).sort((a, b) => a[0] - b[0]);
    for (const [d, w] of da) { const weit = WEIT * klemm(w.h / 1.6, 0.35, 2.4); if (d > weit * 1.15) { if (w.obj) this._raus(w); continue; } this.bord.vor(w); if (w !== this.ritt?.w) this._lebe(w, dt, P, d, dunkel, cam); this.bord.nach(w); w.da = Math.min(1, w.da + dt * 0.7); this._zeig(w, dt, d, d < NAH * klemm(w.h / 1.2, 0.6, 3.4) && voll++ < 9, dunkel, L); this._greif(w, d, P, nah, L); }
    this.bord.frame(dt, L, da); if (this.ritt) this._reite(dt, L, nah);
  }

  /** Wohin, wie schnell, warum */
  _lebe(w, dt, P, d, dunkel, cam) {
    const l = w.l, S = this.S; w.t -= dt; const fern = Math.hypot(w.hx - w.x, w.hz - w.z), redet = S.spiel.redet?.wesen === w; let ziel = null, tempo = l.v, dreh = 1; if (l.fahrzeug) { w.v = nahe(w.v, 0, Math.min(1, dt * 2)); w.y = nahe(w.y, this._boden(w), Math.min(1, dt * 2)); w.hoch = 0; return; } if (l.art === 'steht') { w.v = 0; w.y = this._boden(w); if (d < 14) w.yaw += wink(Math.atan2(P.x - w.x, P.z - w.z) - w.yaw) * Math.min(1, dt * 0.8); return; }
    if (redet || w.modus === 'bleibt') { w.v = nahe(w.v, 0, Math.min(1, dt * 4)); if (redet || d < 9) w.yaw += wink(Math.atan2(P.x - w.x, P.z - w.z) - w.yaw) * Math.min(1, dt * 3); this._hoehe(w, dt, 0); return; } if (w.modus === 'tanzt') { w.v = 0; w.yaw += dt * 2.4; w.huepf = Math.abs(Math.sin(this.t * 6)) * 0.22 * w.h; this._hoehe(w, dt, 0); if (w.t < 0) { w.modus = 'streift'; w.huepf = 0; } return; }
    if (w.modus === 'folgt') { const r = 3 + w.h * 1.6; if (d > r) { ziel = [P.x, P.z]; tempo = Math.min(l.v * (d > 24 ? 3.2 : d > r * 2.2 ? 1.9 : 1.1), 14); } if (d > 130) { const a = S.app.rig.bearing + PI + (R() - 0.5); w.x = P.x + Math.sin(a) * 22; w.z = P.z - Math.cos(a) * 22; } }
    else if (w.modus === 'kommt') { ziel = [P.x, P.z]; tempo = l.v * 2.4; if (d < 3.5 + w.h * 1.5) { w.modus = 'bleibt'; w.t = 14; } } else if (w.modus === 'flieht') { const a = Math.atan2(w.x - P.x, w.z - P.z); ziel = [w.x + Math.sin(a) * 20, w.z + Math.cos(a) * 20]; tempo = l.v * 2.6; if (w.t < 0) w.modus = 'streift'; }
    else { // streifen, ruhen, erschrecken, heranschleichen
      const schnell = S.app.player.speed > 3.2; if (l.c === 'scheu' && d < 9 + w.h * 2 && (schnell || d < 5) && w.mut < 0.9) { w.modus = 'flieht'; w.t = 3.5; return; }
      if (l.c === 'unheimlich' && dunkel > 0.5 && d < 46 && !S.spiel.s.aus.schreck) { const v = this._v.set(w.x, w.y + w.h, w.z).project(cam), gesehen = v.z < 1 && Math.abs(v.x) < 0.95 && Math.abs(v.y) < 1; if (gesehen) { tempo = 0; w.starrt = 1; w.yaw += wink(Math.atan2(P.x - w.x, P.z - w.z) - w.yaw) * Math.min(1, dt * 2); } else if (d > 5 + w.h) { ziel = [P.x, P.z]; tempo = l.v * 1.5; } else tempo = 0; }
      else if (l.c === 'treu' && d > 7 && d < 28 && w.mut > 0.62) { ziel = [P.x, P.z]; tempo = l.v * 0.9; } else { if (w.t < 0) { if (w.ruht) { w.ruht = 0; const r = (l.art === 'fliegt' ? 40 : 12) + w.h * 5, a = R() * 6.28; w.zx = w.hx + Math.sin(a) * r * R(); w.zz = w.hz + Math.cos(a) * r * R(); w.t = 5 + R() * 12; } else { w.ruht = R() < (l.art === 'fliegt' ? 0.18 : 0.5) ? 1 : 0; w.t = w.ruht ? 3 + R() * 9 : 0; } } if (!w.ruht) ziel = [w.zx, w.zz]; } }
    if (ziel) { const dx = ziel[0] - w.x, dz = ziel[1] - w.z, e = Math.hypot(dx, dz); if (e < 1 + w.h * 0.6 && w.modus === 'streift') { if (l.art === 'fliegt') { const a = Math.atan2(dx, dz) + 1.9 * (w.i % 2 ? 1 : -1), r = 26 + w.h * 6; w.zx = klemm(w.x + Math.sin(a) * r, w.hx - 90, w.hx + 90); w.zz = klemm(w.z + Math.cos(a) * r, w.hz - 90, w.hz + 90); } else { ziel = null; w.t = Math.min(w.t, 0.2); } } if (ziel) { const soll = Math.atan2(dx, dz), da = wink(soll - w.yaw), k = l.art === 'fliegt' ? 0.9 : 2.6 / Math.sqrt(Math.max(0.6, w.h)); w.dreh = nahe(w.dreh || 0, klemm(da, -1, 1), Math.min(1, dt * 2)); w.yaw += klemm(da, -1, 1) * Math.min(1, dt * k) * dreh; tempo *= klemm(1.15 - Math.abs(da) * 0.45, 0.25, 1); } } else tempo = 0;
    if (l.art === 'fliegt' && w.modus === 'streift' && !w.ruht) tempo = Math.max(tempo, l.v * 0.8); w.v = nahe(w.v, tempo, Math.min(1, dt * 1.8)); const s = l.seit ? PI / 2 : 0, nx = w.x + Math.sin(w.yaw + s) * w.v * dt, nz = w.z + Math.cos(w.yaw + s) * w.v * dt;
    if (l.art === 'geht' && !l.wasser && !this._trocken(nx, nz) && this._trocken(w.x, w.z)) { w.zx = w.hx; w.zz = w.hz; w.yaw += PI * 0.6 * dt * 4; w.v *= 0.5; } else { w.x = nx; w.z = nz; } if (l.art === 'geht' && w.v > 0.05 && d < 60) { const q = { x: w.x, z: w.z }; this.place.collision.pushOut(q, klemm(w.h * 0.45, 0.2, 2.4), w.y, w.y + w.h); w.x = q.x; w.z = q.z; } void fern; this._hoehe(w, dt, l.art === 'fliegt' && !(w.ruht && w.modus === 'streift') && w.modus !== 'bleibt' ? 1 : 0);
  }
  _hoehe(w, dt, oben) {
    const l = w.l, b = this._boden(w); if (l.art === 'fliegt') { const soll = oben || w.modus === 'folgt' ? (w.modus === 'folgt' ? Math.min(l.hoch, 5 + w.h) : l.hoch * (0.75 + 0.25 * Math.sin(this.t * 0.2 + w.i))) : 0; w.hoch = nahe(w.hoch, soll, Math.min(1, dt * 0.45)); w.y = b + w.hoch; w.fl = klemm(w.hoch / 2, 0, 1); } else if (l.art === 'schwebt') { w.hoch = nahe(w.hoch, l.hoch, Math.min(1, dt * 0.5)); w.y = b + w.hoch + 0.18 * w.h * Math.sin(this.t * 0.9 + w.i * 2); w.fl = 1; } else { w.y = Math.abs(w.y - b) > 6 ? b : nahe(w.y, b, Math.min(1, dt * 9)); if (l.huepft && w.v > 0.2) w.huepf = Math.abs(Math.sin(w.phase * 0.5)) * 0.5 * w.h; else if (w.modus !== 'tanzt') w.huepf = 0; w.fl = 0; } }

  /** Zeichnet: Lage, Neigung am Hang, Schritt, Flügelschlag */
  _zeig(w, dt, d, nah, dunkel, L) {
    const st = this.S.bauh.stoffOben(); if (!st) return; if (!w.leib) { const k = schluessel(w.d) + (w.gr || 1).toFixed(2); let l = this.A.get(k); if (!l) { l = new Leib(this, loese(w.d)); this.A.set(k, l); } l.n++; w.leib = l; } const B = w.leib, klein = (w.klein = bildgroesse(this.S.app.engine, (B.weit || B.fern)?.radius || w.h, d) < (w.klein ? 62 : 50)); B.hol(klein ? 'weit' : 'fern'); if (nah) B.hol('nah'); const M = (nah && B.nah) || (klein ? B.weit || B.fern : B.fern || B.weit) || B.nah; if (!M) { if (w.da < 0.9) this._funkeln(w, L); return; }
    if (!w.obj || w.obj.M !== M) { const alt = w.obj, stoff = alt?.stoff || st.bau({ d: 0, y: w.y, g: { was: 'plan', d: w.d, gross: 1 } }); if (alt) for (const o of alt.netze) o.removeFromParent(); const netze = []; for (const [g, m] of [[M.a, stoff.stein], [M.b, stoff.tuch]]) if (g) { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; this.S.app.engine.scene.add(o); netze.push(o); } stoff.U.uBau.value = 9; if (!stoff.eigen) { stoff.eigen = true; stoff.U.uUhrB = { value: w.uhr }; for (const m of [stoff.stein, stoff.tuch]) { const f = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { f(s, r); s.uniforms.uUhrB = stoff.U.uUhrB; s.uniforms.uInv = stoff.U.uInv; }; } } for (const v of stoff.U.uGl.value) v.set(0, 0, 0, 0); this.S.glieder(stoff.U.uGl.value, M.punkte); w.obj = { M, stoff, netze, roh: stoff.U.uGl.value.map((v) => v.clone()) }; }
    const O = w.obj, U = O.stoff.U, l = w.l, G = U.uGl.value, gang = klemm(w.v / Math.max(0.4, l.v || 1), 0, 1.5); w.uhr += dt * (l.art === 'fliegt' ? (w.v > l.v * 1.05 || w.hoch < l.hoch * 0.6 ? 1.35 : 0.72) : 1) * (w.modus === 'tanzt' ? 1.8 : 1); w.phase += (w.v * dt * 2.6) / Math.max(0.22, w.h * 0.62); U.uUhrB.value = w.uhr; U.uAtem.value.set(l.fahrzeug ? 0 : 0.0055 * w.h, 1.9 / Math.sqrt(Math.max(0.4, w.h))); for (let k = 0; k < G.length / 2; k++) { const a = G[k * 2], b = G[k * 2 + 1], r = O.roh[k * 2 + 1], art = O.roh[k * 2].w; if (art === 3) { a.x = w.phase; b.copy(r).multiplyScalar(l.art === 'fliegt' ? 0.12 * (1 - (w.fl || 0)) + 0.05 : Math.min(1, gang)); b.w = 0; } else if (art === 7) { a.x = -w.phase * 1.6; b.w = 0; } else if (art === 8) { const z = klemm(((w.yaw - (w.yv ?? w.yaw)) / Math.max(dt, 1e-3)) * 2.2 + (w.v - (w.vv ?? w.v)) * 0.6, -0.4, 0.4); w.yv = w.yaw; w.vv = w.v; w.hang = nahe(w.hang || 0, -z, Math.min(1, dt * 1.4)); a.x = w.hang; } else if (art === 4) { const f = l.art === 'fliegt' ? 0.25 + 0.75 * (w.fl || 0) : 0.16; b.x = r.x * f; } }
    // Lage: am Hang geneigt, in der Kurve schräg; beim Erscheinen wächst es aus dem Licht
    let ni = 0, ro = 0; if (l.art === 'geht' && d < 90) { const p = this.place, q = Math.max(0.4, w.h * 0.6), s = Math.sin(w.yaw), c = Math.cos(w.yaw); ni = -Math.atan2(p.h(w.x + s * q, w.z + c * q) - p.h(w.x - s * q, w.z - c * q), 2 * q) * 0.75; if (REZEPTE[w.d.r]?.leut || w.d.siedl) ni = 0; } else if (l.art === 'fliegt') { ro = -klemm(w.dreh || 0, -1, 1) * 0.5 * (w.fl || 0); ni = klemm((w.yalt ?? w.y) - w.y, -0.06, 0.06) * 3; w.yalt = w.y; }
    w.ni = nahe(w.ni || 0, ni, Math.min(1, dt * 5)); w.ro = nahe(w.ro || 0, ro, Math.min(1, dt * 3)); const s = w.da < 1 ? 0.12 + 0.88 * (1 - (1 - w.da) ** 3) : 1; this._e.set(w.ni, w.yaw, w.ro); this._q.setFromEuler(this._e); this._v.set(w.x, w.y + (w.huepf || 0), w.z); const m = O.netze[0]?.matrix; if (!m) return; m.compose(this._v, this._q, (this._s ||= new THREE.Vector3()).setScalar(s)); for (const o of O.netze) { if (o.matrix !== m) o.matrix.copy(m); o.matrixWorld.copy(m); } const e = m.elements; U.uInv.value.set(e[0] / s, e[1] / s, e[2] / s, e[4] / s, e[5] / s, e[6] / s, e[8] / s, e[9] / s, e[10] / s); if (w.da < 1) this._funkeln(w, L); if (l.glanz && d < 80) for (let i = 0; i < 5; i++) { const a = this.t * 0.7 + i * 1.26 + w.i, r = w.h * (0.8 + 0.3 * Math.sin(i * 3 + this.t)); L.punkt(w.x + Math.cos(a) * r, w.y + w.h * (0.4 + 0.6 * ((i * 0.31 + this.t * 0.12) % 1)), w.z + Math.sin(a) * r, 0.16 + 0.03 * w.h, l.glanz > 1 ? [1, 0.55, 0.2] : [0.8, 0.85, 1], 0.55 * (0.35 + 0.65 * dunkel)); }
  }
  _funkeln(w, L) { const n = 14, k = 1 - w.da; for (let i = 0; i < n; i++) { const a = i * 2.4 + this.t * 3, u = (i * 0.37 + this.t * 0.8) % 1, r = w.h * (0.4 + 1.1 * (1 - u)); L.punkt(w.x + Math.cos(a) * r, w.y + u * w.h * 2.2, w.z + Math.sin(a) * r, 0.24 + 0.08 * w.h, [1, 0.85, 0.5], 0.9 * k); } }

  /** Womit man es anfassen, ansprechen, reiten kann */
  _greif(w, d, P, nah, L) {
    if (this.ritt || w.da < 0.6 || this.bord.greif(w, d, P, nah)) return; const r = 2.2 + w.h * 1.15, l = w.l; if (w.ruf && d < 40) { /* Name schwebt nicht herum: Er steht auf dem Knopf */ } if (d > r || Math.abs(w.y - P.y) > 4 + w.h) return; const S = this.S; void L;
    if (l.reit) nah.push({ x: w.x, y: w.y + w.h * 0.6, z: w.z, r: r + 0.6, was: l.fahrzeug ? 'schEin' : 'schReiten', tu: () => this.aufsteigen(w) }); else if (l.rede) nah.push({ x: w.x, y: w.y + 1.2, z: w.z, r, was: 'spReden', tu: () => S.rede(w) }); else nah.push({ x: w.x, y: w.y + w.h * 0.5, z: w.z, r, was: 'schStreicheln', tu: () => this.streicheln(w) });
  }
  streicheln(w) { const S = this.S; w.mut = Math.min(1, w.mut + 0.3); w.modus = 'bleibt'; w.t = 5; S.laut(w, 'froh'); S.spiel.sage(S.fuell(w.l.c === 'scheu' && w.mut < 0.9 ? 'schScheu' : 'schMag', this.ruf(w)), 3600); S.geist?.merke(w.d, 0.35, 'nah'); if (w.mut > 0.95 && w.modus !== 'folgt') { w.modus = 'folgt'; } setTimeout(() => { if (w.modus === 'bleibt') w.modus = w.mut > 0.9 ? 'folgt' : 'streift'; }, 5200); }
  ruf(w) { return w.ruf || w.name[getLanguage() === 'de' ? 'de' : 'en']; }

  /** „Folge mir“, „bleib“, „tanz“ */
  befehl(was, wen = null) { const P = this.S.app.player.pos, w = this.naechstes(P.x, P.z, wen ? 400 : 60, wen); if (!w) return null; if (was === 'folgen') w.modus = 'folgt'; else if (was === 'bleiben') { w.modus = 'bleibt'; w.t = 1e9; } else if (was === 'gehen') { w.modus = 'flieht'; w.t = 9; w.hx = w.x + (w.x - P.x) * 4; w.hz = w.z + (w.z - P.z) * 4; } else if (was === 'tanzen' || was === 'springen') { w.modus = 'tanzt'; w.t = 8; } else if (was === 'singen') this.S.laut(w, 'froh'); return w; }

  // ─────────────────────────────────────────────────────────────────────── Reiten ──
  /** Man sitzt auf und lenkt mit denselben Fingern wie sonst auch */
  aufsteigen(w) {
    const S = this.S, app = S.app, p = app.player; if (this.ritt || S.spiel.tiefe.unten) return; const alt = app.guide; w.modus = 'getragen'; w.ruht = 0; S.spiel._redeZu(); const T = (this.ritt = { w, alt, t: 0, hoch: Math.max(0.2, w.y - this.place.h(w.x, w.z)), v: w.v, von: { ...p.pos } }); app.guide = { active: true, tick() {}, arrived() {}, shifted() {}, climbRate: 0, ascentSeconds: 0, loadAt: null, drive: (dt, inp) => { T.inp = inp; app.rig.look(inp.lookX, inp.lookY); if (inp.zoom !== 1) app.rig.dolly(inp.zoom); return true; }, shoot: (dt) => app.rig.update(dt, p) }; p._setMode('glide'); S.sound?.zeichen?.('neu'); S.spiel.sage(t(w.l.art === 'fliegt' ? 'schRittFlug' : 'schRitt'), 5200); S.geist?.merke(w.d, 0.8, 'ritt'); }
  absteigen() { const T = this.ritt; if (!T) return; this.ritt = null; const app = this.S.app, p = app.player, w = T.w; if (app.guide && app.guide !== T.alt) app.guide = T.alt; const a = w.yaw + PI / 2, x = w.x + Math.sin(a) * (1.2 + w.h * 0.7), z = w.z + Math.cos(a) * (1.2 + w.h * 0.7); if (this.place) { const y = this.place.h(x, z); p.pos.x = x; p.pos.z = z; if (w.y - y < 6) { p.pos.y = y; p._setMode('walk'); } else p._setMode('glide'); p.vel.x = p.vel.y = p.vel.z = 0; } w.modus = 'bleibt'; w.t = 9; w.hx = w.x; w.hz = w.z; if (w.l.fahrzeug) { w.modus = 'steht'; return; } setTimeout(() => { if (w.modus === 'bleibt') w.modus = 'streift'; }, 9000); }
  _reite(dt, L, nah) {
    const T = this.ritt, w = T.w, l = w.l, app = this.S.app, p = app.player, inp = T.inp || { moveX: 0, moveY: 0, lift: 0 }; T.t += dt; const flug = l.art === 'fliegt', aus = Math.hypot(inp.moveX, inp.moveY), be = app.rig.bearing + (aus > 0.15 ? Math.atan2(inp.moveX, inp.moveY) : 0), soll = Math.atan2(Math.sin(be), -Math.cos(be)), frei = aus > 0.15 || (flug && T.t > 2.5); const da = wink(soll - w.yaw); w.dreh = nahe(w.dreh || 0, frei ? klemm(da, -1, 1) : 0, Math.min(1, dt * 2)); if (frei) w.yaw += klemm(da, -1.2, 1.2) * Math.min(1, dt * (flug ? 1.1 : 2.6)); const v = flug ? l.v * (T.t < 2 ? T.t * 0.5 : aus > 0.15 ? 1.5 : 1) : l.v * 1.9 * klemm(aus * 1.2, 0, 1); w.v = nahe(w.v, v, Math.min(1, dt * 1.3)); const nx = w.x + Math.sin(w.yaw) * w.v * dt, nz = w.z + Math.cos(w.yaw) * w.v * dt; if (flug || l.wasser || this._trocken(nx, nz)) { w.x = nx; w.z = nz; } else w.v *= 0.4; if (!flug) { const q = { x: w.x, z: w.z }; this.place.collision.pushOut(q, klemm(w.h * 0.45, 0.3, 2.4), w.y, w.y + w.h); w.x = q.x; w.z = q.z; }
    const b = this._boden(w); if (flug) { const st = inp.lift || 0, grund = Math.max(b, this.place.h(w.x + Math.sin(w.yaw) * 26, w.z + Math.cos(w.yaw) * 26)); T.hoehe = T.hoehe ?? Math.max(w.y, b + 1); T.hoehe += (st * 9 + (T.t < 5 ? 5.5 : 0)) * dt; T.hoehe = klemm(T.hoehe, grund + 0.6 + w.h * 0.3, b + 420); w.y = nahe(w.y, T.hoehe, Math.min(1, dt * 1.6)); w.hoch = w.y - b; w.fl = klemm(w.hoch / 2, 0, 1); } else { w.y = nahe(w.y, b, Math.min(1, dt * 9)); w.fl = 0; }
    const sattel = l.reit * (l.art === 'fliegt' ? 1 : 1), wipp = flug ? 0.06 * w.h * Math.sin(w.uhr * 2.3) : 0.05 * w.h * Math.abs(Math.sin(w.phase)) * klemm(w.v / 3, 0, 1); p.pos.x = w.x - Math.sin(w.yaw) * 0.05 * w.h; p.pos.y = w.y + sattel + wipp; p.pos.z = w.z - Math.cos(w.yaw) * 0.05 * w.h; p.vel.x = Math.sin(w.yaw) * w.v; p.vel.z = Math.cos(w.yaw) * w.v; p.vel.y = 0; p.heading = Math.atan2(Math.sin(w.yaw), -Math.cos(w.yaw)); p.speed = w.v; p.agl = w.y - this.place.h(w.x, w.z); p.ground = b; if (flug) for (let i = 0; i < 6; i++) { const q = (i / 6 + T.t * 0.7) % 1; L.punkt(w.x - Math.sin(w.yaw) * (w.h + q * 14) + Math.sin(i * 9) * w.h * 0.6, w.y + Math.sin(i * 5) * 0.8, w.z - Math.cos(w.yaw) * (w.h + q * 14) + Math.cos(i * 7) * w.h * 0.6, 0.3, [0.8, 0.9, 1], 0.3 * (1 - q)); }
    if (!flug || w.hoch < 9) nah.push({ x: p.pos.x, y: p.pos.y, z: p.pos.z, r: 9, was: 'schAb', tu: () => this.absteigen() }); else nah.push({ x: p.pos.x, y: p.pos.y, z: p.pos.z, r: 9, was: 'schLanden', tu: () => { T.hoehe = b + 0.8; T.t = 6; } });
  }
}
