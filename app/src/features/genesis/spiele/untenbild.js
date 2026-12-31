// Was die Spiele unter der Erde an Dingen brauchen: eine Lore, Schienen, Balken, einen Tisch mit Brett und Lichter. Gebaut mit dem Werkzeugkasten der
// Unterwelt (unten/koerbe.js) und gemalt mit ihren Stoffen (bau.st), also mit denselben eingescannten Oberflächen und demselben Licht wie alles dort.

import * as THREE from '../../../../vendor/three.min.js';
import { Korb, STOFF } from '../unten/koerbe.js';
import { wurf } from '../unten/wuerfel.js';
import { SPUR, DS } from './gleis.js';

/** Aus den festen Feldern des Korbs ein Netz für die Grafikkarte; glas: nur die Glasflächen */
function geo(r, glas = false) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(r.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(r.n, 3, true)); g.setAttribute('aM', new THREE.BufferAttribute(r.m, 4)); g.setAttribute('aC', new THREE.BufferAttribute(r.c, 3)); g.setAttribute('aU', new THREE.BufferAttribute(r.u, 2)); g.setIndex(new THREE.BufferAttribute(glas ? r.g : r.i, 1)); g.computeBoundingSphere(); return g; }

/** Ein Ding in der Szene samt seinem Schatten. Bewegt wird es über setz(matrix) */
export class Stueck {
  /** viele: Zahl der Exemplare (dann ein Zeichenbefehl für alle) */
  constructor(bau, korb, { schatten = true, viele = 0 } = {}) {
    this.bau = bau; this.S = bau.engine.scene; this.netze = []; this.sch = []; const r = korb.roh ? korb.roh() : korb, neu = (g, m) => { const q = viele ? new THREE.InstancedMesh(g, m, viele) : new THREE.Mesh(g, m); q.matrixAutoUpdate = false; q.frustumCulled = !viele; if (viele) { q.count = 0; q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); } return q; };
    for (const glas of [false, true]) { if (!(glas ? r.g : r.i).length) continue; const g = geo(r, glas), m = neu(g, glas ? bau.st.glas : bau.st.ding); if (glas) m.renderOrder = 4; this.S.add(m); this.netze.push(m); if (!glas && schatten && bau.sch) { const d = neu(g, bau.sch.stoff); if (viele) d.instanceMatrix = m.instanceMatrix; bau.S2.add(d); this.sch.push(d); } } this.dreiecke = r.i.length / 3 + r.g.length / 3; this.setz(new THREE.Matrix4());
  }
  setz(m) { for (const q of [...this.netze, ...this.sch]) { q.matrix.copy(m); q.matrixWorld.copy(m); } return this; }
  /** Exemplar i an diese Stelle */
  stell(i, m) { for (const q of this.netze) q.setMatrixAt(i, m); }
  zahl(n) { for (const q of [...this.netze, ...this.sch]) { q.count = n; q.visible = n > 0; } for (const q of this.netze) q.instanceMatrix.needsUpdate = true; }
  zeig(an) { for (const q of [...this.netze, ...this.sch]) q.visible = an; }
  weg() { for (const q of this.netze) { this.S.remove(q); q.geometry.dispose(); q.dispose?.(); } for (const q of this.sch) { this.bau.S2.remove(q); } this.netze = []; this.sch = []; }
}

const ROST = STOFF.rost, HOLZ = STOFF.holz, DIELE = STOFF.dielen;

