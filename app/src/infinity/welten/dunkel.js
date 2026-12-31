// Die Dunkelküste: dieselbe Bucht, neun Meter tiefer. Das Meer ist fort und hängt über den Stegen.
//
//   Hinunter    bei Ebbe unter Oles Steg, durch eine Klappe
//   Zurück      jederzeit: die Leiter im Haus, der Strand (wer durch das hängende Meer steigt, ist oben) oder die Taste „Heimweg“
//   Gesetze     Was oben über den Steg ging, geht unten noch einmal. Ein Ding im Weg hält es auf (dunkelhaus.js)
//               Eine Glocke antwortet auf das, was oben mit der anderen geschah (dunkelglocke.js)
//               Ein Schatten braucht ein Licht und ein Ding. Sind meine beiden Lichter aus, zeigt er, wo das dritte steht (dunkelsaal.js)
//               Die Horcher hören, sie sehen nicht. Was sie von mir wissen, haben sie gehört oder einander zugeklopft (dunkelwesen.js)
//               Ein Hof räumt sich um: Was darin geschieht, entwirft GENESIS selbst, und sie prüft vorher, ob man es lösen kann (dunkelhof.js)
//   Bleibt      Jede Folge steht mit ihrer Ursache im Heft und wirkt oben weiter: ein Stuhl auf dem Steg, ein Satz von Marit, ein zweiter Teller
//   Stärke      ruhig · unheimlich · Albtraum. Ändert Tempo, Nähe und Stille, nie die Regeln. Pause hält alles an

import * as THREE from '../../../vendor/three.min.js';
import { bus } from '../../core/events.js';
import { extendStrings, getLanguage, t } from '../../ui/i18n.js';
import { atmo } from '../../render/atmosphere.js';
import { Dunkelklang } from './dunkelklang.js';
import { Dunkelhaus } from './dunkelhaus.js';
import { Dunkelsaal } from './dunkelsaal.js';
import { Dunkelglocke } from './dunkelglocke.js';
import { Dunkelwesen } from './dunkelwesen.js';
import { Dunkelfolgen } from './dunkelfolgen.js';
import { Dunkelhof } from './dunkelhof.js';
import { Oberweg } from './spurweg.js';
import { lies, schreibe } from '../fach.js';

export const DUNKEL = 'w90000', TIEFER = 9, HANG = 12.4;
extendStrings({
  de: { idHinunter: 'Unter den Steg steigen', idHinauf: 'Die Leiter hinauf', idTitel: 'Dunkelküste', idUnter: 'Das Meer hängt über dir.', idEbbe: 'Die Ebbe hat unter Oles Steg einen Weg freigelegt.', idPfahl: 'Auf die Ebbe warten', idUfer: 'Du steigst durch die Brandung und bist wieder oben.', idLinks: 'Linkes Auge', idRechts: 'Rechtes Auge', idHeim: 'Heimweg' },
  en: { idHinunter: 'Climb down below the pier', idHinauf: 'Up the ladder', idTitel: 'Dark Coast', idUnter: 'The sea hangs above you.', idEbbe: 'Low tide has uncovered a way below Ole’s pier.', idPfahl: 'Wait for low tide', idUfer: 'You climb through the surf and are up again.', idLinks: 'Left eye', idRechts: 'Right eye', idHeim: 'Way home' },
});
const klemm = (x, a, b) => (x < a ? a : x > b ? b : x), glatt = (a, b, x) => { const q = klemm((x - a) / (b - a), 0, 1); return q * q * (3 - 2 * q); }, warte = (ms) => new Promise((r) => setTimeout(r, ms)), FACH = 'terra.infinity.dunkel'; export const STAERKEN = ['ruhig', 'unheimlich', 'albtraum'];
/** Grundrisse der beiden Häuser im Maß ihres Stegs (hofbau.js: ein Feld 2,2 m) */
export const HAUS = { b: 7, h: 15, j0: 7, j1: 14, tueren: [['w', 2.2]], fenster: [['w', 6.6], ['w', 12.4], ['o', 1.4], ['o', 11.4], ['s', -3.6], ['s', 3.6], ['n', -4.2]], innen: [[true, -7.7, 7.7, 9.1, [{ m: -4.6, b: 1.15, u: 0, o: 2.16 }]], [false, -1.1, 9.1, 2.4, [{ m: 7, b: 1.15, u: 0, o: 2.16 }]]], stellt: [['leiter', 5.2, 4.2], ['bank', -6.9, 6.4, 0.22, 1.0], ['bord', 2.1, 1.7, 0.17, 0.95, 3], ['herd', 0.4, 15.7, 0.62, 0.45], ['tisch', 4.4, 13.2, 0.75, 0.75]], lampen: [[5.2, 2.35, 5.4, [1, 0.72, 0.42], 7, 0.75]] };
export const SAAL = { b: 5, h: 9, j0: 3, j1: 8, tueren: [['o', 4.4], ['w', -1.2]], fenster: [['n', 0, 1.0, 1.05, 0.9], ['w', 6.6]], innen: [[true, -5.5, 5.5, 1.2, [{ m: -4.1, b: 1.15, u: 0, o: 2.16 }, { m: 0, b: 1.1, u: 1.15, o: 1.85 }]]], stellt: [['tisch', 0, 6.4, 0.6, 1.9], ['bord', 5.2, 8.2, 0.16, 1.0, 4], ['herd', 3.6, -2.7, 0.7, 0.45]], lampen: [] };

