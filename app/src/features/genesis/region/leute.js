// Die Bewohner einer Region: wer wann wo ist, und wie er aussieht.
//
// Jeder hat ein Zuhause, eine Arbeitsstelle und einen Tag. Morgens geht er los, mittags trifft man sich am Brunnen oder am Markt, abends wird es still.
// Wege laufen über das Wegenetz des Regionsplans; darum begegnet man den Leuten dort, wo auch der Spieler geht. Ändert sich die Lage der Region
// (lage.js), ändert sich die Arbeit: Der Müller trägt Wasser, solange der Bach trocken ist, und steht am Rad, sobald er läuft.
//
// Gerechnet wird überall dasselbe, gezeigt nur, was nah ist: Weiter weg springt die Rechnung in groben Schritten, sichtbar werden höchstens so viele
// Figuren, wie das Gerät trägt (die Menschen der App, avatar/). Tracht und Werkzeug entstehen hier: Farben nach Volk, Hut nach Beruf.

import * as THREE from '../../../../vendor/three.min.js';
import { makeName } from '../../../evolve/library.js';
import { createAvatarNow, createPedestrian } from '../../../avatar/index.js';
import { patchMaterial } from '../../../render/atmosphere.js';
import { getLanguage } from '../../../ui/i18n.js';
import { route } from './plan.js';
import { BERUF } from './worte.js';

const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), weit = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), zuf = (n) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }, gross = (s) => s[0].toUpperCase() + s.slice(1), WINKEL = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const FIGUR = { f: ['human-f1', 'human-f2'], m: ['human-m1', 'human-m2'] }, TUCH = { kalk: [0xa89468, 0x8f4c34, 0x6e7a5a, 0xb7a27c], steg: [0x3f6670, 0x5a4a38, 0x7a2f22, 0x2f5058], meer: [0x5f8f7c] }, SCHRITT = 1.25;

export class Leute {
  constructor(region) { this.R = region; this.L = []; this.t = 0; this.stoff = null; }
  betritt() {
    this.raeume(); const { p } = this.R; if (!p) return; const V = Object.fromEntries(p.viertel.map((v) => [v.art, v])), wohnt = (o, i) => (o === 'hafen' ? [V.pfahl, V.markt, V.ober, V.werft].filter(Boolean)[i % 4] || p.O.hafen : ['bruch', 'muehle', 'saline'].includes(o) && p.O.dorf ? (o === 'saline' ? V.ober || p.O.saline : p.O.dorf) : p.O[o] || p.O.dorf);
    this.L = p.leute.map((q, i) => { const h = wohnt(q.ort, i), r = (n) => zuf(q.s * 0.013 + n), w = r(1) * 6.28, d = 4 + 0.4 * (h.R || 10) * r(2), heim = this._platz({ x: h.x + Math.sin(w) * d, z: h.z + Math.cos(w) * d }, q.art === 'krake'); return { ...q, n: gross(makeName((q.s * 31 + 7) >>> 0, 2)), heim, frueh: 5.7 + 1.6 * r(3), spaet: 17.2 + 1.7 * r(4), zuBett: 20.4 + 2.2 * r(5), r1: r(6), x: heim.x, z: heim.z, yaw: r(7) * 6.28, v: 0, W: null, k: 0, wT: 0, ziel: null, fig: null }; }); for (const q of this.L) this._setzHin(q);
  }
  raeume() { for (const q of this.L) this._weg(q); this.L = []; }
  dispose() { this.raeume(); this.stoff?.dispose(); this.stoff = null; for (const m of this.trachten?.values() || []) m.dispose(); this.trachten = null; }
  titel(q) { const B = BERUF[q.b] || ['', '', '', '']; return getLanguage() === 'de' ? `${q.n}, ${B[q.art === 'f' ? 1 : 0]}` : `${q.n}, ${B[q.art === 'f' ? 3 : 2]}`; }
  /** Trockene, ebene Stelle nahe bei q; unter Wasser einfach der Grund */
  _platz(q, nass = false) { const h = this.R.h, sea = this.R.sea; if (nass) return { ...q }; for (let i = 0; i < 24; i++) { const a = i * 2.4, d = i * 0.8, x = q.x + Math.sin(a) * d, z = q.z + Math.cos(a) * d; if (h(x, z) > sea + 0.8) return { x, z }; } return { ...q }; }

