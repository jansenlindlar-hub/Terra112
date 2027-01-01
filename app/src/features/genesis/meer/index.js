// Die Unterwasserwelt von GENESIS: Riffe, Seegraswiesen, Tangwälder, Leuchtgärten, Bauwerke am Grund und alles, was dazwischen schwimmt.
//
// Wo was steht, folgt aus dem Ort, wie an Land: Der Grund (grund.js) sagt, ob hier Riff, Wiese oder Tangwald ist, eine feste Zufallsfolge je Feld setzt die
// Stöcke. Nichts wird gespeichert. Gezeichnet wird je Sorte mit einem Befehl, nah genau, dann grob, weit weg nur noch als bunter Stein; unter Wasser sieht man
// ohnehin keine sechzig Meter weit. Von oben schimmert dasselbe Riff durch das klare Wasser (../wasser.js), dann nur, was flach genug liegt.
//
// Die Netze baut ein eigener Faden (werk.js) aus der Startzahl der Welt, ihrem Farbklang und den Meeresarten, die GENESIS erfunden hat. Wächst sein Bestand,
// werden Riffe dichter und bunter, und es kommen Orte dazu (orte.js). Die Schattierer werden im Voraus übersetzt, solange niemand taucht.
//
// Für die übrige App: leid (krankes Riff, Süßwasserfahne), orte (Liste zum Entdecken), schiebe (woran man sich stößt), gast (player.js meldet hier, wer taucht), ebne (Grund unter Bauwerken).

import { Ruhe } from '../../../core/faeden.js';
import { KLEIN } from '../../../core/geraet.js';
import * as THREE from '../../../../vendor/three.min.js';
import { atmo } from '../../../render/atmosphere.js';
import { setzeLeid } from '../../../render/leid.js';
import { stroemung } from '../../../render/stroemung.js';
import { voraus } from '../../../render/vorwaermen.js';
import { farbklang } from '../farbklang.js';
import { bauwerk, stelle } from './bauten.js';
import { palette } from './formen.js';
import { leben } from './grund.js';
import { setzeLichtungen, wachsen } from './lichtung.js';
import { Meeresorte } from './orte.js';
import { meerU, riffStoff } from './stoffe.js';
import { Tiere, erfunden } from './tiere.js';
import { GAERTEN, STOECKE, teile } from './werk.js';

/** Geschwindigkeit des Wassers an einer Stelle, dieselbe für Gras, Tang, Schwebstoffe und lose Bänder (render/stroemung.js; im Schattierer: STROM_GLSL · terraStroemung) */
export { stroemung } from '../../../render/stroemung.js';

const Z = 16, G = 8, REC = 13, klemm = (x, a, b) => (x < a ? a : x > b ? b : x), { sin, cos, max, min, hypot, floor, ceil, round, sqrt } = Math;
const wurf = (a, b, c) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 2147483647); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
// Sorten: nah und grob bis [m], Sicht unter Wasser und von oben [m], Höchstzahl nah, grob, fern · hart: Hindernis (Anteil am Halbmesser), dicht: wie viele Netze
const SORTEN = [
  { name: 'stock', dicht: STOECKE, nah: 9, grob: 25, weit: 60, oben: 84, max: [5, 24, 150], hart: 0.6 }, { name: 'garten', dicht: GAERTEN, nah: 6.5, grob: 21, weit: 34, oben: 34, max: [9, 56, 0], hart: 0 }, { name: 'glut', dicht: 1, nah: 7, grob: 40, weit: 44, oben: 0, max: [10, 60, 0], hart: 0 },
  { name: 'brocken', dicht: 1, nah: 0, grob: 0, weit: 46, oben: 60, max: [0, 0, 90], hart: 0.8 }, { name: 'tang', dicht: 1, nah: 17, grob: 58, weit: 58, oben: 70, max: [70, 190, 0], hart: 0 },
], [STOCK, GARTEN, GLUT, BROCKEN, TANG] = SORTEN.keys(), GRAS_MAX = 1700, GRAS_WEIT = 38, BAUZEIT = 135;
/** Je Halbmeter Breite: Stücke, die ganz vorn in der Liste stehen, werfen Schatten in die enge Karte (render/engine.js); alle übrigen sind zu weit weg */
const VOR = (r, m) => { m.alle = m.count; m.count = min(m.count, m.nah); }, NACH = (r, m) => { m.count = m.alle; };