/** Die Lore: ein genieteter Trog auf vier Rädern, vorn eine Laterne. Oberkante der Schienen bei y = 0, vorn ist +z */
export function lore(w = 0.37) {
  const B = new Korb(); for (const z of [-0.46, 0.46]) { B.zug([[-0.5, 0.17, z, 0.03], [0.5, 0.17, z, 0.03]], ROST, { ecken: 7, w }); for (const s of [-1, 1]) { B.zug([[s * (SPUR - 0.055), 0.17, z, 0.17], [s * (SPUR + 0.035), 0.17, z, 0.17]], ROST, { ecken: 16, w: w + z }); B.zug([[s * (SPUR - 0.085), 0.17, z, 0.2], [s * (SPUR - 0.055), 0.17, z, 0.2]], ROST, { ecken: 16, w }); } }
  for (const s of [-1, 1]) B.kiste(s * 0.34, 0.27, 0, 0.05, 0.05, 0.78, HOLZ, { w: w + s * 0.1, f: [0.42, 0.38, 0.34], fase: 0.012 }); B.kiste(0, 0.335, 0, 0.42, 0.02, 0.72, DIELE, { w, f: [0.4, 0.36, 0.32] });
  for (const s of [-1, 1]) { B.kiste(s * 0.475, 0.62, 0, 0.022, 0.3, 0.8, ROST, { kipp: -0.17 * s, w: w + 0.2 * s, fase: 0.008 }); for (let k = -2; k <= 2; k++) B.kiste(s * 0.505, 0.62, k * 0.34, 0.012, 0.29, 0.028, ROST, { kipp: -0.17 * s, w: w + k * 0.07 }); for (let k = -3; k <= 3; k++) for (const y of [0.4, 0.84]) B.dreh(s * (0.462 + (y - 0.36) * 0.17) + s * 0.03, y, k * 0.23, [[0.001, 0.012], [0.014, 0.004], [0.016, -0.01]], ROST, { seg: 6, w }); }
  for (const s of [-1, 1]) { B.kiste(0, 0.62, s * 0.8, 0.47, 0.3, 0.022, ROST, { neig: 0.17 * s, w: w + 0.31 * s, fase: 0.008 }); B.kiste(0, 0.62, s * 0.83, 0.03, 0.29, 0.012, ROST, { neig: 0.17 * s, w }); } { const R = [[-0.53, 0.915, -0.86], [0.53, 0.915, -0.86], [0.53, 0.915, 0.86], [-0.53, 0.915, 0.86]]; for (let i = 0; i < 4; i++) { const a = R[i], b = R[(i + 1) % 4]; B.zug([[...a, 0.028], [(a[0] + b[0]) / 2, 0.918, (a[2] + b[2]) / 2, 0.026], [...b, 0.028]], ROST, { ecken: 7, w: w + i * 0.13 }); } }
  B.zug([[0, 0.24, -0.86, 0.03], [0, 0.22, -1.02, 0.035]], ROST, { ecken: 8, w }); B.zug([[0, 0.24, 0.86, 0.03], [0, 0.22, 1.02, 0.035]], ROST, { ecken: 8, w }); // Puffer
  B.zug([[0.36, 0.9, 0.86, 0.016], [0.37, 1.16, 0.95, 0.014], [0.37, 1.24, 1.06, 0.012]], ROST, { ecken: 6, w }); B.laterne(0.37, 0.98, 1.06, 0.3, w, true, [2.6, 1.35, 0.5]); // Laterne am Ausleger
  B.zug([[-0.6, 0.3, -0.3, 0.02], [-0.62, 0.78, -0.42, 0.018], [-0.6, 0.98, -0.5, 0.024]], ROST, { ecken: 7, w }); // Bremshebel
  return B;
}
/** Wo an der Lore die Laterne hängt */
export const LATERNE = [0.37, 0.98, 1.06];

/** Schienen und Schwellen von Punkt i0 bis i1 eines Wegs (gleis.js), nur wo das Netz keine eigenen hat */
export function schienen(G, i0, i1) {
  const B = new Korb(), w = wurf(i0, i1, 3), P = [[], []], fertig = () => { for (const s of [0, 1]) { if (P[s].length > 1) B.zug(P[s], ROST, { eckig: true, w: 0.3 }); P[s] = []; } }; for (let i = i0; i < i1; i++) { if (!G.eigen[i]) { fertig(); continue; } const c = Math.cos(G.psi[i]), s = Math.sin(G.psi[i]), x = G.x[i], y = G.y[i], z = G.z[i]; if (i % 2 === 0 || i === i1 - 1) for (const e of [0, 1]) { const q = e ? SPUR : -SPUR; P[e].push([x + c * q, y + 0.13, z + s * q, 0.036]); } if (i % 2 === 0) { const v = wurf(i, i0, 7); if (v > 0.07) B.balken([x - c * (0.7 + 0.08 * v), y + 0.02, z - s * 0.7], [x + c * 0.7, y + 0.03, z + s * (0.7 + 0.06 * v)], 0.066, v); } } fertig(); return B;
}