  // ─────────────────────────────────────────────────────────────────── Der Tag ──
  /** Wo soll dieser Mensch zu dieser Stunde sein? { x, z, tut } */
  soll(q, uhr) {
    const zwei = this.R.zwei?.soll(q, uhr); if (zwei) return zwei; // solange es um ihre Geschichte geht (zwei.js)
    const { O } = this.R.p, F = this.R.folge(), V = this.R.p.viertel.find((v) => v.art === 'markt'), treff = q.volk === 'meer' ? O.meer : q.ort === 'dorf' || q.ort === 'bruch' ? O.dorf : V || O.hafen || O.dorf; if (uhr < q.frueh || uhr > q.zuBett) return { ...q.heim, tut: 'schlaf' }; const kreis = (o, r) => { const w = zuf(q.i * 3.1) * 6.28; return { x: o.x + Math.sin(w) * r, z: o.z + Math.cos(w) * r }; };
    if ((uhr > 12 && uhr < 13.1) || (uhr > q.spaet && uhr < q.zuBett)) return { ...kreis(treff, 4.4 + 1.6 * q.r1), tut: 'rast', zu: treff };
    if (q.b === 'mueller') { if (F.kanal) return { x: O.muehle?.x + 2.6 || q.arbeit.x, z: O.muehle?.z + 3.4 || q.arbeit.z, tut: 'arbeit', zu: O.muehle }; if (F.dienst && this.R.rast) return { ...kreis(this.R.rast, 5.4), tut: 'arbeit', zu: this.R.rast }; const hin = Math.floor(uhr * 0.55 + q.r1 * 2) % 2; return hin ? { x: O.dorf.x + 3.6, z: O.dorf.z + 2.4, tut: 'traegt', zu: O.dorf } : { x: this.R.wasserstelle.x, z: this.R.wasserstelle.z, tut: 'traegt' }; }
    if (q.b === 'brunnenwart') { const o = F.dienst && this.R.rast ? this.R.rast : O.dorf; return { x: o.x + 3.7 * Math.sin(1.1), z: o.z + 3.7 * Math.cos(1.1), tut: 'arbeit', zu: o }; } if (q.b === 'haendler' && O.dorf) { const hin = Math.floor(uhr / 5.2 + q.r1) % 2; return hin ? { ...kreis(O.dorf, 6), tut: 'traegt', zu: O.dorf } : { ...kreis(treff, 4), tut: 'traegt', zu: treff }; }
    if (q.b === 'fischer') { const S = this.R.p.viertel.find((v) => v.art === 'pfahl'); if (S) return { ...this._platz({ x: S.x + (q.i % 2 ? 22 : -20), z: S.z - 14 }), tut: 'arbeit', zu: S }; } if (q.b === 'bootsbauer' || q.b === 'seiler') { const S = this.R.p.viertel.find((v) => v.art === 'werft'); if (S) return { ...kreis(S, q.b === 'seiler' ? 7 : 4), tut: 'arbeit', zu: S }; } if (q.b === 'waerter' && O.turm) return { ...kreis(O.turm, 8), tut: 'arbeit' }; if (q.b === 'salzsieder' && O.saline) return { ...kreis(O.saline, 9), tut: 'arbeit', zu: O.saline }; if (q.b === 'steinmetz' && O.bruch) return { ...kreis(O.bruch, 5 + q.i % 3), tut: 'arbeit', zu: O.bruch }; if (q.b === 'hirte' && O.weide) return { ...kreis(O.weide, 7), tut: 'arbeit', zu: O.weide }; if (q.b === 'bauer' && O.acker) return { x: O.acker.x + 6 * q.r1 + (q.i % 2) * 9, z: O.acker.z + 5, tut: 'arbeit' }; if (q.b === 'toepfer') return { ...kreis(O.dorf, 13), tut: 'arbeit', zu: O.dorf }; return { ...q.arbeit, tut: 'arbeit' };
  }
  _setzHin(q) { const s = this.soll(q, this.R.uhr); q.x = s.x; q.z = s.z; q.ziel = s; q.W = null; q.v = 0; if (s.zu) q.yaw = Math.atan2(s.zu.x - q.x, s.zu.z - q.z); }