export class Meer {
  /** @param {object} o { engine, scene, h: (x, z) → Höhe, roh: dieselbe ohne ebene Plätze, sea, start: Ankunft, frei } */
  constructor({ engine, scene, h, roh = h, sea = 0, start = { x: 0, z: 0 }, frei = null }) {
    this.engine = engine; this.h = h; this.roh = roh; this.sea = sea; this.start = start; this.freiAn = frei; this.gruppe = new THREE.Group(); this.gruppe.visible = false; scene.add(this.gruppe); this.stoff = riffStoff(); this.ton = { value: Array.from({ length: 8 }, () => new THREE.Vector3(0.5, 0.5, 0.5)) };
    const q = engine.level === 'low' ? 0.5 : engine.level === 'high' ? 1.15 : 1; this.menge = q; this.S = []; for (const s of SORTEN) for (let i = 0; i < s.dicht; i++) this.S.push({ s, i, nah: null, grob: null, n: 0, g: 0 }); this.fern = null; this.gras = null; this.felder = new Map(); this.wiesen = new Map(); this.werke = new Map(); this.roheWerke = new Map(); this.nr = 0; this.wartet = []; this.taucher = null; this.unten = false; this._at = new THREE.Vector3(1e9, 0, 0); this._d = new THREE.Vector3(); this._vor = new THREE.Vector3(); this._f = new THREE.Frustum(); this._m = new THREE.Matrix4(); this._k = new THREE.Sphere(); this.stats = { stoecke: 0, gras: 0, tris: 0 }; this.t = 0; this.fehlen = 0; this.schmutzig = true;
    /** Krankes Riff und Süßwasser im Meer, höchstens vier Stellen: [{ x, z, r, krank: 0…1, truebe: 0…1 }]. Gilt ab dem nächsten Bild, auch wenn nur ein Wert darin geändert wird (render/leid.js) */
    this.leid = [];
    /** Lichtungen am Grund: Kreise [{ x, z, r }], in denen weder Korallen noch Gras noch Tang wachsen und kein Ort des Meeres steht (lichtung.js). Neu setzen oder anhängen; bemerkt wird beides */
    this.frei = [];
  }

  // ───────────────────────────────────────────────────────────── Neuer Stand ──

  /** Übernimmt einen Schnappschuss der Welt: Farben, Meeresarten, Reichtum. Netze werden nur neu gebaut, wenn sich daran etwas geändert hat */
  setze(snap) {
    const q = farbklang(snap), arten = snap.arten.filter((a) => a.reich === 'meer'), pflanzen = arten.filter((a) => a.dom === 'form' && a.lod?.index?.length), wesen = arten.filter((a) => a.dom === 'wesen' && a.mesh?.index?.length).sort((a, b) => (b.changed || 0) - (a.changed || 0)), reich = klemm(0.45 + ((snap.epoch || 0) - 1195) / 9000 + (arten.length - 20) / 70, 0.3, 1);
    const sig = [snap.seed, q.bluete.toFixed(3), q.ton2.toFixed(3), round(reich * 8), ...pflanzen.map((a) => a.id)].join(); this.reich = reich;
    if (this.landSig !== snap.land.glsl || !this.o) { this.landSig = snap.land.glsl; this._neuesLand(snap); } else if (round(reich * 8) !== round(this.o.reich * 8)) this._neuesLand(snap);
    { const w = wesen[0], key = w ? w.id : ''; if (key !== this.riese) { this.riese = key; this._riese = w; } }
    if (sig === this.sig) return; this.sig = sig; this.auftrag = { nr: ++this.nr, seed: snap.seed | 0, reich, q: { bluete: q.bluete, ton2: q.ton2, gras: q.gras, ton: q.ton }, arten: pflanzen.slice(0, 7).map((a) => ({ p: a.lod.position, n: a.lod.normal, c: a.lod.color, i: a.lod.index, h: a.height, r: a.radius })) };
    const P = palette(this.auftrag.q, this.auftrag.seed); [...P.reihe.slice(0, 5), P.reihe[6], P.glut[0], { b: [0.55, 0.66, 0.74] }].forEach((f, i) => { const c = f.b || f; this.ton.value[i].set(c[0], c[1], c[2]); }); this._bestelle(this.auftrag);
  }
  _neuesLand(snap) { this.o = new Meeresorte({ h: this.roh, sea: this.sea, seed: snap.seed | 0, x: this.start.x, z: this.start.z, reich: this.reich, frei: this.freiAn }); for (const id of [...this.werke.keys()]) this._abriss(id); this.felder.clear(); this.wiesen.clear(); this.schmutzig = true; if (this.tiere) this.tiere.orte = this.o; }