/** Ein gebrochener Balken quer über den Weg, helle Bruchkante, Lappen und Wurzeln daran. b: halbe Breite des Stollens */
export function querbalken(x, y, z, psi, b, w) {
  const B = new Korb(), c = Math.cos(psi), s = Math.sin(psi), q = (u, h) => [x + c * u, y + h, z + s * u], schief = (w - 0.5) * 0.22; B.balken(q(-b - 0.35, 1.5 + schief), q(b + 0.35, 1.5 - schief), 0.115, w, STOFF.wurzel, [0.6, 0.57, 0.52]); B.balken(q(-b - 0.2, 1.72 - schief), q(b * 0.25, 1.62 + schief * 0.4), 0.07, w + 0.3, STOFF.wurzel, [0.52, 0.49, 0.45]); for (let i = 0; i < 5; i++) { const v = wurf(i, Math.round(w * 999), 5), u = (v * 2 - 1) * b * 0.8, p = q(u, 1.42 - (schief * u) / b); B.wurzel(p[0], p[1], p[2], 0.12 + 0.24 * wurf(i, 7, Math.round(w * 99)), 0.012, v); } { const u = (w - 0.4) * b, p = q(u, 1.4 - (schief * u) / b), k = 0.16; B.tafel([p[0] - c * k, p[1], p[2] - s * k], [p[0] - c * k * 0.7, p[1] - 0.3, p[2] - s * k * 0.7], [p[0] + c * k * 0.8, p[1] - 0.24, p[2] + s * k * 0.8], [p[0] + c * k, p[1], p[2] + s * k], STOFF.stoff, { f: [0.62, 0.55, 0.45], w, nass: -0.5 }); } return B;
}

// ───────────────────────────────────────────────────────────────── Tisch, Brett, Lichter ──