  frame(dt, L, nah) {
    const P = this.R.S.app.player.pos, uhr = this.R.uhr, sp = this.R.S.spiel; this.t += dt; for (const q of this.L) { const d = (q.d = Math.hypot(q.x - P.x, q.z - P.z)); if (d > 210) { if ((q.wT -= dt) < 0) { q.wT = 3 + 2 * q.r1; this._setzHin(q); } continue; } if ((q.wT -= dt) < 0) { q.wT = 1.6 + q.r1; const s = this.soll(q, uhr); if (!q.ziel || weit(s, q.ziel) > 1.2 || s.tut !== q.ziel.tut) { q.ziel = s; q.W = weit(q, s) > 1.5 ? (q.art !== 'krake' && route(this.R.p.netz, q, s)) || [[q.x, q.z], [s.x, s.z]] : null; q.k = 1; } } this._geh(q, dt, P, sp.redet?.wohner === q); }
    if ((this._zT = (this._zT || 0) - dt) < 0) { this._zT = 0.5; this._waehle(P); }
    for (const q of this.L) { const f = q.fig; if (!f) continue; const y = q.art === 'krake' ? this.R.h(q.x, q.z) + 0.15 : this._boden(q); f.root.position.set(q.x, y, q.z); f.root.rotation.y = q.yaw; q.y = y; const eile = q.d > 34 ? (this._n = (this._n || 0) + 1) % 2 : 0; if (!eile) f.update(q.d > 34 ? dt * 2 : dt, { mode: q.v < 0.12 ? 'idle' : 'walk', speed: q.v, turn: 0, night: this.R.place.dunkel || 0 }); if (!q.kleid && f.figure && !f.figure.mannequin) this._zieheAn(q); if (q.d < 3.4 && Math.abs(P.y - y) < 3) nah.push({ x: q.x, y: y + 1, z: q.z, r: 3.2, was: 'rgReden', tu: () => this.R.rede(q) }); }
  }
  _boden(q) { const S = this.R.S, y = (S.place.boden || this.R.h)(q.x, q.z),          // die gezeichneten Dreiecke, nicht die Formel dahinter
    D = S.place.collision?.deckAt?.(q.x, q.z, (q.y ?? y) + 1.3); return Number.isFinite(D) && D > y ? D : Math.max(y, this.R.sea - 0.2); }
  _geh(q, dt, P, redet) {
    let v = 0; const nahe = q.d < 3.2; if (nahe || redet) { const z = Math.atan2(P.x - q.x, P.z - q.z); q.yaw += WINKEL(z - q.yaw) * Math.min(1, dt * 4); } else if (q.W) { let Z = q.W[q.k]; while (Z && Math.hypot(Z[0] - q.x, Z[1] - q.z) < 0.9) Z = q.W[++q.k]; if (!Z) { q.W = null; } else { const seite = 0.55 * (q.r1 > 0.5 ? 1 : -1), l = Math.hypot(Z[0] - q.x, Z[1] - q.z) || 1, dx = (Z[0] - q.x) / l, dz = (Z[1] - q.z) / l, last = q.k >= q.W.length - 2 ? 0 : seite, zx = dx - dz * last * 0.12, zz = dz + dx * last * 0.12; v = SCHRITT * (0.9 + 0.24 * q.r1) * (q.ziel?.tut === 'traegt' ? 0.86 : 1); q.x += zx * v * dt; q.z += zz * v * dt; q.yaw += WINKEL(Math.atan2(zx, zz) - q.yaw) * Math.min(1, dt * 5); if (q.d < 30) { const o = { x: q.x, z: q.z }; this.R.S.bauh.schieb?.(o, 0.35, q.y ?? 0, (q.y ?? 0) + 1.7); q.x = o.x; q.z = o.z; } } } else if (q.ziel?.zu) q.yaw += WINKEL(Math.atan2(q.ziel.zu.x - q.x, q.ziel.zu.z - q.z) - q.yaw) * Math.min(1, dt * 1.5);
    q.v += (v - q.v) * Math.min(1, dt * 6);
  }