  /** Orte zum Entdecken: { id, art, name, x, z, tiefe } – art: 'riff', 'tang', 'bogen', 'grotte', 'wrack', 'ruine', 'glut', 'wal'. Die Liste füllt sich in den ersten Sekunden, von der Ankunft nach außen */
  get orte() { return this.o?.alle || []; }
  /** Ist die Suche nach Orten abgeschlossen? nahFertig: wenigstens rings um die Ankunft */
  get orteFertig() { return !!this.o?.fertig; }
  get nahFertig() { return !this.o || this.o.fertig || this.o.offen[0][2] > 900; }
  /** Die Stelle an einem Ort, an der etwas zu finden sein könnte (Mitte der Grotte, Bauch des Wracks …): { x, y, z } */
  ziel(o) { const p = stelle(o), q = p?.ziel || [0, 0.4, 0], c = cos(o.dreh), s = sin(o.dreh); const x = o.x + q[0] * c + q[2] * s, z = o.z - q[0] * s + q[2] * c; return { x, y: this.h(x, z) + (p ? q[1] : 0.4), z }; }
  /** Strömung an dieser Stelle, jetzt oder zur Zeit t → [vx, vz] in m/s */
  stroemung(x, z, t) { return stroemung(x, z, t); }
  ebne(x, z, y) { return this.o ? this.o.ebne(x, z, y) : y; }

  // ──────────────────────────────────────────────────────────── Netze holen ──