export class Dunkelwelt {
  constructor(app) {
    this.app = app; this.klang = new Dunkelklang(app); this.oben = new Oberweg(app); this.b = null; this.t = 0; const j = this._lies(); this.s = { ort: null, staerke: 1, heft: [], haus: {}, glocke: {}, saal: {}, war: 0, ...(j || {}) }; this.haus = new Dunkelhaus(this); this.saal = new Dunkelsaal(this); this.glocke = new Dunkelglocke(this); this.wesen = new Dunkelwesen(this); this.hof = new Dunkelhof(this); this.folgen = new Dunkelfolgen(this);
    bus.on('dinge:betreten', ({ fach }) => { if (fach !== 'dunkel') this._raeume(); });
  }
  get I() { return this.app.infinity; } get spiel() { return this.app.genesis?.spiel || null; } get S() { return this.spiel?.schoepf || null; } get hier() { return this.S?.place?.welt === DUNKEL; } get de() { return getLanguage() === 'de'; }
  /** Welches Auge ist offen? [links, rechts], 1 offen, 0 zugehalten */
  get auge() { return this.I.augen.deckt; }
  /** Boden zum Gehen: Grund, Dielen, Bohlen; max: höchstens so hoch */
  boden(x, z, max = null) { const p = this.place, h = p.h(x, z), d = p.collision.deckAt?.(x, z, max ?? h + 1.2); return Number.isFinite(d) && d > h ? d : h; }
  /** Wer mitkommt */
  get gast() { const n = this.glocke.folgt; return n ? this.glocke.P[n] : null; }
  gastSitzt(Z) { const n = this.glocke.folgt; if (!n) return; const q = this.am(this.s.ort.A, Z.x, Z.z); this.glocke.setze(n, q); }
  get stufe() { return klemm(this.s.staerke | 0, 0, 2); }
  /** Eigenes Maß eines Hauses → Welt. o: { x, z, d } */
  am(o, x, z) { const c = Math.cos(o.d), s = Math.sin(o.d); return { x: o.x + x * c + z * s, z: o.z - x * s + z * c }; }
  innen(o, x, z) { const c = Math.cos(o.d), s = Math.sin(o.d), dx = x - o.x, dz = z - o.z; return [dx * c - dz * s, dx * s + dz * c]; }
  /** Die Stelle der Klappe, oben und unten dieselbe */
  get klappe() { const G = this.s.ort?.G; return G ? this.am(G, 5.2, 4.2) : null; }