  // ─────────────────────────────────────────────────────────────── Zu sehen sein ──
  _waehle(P) {
    const st = this.R.S.app.engine.level, n = st === 'low' ? 3 : st === 'high' ? 9 : 6, unter = P.y < this.R.sea - 1.2, fort = this.R.S.app.genesis?.filmWohner, da = this.L.filter((q) => (q.ziel?.tut !== 'schlaf' || q.W) && !fort?.has(q.i)).filter((q) => (q.art === 'krake' ? q.d < 46 && (unter || q.d < 14) : q.d < (q.fig ? 86 : 74))).sort((a, b) => a.d - b.d).slice(0, n); for (const q of this.L) { const soll = da.includes(q); if (soll && !q.fig) this._zeig(q); else if (!soll && q.fig && (q.lang = (q.lang || 0) + 1) > 6) this._weg(q); else if (soll) q.lang = 0; }
  }
  _zeig(q) { const S = this.R.S, st = S.app.engine.level; try { q.fig = q.art === 'krake' ? createAvatarNow({ look: { figure: 'krake' }, remote: true, shadow: false, quality: 'low', jetpack: false }) : createPedestrian({ quality: st, figure: FIGUR[q.art][q.s % 2], seed: q.s % 97, shadow: st === 'high' }); } catch (e) { console.info('[genesis] Bewohner', e?.message || e); q.fig = null; return; } q.kleid = q.art === 'krake' ? [] : null; q.lang = 0; S.app.engine.scene.add(q.fig.root); }
  _weg(q) { if (!q.fig) return; for (const g of q.kleid || []) g.dispose?.(); q.kleid = null; q.fig.dispose?.(); q.fig.root.removeFromParent(); q.fig = null; }

  /**
   * Die Kleidung der Figuren ist von heute. Hier wird sie umgefärbt: Falten, Nähte und Schatten des Bilds bleiben, die Farbe kommt aus der Tracht –
   * Hose, Gurt, Kittel, Ärmel. Wo Haut ist, bleibt alles, wie es war. Kostet keinen Zeichenbefehl, nur vier Bytes je Punkt
   */
  _tracht(q, F, M) {
    const m = F.meshes.body, g0 = m.geometry, P = g0.attributes.position, n = P.count, A = new Uint8Array(n * 4), T = TUCH[q.volk] || TUCH.kalk, c = (x) => { const k = new THREE.Color(x).convertLinearToSRGB(); return [k.r * 255, k.g * 255, k.b * 255]; }, kittel = c(T[q.s % T.length]), hemd = c([0xd8ccb0, 0xc7b894, 0xb9b2a0, 0xe0d8c4][q.s % 4]), hose = c([0x5a4a36, 0x4a4438, 0x6a5a44, 0x3e3a34][(q.s >> 2) % 4]), gurt = c(0x3a2a1a), stiefel = c(0x44321f), e = (M.arm.y + 0.08) / 1.485, taille = 0.985 * e, hx = M.hand.x - M.arm.x, hy = M.hand.y - M.arm.y, l2 = hx * hx + hy * hy; for (let i = 0; i < n; i++) { const x = -Math.abs(P.getX(i)), y = P.getY(i), s = ((x - M.arm.x) * hx + (y - M.arm.y) * hy) / l2, arm = x < M.arm.x + 0.02 && s > 0.02; let f = null; if (arm) f = s < 0.94 ? (q.s % 3 ? hemd : kittel) : null; else if (y > M.arm.y + 0.085 && x > -0.085) f = null; else if (y > taille + 0.03) f = kittel; else if (y > taille - 0.025) f = gurt; else if (y > taille - 0.17) f = kittel; else if (y > 0.3) f = hose; else f = stiefel; if (f) { A[i * 4] = f[0]; A[i * 4 + 1] = f[1]; A[i * 4 + 2] = f[2]; A[i * 4 + 3] = 235; } }
    const g = new THREE.BufferGeometry(); for (const [k, v] of Object.entries(g0.attributes)) g.setAttribute(k, v); g.setIndex(g0.index); g.boundingSphere = g0.boundingSphere; g.setAttribute('aTr', new THREE.BufferAttribute(A, 4, true)); m.geometry = g; const id = q.fig.look.figure, alt = m.material; if (!(this.trachten ||= new Map()).has(id)) { const x = new THREE.MeshStandardMaterial({ map: alt.map, normalMap: alt.normalMap, roughness: 0.95, metalness: 0 }); if (!alt.map) alt.userData.ready?.then(() => { x.map = alt.map; x.needsUpdate = true; }); patchMaterial(x, { key: 'gen-tracht', vertexPars: 'attribute vec4 aTr; varying vec4 vTr;', vertexBegin: '#include <begin_vertex>\nvTr = aTr;', fragmentPars: 'varying vec4 vTr;', fragmentColor: '{ float l = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11)); vec3 t = vTr.rgb * vTr.rgb; diffuseColor.rgb = mix(diffuseColor.rgb, t * clamp(0.32 + 2.6 * l, 0.2, 1.7), vTr.a); }' }); this.trachten.set(id, x); } m.material = this.trachten.get(id); q.kleid.push({ dispose() { for (const k of Object.keys(g0.attributes)) g.deleteAttribute(k); g.setIndex(null); g.dispose(); } });
  }
  /** Rock, Hut und Werkzeug: Netze in Körperachsen (Meter, Füße im Ursprung), jedes hängt an einem Knochen */
  _zieheAn(q) {
    this.stoff ||= patchMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, side: THREE.DoubleSide }), { key: 'gen-kleid' }); const F = q.fig.figure, skel = F.meshes?.body?.skeleton; q.kleid = []; if (!skel) return; const lage = (n) => { const b = F.bone(n), M = b && new THREE.Matrix4().copy(skel.boneInverses[skel.bones.indexOf(b)]).invert(); return M ? new THREE.Vector3().setFromMatrixPosition(M) : new THREE.Vector3(0, 1.4, 0); }, M = { kopf: lage('Bip01_Head'), arm: lage('Bip01_R_UpperArm'), hand: lage('Bip01_R_Hand') }, T = kleider(q, M); this._tracht(q, F, M); for (const [knochen, g] of Object.entries(T)) { const b = F.bone(knochen); if (!b) { g.dispose(); continue; } const h = new THREE.Group(); h.matrixAutoUpdate = false; h.matrix.copy(skel.boneInverses[skel.bones.indexOf(b)]); const m = new THREE.Mesh(g, this.stoff); m.castShadow = this.R.S.app.engine.level === 'high'; h.add(m); b.add(h); q.kleid.push(g); }
  }
}