  _faden() {
    (this.ruhe ||= new Ruhe(() => { if (this.w) { this.w.terminate(); this.w = undefined; } }, KLEIN ? 40e3 : 240e3)).an(); if (this.w !== undefined) return this.w; try { this.w = typeof Worker === 'undefined' ? null : new Worker(new URL('./werk.js', import.meta.url), { type: 'module', name: 'meer' }); } catch { this.w = null; }
    if (this.w) { this.w.onmessage = ({ data: m }) => { this.ruhe.an(); this.wartet.push(m); }; this.w.onerror = (e) => { console.info('[genesis] Riffwerk:', e.message || e); this.w?.terminate(); this.w = null; this._selbst(); }; } return this.w;
  }
  _bestelle(A) { this.offen = (this.offen || []).filter((x) => x.bau && !A.bau ? false : !(A.bau ? x.bau?.id === A.bau.id : !x.bau)); this.offen.push(A); const w = this._faden(); if (w) w.postMessage(A); else this._selbst(); }
  /** Ohne eigenen Faden: dieselbe Liste, je Bild ein Netz */
  _selbst() { this.liste = [...(this.liste || []), ...(this.offen || []).flatMap((A) => (A.bau ? [[A.nr, A.bau.id, () => bauwerk(A.bau, palette(A.q, A.seed))]] : teile(A).map(([n, f]) => [A.nr, n, f])))]; this.offen = []; }
  _hole() {
    if (this.liste?.length && !this.wartet.length) { const [nr, name, f] = this.liste.shift(); let netz = null; try { netz = f(); } catch (e) { console.info('[genesis] Meer', name, e?.message || e); } this.wartet.push({ nr, name, netz }); }
    const m = this.wartet.shift(); if (!m) return; if (!m.netz) return; if (m.name.startsWith('meer_')) { this.roheWerke.set(m.name, m.netz); return; } if (m.nr !== this.nr) return; this._netz(m.name, m.netz); this.schmutzig = true;
  }
  _geo(r) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(r.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(r.n, 4, true)); g.setAttribute('color', new THREE.BufferAttribute(r.c, 4, true)); g.setAttribute('aW', new THREE.BufferAttribute(r.w, 4, true)); g.setIndex(new THREE.BufferAttribute(r.i, 1)); return g; }
  _inst(r, n, alt, schatten = false) {
    const m = new THREE.InstancedMesh(this._geo(r), this.stoff, max(1, n)); m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max(1, n) * 3), 3); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.instanceColor.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.visible = false; m.frustumCulled = false; m.receiveShadow = true; m.max = n; m.nah = 0; m.tris = r.i.length / 3; m.rad = r.rad; m.hoch = r.hoch; if (schatten) { m.castShadow = true; m.onBeforeShadow = VOR; m.onAfterShadow = NACH; }
    if (alt) { this.gruppe.remove(alt); alt.geometry.dispose(); alt.dispose(); } this.gruppe.add(m); if (!this._warm) { this._warm = true; this._bereite([m, new THREE.Mesh(m.geometry, this.stoff)]); } return m;
  }
  /** Übersetzt die Schattierer dieser Netze nebenher. Solange noch einer fehlt, bleibt das Meer unsichtbar, statt das Bild anzuhalten (ein Bauwerk ist kein Schwarm gleicher Stücke und braucht seinen eigenen) */
  _bereite(L) { for (const m of L) { const p = voraus(this.engine, m); if (p) { this.fehlen++; p.finally(() => { this.fehlen--; }); } } }
  _netz(name, r) {
    const T = (this.tiere ||= new Tiere({ engine: this.engine, gruppe: this.gruppe, h: this.h, sea: this.sea, orte: this.o, ton: this.ton })), q = this.menge; if (['fisch', 'qualle', 'rochen', 'schildkroete', 'wal'].includes(name)) { T.netz(name, r); const m = { fisch: T.fische, qualle: T.qualle }[name]?.m; if (m) this._bereite([m]); return; }
    if (name === 'fern') { this.fern = this._inst(r, round(SORTEN[STOCK].max[2] * q), this.fern); return; } if (name === 'gras') { this.gras = this._inst(r, round(GRAS_MAX * q), this.gras); return; }
    const [, sorte, nr, f] = /^([a-z]+?)(\d?)(F?)$/.exec(name), S = this.S.find((x) => x.s.name === sorte && x.i === Number(nr || 0)); if (!S) return; if (sorte === 'brocken') { S.nah = this._inst(r, round(S.s.max[2] * q), S.nah, true); return; } const k = f ? 'grob' : 'nah'; S[k] = this._inst(r, round(S.s.max[f ? 1 : 0] * q), S[k], sorte === 'stock');
  }

  // ───────────────────────────────────────────────────────────── Verteilen ──

  /** Ein Feld von 16 m besiedeln. Je Stück: x, y, z, Größe, Drehung, Normale x, z, Sorte (Nummer in S), Ton r, g, b, Halbmesser, Höhe */
  _saee(cx, cz) {
    const { h, sea, reich } = this, A = [], L = {}; let k = 0; const r = () => wurf(cx, cz, 5000 + k++), x0 = cx * Z, z0 = cz * Z; if (sea - min(h(x0, z0), h(x0 + Z, z0), h(x0, z0 + Z), h(x0 + Z, z0 + Z), h(x0 + Z / 2, z0 + Z / 2)) < 0.9) return new Float32Array(0);
    const setz = (x, z, art, i, s, R, H, sink, y = h(x, z)) => { const e = 0.8, nx = (h(x - e, z) - h(x + e, z)) / (2 * e), nz = (h(x, z - e) - h(x, z + e)) / (2 * e), l = 1 / sqrt(1 + nx * nx + nz * nz), t = 0.72 + 0.5 * r(), w = (r() - 0.5) * 0.36; let nr = 0; while (this.S[nr].s !== SORTEN[art] || this.S[nr].i !== i) nr++; A.push(x, y - sink, z, s, r() * 6.2832, nx * l, nz * l, nr, t * (1 + w), t, t * (1 - w), R, H); };
    const probe = (n, f) => { for (let j = 0; j < n; j++) { const x = x0 + r() * Z, z = z0 + r() * Z, y = h(x, z), T = sea - y, a = r(), b = r(), c = r(); if (T < 1.1 || !wachsen(x, z, 1.1)) continue; if (this.freiAn && !this.freiAn(x, z, 1.5)) continue; const s = hypot(h(x + 2, z) - y, h(x, z + 2) - y) / 2; f(x, z, T, s, leben(x, z, T, s, L), a, b, c); } }, dicht = 0.62 + 0.38 * reich;
    probe(10, (x, z, T, s, L, a, b, c) => { const p = L.riff * dicht * (1 - 0.6 * klemm(s - 0.9, 0, 1)); if (a > p) { if (a > 0.93 && T > 3) setz(x, z, BROCKEN, 0, 0.5 + 1.5 * b * b, 1.1, 0.7, 0.25 + s * 0.4); return; } const g = min(0.6 + 0.85 * b * b + 0.25 * a, (T - 0.7) / 2.5); if (g < 0.36) return; setz(x, z, STOCK, floor(c * STOECKE), g, 2.1, 1.7, 0.1 + 0.5 * s * g); });
    probe(17, (x, z, T, s, L, a, b, c) => { if (T > 19) { if (a < 0.28 + 0.62 * L.tief * dicht) setz(x, z, GLUT, 0, 0.6 + 0.9 * b, 1, 0.8, 0.05); return; } const p = 0.85 * L.riff * dicht + 0.10 * (1 - L.gras) * (1 - 0.7 * L.rinne); if (a < p) setz(x, z, GARTEN, floor(c * GAERTEN), min(0.55 + 0.75 * b, (T - 0.4) / 1.2), 0.9, 0.8, 0.06); });
    probe(14, (x, z, T, s, L, a, b) => { if (a < L.tang * 0.9) setz(x, z, TANG, 0, klemm(T * (0.62 + 0.34 * b), 2.5, 17), 0.2, 1, 0.05); else if (a > 0.985 && L.tief > 0.2) setz(x, z, BROCKEN, 0, 1 + 2.4 * b, 1.1, 0.7, 0.5 + s * 0.6); });
    return Float32Array.from(A);
  }
  /** Ein Feld Seegras: Büschel in fester Folge, deren Anfang schon gleichmäßig verteilt ist. x, y, z, Höhe, Drehung, Ton */
  _wiese(cx, cz) {
    const { h, sea } = this, x0 = cx * G, z0 = cz * G, A = [], L = {}, n = 175, s1 = wurf(cx, cz, 31), s2 = wurf(cx, cz, 47); { const T = sea - h(x0 + G / 2, z0 + G / 2); if (T < 0.7 || T > 15) return new Float32Array(0); } let mehr = 0; const M = []; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const x = x0 + i * 4, z = z0 + j * 4, T = sea - h(x, z); const g = leben(x, z, T, 0, L).gras; M.push(g); mehr = max(mehr, g); } if (mehr < 0.05) return new Float32Array(0);
    for (let k = 0; k < n; k++) { const u = (s1 + k * 0.7548776662) % 1, v = (s2 + k * 0.569840291) % 1, w = (k * 0.6180339 + s1 * 3) % 1, a = u * 2, b = v * 2, i = min(1, floor(a)), j = min(1, floor(b)), p = a - i, q = b - j, g = (M[j * 3 + i] * (1 - p) + M[j * 3 + i + 1] * p) * (1 - q) + (M[j * 3 + i + 3] * (1 - p) + M[j * 3 + i + 4] * p) * q; if (w > g * 1.1) continue; const x = x0 + u * G, z = z0 + v * G, y = h(x, z), T = sea - y; if (T < 0.8 || !wachsen(x, z, 0.2) || (this.freiAn && !this.freiAn(x, z, 0.3))) continue; A.push(x, y - 0.04, z, min(0.42 + 0.62 * w, T * 0.6), w * 40, 0.72 + 0.5 * ((k * 0.414) % 1)); } return Float32Array.from(A);
  }

  // ──────────────────────────────────────────────────────────────── Ein Bild ──

  /** Haben sich die Lichtungen geändert? Dann wächst dort alles neu, und Orte, die darin lägen, gibt es nicht */
  _lichte() {
    const L = setzeLichtungen(this.frei); if (!L.length && this._lo === this.o) return; this._lo = this.o; for (const k of L) for (const [M, z] of [[this.felder, Z], [this.wiesen, G]]) for (const [q, e] of M) if (hypot(e.x - k.x, e.z - k.z) < k.r + z) M.delete(q);
    const weg = this.o.meide(this.frei); for (const o of weg) this._abriss(o.id); if (weg.length) this.nachOrt?.(weg); this.schmutzig = true;
  }
  /** Wer taucht hier? player.js ruft das in jedem Bild @param {object} p Figur (pos, vel, hoehe, under) */
  gast(p) { this.taucher = p; }

  update(dt, cam, eilig = false) {
    setzeLeid(this.leid); if (!this.o) return; this.t += dt; if (this.t > (this._lt || 0)) { this._lt = this.t + 0.4; this._lichte(); } if (!globalThis.__auftakt?.deckt || eilig) this._hole(); if (this._riese && this.tiere?.fische) { const a = this._riese; this._riese = null; this.tiere.netz('riese', erfunden(a)); }
    const neu = this.o.suche(eilig ? 5 : 0.8, this.frei); if (neu.length) this.nachOrt?.(neu); const p = this.taucher, unter = atmo.uDive.value.x > 0.5, T = meerU.uTaucher.value; this.unten = unter; if (p) T.set(p.pos.x, p.pos.y + 0.4 * p.hoehe, p.pos.z, 0.9 + 0.55 * p.hoehe); else T.set(0, -1e4, 0, 1);
    // Fern vom Wasser ist nichts davon zu sehen
    const c = cam.position, hoch = c.y - this.sea, an = hoch < 75 && (unter || this._wasserNah(c)); this.gruppe.visible = an && !this.fehlen; if (!an) return; cam.getWorldDirection(this._d);
    this._baue(c, eilig ? 9 : 1.4); this._werke(c); if (this.tiere) this.tiere.update(dt, { P: p?.pos || c, H: p?.hoehe || 1.8, V: p?.vel || STILL, cam, blick: Math.atan2(this._d.x, -this._d.z), unten: unter, dunkel: atmo.uNight.value });
    if (this.schmutzig || this._at.distanceTo(c) > 0.9 || this._vor.dot(this._d) < 0.9965) { this.schmutzig = false; this._at.copy(c); this._vor.copy(this._d); this._sammle(cam, unter); }
  }
  /** Liegt im Umkreis von achtzig Metern Meer? Zweimal je Sekunde gefragt */
  _wasserNah(c) { if (this.t < (this._wt || 0)) return this._wn; this._wt = this.t + 0.5; this._wn = false; for (let k = 0; k < 17 && !this._wn; k++) { const r = k ? (k < 9 ? 38 : 80) : 0, a = k * 0.7854; if (this.h(c.x + r * sin(a), c.z + r * cos(a)) < this.sea - 1) this._wn = true; } return this._wn; }
  /** Fehlende Felder besiedeln, die nächsten zuerst */
  _baue(c, ms) {
    const end = performance.now() + ms, lauf = (M, z, R, f, voll) => { const n = ceil(R / z), cx = floor(c.x / z), cz = floor(c.z / z), key = `_r${z}`; if (this[key]?.n !== n) { const L = []; for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) { const d = hypot(a, b); if (d <= n + 0.5) L.push([a, b, d]); } this[key] = { n, L: L.sort((p, q) => p[2] - q[2]) }; } for (const [a, b] of this[key].L) { const k = (cx + a) * 65536 + cz + b; if (M.has(k)) continue; M.set(k, { d: f(cx + a, cz + b), x: (cx + a + 0.5) * z, z: (cz + b + 0.5) * z }); this.schmutzig = true; if (performance.now() > end) return; } if (M.size > voll) for (const [k, e] of M) if (hypot(e.x - c.x, e.z - c.z) > R + 40) M.delete(k); };
    lauf(this.felder, Z, 88, (a, b) => this._saee(a, b), 260); lauf(this.wiesen, G, GRAS_WEIT * this.menge, (a, b) => this._wiese(a, b), 260);
  }

  /** Bauwerke: im Umkreis bestellen, hinstellen, weit weg wieder abreißen */
  _werke(c) {
    if (this.t < (this._wz || 0)) return; this._wz = this.t + 0.3; for (const o of this.orte) { if (!stelle(o)) continue; const d = hypot(o.x - c.x, o.z - c.z), w = this.werke.get(o.id); if (w && d > 240) { this._abriss(o.id); continue; } if (!w && d < BAUZEIT && this.auftrag) { this.werke.set(o.id, { o, m: null, S: null }); this._bestelle({ nr: this.nr, bau: { id: o.id, art: o.art, seed: o.seed }, seed: this.auftrag.seed, q: this.auftrag.q }); } }
    for (const [id, w] of this.werke) {
      const r = this.roheWerke.get(id); if (!r || w.m) continue; this.roheWerke.delete(id); const { o } = w, y = this.h(o.x, o.z), m = new THREE.Mesh(this._geo(r), this.stoff); m.position.set(o.x, y, o.z); m.rotation.y = o.dreh; m.castShadow = m.receiveShadow = true; m.updateMatrixWorld(); m.matrixAutoUpdate = false; m.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, r.hoch / 2, 0), hypot(r.rad, r.hoch / 2 + 1)); this.gruppe.add(m); w.m = m; w.tris = r.i.length / 3;
      // Bewachsen: Gärten in alle Richtungen, wo es dunkel ist, leuchtende
      const A = [], N = [], cd = cos(o.dreh), sd = sin(o.dreh), kahl = o.art === 'wrack' ? 0.35 : o.art === 'ruine' ? 0.4 : 0.8; for (let i = 0; i < r.s.length; i += 7) { const a = wurf(i, o.seed, 1), b = wurf(i, o.seed, 2), g = wurf(i, o.seed, 3); if (a > kahl) continue; const x = r.s[i], z = r.s[i + 2], nx = r.s[i + 3], nz = r.s[i + 5], dunkel = r.s[i + 6] < 0.42 || this.sea - y > 22, nr = this.S.findIndex((q) => q.s === SORTEN[dunkel ? GLUT : GARTEN] && q.i === (dunkel ? 0 : floor(g * GAERTEN))), t = 0.8 + 0.4 * g; A.push(o.x + x * cd + z * sd, y + r.s[i + 1] - 0.06, o.z - x * sd + z * cd, (0.42 + 0.6 * b) * (o.art === 'wrack' ? 0.62 : 1), g * 6.28, nx * cd + nz * sd, -nx * sd + nz * cd, nr, t, t, t, 0.9, 0.8); N.push(r.s[i + 4]); } w.S = { d: Float32Array.from(A), x: o.x, z: o.z, ny: N }; this.schmutzig = true;
    }
  }
  _abriss(id) { const w = this.werke.get(id); if (w?.m) { this.gruppe.remove(w.m); w.m.geometry.dispose(); } this.werke.delete(id); this.roheWerke.delete(id); this.schmutzig = true; }

  /** Schreibt ein Stück in die Liste eines Netzes: aufgerichtet nach der Normale (nx, ny, nz), gedreht um w, Größe s */
  _leg(m, i, x, y, z, s, w, nx, ny, nz, r, g, b) {
    const A = m.instanceMatrix.array, o = i * 16, c = cos(w), d = sin(w); let ax = 1 - nx * nx, ay = -nx * ny, az = -nx * nz; const l = 1 / (hypot(ax, ay, az) || 1); ax *= l; ay *= l; az *= l; const bx = ay * nz - az * ny, by = az * nx - ax * nz, bz = ax * ny - ay * nx;          // a × n: rechtshändig, sonst stünde jedes Dreieck verkehrt herum und wäre im Licht schwarz
    A[o] = (ax * c + bx * d) * s; A[o + 1] = (ay * c + by * d) * s; A[o + 2] = (az * c + bz * d) * s; A[o + 3] = 0; A[o + 4] = nx * s; A[o + 5] = ny * s; A[o + 6] = nz * s; A[o + 7] = 0; A[o + 8] = (bx * c - ax * d) * s; A[o + 9] = (by * c - ay * d) * s; A[o + 10] = (bz * c - az * d) * s; A[o + 11] = 0; A[o + 12] = x; A[o + 13] = y; A[o + 14] = z; A[o + 15] = 1; const C = m.instanceColor.array, q = i * 3; C[q] = r; C[q + 1] = g; C[q + 2] = b;
  }

  /** Was ist im Bild? Von nah nach fern, damit jede Liste mit dem Nächsten beginnt */
  _sammle(cam, unter) {
    const { S, fern, gras, stats } = this, c = cam.position, f = this._f.setFromProjectionMatrix(this._m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), k = this._k, sicht = (x, y, z, r) => { k.center.set(x, y, z); k.radius = r; return f.intersectsSphere(k); }, alle = [], weit = 0.45 + 0.55 * min(1, this.engine.weitblick); let nf = 0, tris = 0, stoecke = 0;          // weit: Fehlt Leistung, gibt zuerst die Ferne nach (core/quality.js)
     for (const q of S) q.n = q.g = q.sn = q.sg = 0;
    for (const e of this.felder.values()) if (e.d.length) { const d = hypot(e.x - c.x, e.z - c.z); if (d < 100 && sicht(e.x, e.d[1], e.z, 26)) alle.push([d, e]); } for (const w of this.werke.values()) if (w.S && w.S.d.length) alle.push([hypot(w.o.x - c.x, w.o.z - c.z), w.S]); alle.sort((a, b) => a[0] - b[0]);
    for (const [, e] of alle) for (let i = 0; i < e.d.length; i += REC) {
      const D = e.d, x = D[i], y = D[i + 1], z = D[i + 2], s = D[i + 3], q = S[D[i + 7]], a = q.s, l = hypot(x - c.x, y - c.y, z - c.z), T = this.sea - y; if (l > (unter ? a.weit : T > 14 ? 0 : a.oben) * weit || !sicht(x, y + D[i + 12] * s * 0.5, z, (D[i + 11] + D[i + 12] * 0.6) * s + 0.4)) continue;
      let nx = D[i + 5], nz = D[i + 6], ny; if (e.ny) { ny = e.ny[i / REC]; const n = 1 / (hypot(nx, ny, nz) || 1); nx *= n; ny *= n; nz *= n; } else { const t = a === SORTEN[TANG] ? 0 : a === SORTEN[STOCK] ? 0.45 : 0.85; nx *= t; nz *= t; ny = sqrt(max(0.1, 1 - nx * nx - nz * nz)); }
      const legt = (m, n) => this._leg(m, n, x, y, z, s, D[i + 4], nx, ny, nz, D[i + 8], D[i + 9], D[i + 10]), nah = l < 30; if (a === SORTEN[BROCKEN]) { if (q.nah && q.n < q.nah.max) { legt(q.nah, q.n++); if (nah) q.sn = q.n; } continue; }
      if (l < a.nah + s && q.nah && q.n < q.nah.max) { legt(q.nah, q.n++); if (nah) q.sn = q.n; stoecke++; } else if (l < a.grob * weit + s && q.grob && q.g < q.grob.max) { legt(q.grob, q.g++); if (nah) q.sg = q.g; stoecke++; } else if (a.max[2] && fern && nf < fern.max) { legt(fern, nf++); stoecke++; }
    }
    const zeig = (m, n, sn = 0) => { if (!m) return; m.count = n; m.nah = sn; m.visible = n > 0; if (!n) return; tris += n * m.tris; for (const a of [m.instanceMatrix, m.instanceColor]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; } }; for (const q of S) { zeig(q.nah, q.n, q.sn); zeig(q.grob, q.g, q.sg); } zeig(fern, nf);
    // Seegras: nah dicht, dann dünner und breiter
    if (gras) { let n = 0; const R = GRAS_WEIT * this.menge * weit, L = []; for (const e of this.wiesen.values()) if (e.d.length) { const d = hypot(e.x - c.x, e.d[1] - c.y, e.z - c.z); if (d < R + 4 && sicht(e.x, e.d[1], e.z, 7)) L.push([d, e.d]); } L.sort((a, b) => a[0] - b[0]); for (const [d, D] of L) { const teil = klemm(1.12 * Math.exp(-max(0, d - 5) / 13), 0.1, 1), m = min(D.length / 6, ceil((D.length / 6) * teil)), br = 1 + 0.9 * (1 - teil), duenn = d > R - 8 ? klemm((R + 2 - d) / 10, 0.02, 1) : 1; for (let j = 0; j < m && n < gras.max; j++) { const o = j * 6, s = D[o + 3] * duenn, w = D[o + 5]; this._leg(gras, n, D[o], D[o + 1], D[o + 2], s, D[o + 4], 0, 1, 0, w, w, w); if (br > 1.02) { const A = gras.instanceMatrix.array, q = n * 16; A[q] *= br; A[q + 2] *= br; A[q + 8] *= br; A[q + 10] *= br; } n++; } } zeig(gras, n); stats.gras = n; }
    stats.stoecke = stoecke; stats.tris = tris;
  }

  // ─────────────────────────────────────────────────────────── Zusammenstoß ──

  /**
   * Schiebt einen Taucher aus Fels, Wrack und Riffstöcken, so sanft, dass kein Bild ihn versetzt. p: Ort der Füße (wird geändert, auch in der Höhe),
   * r: Halbmesser, H: Größe @returns {boolean} stieß er an?
   */
  schiebe(p, r, H = 1.8, dt = 1 / 60) {
    if (p.y > this.sea || !this.o) return false; let hit = false; const my = min(0.45 * H, 1.1), zug = 0.16 * sqrt(dt * 60);
    for (const w of this.werke.values()) {
      const { o } = w, P = stelle(o); if (!w.m || !P || hypot(p.x - o.x, p.z - o.z) > P.rad + r + 1) continue; const c = cos(o.dreh), s = sin(o.dreh), y0 = w.m.position.y; { const dx = p.x - o.x, dz = p.z - o.z, x = dx * c - dz * s, z = dx * s + dz * c, y = p.y + my - y0, d = P.dichte(x, y, z); if (d >= r) continue; const e = 0.15; let gx = P.dichte(x + e, y, z) - P.dichte(x - e, y, z), gy = P.dichte(x, y + e, z) - P.dichte(x, y - e, z), gz = P.dichte(x, y, z + e) - P.dichte(x, y, z - e); const l = hypot(gx, gy, gz); if (l < 1e-4) continue; const q = min(zug, r - d) / l; gx *= q; gy *= q; gz *= q; p.x += gx * c + gz * s; p.y += gy; p.z += -gx * s + gz * c; hit = true; }
    }
    const i0 = floor(p.x / Z), j0 = floor(p.z / Z); for (let i = i0 - 1; i <= i0 + 1; i++) for (let j = j0 - 1; j <= j0 + 1; j++) { const D = this.felder.get(i * 65536 + j)?.d; if (!D) continue; for (let k = 0; k < D.length; k += REC) { const a = this.S[D[k + 7]].s; if (!a.hart) continue; const g = D[k + 3], R = D[k + 11] * g * a.hart, hoch = D[k + 12] * g * 0.8, dx = p.x - D[k], dz = p.z - D[k + 2], l = hypot(dx, dz); if (l > R + r || p.y > D[k + 1] + hoch) continue; const seit = R + r - l, auf = D[k + 1] + hoch - p.y; if (auf < seit * 1.3) p.y += min(auf, zug * 0.6); else { const q = min(seit, zug) / max(l, 1e-3); p.x += dx * q; p.z += dz * q; } hit = true; } }
    return hit;
  }

  /** Abstand dieser Stelle zum nächsten Bauwerk [m], negativ im Fels – damit die Kamera nicht hineingerät (world/dive.js) */
  abstand(x, y, z) { let d = 9; for (const { o, m } of this.werke.values()) { const P = m && stelle(o); if (!P || hypot(x - o.x, z - o.z) > P.rad + 2) continue; const c = cos(o.dreh), s = sin(o.dreh), a = x - o.x, b = z - o.z; d = min(d, P.dichte(a * c - b * s, y - m.position.y, a * s + b * c)); } return d; }

  dispose() { this.ruhe?.halt(); setzeLeid(null); setzeLichtungen(null); this.w?.terminate(); this.w = null; this.tiere?.dispose(); for (const id of [...this.werke.keys()]) this._abriss(id); for (const m of [this.fern, this.gras, ...this.S.flatMap((q) => [q.nah, q.grob])]) if (m) { m.geometry.dispose(); m.dispose(); } this.stoff.dispose(); this.gruppe.parent?.remove(this.gruppe); this.felder.clear(); this.wiesen.clear(); meerU.uTaucher.value.set(0, -1e4, 0, 1); }
}
const STILL = { x: 0, y: 0, z: 0 };