  // ─────────────────────────────────────────────────────────────────────────── Oben ──
  _merkeOrte() { const G = this.I.steg?.b, A = this.I.anleger?.b; if (!G || !A || this.s.ort) return; const q = (b) => ({ x: b.x, z: b.z, d: b.d, y: b.y }); this.s.ort = { G: q(G), A: q(A) }; this.sichere(); }
  _oben(dt) {
    this._merkeOrte(); const O = this.s.ort; if (!O) return; if (!this._R) this._R = { haus: { x: O.G.x, z: O.G.z, d: O.G.d, y: O.G.y, hx: 7.7, hz: 16.5 }, saal: { x: O.A.x, z: O.A.z, d: O.A.d, y: O.A.y, hx: 5.5, hz: 9.9 } }; const ole = this.I.steg.ole, L = []; if (ole) L.push({ ort: 'haus', x: ole.x, z: ole.z }); for (const q of this.I.anleger.L || []) if (q.phase === 'geht' || q.phase === 'durch') { L.push({ ort: 'saal', x: q.x, z: q.z }); break; } this.oben.frame(dt, this._R, L);
    const P = this.app.player.pos, k = this.klappe, E = this.I.flut.ebbe; if (k) { const d = Math.hypot(P.x - k.x, P.z - k.z); if (E && !this._ebbe && d < 60) this.spiel.sage?.(t('idEbbe'), 6000); } this._ebbe = E; this.haus.oben(dt); this.folgen.frame(dt);
  }
  hinunter(wo = this.klappe) { const W = this.welt(); if (!W || !wo) return false; this.oben.sichere(); const P = this.app.player.pos, zw = this.S.region?.zwei?.S?.glocke; this.s.von = { x: wo.x, z: wo.z }; this.s.oben = { glocke: zw ? { ende: zw.ende || null, schlag: zw.schlag | 0, wahr: zw.wahr | 0, weg: zw.weg || null } : null, uhr: this.I.flut.uhr }; const v = Math.hypot(wo.x - this.klappe.x, wo.z - this.klappe.z) < 1.5 ? this.am(this.s.ort.G, 5.2, 5.1) : wo; /* vor der Leiter, nicht in ihr: dort stieß der Kopf an die Sprossen */ this.s.war++; W.an = { x: v.x, z: v.z, be: Math.PI - (this.s.ort.G.d + Math.PI / 2) }; void P; this.sichere(); return this.S.welten.hinein(W, { still: true }); }
  async hinauf(wie = 'leiter') { const P = this.app.player.pos, k = this.klappe, O = this.s.ort.G, w0 = this.S.welten.finde('w0'), _h = this.hof.inHand, wo = wie === 'ufer' ? { x: P.x, z: P.z } : this.am(O, 0, -20.4); /* vor dem Steg, auf festem Land */ if (_h) { this.I.dinge.loslassen(); this.hof._heim(false); this.spiel.sage?.(t('ioZurueck'), 5000); } this.sichere(); const ok = await this.S.welten.hinein(w0, { still: true, wo: { ...wo, be: wie === 'ufer' ? this.app.rig.bearing : Math.PI - O.d } }); if (ok) { void k; bus.emit('dunkel:oben', { wie }); } return ok; }