/** Sammelt Grundkörper mit Farbe in ein Netz */
class Naht {
  constructor() { this.p = []; this.n = []; this.c = []; }
  rein(g, f, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const M = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z), G = (g.index ? g.toNonIndexed() : g).applyMatrix4(M), P = G.attributes.position, N = G.attributes.normal, F = new THREE.Color(f); for (let i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); const k = 0.9 + 0.1 * Math.sin(P.getY(i) * 60 + P.getX(i) * 40); this.c.push(F.r * k, F.g * k, F.b * k); } g.dispose(); return this; }
  /** Fläche f(u, v) → [x, y, z] */
  tuch(f, farbe, n = 8, m = 6) { const g = new THREE.PlaneGeometry(1, 1, n, m), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const q = f(P.getX(i) + 0.5, 0.5 - P.getY(i)); P.setXYZ(i, q[0], q[1], q[2]); } g.computeVertexNormals(); return this.rein(g, farbe); }
  netz() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return g; }
}
/** M: Lage von Kopf, Oberarm und Hand in der Bindehaltung; daran passen sich Hut, Kittel und Werkzeug an */
function kleider(q, M) {
  const F = TUCH[q.volk] || TUCH.kalk, f = F[q.s % F.length], saum = F[(q.s + 1) % F.length], K = new Naht(), S = new Naht(), H = new Naht(), B = new Naht(), { sin, cos, PI } = Math, zyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n, 1), da = { K: 0, S: 0, H: 0, B: 0 };
  if (q.art === 'f' && q.s % 5 < 3) { B.tuch((u, v) => { const w = u * 2 * PI, k = 0.165 + 0.1 * v ** 0.8 + 0.012 * v * sin(w * 9); return [sin(w) * k * 1.08, 0.985 - 0.42 * v, cos(w) * k + 0.004]; }, saum, 36, 5); da.B = 1; } // Rock
  const hut = { bauer: 'stroh', hirte: 'stroh', salzsieder: 'stroh', mueller: 'kappe', fischer: 'wetter', waerter: 'kappe', bootsbauer: 'kappe', steinmetz: 'tuch', toepfer: 'tuch', brunnenwart: 'filz', haendler: 'filz', seiler: 'tuch' }[q.b] || 'tuch', y = 0.13;
  if (hut === 'stroh') { K.rein(zyl(0.27, 0.285, 0.012, 20), 0xc9a860, 0, y, 0.005); K.rein(zyl(0.092, 0.118, 0.1, 16), 0xc9a860, 0, y + 0.052, 0); K.rein(zyl(0.12, 0.121, 0.024, 16), saum, 0, y + 0.018, 0); } else if (hut === 'filz') { K.rein(zyl(0.17, 0.18, 0.012, 18), 0x4a3c2c, 0, y, 0.005); K.rein(zyl(0.085, 0.112, 0.13, 14), 0x4a3c2c, 0, y + 0.066, 0); K.rein(zyl(0.114, 0.114, 0.022, 14), saum, 0, y + 0.018, 0); } else if (hut === 'wetter') { K.rein(zyl(0.1, 0.125, 0.1, 14), 0xb8902c, 0, y + 0.045, 0); K.tuch((u, v) => { const w = u * 2 * PI, l = 0.055 + (cos(w) < 0 ? 0.075 * -cos(w) : 0); return [sin(w) * (0.125 + l * v), y - 0.005 - 0.055 * v, cos(w) * (0.125 + l * v)]; }, 0xb8902c, 20, 2); } else { const c = hut === 'kappe' ? 0x5a4634 : saum; K.rein(new THREE.SphereGeometry(0.126, 14, 8, 0, 2 * PI, 0, PI * 0.5), c, 0, y - 0.02, -0.005); if (hut === 'kappe') K.rein(zyl(0.1, 0.1, 0.012, 14), c, 0, y - 0.012, 0.075, 0.12); else K.tuch((u, v) => [(u - 0.5) * 0.19 * (1 - 0.3 * v), y - 0.02 - 0.17 * v, -0.115 - 0.03 * v], c, 4, 3); } da.K = 1;
  if (q.b === 'mueller' || q.b === 'brunnenwart') { S.rein(zyl(0.022, 0.022, 1.28, 8), 0x7a6248, 0, 1.49, -0.06, 0, 0, PI / 2); for (const e of [-1, 1]) { for (const d of [-0.1, 0.1]) S.rein(zyl(0.005, 0.005, 0.72, 4), 0x9a8458, e * 0.6 + d * 0.5, 1.13, -0.06, 0, 0, d * 0.7); S.rein(zyl(0.135, 0.105, 0.24, 14), 0x7a5e40, e * 0.6, 0.66, -0.06); S.rein(new THREE.TorusGeometry(0.134, 0.008, 5, 16), 0x3a3a3c, e * 0.6, 0.74, -0.06, PI / 2); } } else if (q.b === 'hirte') { H.rein(zyl(0.014, 0.017, 1.75, 7), 0x6a5238, 0, 0, 0); H.rein(new THREE.TorusGeometry(0.075, 0.012, 6, 12, PI * 1.3), 0x6a5238, 0.07, 0.87, 0); da.H = 1; } else if (q.b === 'haendler' || q.b === 'bauer') { S.rein(new THREE.SphereGeometry(0.21, 12, 9), 0xb7a27c, 0, 1.24, -0.27); S.rein(new THREE.TorusGeometry(0.07, 0.014, 5, 10), 0x9a8458, 0, 1.44, -0.24, PI / 2.3); } else if (['steinmetz', 'bootsbauer'].includes(q.b)) { H.rein(zyl(0.013, 0.015, 0.36, 7), 0x7a6248, 0, -0.1, 0); H.rein(new THREE.BoxGeometry(0.13, 0.055, 0.06), 0x4a4a4e, 0, 0.09, 0); da.H = 1; } else if (q.b === 'seiler' || q.b === 'fischer') S.rein(new THREE.TorusGeometry(0.19, 0.028, 6, 20), 0x9a8458, 0.06, 1.2, 0.02, 0.2, 0.3, 0.6);
  const k = K.netz(), e = (M.arm.y + 0.08) / 1.485, aus = { Bip01_Head: k }; k.translate(M.kopf.x, M.kopf.y, M.kopf.z + 0.034); if (S.p.length) { const s = S.netz(); s.scale(1, e, 1); aus.Bip01_Spine2 = s; } if (da.B) { const b = B.netz(); b.scale(1, e, 1); aus.Bip01_Pelvis = b; } void f; if (da.H) { const g = H.netz(); g.translate(M.hand.x - 0.075, M.hand.y - 0.055, M.hand.z + 0.02); aus.Bip01_R_Hand = g; } return aus;
}