/** Kantenlänge eines Felds; die Mitte des Bretts liegt bei (0, TISCH, 0) */
export const FELD = 0.115, TISCH = 0.62;
/** Ein runder Tisch, darauf das Brett mit der Kerze in der Mitte, davor ein Hocker. Der Gegner sitzt bei −z */
export function tisch(w = 0.41) {
  const B = new Korb(); B.dreh(0, 0, 0, [[0.001, TISCH - 0.035], [0.6, TISCH - 0.035], [0.625, TISCH - 0.045], [0.62, TISCH - 0.075], [0.54, TISCH - 0.09], [0.09, TISCH - 0.1], [0.06, 0.4], [0.085, 0.3], [0.06, 0.2], [0.1, 0.1], [0.12, 0.05]], HOLZ, { seg: 30, w, f: [0.42, 0.36, 0.31] }); for (let k = 0; k < 3; k++) { const a = (k / 3) * 6.283 + 0.5; B.zug([[Math.cos(a) * 0.08, 0.12, Math.sin(a) * 0.08, 0.04], [Math.cos(a) * 0.26, 0.07, Math.sin(a) * 0.26, 0.034], [Math.cos(a) * 0.4, 0.02, Math.sin(a) * 0.4, 0.03]], HOLZ, { ecken: 8, w: w + k * 0.2, f: [0.4, 0.35, 0.3] }); }
  const h = FELD * 2.5 + 0.035; B.kiste(0, TISCH - 0.018, 0, h, 0.016, h, STOFF.marmor, { w, f: [0.3, 0.29, 0.29], fase: 0.008 }); for (let i = 0; i < 25; i++) { const x = ((i % 5) - 2) * FELD, z = (Math.floor(i / 5) - 2) * FELD, d = (i + Math.floor(i / 5)) % 2; if (i !== 12) B.dreh(x, TISCH - 0.006, z, [[0.001, 0.004], [FELD * 0.36, 0.004], [FELD * 0.4, 0.007], [FELD * 0.44, 0.002]], STOFF.marmor, { seg: 18, w: w + i * 0.031, f: d ? [0.56, 0.52, 0.47] : [0.42, 0.4, 0.38] }); }
  // Die Kerze in der Mitte ist fast heruntergebrannt; so verdeckt sie die Felder dahinter nicht
  B.dreh(0, TISCH, 0, [[0.001, 0], [0.052, 0], [0.054, 0.012], [0.04, 0.02], [0.035, 0.03], [0.034, 0.066], [0.029, 0.074], [0.02, 0.07], [0.001, 0.069]], STOFF.wachs, { seg: 16, w, f: [0.62, 0.56, 0.45] }); for (const [a, l] of [[0.4, 0.05], [2.1, 0.066], [4.4, 0.04]]) B.zug([[Math.cos(a) * 0.032, TISCH + 0.072, Math.sin(a) * 0.032, 0.007], [Math.cos(a) * 0.037, TISCH + 0.072 - l * 0.6, Math.sin(a) * 0.037, 0.008], [Math.cos(a) * 0.038, TISCH + 0.074 - l, Math.sin(a) * 0.038, 0.01]], STOFF.wachs, { ecken: 6, w, f: [0.62, 0.56, 0.45] }); B.zug([[0, TISCH + 0.069, 0, 0.003], [0.002, TISCH + 0.086, 0, 0.0025]], ROST, { ecken: 5, w }); B.dreh(0.002, TISCH + 0.081, 0, [[0.001, 0], [0.01, 0.01], [0.011, 0.022], [0.006, 0.042], [0.001, 0.06]], STOFF.glut, { seg: 8, w, f: [5.2, 2.6, 0.9] });
  B.dreh(0, 0, 0.86, [[0.001, 0.34], [0.19, 0.34], [0.2, 0.32], [0.18, 0.29], [0.05, 0.28], [0.04, 0.12], [0.13, 0.02]], HOLZ, { seg: 18, w: w + 0.4, f: [0.4, 0.34, 0.29] }); return B;
}
/** Ein Schälchen aus Wachs (deins) oder aus Eisen (seins), Boden bei y = 0 */
export function schale(meins) { const B = new Korb(), g = 1.24; B.dreh(0, 0, 0, [[0.001, 0.001], [0.03, 0], [0.038, 0.012], [0.036, 0.026], [0.031, 0.024], [0.028, 0.013], [0.001, 0.012]].map(([r, h]) => [r * g, h * g]), meins ? STOFF.wachs : ROST, { seg: 14, w: meins ? 0.2 : 0.7, f: meins ? [0.72, 0.64, 0.5] : [0.3, 0.32, 0.36] }); B.dreh(0, 0.014, 0, [[0.001, 0], [0.0075, 0.008], [0.008, 0.017], [0.004, 0.033], [0.001, 0.046]], STOFF.glut, { seg: 7, w: meins ? 0.3 : 0.62, f: meins ? [4.6, 2.3, 0.8] : [0.5, 2.0, 3.0] }); return B; }
/** Eine einzelne Kerze für den Boden */
export function kerze(h = 0.12, w = 0.5) { const B = new Korb(); B.dreh(0, 0, 0, [[0.05, 0], [0.034, 0.012], [0.026, 0.02], [0.025, h], [0.018, h + 0.006], [0.001, h]], STOFF.wachs, { seg: 11, w, f: [0.64, 0.58, 0.47] }); B.dreh(0, h + 0.012, 0, [[0.001, 0], [0.009, 0.01], [0.009, 0.022], [0.004, 0.042], [0.001, 0.06]], STOFF.glut, { seg: 7, w, f: [4.8, 2.4, 0.85] }); return B; }
void DS;