  // ────────────────────────────────────────────────────────────────────────── Unten ──
  welt() { if (this.W) return this.W; if (!this.s.ort) return null; const k = this.klappe; return (this.W = { i: DUNKEL, a: ['dunkelkueste'], s: 4711, n: { de: 'Dunkelküste', en: 'Dark Coast' }, d: [], neu: 0, b: 0, eigen: 1, an: { x: k.x, z: k.z, be: 0 }, akte: { i: DUNKEL, ebene: 0, eltern: 'w0', probe: 'dunkel' }, bereite: (S, p) => this.bereite(S, p), ankunft: () => this.angekommen() }); }
  /** Der Grund: Unter den Häusern und in der Gasse ist er eben, sonst wie oben */
  _flur() { const { G, A } = this.s.ort, yG = G.y - 3.05 + TIEFER - 0.05, yA = A.y - 3.05 + TIEFER - 0.05, F = [[G, -8.6, 8.6, -2, 17.4, yG], [A, -6.4, 6.4, -9.4, 10.8, yA]], T = this.turm, Ho = Dunkelhof.ort(this); F.push([Ho, -6.6, 6.6, -3.4, 14.4, this.yH - 0.06]); return (x, z, y) => { let k = 0, s = 0, m = 0; for (const [o, x0, x1, z0, z1, h] of F) { const [u, v] = this.innen(o, x, z), d = Math.hypot(Math.max(x0 - u, 0, u - x1), Math.max(z0 - v, 0, v - z1)), q = 1 - glatt(0, 7, d); if (q > 0) { s += q * q * h; k += q * q; m = Math.max(m, q); } } { const [u, v] = this.innen(G, x, z), d = Math.hypot(Math.max(-29 - u, 0, u + 8), Math.max(Math.abs(v - 1) - 2.6, 0)), q = 1 - glatt(0, 6, d); if (q > 0) { s += q * q * (yG * (u + 29) + yA * (-8 - u)) / 21; k += q * q; m = Math.max(m, q); } } { const d = Math.hypot(x - T.x, z - T.z), q = 1 - glatt(4.4, 9, d); if (q > 0) { s += q * q * T.y; k += q * q; m = Math.max(m, q); } } return k ? y + (s / k - y) * m : y; }; }
  /** Der Boden des Hofs: so hoch wie der Weg daneben */
  get yH() { return this.s.ort.G.y - 3.05 + TIEFER - 0.32; }
  get turm() { if (this._turm) return this._turm; const G = this.s.ort.G, q = this.am(G, -17, 31); return (this._turm = { ...q, d: Math.atan2(G.x - q.x, G.z - q.z) + 0.26, y: -4.6 + TIEFER }); }
  async bereite(S, place) {
    this._raeume(); const { app } = this, B = S.spiel.bauh, O = this.s.ort, I = this.I; this.place = place; place.infinityName = 'dunkel'; I.traeger.betritt(place); const f = this._flur(), m = this.am(O.G, -10, 8), gr = { x: m.x, z: m.z, y: 0, R: 46, B: 2, inf: 1, eben: true, eb: { flur: f }, g: { was: 'frei' } }; B.fluren = [gr]; B._grund(); place.terrain.neuIm(gr.x, gr.z, 50);
    const setz = (n, g, o, y, R) => { let b = B.s.L.find((q) => q.w === DUNKEL && q.name0 === n); if (!b) b = B.setze({ g: { v: 2, s: 7, gross: 1, hoch: 1, schlank: 1, frei: 1, licht: 1, ...g }, x: o.x, z: o.z, d: o.d, name: n, von: 'GENESIS' }); b.g = { ...b.g, ...g }; b.kurz = 1; b.f = 1; b.e = 1; b.name0 = n; b.R = R; b.x = o.x; b.z = o.z; b.d = o.d; b.y = y; return b; }, T = this.turm;
    this.b = setz('Haus unter der Brandung', { was: 'unterhaus', haus: { ...HAUS, art: 'haus' } }, O.G, O.G.y - 3.05 + TIEFER, 20); this.bS = setz('Speisesaal', { was: 'unterhaus', haus: { ...SAAL, art: 'saal' } }, O.A, O.A.y - 3.05 + TIEFER, 14); this.bT = setz('Unter dem Leuchtturm', { was: 'kopfturm' }, T, T.y + 0.07, 6);
    // Die Gasse: vom Haus zum Saal eben, zum Turm mit dem Grund hinab
    const h = place.h, G = O.G, zu = (x, z, y = 0.02) => { const q = this.am(G, x, z); return [x, z, h(q.x, q.z) + y - (O.G.y + TIEFER)]; }, L1 = [[-8.2, 2.2], [-12, 2], [-16, 1.2], [-20, 0.2], [-24, -0.9], [-28.8, -1.4]].map(([x, z]) => zu(x, z)), L2 = [[-17, 2.6], [-17.6, 7], [-17, 12], [-17.4, 17], [-17, 22], [-17, 26.6]].map(([x, z]) => zu(x, z)), licht = (x, z, f, r, s) => [...zu(x, z), f, r, s].map((v, i) => v), M = (x, z, hx, hz, ho, d = 0) => { const q = zu(x, z); return [x, z, q[2], hx, hz, ho, d]; };
    this.bG = setz('Versunkene Gasse', { was: 'gasse', gasse: { hub: 3.4, L: L1, br: 1.5, lichter: [licht(-11.6, 4.3, [0.5, 0.85, 0.8], 7, 0.5), licht(-22.4, 1.9, [0.5, 0.85, 0.8], 7, 0.5)], mauern: [M(-13, -2.6, 3.2, 0.22, 1.5), M(-22, -5.2, 3.6, 0.22, 1.9, 0.2), M(-11.4, 7.6, 0.24, 2.6, 1.3)] } }, G, O.G.y + TIEFER - 3.4, 32); this.bH = setz('Weg hinab', { was: 'gasse', gasse: { hub: 6.8, L: L2, br: 1.25, lichter: [licht(-14.9, 9.6, [0.5, 0.85, 0.8], 7, 0.5), licht(-19.3, 18.4, [0.5, 0.85, 0.8], 7, 0.5), licht(-14.6, 27.4, [0.55, 0.8, 0.9], 8, 0.6)], mauern: [M(-21.6, 9.6, 0.24, 2.3, 1.6), M(-12.8, 16, 0.24, 2.2, 1.1), M(-22, 22, 1.8, 0.22, 1.2, 0.5)] } }, G, O.G.y + TIEFER - 6.8, 36);
    { const Ho = Dunkelhof.ort(this); this.bH2 = setz('Der Hof', { was: 'wechselhof' }, Ho, this.yH, 16); const L3 = [[-17.4, 13.2], [-20, 13.8], [-22.6, 14.3], [-24.4, 14.6]].map(([x, z]) => zu(x, z)); setz('Weg zum Hof', { was: 'gasse', gasse: { hub: 4.6, L: L3, br: 1.1, lichter: [licht(-22.2, 17.3, [0.55, 0.85, 0.8], 6, 0.45)] } }, G, O.G.y + TIEFER - 4.6, 28); }
    this.yF = O.G.y - 3.05 + TIEFER; this.yS = O.A.y - 3.05 + TIEFER; this.yT = T.y + 0.07; this._himmel(); const F = app.player, kam = this.wieder === 'kammer' ? this.hof._stand() : null, a = kam || this.W.an, ya = kam ? kam.y : this.yF; this.wieder = null; const hin = () => { F.spawn(a.x, a.z, ya, a.be, 'walk'); F.pos.y = ya; app.rig.snap(F); app.rig.bearing = a.be; }; hin(); const da = (b) => { const R = B.R.get(b.i); return !!(R?.fest?.neu || R?.nah?.fest?.neu); }; for (let i = 0; i < 110; i++) { if ([this.b, this.bS, this.bT, this.bH2].every(da)) break; await warte(150); hin(); } hin(); this.uhr = 0; this.klang.brandung(true); this.haus.betritt(); this.saal.betritt(); this.glocke.betritt(); this.wesen.betritt(); this.hof.betritt(); this.hof._horcher(); bus.emit('dunkel:unten', { mal: this.s.war });
  }
  angekommen() { this.spiel?.titelText?.(t('idTitel'), t('idUnter')); }
  /** Das hängende Meer: eine einzige Fläche, von unten gesehen */
  _himmel() {
    const g = new THREE.PlaneGeometry(560, 560, 1, 1); g.rotateX(Math.PI / 2); this.UH = { uT: { value: 0 }, uAn: { value: 1 } }; this.meer = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.UH, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, vertexShader: 'varying vec3 vW; void main() { vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: `precision highp float; varying vec3 vW; uniform float uT; uniform float uAn;
vec2 h2(vec2 p) { p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3))); return fract(sin(p) * 43758.5453); }
float netz(vec2 p, float t) { vec2 i = floor(p), f = fract(p); float a = 8.0, b = 8.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(float(x), float(y)), o = h2(i + g); o = 0.5 + 0.42 * sin(t + 6.2831 * o); float d = length(g + o - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; }
void main() { float d = length(vW.xz - cameraPosition.xz), n = exp(-d * d / 5200.0); if (n < 0.01) discard; vec2 p = vW.xz; p += 1.6 * vec2(sin(p.y * 0.11 + uT * 0.21), cos(p.x * 0.09 - uT * 0.17)); float w = 0.5 + 0.5 * sin(p.x * 0.047 + p.y * 0.031 - uT * 0.26 + 1.7 * sin(p.y * 0.021 + uT * 0.07)), a = netz(p * 0.33 + 0.5 * vec2(sin(p.y * 0.4 + uT * 0.5), cos(p.x * 0.37 - uT * 0.44)), uT * 0.5), b = netz(p * 0.74 + 7.0, -uT * 0.62), k = pow(1.0 - smoothstep(0.0, 0.42, a), 3.4) * 0.8 + pow(1.0 - smoothstep(0.0, 0.36, b), 4.0) * 0.45; k *= 0.25 + 0.95 * w * w; vec3 c = mix(vec3(0.0025, 0.012, 0.017), vec3(0.008, 0.043, 0.05), w) + vec3(0.03, 0.105, 0.105) * k; gl_FragColor = vec4(c * uAn, n * 0.93); }` })); this.meer.renderOrder = 3; this.meer.frustumCulled = false; this.app.engine.scene.add(this.meer);
  }
  _raeume() { if (this.meer) { this.meer.removeFromParent(); this.meer.geometry.dispose(); this.meer.material.dispose(); this.meer = null; } this.folgen.raeume(); this.haus.raeume(); this.saal.raeume(); this.glocke.raeume(); this.wesen.raeume(); this.hof.raeume(); this.klang.weg(); this.I.augen.deckt = [1, 1]; this.I.augen.matt = 1; const B = this.spiel?.bauh; if (B?.fluren) B.fluren = null; this.b = null; this.place = null; }

  frame(dt) {
    this._hud(); const p = this.spiel?.place; if (p?.welt === 'w0') { this._oben(dt); return; } if (!this.b || p !== this.place || !this.hier) return; if (this.app.state !== 'world' || this.S.welten.geht) return; dt = Math.min(dt, 0.1); this.t += dt; this.uhr += dt; const P = this.app.player.pos, cam = this.app.engine.camera.position; this.UH.uT.value = this.t; this.meer.position.set(cam.x, HANG + 0.12 * Math.sin(this.t * 0.37), cam.z);
    // Wer durch die Brandung steigt, ist oben
    if (P.y > HANG - 1.1 && !this._geht && this.uhr > 3) { const [u, v] = this.innen(this.s.ort.G, P.x, P.z); if (v < -18) { this._geht = true; this.spiel.sage?.(t('idUfer'), 5000); this.hinauf('ufer').finally(() => { this._geht = false; }); return; } void u; }
    this.haus.frame(dt); this.saal.frame(dt); this.glocke.frame(dt); this.wesen.frame(dt); this.hof.frame(dt); this.klang.frame(dt, { laut: this.imHaus ? 0.7 : 1, still: Math.max(this.haus.still || 0, this.saal.drin ? 0.86 : 0) });
  }
  /** Im Film (mitschnitt.js): Alles steht schon an seiner Stelle, hier wird nur gezeichnet */
  film(dt) { if (this.el && !this.el.hidden) this.el.hidden = true; if (!this.b || !this.hier) return; this.t += dt; const cam = this.app.engine.camera.position; this.UH.uT.value = this.t; this.meer.position.set(cam.x, HANG + 0.12 * Math.sin(this.t * 0.37), cam.z); this.haus.film(dt); this.saal._zeichne(); this.glocke._zeichne(); this.wesen._male(); if (this.hof.G) this.hof._zeichne(dt); this.klang.frame(dt, { laut: 0.8, still: this.saal.drin ? 0.86 : 0 }); }
  /** Zwei Tasten, um ein Auge zuzuhalten. Nur hier unten und nur, wenn sie leuchten */
  _hud() {
    const an = !!this.b && this.hier && this.app.state === 'world' && (this.I.augen.leuchtet || this.auge[0] < 1 || this.auge[1] < 1); if (!an) { if (this.el && !this.el.hidden) this.el.hidden = true; return; } if (!this.el) { const e = (this.el = document.createElement('div')); e.className = 'if-zuhalten'; [0, 1].forEach((i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'round'; b.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M3 12c3-5 6-7 9-7s6 2 9 7c-3 5-6 7-9 7s-6-2-9-7z"/><circle cx="12" cy="12" r="2.6"/><path class="zu" d="M4 20 20 4"/></svg>'; b.addEventListener('click', () => { this.auge[i] = this.auge[i] < 0.5 ? 1 : 0; this._hudT = null; }); e.append(b); }); (document.getElementById('hud') || document.body).append(e); }
    if (this.el.hidden) this.el.hidden = false; const T = `${this.auge}${this.de}`; if (T !== this._hudT) { this._hudT = T; [...this.el.children].forEach((b, i) => { b.setAttribute('aria-pressed', this.auge[i] < 0.5 ? 'true' : 'false'); b.setAttribute('aria-label', `${t(i ? 'idRechts' : 'idLinks')}: ${this.auge[i] < 0.5 ? (this.de ? 'zu' : 'closed') : this.de ? 'offen' : 'open'}`); }); }
  }
  /** Stehe ich im Haus unter der Brandung? */
  get imHaus() { if (!this.b) return false; const P = this.app.player.pos, [u, v] = this.innen(this.s.ort.G, P.x, P.z); return Math.abs(u) < 7.7 && v > -1.1 && v < 16.5 && P.y < this.yF + 2.6; }
  nah(nah) {
    const P = this.app.player.pos, k = this.klappe; if (!k) return; if (this.spiel?.place?.welt === 'w0') { const d = Math.hypot(P.x - k.x, P.z - k.z); if (this.I.flut.ebbe && d < 2.2 && P.y < this.s.ort.G.y - 0.6) nah.push({ x: k.x, y: P.y + 0.6, z: k.z, r: 2.2, was: 'idHinunter', tu: () => this.hinunter() }); this.haus.nahOben(nah); this.folgen.nah(nah); return; } if (!this.b || !this.hier) return;
    if (Math.hypot(P.x - k.x, P.z - k.z) < 1.5 && P.y < this.yF + 1.5) nah.push({ x: k.x, y: P.y + 1, z: k.z, r: 1.5, was: 'idHinauf', tu: () => this.hinauf('leiter') }); this.haus.nah(nah); this.saal.nah(nah); this.glocke.nah(nah); this.hof.nah(nah); this.wesen.nah();
  }
  /** Ein Satz fürs Heft: was geschah und warum. Dieselbe Kennung steht nur einmal da */
  schreib(k, satz, warum = '') { if (this.s.heft.some((q) => q.k === k)) return false; this.s.heft.push({ k, satz, warum, t: Date.now(), stufe: this.stufe }); if (this.s.heft.length > 80) this.s.heft.shift(); this.sichere(); bus.emit('dunkel:heft', { k }); return true; }
  // ── Verläufe: sichern, zurückholen, mit einer anderen Entscheidung neu beginnen ──
  verlaeufe() { try { const L = JSON.parse(localStorage.getItem(`${FACH}.verlaeufe`) || '[]'); return Array.isArray(L) ? L.filter((v) => v && typeof v.n === 'string' && v.s) : []; } catch { return []; } }
  _dinge(neu) { const k = 'terra.infinity.dinge/dunkel'; if (neu === undefined) { if (this.I.dinge.fach === 'dunkel') this.I.dinge.sichere(true); return localStorage.getItem(k); } if (neu === null) localStorage.removeItem(k); else localStorage.setItem(k, neu); return null; }
  sichereVerlauf(n = null) { const L = this.verlaeufe(), H = this.s.heft.length, z = new Date(); L.push({ n: n || `${z.toLocaleString(this.de ? 'de-DE' : 'en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}, ${H} ${this.de ? 'Einträge im Heft' : 'notes'}`, t: Date.now(), s: JSON.parse(JSON.stringify(this.s)), dinge: this._dinge() }); while (L.length > 6) L.shift(); try { localStorage.setItem(`${FACH}.verlaeufe`, JSON.stringify(L)); } catch { /* kein Platz: die alten bleiben */ } return this.verlaeufe().length; }
  async _anders(tu) { const unten = this.hier; if (unten) await this.hinauf('leiter'); tu(); this.sichere(); return true; }
  /** Der alte Verlauf wird vorher gesichert, nichts geht verloren */
  neuBeginnen() { this.sichereVerlauf(); return this._anders(() => { this.s = { ...this.s, heft: [], haus: {}, glocke: {}, saal: {}, war: 0, hof: this.s.hof ? { ...this.s.hof, E: null, auf: 0, geschafft: [], folgen: {}, kennt: 0 } : undefined }; this._dinge(null); }); }
  holeVerlauf(i) { const v = this.verlaeufe()[i]; if (!v) return Promise.resolve(false); return this._anders(() => { this.s = { ...this.s, ...v.s, ort: this.s.ort }; this._dinge(v.dinge ?? null); }); }
  setzeStaerke(n) { this.s.staerke = klemm(n | 0, 0, 2); this.sichere(); }
  sichere() { schreibe(FACH, { v: 1, ...this.s }); }
  _lies() { try { const { j } = lies(FACH, (q) => (q.v === 1 ? q : null)); if (!j) return null; const gut = (o) => o && ['x', 'z', 'd', 'y'].every((k) => Number.isFinite(o[k])); if (!gut(j.ort?.G) || !gut(j.ort?.A)) j.ort = null; j.heft = (Array.isArray(j.heft) ? j.heft : []).filter((q) => q && typeof q.k === 'string' && typeof q.satz === 'string').slice(-80); for (const k of ['haus', 'glocke', 'saal']) if (!j[k] || typeof j[k] !== 'object') j[k] = {}; if (j.hof && (typeof j.hof !== 'object' || !Array.isArray(j.hof.A) || !j.hof.bilanz || !Array.isArray(j.hof.geschafft))) delete j.hof; return j; } catch { return null; } }
}
void atmo;
